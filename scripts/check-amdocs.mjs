import { writeFile, mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { DEFAULT_EXPERIENCE, DEFAULT_PROJECTS } from '../lib/content/defaults.ts';
const stage=process.argv.includes('--before')?'before':'after';
const fallback=process.argv.includes('--fallback');
const suffix=fallback?'-fallback':'';
await mkdir('artifacts/amdocs',{recursive:true});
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
  const body=url.endsWith('/content/experience')?experience:url.endsWith('/content/projects')?DEFAULT_PROJECTS:{};
  void send('Fetch.fulfillRequest',{requestId:message.params.requestId,responseCode:fallback&&url.endsWith('/content/experience')?503:200,responseHeaders:[{name:'Content-Type',value:'application/json'}],body:Buffer.from(JSON.stringify(body)).toString('base64')});return;
 }
 const task=pending.get(message.id);if(!task)return;pending.delete(message.id);if(message.error)task.reject(Error(message.error.message));else task.resolve(message.result);
});
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
const reports=[];
try{
 await send('Page.enable');await send('Network.enable');await send('Network.setCacheDisabled',{cacheDisabled:true});await send('Page.navigate',{url:'about:blank'});await delay(200);await send('Fetch.enable',{patterns:[{urlPattern:'http://localhost:3007/api/*'}]});
 for(const route of (process.argv.includes('--quick')?[]:['/experience','/'])){
  await send('Page.navigate',{url:'http://localhost:3007'+route});await delay(2500);
  await evaluate(`Array.from(document.querySelectorAll('button')).find(button=>button.textContent.trim()==='Essential')?.click()`);
  for(const width of [1366,768,390,320])for(const theme of ['light','dark']){
   await send('Emulation.setDeviceMetricsOverride',{width,height:1000,deviceScaleFactor:1,mobile:width<500});
   await evaluate(`document.documentElement.classList.toggle('dark',${theme==='dark'});document.querySelector('#amdocs-test-engineer')?.scrollIntoView({behavior:'instant',block:'start'});`);
   if(stage==='before')await evaluate(`Array.from(document.querySelectorAll('h2,h3')).find(e=>e.textContent==='Software Test Engineer')?.scrollIntoView({behavior:'instant',block:'center'})`);
   if(route==='/')await evaluate(`Array.from(document.querySelectorAll('h3')).find(e=>e.textContent==='Software Test Engineer'&&e.getBoundingClientRect().width>0)?.scrollIntoView({behavior:'instant',block:'center'})`);
   await delay(850);
   await evaluate(`(()=>{const card=document.querySelector('#amdocs-test-engineer');if(card)window.scrollTo({top:scrollY+card.getBoundingClientRect().top-100,behavior:'instant'})})()`);
   await delay(100);
   const state=await evaluate(`(()=>{const h=Array.from(document.querySelectorAll('h2,h3')).find(e=>e.textContent==='Software Test Engineer'&&e.getBoundingClientRect().width>0);const card=document.querySelector('#amdocs-test-engineer');const grid=card?.querySelector('[data-competency-grid]');return {overflow:document.documentElement.scrollWidth>innerWidth,roleVisible:!!h,competencies:grid?.children.length,columns:grid?getComputedStyle(grid).gridTemplateColumns:null,logoLoaded:Array.from(document.images).filter(i=>i.src.includes('amdocs-logo')&&i.getBoundingClientRect().width>0).every(i=>i.complete&&i.naturalWidth>0),text:card?.innerText,headerTop:h?.getBoundingClientRect().top,cardTop:card?.getBoundingClientRect().top,scrollMargin:card?getComputedStyle(card).scrollMarginTop:null,gridHeights:grid?Array.from(grid.children).map(e=>e.getBoundingClientRect().height):[],legacyVisible:document.body.innerText.includes('Legacy telecom testing')}})()`);
   reports.push({route,width,theme,...state});console.log(route,width,theme,JSON.stringify({overflow:state.overflow,role:state.roleVisible,logo:state.logoLoaded}));
   if(stage==='after'){assert.equal(state.overflow,false);assert.equal(state.roleVisible,true);assert.equal(state.logoLoaded,true);assert.equal(state.legacyVisible,false);if(route==='/experience'){assert.equal(state.competencies,6);assert.ok(state.text.includes('October 2021 – December 2022'));assert.equal(state.columns.split(' ').length,width>=640?2:1);if(width>=640)for(let i=0;i<6;i+=2)assert.equal(state.gridHeights[i],state.gridHeights[i+1]);}}
   if(stage==='after'&&route==='/'){
    const timeline=await evaluate(`(()=>{const h=Array.from(document.querySelectorAll('h3')).find(e=>e.textContent==='Software Test Engineer'&&e.getBoundingClientRect().width>0);const entry=h.closest('.group');return {bullets:entry.querySelectorAll('li').length,text:entry.innerText,href:entry.querySelector('a').getAttribute('href')}})()`);
    assert.equal(timeline.bullets,4);assert.equal(timeline.href,'/experience#amdocs-test-engineer');
    const amdocs=DEFAULT_EXPERIENCE.find(role=>role.id==='amdocs-test-engineer');
    for(const text of [...amdocs.timelineTags,...amdocs.bullets])assert.ok(timeline.text.includes(text));
   }else if(stage==='after' && route==='/experience'){
    const metrics=await evaluate(`(()=>{const grid=document.querySelector('#amdocs-test-engineer [data-experience-metrics]');return {values:[...grid.querySelectorAll('dd')].map(el=>el.textContent),columns:getComputedStyle(grid).gridTemplateColumns.split(' ').length}})()`);
    assert.deepEqual(metrics.values,['150+','40+','~80%','300+','7','0']);
    assert.equal(metrics.columns,width>=768?3:width>=360?2:1);
   }
   const capture=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
   await writeFile(`artifacts/amdocs/${stage}${suffix}-${route==='/'?'timeline':'experience'}-${theme}-${width}.png`,Buffer.from(capture.data,'base64'));
  }
 }

 if(stage==='after'){
  await send('Page.navigate',{url:'http://localhost:3007/experience#amdocs-test-engineer'});await delay(2500);
  const anchor=await evaluate(`(()=>{const card=document.querySelector('#amdocs-test-engineer');return {top:card.getBoundingClientRect().top,margin:getComputedStyle(card).scrollMarginTop}})()`);
  console.log('Anchor position:',anchor);assert.ok(anchor.top>=44,'Anchor must clear the fixed navbar');
  await send('Emulation.setDeviceMetricsOverride',{width:1366,height:900,deviceScaleFactor:1,mobile:false});
  await send('Emulation.setTouchEmulationEnabled',{enabled:false});
  assert.equal(await evaluate(`matchMedia('(hover: hover) and (pointer: fine)').matches`),true);
  const iconColors=await evaluate(`Array.from(document.querySelectorAll('[data-competency-grid] svg')).map(icon=>getComputedStyle(icon).color)`);
  console.log('Competency icon colors:',iconColors);
  assert.ok(iconColors.every(color=>color==='rgb(249, 115, 22)'||color==='rgb(251, 146, 60)'));
  const typography = await evaluate(`(()=>{const card=document.querySelector('#amdocs-test-engineer');const previous=card.previousElementSibling;const title=element=>{const s=getComputedStyle(element);return {size:s.fontSize,weight:s.fontWeight,family:s.fontFamily}};return {amdocsTitle:title(card.querySelector('h2')),previousTitle:title(previous.querySelector('h2')),body:title(card.querySelector('[data-competency-grid] p')),previousBody:title(previous.querySelector('[data-competency-grid] p') ?? previous.querySelector('li')),date:title(card.querySelector('.font-mono')),previousDate:title(previous.querySelector('.font-mono'))}})()`);
  assert.deepEqual(typography.amdocsTitle,typography.previousTitle);
  assert.deepEqual(typography.body,typography.previousBody);
  assert.deepEqual(typography.date,typography.previousDate);
  console.log('Matched typography:',JSON.stringify(typography));
  await evaluate(`document.querySelector('#amdocs-test-engineer button').focus()`);
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:'\r'});
  await send('Input.dispatchKeyEvent',{type:'keyUp',key:'Enter',code:'Enter',windowsVirtualKeyCode:13});
  await delay(300);
  assert.equal(await evaluate(`!!document.querySelector('dialog[open]')`),true);
  assert.equal(await evaluate(`document.activeElement?.getAttribute('aria-label')`),'Close experience details');
  assert.equal(await evaluate(`document.querySelector('dialog').innerText.includes('rather than model development or training')`),true);
  assert.equal(await evaluate(`document.querySelectorAll('dialog li').length`),60);
  assert.equal(await evaluate(`document.querySelectorAll('dialog [data-experience-metrics] dd').length`),6);
  assert.equal(await evaluate(`document.body.style.overflow`),'hidden');
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:600,y:400});await delay(400);
  const cursor=await evaluate(`(()=>{const dot=document.querySelector('dialog .custom-cursor:last-child');const ring=document.querySelector('dialog .custom-cursor');return {visible:getComputedStyle(dot).visibility,display:getComputedStyle(dot).display,x:dot.getBoundingClientRect().x+dot.getBoundingClientRect().width/2,y:dot.getBoundingClientRect().y+dot.getBoundingClientRect().height/2,ringX:ring.getBoundingClientRect().x+ring.getBoundingClientRect().width/2,backgroundHidden:Array.from(document.querySelectorAll('body > .custom-cursor')).every(cursor=>getComputedStyle(cursor).visibility==='hidden')}})()`);
  console.log('Expanded cursor:',cursor);assert.equal(cursor.visible,'visible');assert.notEqual(cursor.display,'none');assert.ok(Math.abs(cursor.x-600)<1&&Math.abs(cursor.y-400)<1);assert.equal(cursor.backgroundHidden,true);
  const cursorCapture=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});await writeFile('artifacts/amdocs/expanded-cursor.png',Buffer.from(cursorCapture.data,'base64'));

  for(const [width,height] of [[1366,900],[768,1000],[390,844],[320,568],[844,390]])for(const theme of ['light','dark']){
   await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500});
   await evaluate(`document.documentElement.classList.toggle('dark',${theme==='dark'});document.querySelector('[data-experience-scroll]').scrollTop=0;document.activeElement?.blur()`);await delay(200);
   const modal=await evaluate(`(()=>{const dialog=document.querySelector('dialog');const scroll=dialog.querySelector('[data-experience-scroll]');const rect=dialog.getBoundingClientRect();return {width:rect.width,height:rect.height,top:rect.top,left:rect.left,overflow:scroll.scrollWidth>scroll.clientWidth,scrollable:scroll.scrollHeight>scroll.clientHeight,headerTop:dialog.querySelector('[data-experience-modal-header]').getBoundingClientRect().top}})()`);
   assert.ok(modal.top>=0&&modal.left>=0&&modal.width<=width&&modal.height<=height);assert.equal(modal.overflow,false);assert.equal(modal.scrollable,true);
   const capture=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
   await writeFile(`artifacts/amdocs/expanded${suffix}-${theme}-${width}x${height}.png`,Buffer.from(capture.data,'base64'));
   await evaluate(`document.querySelector('[data-experience-scroll]').scrollTop=100000`);
   const headerTop=await evaluate(`document.querySelector('[data-experience-modal-header]').getBoundingClientRect().top`);
   assert.equal(headerTop,modal.headerTop);
   assert.ok(await evaluate(`document.querySelector('[data-experience-scroll]').scrollTop>0`));
   reports.push({route:'experience-details',width,height,theme,...modal});
  }
  // Escape closes, restores focus to the full-card trigger and unlocks the page.
  await send('Input.dispatchKeyEvent',{type:'keyDown',key:'Escape',code:'Escape',windowsVirtualKeyCode:27});await delay(100);
  assert.equal(await evaluate(`!!document.querySelector('dialog[open]')`),false);
  assert.equal(await evaluate(`document.activeElement===document.querySelector('#amdocs-test-engineer button')`),true);
  assert.notEqual(await evaluate(`document.body.style.overflow`),'hidden');
  await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:600,y:400});await delay(100);
  assert.equal(await evaluate(`document.documentElement.style.cursor`),'none');
  assert.equal(await evaluate(`Array.from(document.querySelectorAll('body > .custom-cursor')).every(cursor=>getComputedStyle(cursor).visibility==='visible')`),true);

  // A pointer click opens the same view; the close button and backdrop dismiss it.
  await evaluate(`document.querySelector('#amdocs-test-engineer button').click()`);await delay(100);
  assert.equal(await evaluate(`!!document.querySelector('dialog[open]')`),true);
  await evaluate(`document.querySelector('button[aria-label="Close experience details"]').click()`);await delay(100);
  assert.equal(await evaluate(`!!document.querySelector('dialog[open]')`),false);
  await evaluate(`document.querySelector('#amdocs-test-engineer button').click()`);await delay(300);
  await send('Input.dispatchMouseEvent',{type:'mousePressed',x:1,y:1,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:1,y:1,button:'left',clickCount:1});await delay(100);
  assert.equal(await evaluate(`!!document.querySelector('dialog[open]')`),false);
  await send('Emulation.setDeviceMetricsOverride',{width:1366,height:1000,deviceScaleFactor:1,mobile:false});
  await evaluate(`document.activeElement?.blur();document.documentElement.classList.remove('dark');window.scrollTo({top:document.querySelector('#amdocs-test-engineer').getBoundingClientRect().top+scrollY-100,behavior:'instant'})`);
  await delay(400);
  const bounds=await evaluate(`(()=>{const r=document.querySelector('#amdocs-test-engineer').getBoundingClientRect();return {x:r.x,y:r.y+scrollY,width:r.width,height:r.height,scale:1}})()`);
  const full=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,clip:bounds});
  await writeFile(`artifacts/amdocs/after${suffix}-experience-full.png`,Buffer.from(full.data,'base64'));
  await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await send('Page.navigate',{url:'http://localhost:3007/experience#amdocs-test-engineer'});await delay(2500);
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('#amdocs-test-engineer')).opacity`),'1');
  assert.equal(await evaluate(`getComputedStyle(document.querySelector('#amdocs-test-engineer')).transform`),'none');
  await send('Emulation.setEmulatedMedia',{features:[]});
 }
 await writeFile(`artifacts/amdocs/${stage}${suffix}-checks.json`,JSON.stringify(reports,null,2));console.log(`${stage}: ${reports.length} viewport/theme checks completed`);
}finally{await send('Page.navigate',{url:'about:blank'});socket.close();}
