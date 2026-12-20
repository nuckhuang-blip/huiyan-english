const { spawn } = require('child_process'); const http = require('http'); const fs = require('fs'); const path = require('path');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'; const PORT = 9346;
const TEMP = 'C:/Users/sz-nb15/AppData/Local/Temp/hy_cdp'; const SHOTS = 'C:/Users/sz-nb15/AppData/Local/Temp/hy_shots';
const URL0 = 'https://huiyan-english.app.workbuddy.host/?sharecode=L3EZOYFOT6';
const sleep = ms => new Promise(r => setTimeout(r, ms));
function getJSON(url){return new Promise((res,rej)=>{http.get(url,r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{res(JSON.parse(d));}catch(e){rej(e);}});}).on('error',rej);});}
(async()=>{
  const proc = spawn(EDGE,['--headless=new','--disable-gpu','--no-first-run','--disable-extensions','--remote-debugging-port='+PORT,'--remote-allow-origins=*','--user-data-dir='+TEMP+'/profile_side3','about:blank'],{stdio:'ignore'});
  let wsUrl=null; for(let i=0;i<40;i++){try{const l=await getJSON('http://127.0.0.1:'+PORT+'/json/list');const p=l.find(t=>t.type==='page');if(p){wsUrl=p.webSocketDebuggerUrl;break;}}catch(e){} await sleep(300);}
  const ws=new WebSocket(wsUrl); await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
  let seq=0; const pend=new Map(); const errs=[];
  ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);return;} if(m.method==='Runtime.exceptionThrown'){errs.push((m.params.exceptionDetails.exception||{}).description||m.params.exceptionDetails.text);}};
  const send=(method,params={})=>new Promise(res=>{const id=++seq;pend.set(id,res);ws.send(JSON.stringify({id,method,params}));});
  const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true}); if(r.result&&r.result.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,300)); return r.result&&r.result.result?r.result.result.value:undefined;};
  const shot=async n=>{const s=await send('Page.captureScreenshot',{format:'png'}); fs.writeFileSync(path.join(SHOTS,n+'.png'),Buffer.from(s.result.data,'base64'));};
  await send('Page.enable'); await send('Runtime.enable');
  await send('Page.navigate',{url:URL0+'#/home'}); await sleep(1500);

  async function probe(w,h,name){
    await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
    await sleep(500);
    const r = await ev(`(()=>{var sb=document.querySelector('.sidebar'), f=document.querySelector('.side-foot'), c=document.querySelector('.side-cloud'), st=document.querySelector('#cloud-strip'), tb=document.querySelector('.tabbar'), tab=document.querySelector('.tab-item[data-r="account"]'); function vis(el){if(!el) return null; var b=el.getBoundingClientRect(); var cs=getComputedStyle(el); return {top:Math.round(b.top),bottom:Math.round(b.bottom),vis:b.bottom>0&&b.top<innerHeight&&cs.display!=='none'};} return {vh:innerHeight,sbScroll:sb.scrollHeight,sbClient:sb.clientHeight,sbScrollable:sb.scrollHeight>sb.clientHeight,cloudChip:vis(c),strip:vis(st),stripText:st?st.innerText.replace(/\\s+/g,' '):null,tabbar:vis(tb),tabAccount:vis(tab)};})()`);
    console.log(name, JSON.stringify(r));
    await shot(name);
  }
  await probe(1440,1000,'live2_home_1440');
  await probe(1280,560,'live2_home_short560');
  await probe(1280,440,'live2_home_short440');
  await probe(420,800,'live2_home_mobile420');
  console.log('JS ERRORS', errs.length, errs.slice(0,3));
  ws.close(); proc.kill();
})().catch(e=>{console.error(e);process.exit(1);});
