'use strict';
(()=>{
const el=id=>document.getElementById(id);
const platform=el('platform'),key=el('key'),go=el('go'),info=el('status'),save=el('save'),bar=el('progress');
const base='vault/1059/',enc=new TextEncoder();
const help={android:'113 MB · Android 10+ · ARM64. Installs separately. Export your settings first.',pc:'2.9 MB · Extract the ZIP and load its folder as an unpacked extension.',ios:'4.4 MB · Unzip in Files and move ChessLens-Pro.user.js into your Userscripts folder.'};
let blobURL;
function clear(){if(blobURL)URL.revokeObjectURL(blobURL);blobURL=null;save.hidden=true;save.removeAttribute('href');info.textContent='';bar.hidden=true}
platform.onchange=()=>{clear();el('help').textContent=help[platform.value]};platform.onchange();
async function read(path,json=false){
 const response=await fetch(base+path,{credentials:'omit',redirect:'error'});
 if(!response.ok)throw Error('Missing file');
 return json?response.json():new Uint8Array(await response.arrayBuffer())
}
async function unwrap(value,table){
 const digest=tag=>crypto.subtle.digest('SHA-256',enc.encode('ChessLens/1.0.5.9/'+tag+'/'+value));
 const id=Array.from(new Uint8Array(await digest('id')),b=>b.toString(16).padStart(2,'0')).join('');
 if(!Object.hasOwn(table,id))return null;
 const buf=Uint8Array.from(atob(table[id]),c=>c.charCodeAt(0));
 const wrapping=await crypto.subtle.importKey('raw',await digest('wrap'),'AES-GCM',false,['unwrapKey']);
 return crypto.subtle.unwrapKey('raw',buf.subarray(12),wrapping,{name:'AES-GCM',iv:buf.subarray(0,12),additionalData:enc.encode(id)},'AES-GCM',false,['decrypt'])
}
async function run(){
 if(go.disabled)return;
 clear();const device=platform.value,value=key.value.trim().toUpperCase();
 if(!/^CLP-[A-F0-9]{40}$/.test(value)){info.textContent='Check your CLP- key and try again.';return}
 go.disabled=key.disabled=platform.disabled=true;key.value='';
 try{
  info.textContent='Checking licence on this device…';
  const [table,files]=await Promise.all([read('unlock.json',true),read('files.json',true)]);
  const secret=await unwrap(value,table);
  if(!secret){info.textContent='This key can’t unlock this release. Check the key or open a support ticket.';return}
  const file=files[device],chunks=[];let done=0;bar.value=0;bar.hidden=false;
  for(let i=0;i<file.parts.length;i++){
   info.textContent='Unlocking '+file.name+' · '+Math.floor(100*done/file.size)+'%';
   const buf=await read(file.parts[i]);
   const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:buf.subarray(0,12),additionalData:enc.encode(file.name+'/'+i)},secret,buf.subarray(12));
   chunks.push(new Blob([bytes]));done+=bytes.byteLength;bar.value=100*done/file.size
  }
  if(done!==file.size)throw Error('Incomplete file');
  const fileBlob=new Blob(chunks,{type:device==='android'?'application/vnd.android.package-archive':'application/zip'});
  blobURL=URL.createObjectURL(fileBlob);save.href=blobURL;save.download=file.name;
  save.textContent='Download '+file.name;save.hidden=false;info.textContent='Ready. Tap the link below to save your file.';
 }catch{info.textContent='Couldn’t unlock the complete file. Check your connection and retry in Safari or Chrome.'}
 finally{go.disabled=key.disabled=platform.disabled=false;bar.hidden=true}
}
go.onclick=run;key.onkeydown=e=>{if(e.key==='Enter')run()};window.onpagehide=()=>{key.value='';clear()};
})();
