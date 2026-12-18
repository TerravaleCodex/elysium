/* Asmodeus studio — presentation and editing; the shared vault remains authoritative. */
{
 const ID_KEYS=['display','username','status','bio'], ASSETS=['avatar','banner','decoration'];
 const LABELS={avatar:'Profile picture',banner:'Banner',decoration:'Decoration'};
 const limits={display:32,username:32,status:128};
 let baseline='', ownIdentity=false, favOnly=false, search='', pickerKind='', pickerGroup='', pickerQuery='', pickerPage=0, saving=false, notice='';
 const shared=()=>ensureIdentity();
 const ownText=o=>Object.fromEntries(ID_KEYS.map(k=>[k,String(o?.[k]??shared()[k]??'')]));
 const currentText=o=>o?.identityMode==='look'?ownText(o):ownText(shared());
 const imgFor=id=>db.media.find(m=>m.id===id&&isMediaImage(m)&&(wardPrivate||!db.privateCollections.includes(m.collection)));
 const isPrivate=o=>!!o.private||ASSETS.some(k=>db.privateCollections.includes(db.media.find(m=>m.id===o[k])?.collection));
 const visible=o=>wardPrivate||!isPrivate(o);
 const color=(v,f)=>profileColor(v,f);
 const safeText=s=>esc(String(s??''));
 const button=(label,action,value='',cls='')=>`<button type="button" class="asm-button ${cls}" data-asm="${action}" data-value="${safeText(value)}">${label}</button>`;
 const img=(m,alt='')=>m?`<img src="${safeText(m.data)}" alt="${safeText(alt)}" loading="lazy" decoding="async">`:'';
 function snapshot(){return JSON.stringify([draft.name,draft.color,draft.secondary,draft.private,...ASSETS.map(k=>draft[k]||''),ownIdentity,...ID_KEYS.map(k=>draft[k]||'')])}
 function dirty(){return wardTab==='Dress'&&baseline!==snapshot()}
 function sync(){
   const f=document.getElementById('asm-editor');if(!f)return;
   const fd=new FormData(f);
   for(const k of ['name','color','secondary',...ID_KEYS])if(fd.has(k))draft[k]=String(fd.get(k));
   draft.private=f.elements.private.checked;
 }
 syncDraft=sync;
 function leave(){sync();return !dirty()||confirm('Discard unsaved changes to this look?')}
 function start(o=null,duplicate=false){
   const text=currentText(o);
   draft={...o,id:duplicate?'':o?.id||'',name:duplicate?(o.name||'Untitled')+' copy':o?.name||'',avatar:o?.avatar||'',banner:o?.banner||'',decoration:o?.decoration||'',color:color(o?.color,'#bd99b0'),secondary:color(o?.secondary,'#27262c'),private:!!o?.private,...text};
   if(duplicate)draft.fav=false;
   ownIdentity=o?.identityMode==='look';wardTab='Dress';baseline=snapshot();notice='';render();window.scrollTo(0,0);
 }
 function preview(o,editable=false){
   const t=editable?o:currentText(o), a=imgFor(o.avatar),b=imgFor(o.banner),d=imgFor(o.decoration);
   const initial=Array.from(t.display||'H')[0].toUpperCase();
   function entry(k,label,placeholder){
     const value=safeText(t[k]),limit=limits[k]||bioLimit;
     return `<label class="asm-inline-field"><span>${label}<span class="asm-count" data-asm-count="${k}">${String(t[k]||'').length}/${limit}</span></span>${k==='bio'? `<textarea name="bio" rows="4" placeholder="${placeholder}">${value}</textarea>`:`<input name="${k}" value="${value}" placeholder="${placeholder}" autocomplete="off" ${k==='display'?'class="asm-display"':''}>`}</label>`;
   }
   return `<div class="asm-profile ${editable?'asm-profile-edit':''}" style="--look-a:${color(o.color,'#bd99b0')};--look-b:${color(o.secondary,'#27262c')}">
    <div class="asm-banner">${img(b,'Profile banner')}</div><div class="asm-profile-body">
    <div class="asm-avatar-wrap"><div class="asm-avatar">${a?img(a,'Profile picture'):safeText(initial)}</div>${d?`<div class="asm-decoration">${img(d)}</div>`:''}</div>
    ${editable?`<div class="asm-profile-fields">${entry('display','Display name','Display name')}${entry('username','Username','username')}${entry('status','Status','Set a status…')}${entry('bio','About me','Write something about yourself…')}</div>`:
     `<div class="asm-profile-text"><strong>${safeText(t.display||'Haruki')}</strong><span>${safeText(t.username||'')}</span>${t.status?`<p class="asm-status-text">${safeText(t.status)}</p>`:''}${t.bio?`<p class="asm-bio-text">${safeText(t.bio)}</p>`:''}</div>`}
    </div></div>`;
 }
 function assetRow(k){
   const item=imgFor(draft[k]);
   return `<div class="asm-asset-row">
      <div class="asm-asset-thumb ${k}">${img(item)||'<span>—</span>'}</div>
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
      ${items.length?`<div class="asm-looks">${items.map(lookCard).join('')}</div><div class="asm-empty" id="asm-no-match" hidden>No matching looks.</div>`:`<div class="asm-empty"><h2>No looks yet</h2><p>Save an avatar, banner, colours and identity as your first look.</p>${button('+ Create a look','new','','primary')}</div>`}
    </div>`;
 }
 function editor(){return `<form id="asm-editor" novalidate class="asm-editor"><div class="asm-preview-pane">
    <div class="asm-pane-heading"><h2>Live preview</h2><span>EDIT TEXT HERE</span></div>
    ${preview(draft,true)}
    <div class="asm-identity"><div><strong>Identity</strong><small id="asm-identity-description">${ownIdentity?'Text saved only with this look.':'Text shared between looks using shared identity.'}</small></div>
      <div class="asm-segment"><button type="button" data-asm="identity" data-value="shared" aria-pressed="${!ownIdentity}">Shared</button><button type="button" data-asm="identity" data-value="look" aria-pressed="${ownIdentity}">Per look</button></div></div>
    <div class="asm-identity"><div><strong>Bio limit</strong><small>Character count</small></div><div class="asm-segment"><button type="button" data-asm="limit" data-value="190" aria-pressed="${bioLimit===190}">190</button><button type="button" data-asm="limit" data-value="300" aria-pressed="${bioLimit===300}">300</button></div></div>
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
 wardrobe=function(){
   const edit=wardTab==='Dress';
   return head('Asmodeus','Profile wardrobe')+`<div class="asm-studio">
    <header class="asm-mast"><div class="asm-wordmark">asmodeus<span>.</span></div><nav class="asm-nav" aria-label="Asmodeus views"><button type="button" data-asm="back" aria-current="${!edit?'page':'false'}">Wardrobe</button><button type="button" data-asm="dress" aria-current="${edit?'page':'false'}">Dressing room</button></nav>
    ${edit?'<span class="asm-top-spacer"></span>':button('+ New look','new','','primary')}</header>
    <div class="asm-title-row"><div><h1>${edit?'Dressing room':'Your wardrobe'}</h1><p>${edit?'Build a profile, then save it as a look.':'Your saved profile looks, ready to revisit.'}</p></div>${edit?'':button('Cloud & storage','cloud','','quiet')}</div>
    ${notice?`<p class="asm-notice" role="status">${safeText(notice)}</p>`:''}
    ${edit?editor():collection()}</div>`;
 };
 function counts(){
   const f=document.getElementById('asm-editor');if(!f)return;
   sync();
   for(const k of ID_KEYS){const n=String(draft[k]||'').length,l=limits[k]||bioLimit,el=f.querySelector('[data-asm-count="'+k+'"]');el.textContent=n+'/'+l;el.classList.toggle('over',n>l);f.elements[k].setAttribute('aria-invalid',String(n>l))}
   f.querySelector('#asm-draft-state').textContent=dirty()?'Unsaved changes':draft.id?'Saved look':'New look';
   const p=f.querySelector('.asm-profile');
   p.style.setProperty('--look-a',color(draft.color,'#bd99b0'));p.style.setProperty('--look-b',color(draft.secondary,'#27262c'));
   f.querySelector('.asm-theme-sample').style.background='linear-gradient(115deg,'+color(draft.color,'#bd99b0')+','+color(draft.secondary,'#27262c')+')';
   for(const k of ['color','secondary'])f.querySelector('[data-asm-color="'+k+'"]').textContent=draft[k].toUpperCase();
   if(!imgFor(draft.avatar))p.querySelector('.asm-avatar').textContent=Array.from(draft.display||'H')[0].toUpperCase();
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
   let rows=imageAssets().filter(m=>(!pickerGroup||m.collection===pickerGroup)&&(!pickerQuery||[m.title,m.collection].join(' ').toLowerCase().includes(pickerQuery.toLowerCase())));
   rows.sort((a,b)=>Number(b.id===draft[pickerKind])-Number(a.id===draft[pickerKind]));
   const size=60,max=Math.max(0,Math.ceil(rows.length/size)-1);pickerPage=Math.min(max,pickerPage);
   const el=document.getElementById('asm-picker-grid');if(!el)return;
   el.innerHTML=rows.slice(pickerPage*size,(pickerPage+1)*size).map(m=>`<button type="button" class="asm-pick-tile ${m.id===draft[pickerKind]?'chosen':''}" data-asm="select-image" data-value="${safeText(m.id)}" aria-pressed="${m.id===draft[pickerKind]}">${img(m,m.title)}<span>${safeText(m.title||'Image')}</span></button>`).join('')||'<p class="asm-note">No matching images. Try another collection or upload an image.</p>';
   document.getElementById('asm-picker-pages').innerHTML=`<span>${rows.length} images · Page ${pickerPage+1} of ${max+1}</span><button type="button" class="asm-button" data-asm="picker-page" data-value="-1" ${pickerPage===0?'disabled':''}>Previous</button><button type="button" class="asm-button" data-asm="picker-page" data-value="1" ${pickerPage>=max?'disabled':''}>Next</button>`;
 }
 function openPicker(k){
   sync();pickerKind=k;pickerQuery='';pickerPage=0;
   const preferred={avatar:'Icons',banner:'Banners',decoration:'Decorations'}[k], groups=[...new Set(imageAssets().map(m=>m.collection))].sort();
   pickerGroup=groups.includes(preferred)?preferred:'';
   show(`<div class="asm-picker"><h2>Choose ${LABELS[k].toLowerCase()}</h2><label class="asm-search"><input id="asm-picker-search" type="search" placeholder="Search Eden" aria-label="Search Eden images"></label>
    <div class="asm-picker-groups"><button type="button" data-asm="group" data-value="" aria-pressed="${!pickerGroup}">All images</button>${groups.map(g=>`<button type="button" data-asm="group" data-value="${safeText(g)}" aria-pressed="${pickerGroup===g}">${safeText(g)}</button>`).join('')}</div>
    <label class="asm-check"><input id="asm-picker-private" type="checkbox" ${wardPrivate?'checked':''}> Show hidden images</label>
    <div id="asm-picker-grid" class="asm-picker-grid ${k}"></div><div id="asm-picker-pages" class="asm-picker-pages"></div><div class="asm-picker-footer">${button('Upload new image','upload',k,'primary')}${button('Cancel','close-picker')}</div></div>`);
   pickerList();
 }
 function error(message){const el=document.getElementById('asm-error');if(el)el.textContent=message}
 async function storeLook(e){
   e.preventDefault();e.stopImmediatePropagation();if(saving)return;sync();
   if(!draft.name.trim()){error('Give this look a name before saving.');e.target.elements.name.focus();return}
   const over=ID_KEYS.find(k=>String(draft[k]||'').length>(limits[k]||bioLimit));if(over){error('Shorten the '+(over==='bio'?'bio':over)+' to its character limit.');e.target.elements[over].focus();return}
   saving=true;const submit=e.target.querySelector('[type=submit]');submit.disabled=true;submit.textContent='Saving…';
   const oldOutfits=db.outfits,oldIdentity=db.wardIdentity;
   const out={...draft,id:draft.id||uid(),name:draft.name.trim(),identityMode:ownIdentity?'look':'shared'};
   // Keep legacy text data intact and save shared identity only on an explicit save.
   if(!ownIdentity)db.wardIdentity=ownText(draft);
   const i=oldOutfits.findIndex(o=>o.id===out.id);db.outfits=i<0?[...oldOutfits,out]:oldOutfits.map((o,j)=>j===i?out:o);
   try{if(!save())throw Error('Local vault unavailable');await writeQueue;draft=out;baseline=snapshot();wardTab='Wardrobe';notice='Look saved on this device.';render();window.scrollTo(0,0)}
   catch(err){db.outfits=oldOutfits;db.wardIdentity=oldIdentity;error('Save failed: '+err.message+'. Your draft is still here.');submit.disabled=false;submit.textContent='Retry save'}
   finally{saving=false}
 }
 window.addEventListener('submit',e=>{if(e.target.id==='asm-editor')void storeLook(e)},true);
 window.addEventListener('input',e=>{
   if(page!=='Asmodeus')return;
   if(e.target.closest('#asm-editor'))counts();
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
   if(b.matches('.realm-exit')&&wardTab==='Dress'){if(saving||!leave()){e.preventDefault();e.stopImmediatePropagation()}else{baseline=snapshot()}return}
   const action=b.dataset.asm;if(!action)return;e.preventDefault();e.stopImmediatePropagation();if(saving)return;
   const v=b.dataset.value||'',o=db.outfits.find(x=>x.id===v&&visible(x));sync();
   switch(action){
    case 'new':if(leave())start();break;
    case 'dress':if(wardTab!=='Dress')start();break;
    case 'back':if(wardTab==='Dress'&&leave()){wardTab='Wardrobe';notice='';render();window.scrollTo(0,0)}break;
    case 'edit':if(o&&leave())start(o);break;
    case 'duplicate':if(o&&leave())start(o,true);break;
    case 'fav':if(o){o.fav=!o.fav;save();render()}break;
    case 'delete':if(o&&confirm('Delete this saved look? Its Eden images will remain.')){db.outfits=db.outfits.filter(x=>x.id!==o.id);save();notice='Look deleted.';render()}break;
    case 'filter':favOnly=!favOnly;render();break;
    case 'identity':if(ownIdentity!==(v==='look')){ownIdentity=v==='look';if(!ownIdentity)Object.assign(draft,ownText(shared()));render()}break;
    case 'limit':bioLimit=Number(v);try{localStorage.setItem('elysium.bioLimit',v)}catch{}render();break;
    case 'pick':openPicker(v);break;
    case 'group':pickerGroup=v;pickerPage=0;document.querySelectorAll('[data-asm="group"]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.value===v)));pickerList();break;
    case 'picker-page':pickerPage+=Number(v);pickerList();break;
    case 'select-image':if(imgFor(v)){draft[pickerKind]=v;close();render()}break;
    case 'clear':draft[v]='';render();break;
    case 'close-picker':close();break;
    case 'upload':if(v==='decoration'){close();document.getElementById('asm-decoration-file')?.click()}else uploadProfile(v);break;
    case 'eden':if(dirty()){error('Save or cancel your changes before leaving for Eden.')}else go('Eden');break;
    case 'cloud':sysPanel('sync');break;
   }
 },true);
 window.addEventListener('beforeunload',e=>{if(page==='Asmodeus'&&dirty()){e.preventDefault();e.returnValue=''}});
}
