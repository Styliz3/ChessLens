'use strict';
const byId=id=>document.getElementById(id);
const platform=byId('platform'),key=byId('key'),go=byId('go'),statusLine=byId('status'),access=byId('access');
const base='https://chesslens-pro-downloads.karvisspelaa.workers.dev';
const files={android:'ChessLens-Pro-Android-1.0.5.9.apk',pc:'ChessLens-Pro-PC-1.0.5.9.zip',ios:'ChessLens-Pro-iOS-1.0.5.9.zip'};
const help={android:'Android 10+ · ARM64. This build installs separately. Export your settings first.',pc:'Extract the ZIP and load its folder as an unpacked extension.',ios:'Unzip in Files and move ChessLens-Pro.user.js into your Userscripts folder.'};
platform.onchange=()=>byId('help').textContent=help[platform.value];platform.onchange();
async function run(){
 go.disabled=platform.disabled=true;
 try{
  if(access.hidden){
   statusLine.textContent='Checking availability…';
   const ctrl=new AbortController(),timeout=setTimeout(()=>ctrl.abort(),7000);
   try{
    const r=await fetch(base+'/ready',{cache:'no-store',credentials:'omit',redirect:'error',signal:ctrl.signal});
    if(!r.ok||(await r.json()).ok!==true)throw Error();
   }finally{clearTimeout(timeout)}
   access.hidden=false;go.textContent='Verify and download';statusLine.textContent='';return
  }
  const value=key.value.trim().toUpperCase(),device=platform.value;
  if(!/^CLP-[A-F0-9]{40}$/.test(value)){statusLine.textContent='Check your CLP- key and try again.';return}
  key.value='';statusLine.textContent='Verifying licence…';
  const r=await fetch(base+'/download',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:value,platform:device}),credentials:'omit',cache:'no-store',redirect:'error'});
  if(r.status===403){statusLine.textContent='Licence declined. Check your key or open a support ticket.';return}
  if(!r.ok||r.headers.get('content-type')!=='application/octet-stream')throw Error();
  statusLine.textContent='Preparing '+files[device]+'…';
  const blob=await r.blob();if(!blob.size)throw Error();
  const link=document.createElement('a');link.download=files[device];link.href=URL.createObjectURL(blob);
  document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),120000);
  statusLine.textContent='Download requested. Check your Downloads folder.'
 }catch{statusLine.textContent='Pro downloads are temporarily unavailable. Please open a support ticket or try again later.'}
 finally{go.disabled=platform.disabled=false}
}
go.onclick=run;key.onkeydown=e=>{if(e.key==='Enter'&&!go.disabled)run()};window.onpagehide=()=>{key.value=''};run();
