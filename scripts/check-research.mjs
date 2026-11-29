import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";

await mkdir("artifacts/research", { recursive:true });
const pages = await (await fetch("http://localhost:9333/json/list")).json();
const page = pages.find(item=>item.type==="page");
if (!page) throw new Error("No Chromium page target found");
const socket = new WebSocket(page.webSocketDebuggerUrl);
let sequence=0; const pending=new Map();
await new Promise((resolve,reject)=>{socket.addEventListener("open",resolve,{once:true});socket.addEventListener("error",reject,{once:true});});
const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
socket.addEventListener("message",event=>{const message=JSON.parse(event.data);const task=pending.get(message.id);if(!task)return;pending.delete(message.id);if(message.error)task.reject(Error(message.error.message));else task.resolve(message.result);});
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const evaluate=async expression=>{const result=await send("Runtime.evaluate",{expression,returnByValue:true,awaitPromise:true});if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));return result.result.value;};
const reports=[];
try {
  await send("Page.enable"); await send("Network.enable"); await send("Network.setCacheDisabled",{cacheDisabled:true});
  await send("Page.navigate",{url:"http://localhost:3000/experience#clemson-volunteer-researcher"}); await delay(3000);
  await evaluate(`Array.from(document.querySelectorAll('button')).find(button=>button.textContent.trim()==='Essential')?.click()`);
  for (const [width,height] of [[1366,1000],[768,1000],[390,844],[320,568]]) for (const theme of ["light","dark"]) {
    await send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:width<500});
    await evaluate(`document.documentElement.classList.toggle('dark',${theme==='dark'});document.querySelector('#clemson-volunteer-researcher').scrollIntoView({block:'start',behavior:'instant'});`); await delay(300);
    const state=await evaluate(`(()=>{const card=document.querySelector('#clemson-volunteer-researcher');const grid=card.querySelector('[data-competency-grid]');const metrics=card.querySelector('[data-experience-metrics]');return {overflow:document.documentElement.scrollWidth>innerWidth,title:card.querySelector('h2').textContent,competencies:grid.children.length,columns:getComputedStyle(grid).gridTemplateColumns.split(' ').length,gridHeights:Array.from(grid.children).map(e=>e.getBoundingClientRect().height),metrics:metrics.children.length,tags:Array.from(card.querySelectorAll('[data-research-showcase]~div span')).length,text:card.innerText,logoLoaded:Array.from(card.querySelectorAll('img')).every(img=>img.complete&&img.naturalWidth>0)}})()`);
    assert.equal(state.overflow,false); assert.equal(state.title,"AI Researcher"); assert.equal(state.competencies,6); assert.equal(state.columns,width>=640?2:1); assert.equal(state.metrics,3); assert.equal(state.logoLoaded,true);
    for (const phrase of ["LLM Agents & Evaluation","Current Research — Silicon Society","Research and framework development in progress","Target agent capacity","technologies & research areas"]) assert.ok(state.text.toLowerCase().includes(phrase.toLowerCase()),phrase);
    if(width>=640)for(let i=0;i<6;i+=2)assert.equal(state.gridHeights[i],state.gridHeights[i+1]);
    const capture=await send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});
    await writeFile(`artifacts/research/card-${theme}-${width}.png`,Buffer.from(capture.data,"base64")); reports.push({view:"card",width,height,theme,...state});
  }
  await send("Emulation.setDeviceMetricsOverride",{width:1366,height:900,deviceScaleFactor:1,mobile:false});
  await evaluate(`document.querySelector('#clemson-volunteer-researcher button').focus()`);
  await send("Input.dispatchKeyEvent",{type:"keyDown",key:"Enter",code:"Enter",windowsVirtualKeyCode:13,text:"\r"});await send("Input.dispatchKeyEvent",{type:"keyUp",key:"Enter",code:"Enter",windowsVirtualKeyCode:13});await delay(300);
  assert.equal(await evaluate(`!!document.querySelector('dialog[open]')`),true); assert.equal(await evaluate(`document.activeElement?.getAttribute('aria-label')`),"Close experience details");
  for (const [width,height] of [[1366,900],[768,1000],[390,844],[320,568]]) for (const theme of ["light","dark"]) {
    await send("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:width<500});
    await evaluate(`document.documentElement.classList.toggle('dark',${theme==='dark'});document.querySelector('[data-experience-scroll]').scrollTop=0`); await delay(200);
    const state=await evaluate(`(()=>{const dialog=document.querySelector('dialog');const scroll=dialog.querySelector('[data-experience-scroll]');return {overflow:scroll.scrollWidth>scroll.clientWidth,scrollable:scroll.scrollHeight>scroll.clientHeight,layers:dialog.querySelectorAll('[data-research-architecture]>div>div').length,dimensions:dialog.querySelectorAll('[data-benchmark-panel] article').length,text:dialog.innerText}})()`);
    assert.equal(state.overflow,false); assert.equal(state.scrollable,true); assert.equal(state.layers,6); assert.equal(state.dimensions,6);
    for(const phrase of ["Proposed System Architecture — In Development","SilicoSocBench","Under development","Research Status:","Primary Objective:"])assert.ok(state.text.includes(phrase),phrase);
    const capture=await send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false}); await writeFile(`artifacts/research/details-${theme}-${width}.png`,Buffer.from(capture.data,"base64")); reports.push({view:"details",width,height,theme,...state,text:undefined});
  }
  await send("Input.dispatchKeyEvent",{type:"keyDown",key:"Escape",code:"Escape",windowsVirtualKeyCode:27});await delay(100); assert.equal(await evaluate(`!!document.querySelector('dialog[open]')`),false);
  await send("Page.navigate",{url:"http://localhost:3000/"});await delay(2500); await evaluate(`Array.from(document.querySelectorAll('h3')).find(e=>e.textContent.includes('AI Researcher'))?.scrollIntoView({block:'center',behavior:'instant'})`);await delay(200);
  const timeline=await evaluate(`(()=>{const h=Array.from(document.querySelectorAll('h3')).find(e=>e.textContent.includes('AI Researcher'));const entry=h.closest('.group');return {text:entry.innerText,bullets:entry.querySelectorAll('li').length,href:entry.querySelector('a')?.getAttribute('href'),overflow:document.documentElement.scrollWidth>innerWidth}})()`);
  assert.equal(timeline.bullets,4);assert.equal(timeline.href,"/experience#clemson-volunteer-researcher");assert.equal(timeline.overflow,false);for(const tag of ["Agentic AI","LLM Evals","Multi-Agent Systems","Python","vLLM","LLMOps"])assert.ok(timeline.text.includes(tag));
  const capture=await send("Page.captureScreenshot",{format:"png",captureBeyondViewport:false});await writeFile("artifacts/research/timeline-1366.png",Buffer.from(capture.data,"base64"));reports.push({view:"timeline",...timeline});
  await writeFile("artifacts/research/checks.json",JSON.stringify(reports,null,2));
  console.log(`Research UI validation passed: ${reports.length} viewport/theme checks.`);
} finally { socket.close(); }
