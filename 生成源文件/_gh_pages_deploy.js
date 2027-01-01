const TOKEN=process.env.GH_TOKEN, REPO='nuckhuang-blip/huiyan-english', API='https://api.github.com';
const TARGET='https://huiyan-english.app.workbuddy.host/?sharecode=L3EZOYFOT6';
const html=`<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>会言 · 货代职场口语陪练</title>
<meta name="description" content="会言 · 货代职场口语陪练：3000 词库 + 30 场货代工作场景，登录后开始练习。">
<meta http-equiv="refresh" content="0; url=${TARGET}">
<style>
  html,body{height:100%;margin:0}body{font-family:-apple-system,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;background:#F6F3EC;color:#16201C;display:flex;align-items:center;justify-content:center}
  .wrap{text-align:center;padding:24px;max-width:520px}
  .mark{width:56px;height:56px;border-radius:16px;background:#14532D;color:#F6F3EC;display:inline-flex;align-items:center;justify-content:center;margin-bottom:18px}
  h1{font-size:22px;margin:0 0 8px;font-weight:700;letter-spacing:.02em}
  p{color:#6C7871;font-size:14px;line-height:1.7;margin:0 0 18px}
  .btn{display:inline-block;background:#14532D;color:#fff;text-decoration:none;padding:12px 22px;border-radius:12px;font-size:14px}
  small{display:block;margin-top:14px;color:#6C7871;font-size:12px}
</style>
</head>
<body>
<div class="wrap">
  <div class="mark"><svg width="30" height="30" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="10" width="3" height="6" rx="1.5" fill="currentColor"/><rect x="8" y="5" width="3" height="14" rx="1.5" fill="currentColor"/><rect x="13" y="8" width="3" height="10" rx="1.5" fill="currentColor"/><rect x="18" y="11" width="3" height="4" rx="1.5" fill="currentColor"/></svg></div>
  <h1>会言 · 货代职场口语陪练</h1>
  <p>正在进入学习系统…</p>
  <a class="btn" href="${TARGET}">如果没有自动跳转，点这里进入</a>
  <small>登录后开始练习：3000 词库 · 30 场货代场景 · 8 周计划</small>
</div>
<script>location.replace(${JSON.stringify(TARGET)});</script>
</body>
</html>
`;
async function api(method,url,body){const r=await fetch(API+url,{method,headers:{Authorization:'Bearer '+TOKEN,Accept:'application/vnd.github+json','Content-Type':'application/json','User-Agent':'huiyan-pages'},body:body?JSON.stringify(body):undefined});const t=await r.text();let j;try{j=JSON.parse(t)}catch(e){j=t}if(!r.ok)throw new Error(method+' '+url+' '+r.status+' '+JSON.stringify(j).slice(0,300));return j;}
(async()=>{
  const files=[{path:'index.html',content:html},{path:'.nojekyll',content:''},{path:'404.html',content:html}];
  const tree=[];for(const f of files){const b=await api('POST',`/repos/${REPO}/git/blobs`,{content:Buffer.from(f.content).toString('base64'),encoding:'base64'});tree.push({path:f.path,mode:'100644',type:'blob',sha:b.sha});}
  const t=await api('POST',`/repos/${REPO}/git/trees`,{tree});
  const ref=await api('GET',`/repos/${REPO}/git/ref/heads/gh-pages`);
  const c=await api('POST',`/repos/${REPO}/git/commits`,{message:'deploy: GitHub Pages 独立入口页（跳转到会言线上版并登录）',tree:t.sha,parents:[ref.object.sha]});
  await api('PATCH',`/repos/${REPO}/git/refs/heads/gh-pages`,{sha:c.sha,force:true});
  console.log('gh-pages updated',c.sha.slice(0,8));
})().catch(e=>{console.error('FAIL',e.message);process.exit(1);});
