import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";

const stage = process.argv.includes("--before") ? "before" : "after";
await mkdir("artifacts/footer", { recursive:true });
const pages = await (await fetch("http://localhost:9333/json/list")).json();
const page = pages.find(item=>item.type==="page");
if (!page) throw new Error("No Chromium page target found");
const socket = new WebSocket(page.webSocketDebuggerUrl); let sequence=0; const pending=new Map();
await new Promise((resolve,reject)=>{socket.addEventListener("open",resolve,{once:true});socket.addEventListener("error",reject,{once:true});});
const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
socket.addEventListener("message",event=>{const message=JSON.parse(event.data);const task=pending.get(message.id);if(!task)return;pending.delete(message.id);if(message.error)task.reject(Error(message.error.message));else task.resolve(message.result);});
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const evaluate=async expression=>{const result=await send("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));return result.result.value;};
const reports=[];
try {
  await send("Page.enable");await send("Network.enable");await send("Network.setCacheDisabled",{cacheDisabled:true});
  await send("Page.navigate",{url:"http://localhost:3000/notice"});await delay(2500);
  await evaluate(`Array.from(document.querySelectorAll('button')).find(button=>button.textContent.trim()==='Essential')?.click()`);
  for(const width of [1920,1440,1280,1024,768,390,320])for(const theme of ["light","dark"]){
    const height=width<=390?844:900;await send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:width<500});
    await evaluate(`document.documentElement.classList.toggle('dark',${theme==='dark'});window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'})`);await delay(200);
    const state=await evaluate(`(()=>{const footer=document.querySelector('body>div footer, body>footer');const social=footer.querySelector('.social-icons');const legal=footer.querySelector('[data-footer-center]')??footer.querySelector('.social-icons+div>div');const arcade=Array.from(footer.querySelectorAll('a')).find(a=>a.textContent.includes('Visit the arcade'));const bb8=document.querySelector('button[aria-label="Open BB-8 chat"]');const sr=social.getBoundingClientRect(),lr=legal.getBoundingClientRect(),ar=arcade.getBoundingClientRect(),br=bb8?.getBoundingClientRect();const links=Array.from(footer.querySelectorAll('a,button')).filter(e=>['Notice','Privacy','Analytics choices','Visit the arcade'].includes(e.textContent.trim()));return {overflow:document.documentElement.scrollWidth>innerWidth,socialCenter:sr.left+sr.width/2,legalCenter:lr.left+lr.width/2,centerDelta:Math.abs((sr.left+sr.width/2)-(lr.left+lr.width/2)),arcadeRight:innerWidth-ar.right,arcadeTop:ar.top,legalTop:lr.top,verticalCenterDelta:Math.abs((ar.top+ar.height/2)-(lr.top+lr.height/2)),bb8Overlap:br?ar.left<br.right&&ar.right>br.left&&ar.top<br.bottom&&ar.bottom>br.top:false,overlap:links.some((a,i)=>links.slice(i+1).some(b=>{const x=a.getBoundingClientRect(),y=b.getBoundingClientRect();return x.left<y.right&&x.right>y.left&&x.top<y.bottom&&x.bottom>y.top})),order:links.map(e=>({text:e.textContent.trim(),top:e.getBoundingClientRect().top,left:e.getBoundingClientRect().left})),hrefs:Array.from(footer.querySelectorAll('a')).filter(a=>['Notice','Privacy','Visit the arcade'].some(t=>a.textContent.includes(t))).map(a=>a.getAttribute('href'))}})()`);
    if(stage==="after"){assert.equal(state.overflow,false);assert.equal(state.overlap,false);assert.equal(state.bb8Overlap,false,`BB-8 overlap at ${width}px ${theme}`);assert.ok(state.centerDelta<1,`center delta ${state.centerDelta}px at ${width}`);assert.deepEqual(state.hrefs,["/notice","/privacy","/games"]);if(width>=1024)assert.ok(state.verticalCenterDelta<1,`vertical center delta ${state.verticalCenterDelta}px at ${width}`);if(width<1024){const notice=state.order.find(item=>item.text==="Notice");const arcade=state.order.find(item=>item.text==="Visit the arcade");assert.ok(arcade.top>notice.top);}}
    const capture=await send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});await writeFile(`artifacts/footer/${stage}-${theme}-${width}.png`,Buffer.from(capture.data,"base64"));reports.push({width,theme,...state});
  }
  await writeFile(`artifacts/footer/${stage}-checks.json`,JSON.stringify(reports,null,2));console.log(`${stage}: ${reports.length} footer viewport/theme checks completed`);
} finally { socket.close(); }
