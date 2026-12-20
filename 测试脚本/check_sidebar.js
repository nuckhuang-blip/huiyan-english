const { spawn } = require('child_process'); const http = require('http'); const fs = require('fs'); const path = require('path');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'; const PORT = 9342;
const TEMP = 'C:/Users/sz-nb15/AppData/Local/Temp/hy_cdp'; const SHOTS = 'C:/Users/sz-nb15/AppData/Local/Temp/hy_shots';
const sleep = ms => new Promise(r => setTimeout(r, ms));
function getJSON(url){return new Promise((res,rej)=>{http.get(url,r=>{let d='';r.on('data',c=>d+=c);r.on('end',()=>{try{res(JSON.parse(d));}catch(e){rej(e);}});}).on('error',rej);});}
(async()=>{
  const proc = spawn(EDGE,['--headless=new','--disable-gpu','--no-first-run','--disable-extensions','--remote-debugging-port='+PORT,'--remote-allow-origins=*','--user-data-dir='+TEMP+'/profile_side','--window-size=1280,560','about:blank'],{stdio:'ignore'});
  let wsUrl=null; for(let i=0;i<40;i++){try{const l=await getJSON('http://127.0.0.1:'+PORT+'/json/list');const p=l.find(t=>t.type==='page');if(p){wsUrl=p.webSocketDebuggerUrl;break;}}catch(e){} await sleep(300);}
  const ws=new WebSocket(wsUrl); await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});
  let seq=0; const pend=new Map(); ws.onmessage=ev=>{const m=JSON.parse(ev.data); if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id);}};
  const send=(method,params={})=>new Promise(res=>{const id=++seq;pend.set(id,res);ws.send(JSON.stringify({id,method,params}));});
  const ev=async e=>{const r=await send('Runtime.evaluate',{expression:e,returnByValue:true,awaitPromise:true});return r.result&&r.result.result?r.result.result.value:undefined;};
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride',{width:1280,height:560,deviceScaleFactor:1,mobile:false});
  await send('Page.navigate',{url:'https://huiyan-english.app.workbuddy.host/?sharecode=L3EZOYFOT6'});
  await sleep(3500);
  const r = await ev(`(()=>{var sb=document.querySelector('.sidebar'), f=document.querySelector('.side-foot'), c=document.querySelector('.side-cloud'), nav=document.querySelector('.nav'); var cb=c?c.getBoundingClientRect():null; return {vh:innerHeight, sbScrollH:sb.scrollHeight, sbClientH:sb.clientHeight, sbOverflow:getComputedStyle(sb).overflowY, footTop:f?Math.round(f.getBoundingClientRect().top):null, cloudTop:cb?Math.round(cb.top):null, cloudVisible: cb? (cb.top < innerHeight && cb.bottom > 0):false, cloudText:c?c.innerText.replace(/\\s+/g,' '):null, navBottom:Math.round(nav.getBoundingClientRect().bottom)};})()`);
  console.log(JSON.stringify(r));
  const s=await send('Page.captureScreenshot',{format:'png'}); fs.writeFileSync(path.join(SHOTS,'side_short_560.png'),Buffer.from(s.result.data,'base64'));
  ws.close(); proc.kill();
})().catch(e=>{console.error(e);process.exit(1);});
