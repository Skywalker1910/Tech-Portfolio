import { writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { DEFAULT_EXPERIENCE, DEFAULT_PROJECTS } from '../lib/content/defaults.ts';
const fallback=process.argv.includes('--fallback');
await mkdir('artifacts/teaching',{recursive:true});
const pages=await (await fetch('http://localhost:9333/json/list')).json();
const page=pages.find(p=>p.type==='page');
const socket=new WebSocket(page.webSocketDebuggerUrl);let sequence=0;const pending=new Map();
await new Promise((resolve,reject)=>{socket.addEventListener('open',resolve,{once:true});socket.addEventListener('error',reject,{once:true});});
const send=(method,params={})=>new Promise((resolve,reject)=>{const id=++sequence;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}));});
socket.addEventListener('message',event=>{
 const message=JSON.parse(event.data);
 if(message.method==='Fetch.requestPaused'){
  const url=message.params.request.url;
  // Exercise stale hosted content as well as the server-rendered defaults.
  const experience=DEFAULT_EXPERIENCE.map(item=>item.id==='amdocs-test-engineer'?{...item,title:'Software Test Engineer',organization:'Amdocs',summary:undefined,competencies:undefined,tags:['Postman','Selenium'],bullets:['Legacy telecom testing']} :item);
  const legacy=experience.map(item=>item.id==='clemson-graduate-hourly'?{...item,title:'Graduate Teaching Assistant',summary:undefined,metrics:undefined,competencies:undefined,detailSections:undefined,tags:['Python','Jupyter']}:item);
  const body=url.endsWith('/content/experience')?legacy:url.endsWith('/content/projects')?DEFAULT_PROJECTS:{};
  void send('Fetch.fulfillRequest',{requestId:message.params.requestId,responseCode:fallback&&url.endsWith('/content/experience')?503:200,responseHeaders:[{name:'Content-Type',value:'application/json'}],body:Buffer.from(JSON.stringify(body)).toString('base64')});return;
 }
 const task=pending.get(message.id);if(!task)return;pending.delete(message.id);if(message.error)task.reject(Error(message.error.message));else task.resolve(message.result);
});
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
const reports=[];
try {
 await send('Page.enable');await send('Network.enable');await send('Network.setCacheDisabled',{cacheDisabled:true});
 await send('Page.navigate',{url:'about:blank'});await delay(200);
 await send('Fetch.enable',{patterns:[{urlPattern:'http://localhost:3007/api/*'}]});
 await send('Page.navigate',{url:'http://localhost:3007/experience#clemson-graduate-hourly'});await delay(3000);
 await evaluate(`Array.from(document.querySelectorAll('button')).find(button=>button.textContent.trim()==='Essential')?.click()`);
 for(const [width,height] of [[1366,1000],[768,1000],[390,844],[320,568]])for(const theme of ['light','dark']) {
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500});
  await evaluate(`document.activeElement?.blur();document.documentElement.classList.toggle('dark',${theme==='dark'});document.querySelector('#clemson-graduate-hourly').scrollIntoView({behavior:'instant',block:'start'})`);await delay(500);
  const state=await evaluate(`(()=>{const card=document.querySelector('#clemson-graduate-hourly');const grid=card.querySelector('[data-competency-grid]');return {overflow:document.documentElement.scrollWidth>innerWidth,title:card.querySelector('h2').textContent,metrics:Array.from(card.querySelectorAll('dd')).map(e=>e.textContent),headings:Array.from(grid.querySelectorAll('h3')).map(e=>e.textContent),columns:getComputedStyle(grid).gridTemplateColumns,heights:Array.from(grid.children).map(e=>e.getBoundingClientRect().height),titleSize:getComputedStyle(card.querySelector('h2')).fontSize,bodySize:getComputedStyle(grid.querySelector('p')).fontSize,dateSize:getComputedStyle(card.querySelector('.font-mono')).fontSize,tags:card.querySelectorAll('span.rounded-full.flex').length,logo:Array.from(card.querySelectorAll('img')).every(i=>i.complete&&i.naturalWidth>0)}})()`);
  assert.equal(state.overflow,false);assert.equal(state.title,'Graduate Assistant – Applied Data Science');assert.deepEqual(state.metrics,['~95%','28','60–70','45+','14','3']);assert.equal(state.headings.length,6);assert.equal(state.columns.split(' ').length,width>=640?2:1);assert.equal(state.titleSize,'18px');assert.equal(state.bodySize,'14px');assert.equal(state.dateSize,'10px');assert.equal(state.tags,23);assert.equal(state.logo,true);
  if(width>=640)for(let i=0;i<6;i+=2)assert.equal(state.heights[i],state.heights[i+1]);
  const bounds=await evaluate(`(()=>{const r=document.querySelector('#clemson-graduate-hourly').getBoundingClientRect();return {x:r.x,y:r.y+scrollY,width:r.width,height:r.height,scale:1}})()`);
  const capture=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:bounds});await writeFile(`artifacts/teaching/card-${theme}-${width}.png`,Buffer.from(capture.data,'base64'));
  await evaluate(`document.querySelector('#clemson-graduate-hourly button').focus()`);
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r'});await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});await delay(300);
  const modal=await evaluate(`(()=>{const d=document.querySelector('dialog[open]');const scroll=d.querySelector('[data-experience-scroll]');const rect=d.getBoundingClientRect();return {title:d.querySelector('h2').textContent,logoAlt:d.querySelector('img').alt,bullets:d.querySelectorAll('li').length,sections:d.querySelectorAll('section').length,overflow:scroll.scrollWidth>scroll.clientWidth,scrollable:scroll.scrollHeight>scroll.clientHeight,width:rect.width,height:rect.height,headerTop:d.querySelector('[data-experience-modal-header]').getBoundingClientRect().top,text:d.innerText}})()`);
  assert.equal(modal.title,state.title);assert.ok(modal.logoAlt.includes('Clemson'));assert.equal(modal.bullets,66);assert.equal(modal.sections,8);assert.equal(modal.overflow,false);assert.equal(modal.scrollable,true);assert.ok(modal.width<=width&&modal.height<=height);assert.ok(modal.text.includes('14 guided labs'));assert.ok(modal.text.includes('Matplotcheck'));assert.ok(modal.text.includes('Salesforce'));assert.ok(!modal.text.includes('credit decisioning'));
  const shot=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile(`artifacts/teaching/details-${theme}-${width}.png`,Buffer.from(shot.data,'base64'));
  await evaluate(`document.querySelector('[data-experience-scroll]').scrollTop=100000`);assert.equal(await evaluate(`document.querySelector('[data-experience-modal-header]').getBoundingClientRect().top`),modal.headerTop);
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await delay(100);
  assert.equal(await evaluate(`!!document.querySelector('dialog[open]')`),false);assert.equal(await evaluate(`document.activeElement===document.querySelector('#clemson-graduate-hourly button')`),true);
  reports.push({width,height,theme,...state,modal});console.log(width,theme,'card, metrics, typography, modal, keyboard: PASS');
 }
 await send('Emulation.setDeviceMetricsOverride',{width:1366,height:900,deviceScaleFactor:1,mobile:false});
 await send('Page.navigate',{url:'http://localhost:3007'});await delay(2500);
 assert.equal(await evaluate(`document.body.innerText.includes('Graduate Teaching Assistant')`),false);
 assert.equal(await evaluate(`document.querySelector('a[href="/experience#clemson-graduate-hourly"]')!==null`),true);
 await writeFile('artifacts/teaching/checks.json',JSON.stringify(reports,null,2));console.log('8 overview + 8 detail viewport/theme checks passed; landing-page content is consistent.');
} finally {await send('Page.navigate',{url:'about:blank'});socket.close();}
