import {landscape} from './landscape.js?v=1543';
import {connect,$,esc,uid,day} from '../realm.js?v=1542';
import {ownerToken} from '../sleep-schedule.js?v=1535';
$('#art').innerHTML=landscape();
const tones=['Juniper','Oxblood','Dusk','Indigo','Tobacco','Slate'];
const tone=n=>tones.includes(n.tone)?n.tone:tones[[...n.id].reduce((a,b)=>a+b.charCodeAt(0),0)%tones.length];
const count=(n,label)=>n+' '+label+(n===1?'':'s');
const stamp=n=>new Date(n.updated).toLocaleDateString('en-GB',{day:'numeric',month:'short'});
const api='https://elysium-api.hu-cz-yeovil.workers.dev/mnemosyne/';
async function call(path,body,name){
 const headers={Authorization:'Bearer '+await ownerToken()};
 if(name)headers['X-File-Name']=encodeURIComponent(name);
 const r=await fetch(api+path,{method:body?'POST':'GET',headers,body,redirect:'error',cache:'no-store',credentials:'omit'});
 if(!r.ok)throw Error((await r.json()).error||([401,403].includes(r.status)?'Reconnect Cerberus':'Cloud unavailable'));
 return r;
}
const transport=async(op,v)=>(await call('state',op==='realm_save'?JSON.stringify(v):undefined)).json();
let s,save,tab='Notes',book='all',query='',deck=[],current=null,files=[];
const find=id=>s.notes.find(n=>n.id===id);
const key=t=>t.trim().toLowerCase();
const titled=t=>s.notes.find(n=>key(n.title)===key(t));
const wiki=/\[\[([^\]\n]+)\]\]/g;
const excerpt=n=>n.body.trim().slice(0,240);
const books=()=>[{id:'',title:'Inbox'},...s.books];
const bookName=id=>books().find(b=>b.id===id)?.title||'Inbox';
const filtered=()=>s.notes.filter(n=>book==='all'||(book==='pins'?n.pin:n.book===book));
const cards=()=>filtered().flatMap(n=>n.cards.map(c=>({n,c})));
const due=()=>cards().filter(({c})=>!c.due||c.due<=day());
const titles=()=>books().map(b=>`<option value="${esc(b.id)}">${esc(b.title)}</option>`).join('');
function download(blob,name){
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
function nav(){
 $('nav').innerHTML=['Notes','Study','Files'].map(t=>`<button data-tab="${t}" aria-pressed="${tab===t}">${t}</button>`).join('');
}
function render(){
 nav();current=null;
 $('#summary').textContent=[count(s.books.length,'notebook'),count(s.notes.length,'note'),count(s.notes.reduce((a,n)=>a+n.cards.length,0),'card')].join('  ·  ');
 if(tab==='Files'){fileView();return}
 $('#body').innerHTML=`<aside><div class="line"><h2>Notebooks</h2><button data-book-add aria-label="New notebook">＋</button></div><div class="shelves">${[{id:'all',title:'All notes'},{id:'pins',title:'Pinned'},...books()].map(b=>`<button data-book="${esc(b.id)}" aria-pressed="${book===b.id}">${esc(b.title)} <small>${s.notes.filter(n=>b.id==='all'||(b.id==='pins'?n.pin:n.book===b.id)).length}</small></button>`).join('')}</div>
 ${s.books.some(b=>b.id===book)?'<button data-manage>Manage notebook</button>':''}</aside><section id="desk"></section>`;
 if(tab==='Study'){deck=due();study();return}
 $('#desk').innerHTML=`<div class="line"><input id="search" type="search" aria-label="Search notes" placeholder="Search notes, tags and cards" value="${esc(query)}"><button class="primary" data-new>＋ Note</button></div><div id="wall"></div>`;
 $('#search').oninput=e=>{query=e.target.value;wall()};wall();
}
function wall(){
 const list=filtered().filter(n=>key([n.title,n.body,n.tags,bookName(n.book),...n.cards.flatMap(c=>[c.front,c.back])].join(' ')).includes(key(query))).sort((a,b)=>Number(b.pin)-Number(a.pin)||b.updated-a.updated);
 $('#wall').innerHTML=list.map(n=>`<button class="paper" data-tone="${tone(n)}" data-open="${esc(n.id)}"><span class="ribbon" aria-label="${n.pin?'Pinned':''}">${n.pin?'★':''}</span><small>${esc(bookName(n.book))}</small><h3>${esc(n.title)}</h3><p>${esc(excerpt(n))}</p><small class="imprint">${stamp(n)} ${esc(n.tags)} ${n.cards.length?' · '+count(n.cards.length,'card'):''} ${n.files.length?' · '+count(n.files.length,'file'):''}</small></button>`).join('')||`<div class="empty"><div class="volumes" aria-hidden="true"><i></i><i></i><i></i></div><h2>${query?'No matching notes':'A blank page'}</h2><p>${query?'Try another search.':'Start a note, link it with [[another note]], or add a question to practise later.'}</p><button data-new>Create note</button></div>`;
}
function notebook(edit){
 const d=$('#ask'),b=edit?s.books.find(b=>b.id===book):null;
 d.innerHTML=`<button data-close>Close</button><h2>${edit?'Manage':'New'} notebook</h2><form><input name="title" aria-label="Notebook name" required value="${esc(b?.title)}" placeholder="Notebook name" autofocus><button class="primary">Save notebook</button></form>${edit?'<button data-drop>Remove notebook</button>':''}`;
 d.querySelector('form').onsubmit=e=>{
  e.preventDefault();const title=e.target.elements.title.value.trim();
  if(!title||[...books(),{title:'All notes'},{title:'Pinned'}].some(x=>x.id!==b?.id&&key(x.title)===key(title)))return alert('Choose a unique name.');
  if(b)b.title=title;else{book=uid();s.books.push({id:book,title})}
  d.close();save();render();
 };
 d.showModal();
}
function openNote(n){
 current=n;const d=$('#page');d.dataset.tone=tone(n);
 d.innerHTML=`<div class="line"><button data-close>← Library</button><button data-pin>${n.pin?'★ Pinned':'☆ Pin'}</button><button data-md>Export .md</button></div>
 <input aria-label="Title" id="title" value="${esc(n.title)}">
 <div class="line"><select aria-label="Notebook" id="folder">${titles()}</select><input id="tags" aria-label="Tags" value="${esc(n.tags)}" placeholder="#tags"></div>
 <div class="inks"><small>Cover</small>${tones.map(t=>`<button data-tone="${t}" aria-label="${t} cover" title="${t}" aria-pressed="${tone(n)===t}"></button>`).join('')}</div>
 <textarea id="text" aria-label="Note" placeholder="Write here. Use [[Title]] to link or create another note.">${esc(n.body)}</textarea>
 <div class="line"><small id="status" role="status"></small><button data-close class="primary">Done</button></div>
 <div id="links"></div>
 <div class="line"><h3>Flashcards</h3><button data-card>＋ Card</button></div><div id="cards"></div>
 <div class="line"><h3>Attachments</h3><button data-attach>Choose files</button></div><div id="attached"></div>
 <button data-remove class="danger">Delete note</button>`;
 $('#folder').value=n.book;
 $('#title').onchange=()=>{
  const title=$('#title').value.trim();
  if(!title||/[\[\]]/.test(title)||s.notes.some(y=>y!==n&&key(y.title)===key(title))){$('#title').value=n.title;alert('Use a unique title without brackets.');return}
  for(const y of s.notes)y.body=y.body.replace(wiki,(m,t)=>key(t)===key(n.title)?'[['+title+']]':m);
  n.title=title;$('#text').value=n.body;touch();links();
 };
 $('#folder').onchange=e=>{n.book=e.target.value;touch()};
 $('#tags').oninput=e=>{n.tags=e.target.value;touch()};
 $('#text').oninput=e=>{n.body=e.target.value;touch();links()};
 links();cardList();attached();
 if(!d.open)d.showModal();d.scrollTop=0;
}
function touch(){current.updated=Date.now();save();$('#status').textContent=$('#sync').textContent}
new MutationObserver(()=>{if($('#status'))$('#status').textContent=$('#sync').textContent}).observe($('#sync'),{childList:true,subtree:true,characterData:true});
function links(){
 const n=current,refs=x=>[...new Set([...x.body.matchAll(wiki)].map(m=>m[1].trim()).filter(Boolean))];
 const out=refs(n),back=s.notes.filter(y=>y!==n&&refs(y).some(t=>key(t)===key(n.title)));
 $('#links').innerHTML=(out.length?'<small>Links</small> '+out.map(t=>`<button data-link="${esc(t)}">${titled(t)?'':'＋ '}${esc(t)}</button>`).join(' '):'')+(back.length?'<div><small>Linked from</small> '+back.map(y=>`<button data-open="${esc(y.id)}">${esc(y.title)}</button>`).join(' ')+'</div>':'');
}
function newNote(title='',folder=book){
 let i=1;if(!title){title='Untitled';while(titled(title))title='Untitled '+(++i)}
 const n={id:uid(),title,body:'',book:s.books.some(b=>b.id===folder)?folder:'',tags:'',pin:book==='pins',files:[],cards:[],updated:Date.now()};
 s.notes.unshift(n);save();openNote(n);$('#title').select();
}
function cardList(){
 $('#cards').innerHTML=current.cards.map((c,i)=>`<article><strong>${esc(c.front)}</strong><p>${esc(c.back)}</p><button data-card="${i}">Edit</button> <button data-cut="${i}">Remove</button></article>`).join('');
}
function card(index){
 const c=index===''?null:current.cards[+index],d=$('#ask');
 d.innerHTML=`<button data-close>Cancel</button><h2>Flashcard</h2><form><textarea name="front" required aria-label="Question" placeholder="Question">${esc(c?.front)}</textarea><textarea name="back" required aria-label="Answer" placeholder="Answer">${esc(c?.back||$('#text').value.slice($('#text').selectionStart,$('#text').selectionEnd))}</textarea><button class="primary">Save card</button></form>`;
 d.querySelector('form').onsubmit=e=>{
  e.preventDefault();const v=Object.fromEntries(new FormData(e.target));
  if(!v.front.trim()||!v.back.trim())return;
  if(c)Object.assign(c,v,{due:'',gap:0});else current.cards.push({...v,id:uid()});
  d.close();touch();cardList();
 };d.showModal();
}
function study(reveal=false){
 const active=deck[0];
 $('#desk').innerHTML=`<div class="study" data-tone="${active?tone(active.n):'Indigo'}"><div class="ornament" aria-hidden="true">✧</div><small>${deck.length} due · ${count(cards().length,'card')}</small>${active?`
 <p>${esc(active.n.title)}</p><h2>${esc(active.c.front)}</h2>
 ${reveal?`<p>${esc(active.c.back)}</p><button data-grade="0">Again</button> <button class="primary" data-grade="1">Got it</button>`:'<button data-reveal>Reveal answer</button>'}`:'<h2>Nothing due</h2><p>Add cards inside a note or review your existing deck.</p>'}
 ${!active&&cards().length?'<button data-all>Review all</button>':''}</div>`;
}
function attached(){
 $('#attached').innerHTML=current.files.map((f,i)=>`<div><button data-get="${esc(f.id)}">${esc(f.name)}</button> <button data-detach="${i}">Detach</button></div>`).join('');
}
async function fileView(parent=$('#body')){
 const note=parent.id==='ask'?current:null;
 parent.innerHTML=`<section class="vault">${note?'<button data-close>Done</button>':''}<h2>${note?'Attach files':'Files'}</h2>
 <p>PDF, images (JPG or PNG), TXT, CSV and Markdown · 10 MB each</p><input aria-label="Upload file" type="file" accept=".jpg,.jpeg,.png,.pdf,.txt,.csv,.md"><p role="status">Loading…</p><div class="docs"></div></section>`;
 const msg=parent.querySelector('[role=status]'),input=parent.querySelector('input'),docs=parent.querySelector('.docs');
 function draw(){
  docs.innerHTML=files.map(f=>`<article><span class="format">${esc(f.name.split('.').pop().slice(0,5))}</span><strong>${esc(f.name)}</strong><p>${Math.ceil(f.size/1024)} KB · ${esc(f.uploaded.slice(0,10))}</p>
  ${note?`<button data-file="${esc(f.id)}" ${note.files.some(x=>x.id===f.id)?'disabled':''}>Attach</button>`:`<button data-get="${esc(f.id)}">Download</button> <button data-trash="${esc(f.id)}">Delete</button>`}
  ${note?'':s.notes.filter(n=>n.files.some(x=>x.id===f.id)).map(n=>`<button data-open="${esc(n.id)}">↗ ${esc(n.title)}</button>`).join('')}</article>`).join('')||'<p>No files yet.</p>';
 }
 async function run(fn){
  input.disabled=true;docs.inert=true;
  try{await fn();draw();msg.textContent=''}catch(e){msg.textContent=e.message}finally{input.disabled=false;docs.inert=false}
 }
 input.onchange=()=>{
  const f=input.files[0];if(!f)return;
  if(f.size>10485760){msg.textContent='Choose a smaller file.';return}
  msg.textContent='Uploading…';
  run(async()=>{
   const {id}=await (await call('files',f,f.name)).json();
   files.unshift({id,name:f.name,size:f.size,uploaded:day()});input.value='';
   if(note&&note===current&&$('#ask').open&&docs.isConnected){note.files.push({id,name:f.name});attached();touch()}
  });
 };
 docs.onclick=e=>{
  const {file,trash}=e.target.dataset;
  if(file){note.files.push({id:file,name:files.find(f=>f.id===file).name});touch();attached();draw()}
  if(trash&&confirm('Permanently delete this file from the library and all notes?'))run(async()=>{
   await call('files/'+trash+'?remove','{}');files=files.filter(f=>f.id!==trash);
   for(const n of s.notes)n.files=n.files.filter(f=>f.id!==trash);save();
  });
 };
 await run(async()=>{files=await (await call('files')).json();files.sort((a,b)=>b.uploaded.localeCompare(a.uploaded))});
}
$('#account').onclick=()=>$('#account-dialog').showModal();
$('#page').onclose=()=>render();
document.addEventListener('click',async e=>{
 const b=e.target.closest('button');if(!b)return;
 const d=b.dataset;
 if('close' in d)return b.closest('dialog').close();
 if(d.tab){tab=d.tab;query='';render()}
 if('book' in d){book=d.book;query='';render()}
 if('bookAdd' in d||'manage' in d)notebook('manage' in d);
 if('drop' in d&&confirm('Move the notes to Inbox and remove this notebook?')){
  for(const n of s.notes)if(n.book===book)n.book='';
  s.books=s.books.filter(x=>x.id!==book);book='';$('#ask').close();save();render();
 }
 if('new' in d)newNote();
 if(d.open)openNote(find(d.open));
 if(d.link){const n=titled(d.link);if(n)openNote(n);else newNote(d.link,current.book)}
 if(d.tone&&b.closest('.inks')){current.tone=d.tone;$('#page').dataset.tone=d.tone;document.querySelectorAll('.inks button').forEach(x=>x.setAttribute('aria-pressed',x===b));touch()}
 if('pin' in d){current.pin=!current.pin;b.textContent=current.pin?'★ Pinned':'☆ Pin';touch()}
 if('remove' in d&&confirm('Delete this note and its cards? Files stay in the library.')){
  s.notes=s.notes.filter(n=>n!==current);save();$('#page').close()
 }
 if('md' in d)download(new Blob(['# '+current.title+'\n\n'+current.tags+'\n\n'+current.body+current.cards.map(c=>'\n\n**'+c.front+'**\n\n'+c.back).join('')],{type:'text/markdown'}),current.title+'.md');
 if('card' in d)card(d.card);
 if(d.cut&&confirm('Remove this flashcard?')){current.cards.splice(+d.cut,1);touch();cardList()}
 if('reveal' in d)study(true);
 if('all' in d){deck=cards();study()}
 if(d.grade){
  const a=deck.shift(),c=a.c,t=new Date();
  c.gap=d.grade==='1'?Math.min(60,(c.gap||0)*2||1):0;t.setDate(t.getDate()+c.gap);c.due=day(t);
  if(!c.gap)deck.push(a);save();study();
 }
 if('attach' in d){$('#ask').showModal();fileView($('#ask'))}
 if(d.detach){current.files.splice(+d.detach,1);touch();attached()}
 if(d.get){
  const f=(current?.files||files).find(x=>x.id===d.get);
  try{download(await (await call('files/'+d.get)).blob(),f.name)}catch(err){alert(err.message)}
 }
});
connect('mnemosyne',{notes:[],books:[]},(state,persist)=>{s=state;save=persist;render()},transport);
