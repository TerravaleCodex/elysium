/* Asmodeus studio — presentation and editing; the shared vault remains authoritative. */
(()=>{
 "use strict";
 const ID_KEYS=['display','username','status','bio'], ASSETS=['avatar','banner','decoration'];
 const LABELS={avatar:'Profile picture',banner:'Banner',decoration:'Decoration'};
 const limits={display:32,username:32,status:128};
 let baseline='', identityDraft=null, identityLimit=190, favOnly=false, search='', pickerKind='', pickerGroup='', pickerQuery='', pickerPage=0, saving=false, notice='';
 const shared=()=>ensureIdentity();
 const ownText=o=>Object.fromEntries(ID_KEYS.map(k=>[k,String(o?.[k]??shared()[k]??'')]));
 const currentText=()=>ownText(shared());
 const imgFor=id=>[...db.media,...stagedImages.values()].find(m=>m.id===id&&isMediaImage(m)&&(wardPrivate||!db.privateCollections.includes(m.collection)));
 const isPrivate=o=>!!o.private||ASSETS.some(k=>db.privateCollections.includes(db.media.find(m=>m.id===o[k])?.collection));
 const visible=o=>wardPrivate||!isPrivate(o);
 const color=(v,f)=>profileColor(v,f);
 const safeText=s=>esc(String(s??''));
 const button=(label,action,value='',cls='')=>`<button type="button" class="asm-button ${cls}" data-asm="${action}" data-value="${safeText(value)}">${label}</button>`;
 const img=(m,alt='')=>m?`<img src="${safeText(m.data)}" alt="${safeText(alt)}" loading="lazy" decoding="async">`:'';
 // Use the linked Discord OAuth account. Do not expose, log or persist OAuth tokens.
 const stagedImages=new Map();
 const discordSnowflake=v=>typeof v==='string'&&/^\d{17,20}$/.test(v);
 const discordHash=v=>typeof v==='string'&&/^(?:a_)?[a-f\d]{32}$/i.test(v);
 const discordURL=(kind,id,hash)=>{
   if(!discordSnowflake(id)||!discordHash(hash))return '';
   if(kind==='decoration')return 'https://cdn.discordapp.com/avatar-decoration-presets/'+hash+'.png?size=256';
   return 'https://cdn.discordapp.com/'+(kind==='avatar'?'avatars':'banners')+'/'+id+'/'+hash+(hash.startsWith('a_')?'.gif':'.png')+'?size='+(kind==='avatar'?512:1024);
 };
 const validDiscordCDN=value=>{try{const u=new URL(value);return u.protocol==='https:'&&['cdn.discordapp.com','media.discordapp.net'].includes(u.hostname)&&!u.username&&!u.password&&!u.port?u.href:''}catch{return ''}};
 function normalizeDiscord(raw,expected){
   if(!raw||!discordSnowflake(raw.id)||raw.id!==expected||typeof raw.username!=='string'||!raw.username)return null;
   const data={display:typeof raw.global_name==='string'&&raw.global_name?raw.global_name:raw.username,username:raw.username};
   if(Object.hasOwn(raw,'avatar')){
     if(raw.avatar===null){const d=Number(raw.discriminator||0),i=d===0?Number((BigInt(raw.id)>>22n)%6n):d%5;data.avatar='https://cdn.discordapp.com/embed/avatars/'+i+'.png'}
     else if(discordHash(raw.avatar))data.avatar=discordURL('avatar',raw.id,raw.avatar);
   }
   if(Object.hasOwn(raw,'banner')){if(raw.banner===null)data.banner=null;else if(discordHash(raw.banner))data.banner=discordURL('banner',raw.id,raw.banner)}
   if(Object.hasOwn(raw,'avatar_decoration_data')){const d=raw.avatar_decoration_data;if(d===null)data.decoration=null;else if(discordHash(d?.asset))data.decoration=discordURL('decoration',raw.id,d.asset)}
   if(Number.isInteger(raw.accent_color)&&raw.accent_color>=0&&raw.accent_color<=0xffffff)data.color='#'+raw.accent_color.toString(16).padStart(6,'0');
   return data;
 }
 async function apiCall(fn,timeout=15000){let timer;try{return await Promise.race([fn(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Request timed out')),timeout)})])}finally{clearTimeout(timer)}}
 async function linkedDiscord(){
   let auth;try{({auth}=await apiCall(()=>import(new URL('apps/avalon/account.js',document.baseURI).href)))}catch{throw Error('Could not connect to Cerberus. Check your connection and retry.')}
   let session;try{session=await apiCall(()=>auth.getSession());if(session.error||!session.data?.user)session=await apiCall(()=>auth.getSession({query:{disableCookieCache:true}}))}catch{throw Error('Could not verify the Discord session. Reconnect through Cerberus.')}
   if(!session?.data?.user||session.error)throw Error('Your Discord session has expired. Connect through Cerberus, then try again.');
   let account;try{const a=await apiCall(()=>auth.listAccounts());account=(Array.isArray(a.data)?a.data:[]).find(x=>x.providerId==='discord')}catch{}
   const expected=String(account?.accountId||'');
   if(!account||!discordSnowflake(expected))throw Error('No linked Discord identity was available. Reconnect through Cerberus.');
   // Modern Better Auth selects the local record. Older versions selected provider/account ID.
   const selectors=[{accountId:account.id},{accountId:expected,providerId:'discord'}].filter(s=>s.accountId);
   for(const selector of selectors){
     try{const response=await apiCall(()=>auth.accountInfo({query:selector}));if(response.error)continue;
       const p=normalizeDiscord(response.data?.data,expected)||normalizeDiscord(response.data?.user,expected)||normalizeDiscord(response.data,expected);
       if(p)return {profile:p,fresh:true};
     }catch{}
   }
   // If provider info isn't exposed, ask the existing OAuth integration for the authorized
   // access token, use it once against Discord's official current-user endpoint, discard it.
   for(const selector of selectors){
     try{const response=await apiCall(()=>auth.getAccessToken(selector));const token=response?.data?.accessToken||response?.accessToken;if(response.error||typeof token!=='string'||!token)continue;
       const result=await fetch('https://discord.com/api/v10/users/@me',{headers:{Authorization:'Bearer '+token},cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(12000)});
       if(!result.ok)continue;const p=normalizeDiscord(await result.json(),expected);if(p)return {profile:p,fresh:true};
     }catch{}
   }
   const u=session.data.user;
   // Cached identity is deliberately labelled; import it only after the user chooses it.
   if(u.name||validDiscordCDN(u.image))return {fresh:false,profile:{display:String(u.name||''),...(validDiscordCDN(u.image)?{avatar:validDiscordCDN(u.image)}:{})}};
   throw Error('Discord did not return the current profile. Reconnect through Cerberus.');
 }
 const discordImageCollections={avatar:'Icons',banner:'Banners',decoration:'Decorations'};
 async function stageDiscordAsset(kind,url,name){
   if(url===null)return null;
   const safe=validDiscordCDN(url);if(!safe)throw Error('Invalid Discord image');
   const old=[...db.media,...stagedImages.values()].find(m=>m.discordSource===safe&&isMediaImage(m)&&(wardPrivate||!db.privateCollections.includes(m.collection)));
   if(old)return old.id;
   const res=await fetch(safe,{cache:'no-store',credentials:'omit',signal:AbortSignal.timeout(15000)});
   if(!res.ok)throw Error('Image unavailable');
   const reported=Number(res.headers.get('content-length'));if(reported>33554432)throw Error('Image too large');
   const blob=await res.blob();if(blob.size>33554432||!/^image\/(png|jpeg|gif|webp|avif|apng)$/i.test(blob.type))throw Error('Unsupported Discord image');
   const hash=await mediaHash(blob),existing=hash&&[...db.media,...stagedImages.values()].find(m=>m.hash===hash&&isMediaImage(m)&&(wardPrivate||!db.privateCollections.includes(m.collection)));
   if(existing)return existing.id;
   const id=uid(),ref=registerMedia(id,blob,hash);
   stagedImages.set(id,{id,title:'Discord '+LABELS[kind]+' · '+name,collection:discordImageCollections[kind],note:'Imported from linked Discord account',url:'',discordSource:safe,...ref});return id;
 }
 function discardStaged(keep=new Set()){
   for(const [id,m] of stagedImages){if(keep.has(id))continue;stagedImages.delete(id);if(!db.media.some(x=>x.id===id)){URL.revokeObjectURL(m.data);mediaCache.delete(m.data)}}
 }
 function importDialog(message,extra=''){
   show('<div class="asm-discord-dialog"><h2>Import from Discord</h2><p id="asm-discord-progress" role="status">'+safeText(message)+'</p>'+extra+'<div class="asm-picker-footer">'+button('Close','close-picker')+'</div></div>');
 }
 let importing=false,cachedDiscord=null;
 async function applyDiscord(result){
   if(wardTab!=='Dress'){start();draft.name='Discord · '+today();render()}
   importDialog(result.fresh?'Downloading your current Discord images…':'Downloading your last saved Discord avatar…');
   const profile=result.profile,changed=[],failed=[],next={};
   if(profile.color){next.color=profile.color;changed.push('accent colour')}
   await Promise.all(ASSETS.map(async k=>{if(!Object.hasOwn(profile,k))return;
     try{next[k]=(await stageDiscordAsset(k,profile[k],profile.display||profile.username||'Profile'))||'';changed.push(LABELS[k].toLowerCase())}
     catch{failed.push(LABELS[k].toLowerCase())}
   }));
   if(!document.querySelector('#modal[open] #asm-discord-progress')){discardStaged(new Set(ASSETS.map(k=>draft[k])));return}
   close();
   sync();
   Object.assign(draft,next);
   notice=(result.fresh?'Discord appearance loaded: ':'Last sign-in appearance loaded: ')+changed.join(', ')+'.'+(failed.length?' Could not download '+failed.join(', ')+'.':'')+' Your shared profile identity was not changed. Review the appearance, then save.';
   render();
 }
 async function discordImport(){
   if(importing||saving)return;sync();importing=true;
   importDialog('Connecting to your linked Discord account…');
   try{
     const data=await linkedDiscord();
     if(!document.querySelector('#modal[open] #asm-discord-progress'))return;
     if(data.fresh)await applyDiscord(data);
     else{cachedDiscord=data;importDialog('Your previous sign-in is available, but Discord did not return a live profile. Reconnect for current information, or import the last sign-in avatar only.',button('Use last sign-in','cached-discord','','primary')+button('Reconnect','discord-reconnect'))}
   }catch(err){if(document.querySelector('#modal[open] #asm-discord-progress'))importDialog(err.message,button('Retry','discord-import','','primary')+button('Reconnect through Cerberus','discord-reconnect'))}
   finally{importing=false}
 }
 async function useCachedDiscord(){if(importing||!cachedDiscord)return;importing=true;try{await applyDiscord(cachedDiscord)}finally{cachedDiscord=null;importing=false}}
 function importButton(){return '<button type="button" class="asm-button asm-discord" data-asm="discord-import"><span class="asm-discord-mark" aria-hidden="true">↻</span> Import from Discord</button>'}

 function snapshot(){return JSON.stringify([draft.name,draft.color,draft.secondary,draft.private,...ASSETS.map(k=>draft[k]||''),])}
 function identitySnapshot(){return JSON.stringify([identityLimit,...ID_KEYS.map(k=>identityDraft?.[k]||'')])}
 function dirty(){return wardTab==='Dress'?baseline!==snapshot():wardTab==='Identity'&&baseline!==identitySnapshot()}
 function sync(){
   const identityForm=document.getElementById('asm-identity-form');if(identityForm){const fd=new FormData(identityForm);for(const k of ID_KEYS)if(fd.has(k))identityDraft[k]=String(fd.get(k));return}
   const f=document.getElementById('asm-editor');if(!f)return;
   const fd=new FormData(f);
   for(const k of ['name','color','secondary'])if(fd.has(k))draft[k]=String(fd.get(k));
   draft.private=f.elements.private.checked;
 }
 syncDraft=sync;
 function leave(){sync();return !dirty()||confirm('Discard unsaved changes?')}
 function start(o=null,duplicate=false){
   discardStaged();
   draft={...o,id:duplicate?'':o?.id||'',name:duplicate?(o.name||'Untitled')+' copy':o?.name||'',avatar:o?.avatar||'',banner:o?.banner||'',decoration:o?.decoration||'',color:color(o?.color,'#bd99b0'),secondary:color(o?.secondary,'#27262c'),private:!!o?.private};
   if(duplicate)draft.fav=false;
   wardTab='Dress';baseline=snapshot();notice='';render();window.scrollTo(0,0);
 }
 function identityFields(t){
   function entry(k,label,placeholder){
     const value=safeText(t[k]),limit=limits[k]||identityLimit;
     return `<label class="asm-inline-field"><span>${label}<span class="asm-count" data-asm-count="${k}">${String(t[k]||'').length}/${limit}</span></span>${k==='bio'? `<textarea name="bio" rows="4" placeholder="${placeholder}">${value}</textarea>`:`<input name="${k}" value="${value}" placeholder="${placeholder}" autocomplete="off">`}</label>`;
   }
   return `<div class="asm-profile-fields">${entry('display','Display name','Display name')}${entry('username','Username','username')}${entry('status','Custom status','Set a status…')}${entry('bio','About me','Write something about yourself…')}</div>`;
 }
 function preview(o,editable=false){
   const t=currentText(), a=imgFor(o.avatar),b=imgFor(o.banner),d=imgFor(o.decoration);
   const initial=Array.from(t.display||'H')[0].toUpperCase();
   return `<div class="asm-profile ${editable?'asm-profile-edit':''}" style="--look-a:${color(o.color,'#bd99b0')};--look-b:${color(o.secondary,'#27262c')}">
    <div class="asm-banner">${img(b,'Profile banner')}</div><div class="asm-profile-body">
    <div class="asm-profile-top"><div class="asm-avatar-wrap"><div class="asm-avatar">${a?img(a,'Profile picture'):safeText(initial)}</div>${d?`<div class="asm-decoration">${img(d)}</div>`:''}</div>
    <div class="asm-status-bubble" ${t.status?'':'hidden'}><span data-profile-status>${safeText(t.status)}</span></div></div>
    <div class="asm-profile-text"><strong data-profile-display>${safeText(t.display||'Haruki')}</strong><span data-profile-username>${safeText(t.username||'')}</span><div class="asm-about" ${t.bio?'':'hidden'}><p class="asm-bio-text" data-profile-bio>${safeText(t.bio)}</p></div></div>
    </div></div>`;
 }
 function assetRow(k){
   const item=imgFor(draft[k]);
   return `<div class="asm-asset-row">
      <div class="asm-asset-thumb" data-image-kind="${k}">${img(item)||'<span>—</span>'}</div>
      <div class="asm-asset-info"><strong>${LABELS[k]}</strong><small>${item?safeText(item.title||'Selected image'):draft[k]?'Unavailable or hidden':'Not selected'}</small></div>
      <div class="asm-asset-actions">${button('Choose','pick',k)}${button('Upload','upload',k)}${draft[k]?button('Clear','clear',k,'quiet'):''}</div>
    </div>`;
 }
 function colorField(k,label,fallback){let v=color(draft[k],fallback);return `<label class="asm-color-field"><input name="${k}" type="color" value="${v}"><span>${label}<code data-asm-color="${k}">${v.toUpperCase()}</code></span></label>`;}
 function lookCard(o){
   return `<article class="asm-look" data-look-search="${safeText([o.name,currentText(o).display,currentText(o).username].join(' ').toLowerCase())}" data-favourite="${!!o.fav}">
     <div class="asm-look-top"><div><strong>${safeText(o.name||'Untitled look')}</strong>${isPrivate(o)?'<span class="asm-private-label">Hidden look</span>':''}</div><button type="button" class="asm-button asm-heart" data-asm="fav" data-value="${safeText(o.id)}" aria-label="${o.fav?'Remove favourite':'Add favourite'}" aria-pressed="${!!o.fav}">${o.fav?'♥':'♡'}</button></div>
     <button type="button" class="asm-look-preview" data-asm="edit" data-value="${safeText(o.id)}" aria-label="Edit ${safeText(o.name||'look')}">${preview(o)}</button>
     <div class="asm-look-actions">${button('Edit look','edit',o.id,'primary')}${button('Duplicate','duplicate',o.id)}${button('Delete','delete',o.id,'quiet')}</div></article>`;
 }
 function collection(){
   const items=db.outfits.filter(visible).slice().sort((a,b)=>Number(!!b.fav)-Number(!!a.fav));
   return `<div class="asm-library"><div class="asm-library-tools">
      <label class="asm-search"><span aria-hidden="true">⌕</span><input id="asm-search" type="search" aria-label="Search looks" placeholder="Search looks" value="${safeText(search)}"></label>
      <button type="button" class="asm-button ${favOnly?'selected':''}" data-asm="filter" aria-pressed="${favOnly}">♥ Favourites</button>
      <label class="asm-check"><input id="asm-private" type="checkbox" ${wardPrivate?'checked':''}> Show hidden looks</label>
      <span class="asm-library-count" id="asm-library-count"></span></div>
      ${items.length?`<div class="asm-looks">${items.map(lookCard).join('')}</div><div class="asm-empty" id="asm-no-match" hidden>No matching looks.</div>`:`<div class="asm-empty"><h2>No looks yet</h2><p>Save an avatar, banner and colours as your first look.</p>${button('+ Create a look','new','','primary')}</div>`}
    </div>`;
 }
 function editor(){return `<form id="asm-editor" novalidate class="asm-editor"><div class="asm-preview-pane">
    <div class="asm-pane-heading"><h2>Live preview</h2></div>
    ${preview(draft,true)}
   </div><div class="asm-settings-pane">
    <section class="asm-panel"><h2>Look details</h2><label class="asm-field">Look name<input name="name" required maxlength="100" placeholder="Name this look" value="${safeText(draft.name)}"></label>
      <label class="asm-check"><input name="private" type="checkbox" ${draft.private?'checked':''}> Hide this look from the wardrobe</label></section>
    <section class="asm-panel"><h2>Profile theme</h2><div class="asm-colors">${colorField('color','Primary','#bd99b0')}${colorField('secondary','Secondary','#27262c')}</div><div class="asm-theme-sample"></div></section>
    <section class="asm-panel"><div class="asm-pane-heading"><h2>Images</h2><button type="button" class="asm-text-button" data-asm="eden">Open Eden ↗</button></div>
      ${ASSETS.map(assetRow).join('')}<input type="file" id="asm-decoration-file" accept="image/png,image/webp,image/gif" hidden>
      <p class="asm-note">Choose existing Eden images, or upload and crop a new image. GIFs remain animated when you keep the original.</p></section>
    <div class="asm-savebar"><span id="asm-draft-state" role="status">${dirty()?'Unsaved changes':draft.id?'Saved look':'New look'}</span><div>${button('Cancel','back','','quiet')}<button type="submit" class="asm-button primary" ${saving?'disabled':''}>${saving?'Saving…':draft.id?'Save changes':'Save look'}</button></div></div>
    <p id="asm-error" role="alert" class="asm-error"></p>
   </div></form>`}
 function identityEditor(){return `<form id="asm-identity-form" class="asm-identity-editor" novalidate>
   <section class="asm-panel"><h2>Shared profile</h2><p class="asm-note">Your name, username, status and bio are used across every look. They only change when you save here.</p>
   ${identityFields(identityDraft)}
   <div class="asm-identity"><div><strong>Bio limit</strong><small>Character count</small></div><div class="asm-segment"><button type="button" data-asm="limit" data-value="190" aria-pressed="${identityLimit===190}">190</button><button type="button" data-asm="limit" data-value="300" aria-pressed="${identityLimit===300}">300</button></div></div>
   </section><div class="asm-savebar"><span id="asm-identity-state" role="status">${dirty()?'Unsaved changes':'Saved identity'}</span><div>${button('Cancel','back','','quiet')}<button type="submit" class="asm-button primary" ${saving?'disabled':''}>Save identity</button></div></div><p id="asm-error" class="asm-error" role="alert"></p></form>`;}
 function openIdentity(){discardStaged();identityDraft=ownText(shared());identityLimit=bioLimit;wardTab='Identity';baseline=identitySnapshot();notice='';render();window.scrollTo(0,0)}
 async function storeIdentity(e){
   e.preventDefault();e.stopImmediatePropagation();if(saving)return;sync();
   const over=ID_KEYS.find(k=>String(identityDraft[k]||'').length>(limits[k]||identityLimit));
   if(over){error('Shorten the '+(over==='bio'?'bio':over)+' to its character limit.');e.target.elements[over].focus();return}
   saving=true;const submit=e.target.querySelector('[type=submit]');submit.disabled=true;submit.textContent='Saving…';
   const old=db.wardIdentity,oldLimit=bioLimit;
   try{db.wardIdentity=ownText(identityDraft);bioLimit=identityLimit;try{localStorage.setItem('elysium.bioLimit',String(bioLimit))}catch{}if(!save())throw Error('Local vault unavailable');await writeQueue;baseline=identitySnapshot();notice='Identity updated across all looks.';scheduleCloud();saving=false;render()}
   catch(err){db.wardIdentity=old;bioLimit=oldLimit;try{localStorage.setItem('elysium.bioLimit',String(oldLimit))}catch{}error('Save failed: '+err.message);submit.disabled=false;submit.textContent='Retry save'}
   finally{saving=false}
 }
 wardrobe=function(){
   const edit=wardTab==='Dress',ident=wardTab==='Identity';
   return head('Asmodeus','Profile wardrobe')+`<div class="asm-studio">
    <header class="asm-mast"><div class="asm-wordmark">asmodeus<span>.</span></div><nav class="asm-nav" aria-label="Asmodeus views"><button type="button" data-asm="back" aria-current="${!edit&&!ident?'page':'false'}">Wardrobe</button><button type="button" data-asm="dress" aria-current="${edit?'page':'false'}">Dressing room</button><button type="button" data-asm="identity-page" aria-current="${ident?'page':'false'}">Identity</button></nav>
    ${edit||ident?'<span class="asm-top-spacer"></span>':button('+ New look','new','','primary')}</header>
    <div class="asm-title-row"><div><h1>${ident?'Profile identity':edit?'Dressing room':'Your wardrobe'}</h1><p>${ident?'Manage the shared text on every look.':edit?'Style your appearance, then save it as a look.':'Your saved profile looks, ready to revisit.'}</p></div><div class="asm-title-actions">${ident?'':importButton()}${edit?'':button('Cloud & storage','cloud','','quiet')}</div></div>
    ${notice?`<p class="asm-notice" role="status">${safeText(notice)}</p>`:''}
    <div class="asm-cloud-line"><span id="asm-cloud-status" role="status">${safeText(autoState||(pendingCloud()?'Cloud save pending':'Looks save locally and sync to cloud'))}</span><button type="button" class="asm-text-button" id="asm-cloud-retry" data-asm="cloud-retry" ${autoBusy||!pendingCloud()?'hidden':''}>Retry cloud save</button></div>
    ${ident?identityEditor():edit?editor():collection()}</div>`;
 };
 function counts(){
   const idf=document.getElementById('asm-identity-form');
   if(idf){sync();for(const k of ID_KEYS){const n=String(identityDraft[k]||'').length,l=limits[k]||identityLimit,el=idf.querySelector('[data-asm-count="'+k+'"]');el.textContent=n+'/'+l;el.classList.toggle('over',n>l);idf.elements[k].setAttribute('aria-invalid',String(n>l))}idf.querySelector('#asm-identity-state').textContent=dirty()?'Unsaved changes':'Saved identity';return}
   const f=document.getElementById('asm-editor');if(!f)return;sync();
   f.querySelector('#asm-draft-state').textContent=dirty()?'Unsaved changes':draft.id?'Saved look':'New look';
   const p=f.querySelector('.asm-profile');
   p.style.setProperty('--look-a',color(draft.color,'#bd99b0'));p.style.setProperty('--look-b',color(draft.secondary,'#27262c'));
   f.querySelector('.asm-theme-sample').style.background='linear-gradient(115deg,'+color(draft.color,'#bd99b0')+','+color(draft.secondary,'#27262c')+')';
   for(const k of ['color','secondary'])f.querySelector('[data-asm-color="'+k+'"]').textContent=draft[k].toUpperCase();

 }
 function filterLooks(){
   let n=0;const items=document.querySelectorAll('.asm-look');
   for(const el of items){el.hidden=!!((favOnly&&el.dataset.favourite!=='true')||!el.dataset.lookSearch.includes(search.trim().toLowerCase()));if(!el.hidden)n++}
   const count=document.getElementById('asm-library-count');if(count)count.textContent=n+' '+(n===1?'look':'looks');
   const no=document.getElementById('asm-no-match');if(no)no.hidden=n!==0;
 }
 const oldRender=render;
 render=function(){oldRender();if(page!=='Asmodeus')return;const wrap=document.querySelector('.realm-asmod .v6wrap');if(wrap){wrap.querySelector('.ateliermast')?.remove();wrap.querySelector('.atelierintro')?.remove()}counts();filterLooks()};
 function pickerList(){
   let rows=[...imageAssets(),...stagedImages.values()].filter(m=>(!pickerGroup||m.collection===pickerGroup)&&(!pickerQuery||[m.title,m.collection].join(' ').toLowerCase().includes(pickerQuery.toLowerCase())));
   rows.sort((a,b)=>Number(b.id===draft[pickerKind])-Number(a.id===draft[pickerKind]));
   const size=60,max=Math.max(0,Math.ceil(rows.length/size)-1);pickerPage=Math.min(max,pickerPage);
   const el=document.getElementById('asm-picker-grid');if(!el)return;
   el.innerHTML=rows.slice(pickerPage*size,(pickerPage+1)*size).map(m=>`<button type="button" class="asm-pick-tile ${m.id===draft[pickerKind]?'chosen':''}" data-asm="select-image" data-value="${safeText(m.id)}" aria-pressed="${m.id===draft[pickerKind]}">${img(m,m.title)}<span>${safeText(m.title||'Image')}</span></button>`).join('')||'<p class="asm-note">No matching images. Try another collection or upload an image.</p>';
   el.scrollTop=0;
   document.getElementById('asm-picker-pages').innerHTML=`<span>${rows.length} images · Page ${pickerPage+1} of ${max+1}</span><button type="button" class="asm-button" data-asm="picker-page" data-value="-1" ${pickerPage===0?'disabled':''}>Previous</button><button type="button" class="asm-button" data-asm="picker-page" data-value="1" ${pickerPage>=max?'disabled':''}>Next</button>`;
 }
 function openPicker(k){
   sync();pickerKind=k;pickerQuery='';pickerPage=0;
   const preferred={avatar:'Icons',banner:'Banners',decoration:'Decorations'}[k], groups=[...new Set([...imageAssets(),...stagedImages.values()].map(m=>m.collection))].sort();
   pickerGroup=groups.includes(preferred)?preferred:'';
   show(`<div class="asm-picker"><h2>Choose ${LABELS[k].toLowerCase()}</h2><label class="asm-search"><input id="asm-picker-search" type="search" placeholder="Search Eden" aria-label="Search Eden images"></label>
    <div class="asm-picker-groups"><button type="button" data-asm="group" data-value="" aria-pressed="${!pickerGroup}">All images</button>${groups.map(g=>`<button type="button" data-asm="group" data-value="${safeText(g)}" aria-pressed="${pickerGroup===g}">${safeText(g)}</button>`).join('')}</div>
    <label class="asm-check"><input id="asm-picker-private" type="checkbox" ${wardPrivate?'checked':''}> Show hidden images</label>
    <div id="asm-picker-grid" class="asm-picker-grid" data-image-kind="${k}"></div><div id="asm-picker-pages" class="asm-picker-pages"></div><div class="asm-picker-footer">${button('Upload new image','upload',k,'primary')}${button('Cancel','close-picker')}</div></div>`);
   pickerList();
 }
 const AUTO_KEY='elysium.asmodeus.cloudPending';let autoBusy=false,autoState='',autoTimer=0,loadedCloudRevision=null;
 function pendingCloud(){try{return JSON.parse(localStorage.getItem(AUTO_KEY)||'null')}catch{return null}}
 function setPending(p){try{if(p)localStorage.setItem(AUTO_KEY,JSON.stringify(p));else localStorage.removeItem(AUTO_KEY)}catch{}}
 function cloudStatus(t){autoState=t;const el=document.getElementById('asm-cloud-status');if(el)el.textContent=t;const retry=document.getElementById('asm-cloud-retry');if(retry)retry.hidden=autoBusy||!pendingCloud()}
 function currentRevision(){return Number(localStorage.getItem('elysium.cloudRevision')||0)}
 function scheduleCloud(){if(typeof localStorage.getItem!=='function')return;const old=pendingCloud();setPending({stamp:Date.now()+Math.random(),revision:old?.revision??loadedCloudRevision??currentRevision()});cloudStatus('Saved locally · cloud pending');clearTimeout(autoTimer);autoTimer=setTimeout(runAutoCloud,350)}
 async function runAutoCloud(){
   const marker=pendingCloud();if(!marker||autoBusy||typeof backupCloud15!=='function')return;
   if(!navigator.onLine){cloudStatus('Saved locally · offline, cloud pending');return}
   if(cloudBusy15){clearTimeout(autoTimer);autoTimer=setTimeout(runAutoCloud,2000);return}
   if(currentRevision()!==marker.revision){cloudStatus('Saved locally · cloud changed; review Cloud & storage before retrying');return}
   autoBusy=true;cloudStatus('Syncing saved looks…');
   let result;
   try{result=await backupCloud15({disabled:false,textContent:''},{quiet:true,expectedRevision:marker.revision,onProgress:t=>cloudStatus(t)})}catch(e){result={ok:false,error:e.message}}
   autoBusy=false;
   if(result?.ok){loadedCloudRevision=result.revision;const latest=pendingCloud();if(latest?.stamp===marker.stamp){setPending(null);cloudStatus('Saved to cloud')}else if(latest){setPending({...latest,revision:result.revision});cloudStatus('Newer changes pending');clearTimeout(autoTimer);autoTimer=setTimeout(runAutoCloud,350)}}
   else cloudStatus('Saved locally · '+(result?.error==='CERBERUS_REQUIRED'?'reconnect through Cerberus':result?.error||'cloud sync failed')+' · retry available');
 }
 window.addEventListener('asmodeus-cloud-manual',e=>{loadedCloudRevision=currentRevision();if(e.detail?.clean){setPending(null);cloudStatus('Saved to cloud')}});
 window.addEventListener('online',()=>void runAutoCloud());
 window.addEventListener('asmodeus-ready',()=>{loadedCloudRevision=currentRevision();if(pendingCloud()){cloudStatus('Saved locally · cloud pending');void runAutoCloud()}},{once:true});
 function error(message){const el=document.getElementById('asm-error');if(el)el.textContent=message}
 async function storeLook(e){
   e.preventDefault();e.stopImmediatePropagation();if(saving)return;sync();
   if(!draft.name.trim()){error('Give this look a name before saving.');e.target.elements.name.focus();return}
   saving=true;const submit=e.target.querySelector('[type=submit]');submit.disabled=true;submit.textContent='Saving…';
   const oldOutfits=db.outfits,oldMedia=db.media,oldCollections=db.collections;
   const selectedStaged=ASSETS.map(k=>stagedImages.get(draft[k])).filter(Boolean);
   db.media=[...db.media,...selectedStaged.filter(m=>!db.media.some(x=>x.id===m.id))];db.collections=[...new Set([...db.collections,...selectedStaged.map(m=>m.collection)])];
   const out={...draft,id:draft.id||uid(),name:draft.name.trim(),identityMode:'shared'};
   const i=oldOutfits.findIndex(o=>o.id===out.id);db.outfits=i<0?[...oldOutfits,out]:oldOutfits.map((o,j)=>j===i?out:o);
   try{if(!save())throw Error('Local vault unavailable');await writeQueue;draft=out;baseline=snapshot();discardStaged();wardTab='Wardrobe';notice='Look saved.';scheduleCloud();render();window.scrollTo(0,0)}
   catch(err){db.outfits=oldOutfits;db.media=oldMedia;db.collections=oldCollections;error('Save failed: '+err.message+'. Your draft is still here.');submit.disabled=false;submit.textContent='Retry save'}
   finally{saving=false}
 }
 window.addEventListener('submit',e=>{if(e.target.id==='asm-editor')void storeLook(e);else if(e.target.id==='asm-identity-form')void storeIdentity(e)},true);
 window.addEventListener('input',e=>{
   if(page!=='Asmodeus')return;
   if(e.target.closest('#asm-editor,#asm-identity-form'))counts();
   else if(e.target.id==='asm-search'){search=e.target.value;filterLooks()}
   else if(e.target.id==='asm-picker-search'){pickerQuery=e.target.value;pickerPage=0;pickerList()}
 },true);
 window.addEventListener('change',async e=>{
   if(page!=='Asmodeus')return;
   if(e.target.id==='asm-private'){wardPrivate=e.target.checked;render()}
   else if(e.target.id==='asm-picker-private'){wardPrivate=e.target.checked;openPicker(pickerKind)}
   else if(e.target.id==='asm-decoration-file'){
     const f=e.target.files[0];if(!f)return;if(f.size>33554432||!/^image\/(png|webp|gif)$/.test(f.type)){alert('Choose a PNG, WebP or GIF up to 32 MB.');return}
     sync();try{const id=uid(),ref=registerMedia(id,f,await mediaHash(f));if(!db.collections.includes('Decorations'))db.collections.push('Decorations');db.media.push({id,title:f.name,collection:'Decorations',note:'',url:'',...ref});draft.decoration=id;save();await writeQueue;render()}catch(err){alert('Upload failed: '+err.message)}
   }
 },true);
 window.addEventListener('click',e=>{
   if(page!=='Asmodeus')return;const b=e.target.closest('button');if(!b)return;
   if(b.matches('.realm-exit')&&wardTab!=='Wardrobe'){if(saving||!leave()){e.preventDefault();e.stopImmediatePropagation()}else{baseline=wardTab==='Identity'?identitySnapshot():snapshot()}return}
   const action=b.dataset.asm;if(!action)return;e.preventDefault();e.stopImmediatePropagation();if(saving)return;
   const v=b.dataset.value||'',o=db.outfits.find(x=>x.id===v&&visible(x));sync();
   switch(action){
    case 'new':if(leave())start();break;
    case 'dress':if(wardTab!=='Dress'&&leave())start();break;
    case 'identity-page':if(wardTab!=='Identity'&&leave())openIdentity();break;
    case 'back':if(wardTab!=='Wardrobe'&&leave()){discardStaged();wardTab='Wardrobe';notice='';render();window.scrollTo(0,0)}break;
    case 'edit':if(o&&leave())start(o);break;
    case 'duplicate':if(o&&leave())start(o,true);break;
    case 'fav':if(o){o.fav=!o.fav;if(save())writeQueue.then(scheduleCloud,()=>{});render()}break;
    case 'delete':if(o&&confirm('Delete this saved look? Its Eden images will remain.')){db.outfits=db.outfits.filter(x=>x.id!==o.id);if(save())writeQueue.then(scheduleCloud,()=>{});notice='Look deleted.';render()}break;
    case 'filter':favOnly=!favOnly;render();break;
    case 'limit':if(wardTab==='Identity'){identityLimit=Number(v);render()}break;
    case 'pick':openPicker(v);break;
    case 'group':pickerGroup=v;pickerPage=0;document.querySelectorAll('[data-asm="group"]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.value===v)));pickerList();break;
    case 'picker-page':pickerPage+=Number(v);pickerList();break;
    case 'select-image':if(imgFor(v)){draft[pickerKind]=v;close();render()}break;
    case 'clear':draft[v]='';render();break;
    case 'close-picker':close();break;
    case 'upload':if(v==='decoration'){close();document.getElementById('asm-decoration-file')?.click()}else uploadProfile(v);break;
    case 'eden':if(dirty()){error('Save or cancel your changes before leaving for Eden.')}else go('Eden');break;
    case 'cloud':sysPanel('sync');break;
    case 'cloud-retry':void runAutoCloud();break;
    case 'discord-import':void discordImport();break;
    case 'cached-discord':void useCachedDiscord();break;
    case 'discord-reconnect':if(leave()){baseline=wardTab==='Identity'?identitySnapshot():snapshot();location.assign(new URL('cerberus/?return=asmodeus',document.baseURI))}break;
   }
 },true);
 window.addEventListener('beforeunload',e=>{if(page==='Asmodeus'&&dirty()){e.preventDefault();e.returnValue=''}});
 // On returning from Cerberus, resume the requested import after the shared vault loads.
 window.addEventListener('asmodeus-ready',()=>{if(new URLSearchParams(location.search).get('import')==='discord'){history.replaceState(null,'',location.pathname);void discordImport()}},{once:true});
 window.asmStudioReady=true;
})();

