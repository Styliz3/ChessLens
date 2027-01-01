'use strict';
(()=>{
 const el=id=>document.getElementById(id);
 const form=el('download'), key=el('key'), submit=el('go'), status=el('status');
 const ready=el('ready'),save=el('save'),saveAs=el('saveAs'),tip=el('tip');
 const server=new URL(form.action).origin;
 const editions={
  pc:{name:'ChessLens-Pro-PC-1.2.2.zip',help:'Extract the ZIP. In Chrome or Edge, enable Developer mode and choose Load unpacked. Select the folder containing manifest.json.'},
  android:{name:'ChessLens-Pro-Android-1.2.apk',help:'Open the downloaded APK on an ARM64 Android device. Keep your existing installation and settings.'},
  ios:{name:'ChessLens-Pro-iOS-1.2.2.zip',help:'Unzip in Files. Move only ChessLens-Pro.user.js into your Userscripts folder, then enable it in Safari.'}
 };
 const selection=()=>form.elements.namedItem('platform').value;
 let busy=false,expireTimer,controller,lastURL='',submission=0;
 function message(text,error=false){
  status.textContent=text;status.toggleAttribute('data-error',error)
 }
 function reset(){
  clearTimeout(expireTimer);lastURL='';ready.hidden=true;save.removeAttribute('href');
  submit.hidden=false;key.required=true;message('');
  tip.textContent='If your browser blocked the download, use the button above. It works for 15 minutes.'
 }
 function working(value){
  busy=value;submit.disabled=value;key.readOnly=value;
  form.querySelector('fieldset').disabled=value;
  submit.querySelector('span').textContent=value?'Checking licence…':'Unlock and download'
 }
 function choosePlatform(){
  const requested=new URL(location.href).searchParams.get('platform');
  const androidLink=location.hash.startsWith('#v12-android-');
  // Historical publisher links still select Android. Never forward the fragment.
  if(location.hash)try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  const platform=androidLink?'android':Object.prototype.hasOwnProperty.call(editions,requested)?requested:
    /Android/i.test(navigator.userAgent)?'android':
    /iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)?'ios':'pc';
  form.elements.namedItem('platform').value=platform
 }
 choosePlatform();
 window.addEventListener('hashchange',()=>{if(!busy){choosePlatform();reset()}});
 form.querySelector('fieldset').addEventListener('change',reset);
 key.addEventListener('input',()=>{if(!busy)reset()});
 function accept(ticket,platform){
  const file=editions[platform],target=new URL(ticket.path,server);
  if(target.origin!==server||!target.pathname.startsWith('/file/'+platform+'/')||ticket.name!==file.name)throw Error('response');
  lastURL=target.href;save.href=lastURL;save.download=file.name;
  saveAs.hidden=typeof window.showSaveFilePicker!=='function';
  ready.hidden=false;submit.hidden=true;key.required=false;
  el('install').textContent=file.help;
  message('Your download is ready. Check your browser’s downloads.');
  expireTimer=setTimeout(()=>{reset();message('The download link expired. Enter your key again for a new one.')},900000);
  save.click()
 }
 saveAs.onclick=async()=>{
  const url=lastURL,name=save.download;
  if(!url)return;
  let writable;
  try{
   const handle=await window.showSaveFilePicker({suggestedName:name});
   if(lastURL!==url)return;
   const r=await fetch(url,{credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
   if(!r.ok||!r.body||!r.headers.get('Content-Disposition')?.includes(name))throw Error('file');
   writable=await handle.createWritable();
   await r.body.pipeTo(writable);
   writable=null;
   if(lastURL===url)tip.textContent='Saved to the selected folder.'
  }catch(err){
   if(writable)try{await writable.abort()}catch{}
   if(err.name!=='AbortError'&&lastURL===url)tip.textContent='Couldn’t save to this folder. Choose Download again or open the page in your device browser.'
  }
 };
 // If scripts are blocked, the HTML form still posts straight to the same server.
 form.addEventListener('submit',async e=>{
  if(busy){e.preventDefault();return}
  if(!ready.hidden&&!key.value){e.preventDefault();save.click();return}
  const value=key.value.replace(/[\s\u200B-\u200D\uFEFF]/g,'').replace(/[\u2010-\u2015\u2212]/g,'-').toUpperCase();
  if(!/^CLP-[A-F0-9]{40}$/.test(value)){
   e.preventDefault();message('Enter your complete lifetime key, starting with CLP-.',true);key.focus();return
  }
  if(!window.fetch||!window.AbortController||!window.URLSearchParams){key.value=value;return}
  e.preventDefault();
  const platform=selection(), id=++submission;
  reset();working(true);key.value='';message('Verifying your licence…');
  controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),20000);
  try{
   const response=await fetch(server+'/authorize',{
    method:'POST',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:controller.signal,
    body:new URLSearchParams({platform,licence:value})
   });
   if(id!==submission)return;
   if(!response.ok){
    message(response.status===403?'The licence wasn’t recognised. Check your key or contact support.':
     response.status===429?'Too many attempts. Wait a minute and try again.':'The download service is unavailable. Please try again shortly.',true);return
   }
   const result=await response.json();
   if(id===submission)accept(result,platform)
  }catch(err){
   if(id!==submission)return;
   if(navigator.onLine===false){message('You’re offline. Reconnect and try again.',true);return}
   // Some in-app browsers restrict fetch across origins but allow a normal file form.
   working(false);
   key.value=value;
   try{HTMLFormElement.prototype.submit.call(form);message('Opening the download in your browser…')}
   finally{key.value=''}
  }finally{
   clearTimeout(timeout);
   if(id===submission){working(false);controller=null}
  }
 });
 window.addEventListener('pagehide',()=>{submission++;controller?.abort();key.value='';working(false)});
 window.addEventListener('pageshow',e=>{if(e.persisted&&!ready.hidden&&lastURL)key.value=''})
})();
