import {api,login} from './auth.js?v=2'
const $=s=>document.querySelector(s),main=$('main'),modal=$('dialog'),guest=document.body.hasAttribute('data-guest')
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const date=t=>new Date(t).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'})
const uid=()=>crypto.randomUUID(), root=guest?'../':'../../', title=guest?'Ariadne':'Ataraxia'
const btn=(label,action,style='')=>`<button type="button" class="${style}" data-act="${esc(action)}">${esc(label)}</button>`
const field=(name,label,val='',required=false,max=4000)=>`<label>${esc(label)}<textarea name="${name}" maxlength="${max}" ${required?'required':''}>${esc(val)}</textarea></label>`
const line=(name,label,val='',max=300)=>`<label>${esc(label)}<input name="${name}" maxlength="${max}" value="${esc(val)}"></label>`
const choices=(name,heading,list,current='',many=false)=>`<fieldset><legend>${esc(heading)}</legend>`+list.map(x=>`<label class="choice"><input type="${many?'checkbox':'radio'}" name="${name}" value="${esc(x)}" ${x===current?'checked':''}><span>${esc(x)}</span></label>`).join('')+'</fieldset>'
const row=html=>'<div class="row">'+html+'</div>',cap=x=>'<span class="cap">'+esc(x)+'</span>'
const para=x=>x?'<p class="text">'+esc(x)+'</p>':''
const topics=['Work','Sleep','Health','Social','Personal','Money','Relationship','Emotions','Good news','General']
const moods=['Calm','Happy','Proud','Excited','Connected','Anxious','Hurt','Angry','Sad','Lonely','Numb','Empty','Jealous','Overwhelmed','Tired','Disconnected']
const art=`<svg viewBox="0 0 1000 300" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
<defs><radialGradient id="glow"><stop stop-color="#e6c5fd" stop-opacity=".48"/><stop offset="1" stop-color="#c6a5ff" stop-opacity="0"/></radialGradient><linearGradient id="moon" x2="0" y2="1"><stop stop-color="#fff4e5"/><stop offset="1" stop-color="#baa1ed"/></linearGradient></defs>
<circle cx="813" cy="146" r="178" fill="url(#glow)"/>
${Array.from({length:64},(_,i)=>`<circle cx="${510+i*137%500}" cy="${i*73%200}" r="${i%5===0?1.4:.65}" fill="#eee4fd"/>`).join('')}
<circle cx="813" cy="146" r="68" fill="url(#moon)"/><g stroke="#ffe3ff" opacity=".42" fill="none"><circle cx="813" cy="146" r="86"/><ellipse cx="813" cy="146" rx="159" ry="37" transform="rotate(-23 813 146)"/></g>
${Array.from({length:32},(_,i)=>`<path d="M0 305 Q360 320 560 ${208+i*4} T890 ${178+i*5} T1100 175 V450 H0Z" fill="${i<11?'#373454':'#262940'}" stroke="${i<11?'#9985ba':'#7099a8'}" stroke-width=".8"/>`).join('')}</svg>`
function hero(tag,h,p,actions=''){return `<div class="hero">${art}${cap(tag)}<h1>${esc(h)}</h1><p>${esc(p)}</p>${row(actions)}</div>`}
let state,feed,revision,availability,visitor,page='Today',busy=false,search='',pending
function status(msg){$('#status').textContent=msg}
function header(){
 $('header').innerHTML=row(`<img src="${root}apps/ataraxia/icon.svg" alt=""><strong>${title}</strong>`)+row(guest?btn('Refresh','refresh'):`<a href="../../" aria-label="Back to Elysium">← Elysium</a>`+btn('⚓ Anchor','anchor','sea'))
}
function popup(name,html,submit,save='Save privately'){
 modal.innerHTML=row(cap(name)+btn('Close','close','ghost'))+`<form>${html}<p role="alert" class="err"></p>${submit?`<button class="primary">${save}</button>`:''}</form>`
 modal.querySelector('form').onsubmit=e=>{e.preventDefault();if(!busy&&submit)run(()=>submit(new FormData(e.target)))}
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
async function run(fn){
 if(busy)return
 busy=true
 try{await fn()}catch(e){
  const msg=e.message==='CERBERUS_REQUIRED'?'Sign in with Cerberus to continue.':e.message
  if(modal.open)modal.querySelector('.err').textContent=msg
  status(msg)
 }finally{busy=false}
}
async function load(){
 if(guest){visitor=await api('/ariadne');if(document.hidden){visitor=null;return}draw();return}
 const [personal,shared]=await Promise.all([api('/ataraxia'),api('/ataraxia/feed')])
 revision=personal.revision;state=personal.data||{entries:[],episodes:[],profile:{}}
 feed=shared;availability=shared.availability
 draw()
}
async function commit(change){
 const data=structuredClone(state)
 change(data)
 status('Saving privately…')
 const r=await api('/ataraxia',{revision,data})
 revision=r.revision;state=data;modal.close();draw()
}
async function publish(action,params={}){
 await api('/ataraxia/feed',{revision:feed.revision,action,...params})
 modal.close();feed=await api('/ataraxia/feed');availability=feed.availability;draw()
}
const active=()=>state?.episodes.find(e=>!e.end)
const tools={
 'Prism':['Explore a sudden shift','What changed in how I see myself or someone else?','What hurt?','What else can also be true?'],
 'Mirror':['Check my interpretation','What happened that I could observe?','What am I assuming?','What do I need or want to clarify?'],
 'Unspoken':['Draft a message privately','What I want to say, unfiltered','What I want them to understand','A version I might choose to send myself'],
 'Buffer':['Set a decision aside','What am I tempted to do?','What could waiting change?'],
 'Abyss':['Reconnect when I feel empty','One small thing I can touch, hear or make','An activity or person I could reach for'],
 'Repair':['After a difficult moment','What happened and how did it affect us?','What can I take responsibility for?','What would help next time?'],
 'Bond':['Connection and boundaries','A memory I want to keep','A boundary or need','What helps me feel connected?'],
 'Self':['Remember who I am','What matters to me today?','Something I like about myself','A letter for a difficult day'],
 'Codex':['My personal guide','My early warning signs','What usually helps me','What makes things harder','My plan and trusted contacts']
}
function cards(names){return '<div class="grid">'+names.map(n=>`<article><h3>${n}</h3><p>${tools[n][0]}</p>${btn('Open '+n,'tool:'+n)}</article>`).join('')+'</div>'}
const scale='<label>Intensity · <output>5</output> / 10<input type="range" name="level" min="0" max="10" value="5" oninput="this.previousElementSibling.value=this.value"></label>'
function compose(kind,seed=''){
 const check=kind==='Pulse'||kind==='Storm',finish=kind==='Recovery',tool=tools[kind]
 const questions=finish?['How am I feeling now?','What helped?','What do I need next?']:tool?.slice(1)||['What happened?','What helped?']
 const html=(check?choices('feel','What are you feeling?',moods,'',true)+scale+choices('topic','Context',topics,'General'):finish?scale:'')+
 questions.map((q,i)=>field('q'+i,q,kind==='Codex'?state.profile[q]:i?'':seed)).join('')+
 (kind==='Buffer'?'<label>Revisit after<input required type="datetime-local" name="later"></label>':'')+
 (active()&&!finish?choices('attach','Attach to current episode?',['Yes','No'],'Yes'):'')
 popup(kind,html,async fd=>{
  const values=Object.fromEntries(questions.map((q,i)=>[q,fd.get('q'+i).trim()]))
  if(!check&&!finish&&!Object.values(values).some(Boolean)&&kind!=='Codex')throw Error('Add a note before saving.')
  const at=Date.now(),episode=kind==='Storm'?uid():finish||fd.get('attach')==='Yes'?active()?.id:null
  await commit(d=>{
   if(kind==='Storm')d.episodes.unshift({id:episode,start:at})
   if(finish)d.episodes.find(e=>e.id===episode).end=at
   if(kind==='Codex')d.profile=values
   d.entries.unshift({id:uid(),kind,at,episode,values,feel:fd.getAll('feel').join(', '),topic:fd.get('topic'),level:fd.get('level'),later:fd.get('later')})
  })
 },kind==='Storm'?'Start episode':finish?'Close episode':'Save privately')
}
function entries(list){
 return list.map(e=>`<article class="entry">${cap([e.kind,e.topic,e.level!=null?e.level+'/10':'',e.episode?'Episode':''].filter(Boolean).join(' · '))}<small>${date(e.at)}</small>${para(e.feel)}
 ${Object.entries(e.values).map(([q,v])=>v?cap(q)+para(v):'').join('')}
 ${e.later?para('Revisit '+date(e.later))+(e.done?para('Reviewed'):btn('Mark reviewed','done:'+e.id)):''}
 ${row((['Pulse','Storm','Recovery'].includes(e.kind)?btn('Draft update','draft:'+e.id):'')+btn('Delete','delete:'+e.id,'ghost'))}</article>`).join('')||'<p>No entries here yet.</p>'
}
function stream(list,owner=false){
 return list.map(p=>`<article class="post">${cap(p.topic)}<small>${date(p.at)} · ${p.until?(p.until<=Date.now()?'Expired ':'Visible until ')+date(p.until):'Until removed'}</small>
 ${para(p.body)}${p.feel?cap('Feeling')+para(p.feel):''}${p.impact?cap('How this might show')+para(p.impact):''}${p.need?cap('What would help')+para(p.need):''}
 ${owner?btn('Remove post','remove:'+p.id,'danger'):''}</article>`).join('')||'<p>No shared posts right now.</p>'
}
function guestView(){
 $('nav').hidden=true
 status('Cerberus · signed in')
 if(!visitor.access){
 main.innerHTML=hero('Private space','Connect to Ariadne','Send your account ID privately to the person inviting you. They can approve it in Ataraxia.')+
 '<section>'+cap('Your account ID')+para(visitor.id)+btn('Copy account ID','copy')+'</section>';return
 }
 main.innerHTML=hero('Shared with you','My world, lately.','A little context for the day. No reply expected unless we’ve agreed otherwise.')+
 '<section>'+cap('Your availability · visible to the owner for 12 hours')+para(visitor.availability?.text)+btn('Set availability','availability')+'</section>'+
 stream(visitor.posts.filter(p=>!p.until||p.until>Date.now()))
}
function sharing(){
 const f=feed.data
 return hero('Ariadne · companion space','Share a moment.','Write a separate update about anything in your day. Your notes, episodes and drafts stay private.',f?.recipient&&!f.paused?btn('＋ Write a post','draft','primary'):'')+
 '<section>'+(!f?.recipient?cap('No companion connected')+'<p>Send the Ariadne link to your companion. After they sign in with Discord, ask for their account ID and verify it with them.</p>'+row(btn('Copy Ariadne link','link')+btn('Approve account','grant','primary')):
 cap(f.paused?'Sharing paused':'One approved companion')+para(f.recipient)+row(btn(f.paused?'Resume sharing':'Pause sharing','pause')+btn('Revoke access','revoke','danger')+btn('Copy link','link'))+
 (availability?.text?'<hr>'+cap('Companion availability · '+date(availability.at))+para(availability.text):''))+'</section>'+
 (f?.recipient?'<h2>Shared posts</h2>'+stream(f.posts,true):'')
}
function draft(e){
 const f=feed.data
 if(!f?.recipient||f.paused){page='Ariadne';draw();return}
 pending={topic:e?.topic||'General',body:'',feel:e?.feel||'',impact:'',need:'',hours:'24'}
 editDraft()
}
function editDraft(){
 const p=pending
 popup('Ariadne · new post',choices('topic','Topic',[...topics,'My guide'],p.topic)+field('body','What would you like them to know?',p.body,true)+
 line('feel','Feelings (optional)',p.feel)+line('impact','How this might show (optional)',p.impact,600)+line('need','What would help (optional)',p.need,600)+
 choices('hours','Visible for',['1 hour','6 hours','24 hours','168 hours','Until removed'],p.hours==='0'?'Until removed':p.hours+(p.hours==='1'?' hour':' hours')),fd=>{
 const v=Object.fromEntries(fd);pending={...v,hours:String(parseInt(v.hours)||0)}
 if(!v.body.trim())throw Error('Write a short update first.')
 popup('Only this will be shared',cap(v.topic)+para(v.body)+para(v.feel)+para(v.impact)+para(v.need)+cap(v.hours)+'<p>Visible to '+esc(feed.data.recipient)+'</p>'+btn('Edit','edit'),()=>publish('publish',{post:pending,hours:+pending.hours}),'Publish to Ariadne')
 },'Preview post')
}
function atlas(){
 const checks=state.entries.filter(e=>e.level!=null)
 const counts=key=>Object.entries(state.entries.flatMap(e=>key==='feel'?e.feel?.split(', '):[e.topic]).filter(Boolean).reduce((a,x)=>{a[x]=(a[x]||0)+1;return a},Object.create(null))).sort((a,b)=>b[1]-a[1]).slice(0,6).map(([x,n])=>x+' × '+n).join(' · ')
 const closed=state.episodes.filter(e=>e.end).map(e=>Math.round((e.end-e.start)/60000)).sort((a,b)=>a-b)
 return '<section>'+cap('Atlas · all recorded moments')+para(counts('feel')||'Your logged feelings will appear here.')+para(counts('topic'))+
 (checks.length?cap('Recent intensity · oldest to newest')+para(checks.slice(0,12).reverse().map(e=>e.level).join(' → ')):'')+
 (closed.length?para(closed.length+' closed episodes · median '+(closed[Math.floor((closed.length-1)/2)]+closed[Math.floor(closed.length/2)])/2+' minutes'):'')+
 row(btn('Export private notes','export')+btn('Read local context','context'))+'</section>'
}
function draw(){
 if(guest)return guestView()
 status('Private · synced '+new Date().toLocaleTimeString('en-GB')+' · '+(feed.data?.recipient&&!feed.data.paused?'Ariadne enabled':'Sharing off'))
 $('#status').insertAdjacentHTML('beforeend',btn('Refresh','refresh','ghost'))
 const tabs=['Today','Regulate','Reflect','History','Ariadne']
 $('nav').innerHTML=tabs.map(n=>btn(n,'tab:'+n,n===page?'on':'')).join('')+''
 const a=active(),due=state.entries.filter(e=>e.later&&!e.done)
 const start=btn('＋ Check in','tool:Pulse','primary')+btn(a?'Close episode':'Start episode',a?'tool:Recovery':'tool:Storm')
 const ongoing=a?'<section>'+cap('Active episode · since '+date(a.start))+row(btn('Update','tool:Pulse')+btn('View timeline','episode:'+a.id)+btn('Close episode','tool:Recovery'))+'</section>':''
 if(page==='Today')main.innerHTML=hero(new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'}),'How are you feeling?','Choose as many feelings as you need. A few seconds is enough.',start)+ongoing+
 '<div class="columns"><div><h2>Latest moments</h2>'+entries(state.entries.slice(0,2))+'</div><div><section>'+cap('Ariadne')+'<h3>Something on your mind?</h3><p>Share a workday, a small win or a change in mood.</p>'+btn(feed.data?.recipient&&!feed.data.paused?'Write a post':'Manage sharing','draft')+'</section>'+
 (due.length?'<h3>Set aside for later</h3>'+entries(due):'')+'<section>'+cap('Quick tools')+row(btn('Unsent message','tool:Unspoken')+btn('Check the facts','tool:Mirror')+btn('Set a decision aside','tool:Buffer'))+'</section></div></div>'
 if(page==='Regulate')main.innerHTML=hero('Regulate','Take a moment.','You can use Anchor without logging anything.',btn('Open Anchor','anchor','sea'))+ongoing+cards(['Abyss','Buffer','Prism','Mirror','Repair','Unspoken'])
 if(page==='Reflect')main.innerHTML='<h2>My personal guide</h2><section>'+Object.entries(state.profile).map(([k,v])=>v?cap(k)+para(v):'').join('')+btn('Edit my guide','tool:Codex')+'</section>'+cards(['Self','Bond','Unspoken','Mirror','Prism','Repair'])+contextLinks()
 if(page==='History')main.innerHTML=atlas()+row(btn('All entries','all')+state.episodes.map(e=>btn(date(e.start)+(e.end?'':' · Active'),'episode:'+e.id)).join(''))+'<hr>'+entries(state.entries.filter(e=>!search||e.episode===search))
 if(page==='Ariadne')main.innerHTML=sharing()
 main.innerHTML+='<footer>Ataraxia · 1.1.0 '+btn('Hide view','lock','ghost')+'</footer>'
}
function contextLinks(){
 return '<section>'+cap('Other Elysium tools')+row(btn('Read local context','context')+['Asphodel','Arcadia','Hypnos','Chronos','Eir','Mammon','Eden','Avalon'].map(n=>'<a href="../'+n.toLowerCase()+'/" target="_blank" rel="noopener">'+n+' ↗</a>').join(''))+'</section>'
}
async function context(){
 const local=await new Promise((resolve,reject)=>{
 const req=indexedDB.open('ElysiumWorkspace')
 req.onupgradeneeded=()=>req.transaction.abort()
 req.onerror=()=>resolve({})
 req.onsuccess=()=>{const db=req.result
 if(!db.objectStoreNames.contains('workspace')){db.close();resolve({});return}
 const get=db.transaction('workspace').objectStore('workspace').get('state')
 get.onsuccess=()=>resolve(get.result||{});get.onerror=()=>reject(Error('Cannot read local context'));db.close()}
 })
 const sleep=await api('/sleep/preference').catch(()=>null)
 const today=new Date().toLocaleDateString('sv-SE')
 popup('Context · read only','<p>From this browser’s Elysium workspace. Nothing here is added to a post.</p>'+cap('Hypnos · preferred sleep')+para(sleep?.data?sleep.data.start+' – '+sleep.data.end:'No preference available')+
 cap('Arcadia · today')+para(local.trackers?.filter(t=>t.days?.[today]!=null).map(t=>t.name+' · '+t.days[today]).join('\n')||'No local updates')+cap('Asphodel · recent journal entries')+
 (local.journal?.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,4).map(j=>para(j.date+' · '+(j.title||'Untitled'))+para(j.entry?.slice(0,300))).join('')||'<p>No local entries.</p>'))
}
function anchor(i=0){
 const steps=['Pause. Feel the surface beneath your feet.','Find five things you can see.','Notice four things you can feel.','Listen for three sounds.','Notice two scents, or imagine familiar ones.','Notice one taste.','What would make the next few minutes easier?']
 popup('Anchor · '+(i+1)+' / '+steps.length,'<h2>'+steps[i]+'</h2><p>Take your time. Skip any step you like.</p>'+row((i?btn('Back','ground:'+(i-1)):'')+btn(i===6?'Finish':'Next',i===6?'close':'ground:'+(i+1),'sea'))+
 (state?'<hr>'+para(state.profile['What usually helps me'])+para(state.profile['My plan and trusted contacts'])+btn('Record what helped','tool:Grounding'):''))
}
function locked(message){
 state=feed=visitor=pending=availability=null;modal.close();modal.innerHTML='';$('nav').innerHTML='';status(message)
 main.innerHTML=hero('Cerberus · private',guest?'Ariadne':'Ataraxia','Sign in with your Discord account to continue.',btn('Sign in with Discord','login','primary')+btn('Retry','refresh'))
}
async function refresh(){
 try{await load()}catch(e){locked(e.message==='CERBERUS_REQUIRED'?'Sign-in required':e.message)}
}
document.addEventListener('click',event=>{
 const action=event.target.closest('[data-act]')?.dataset.act
 if(!action)return
 const [cmd,id]=action.split(':')
 if(cmd==='anchor'||cmd==='ground'){if(!busy||!modal.open)anchor(+id||0);return}
 if(cmd==='close'){modal.close();return}
 run(async()=>{
 switch(cmd){
 case 'login':return login()
 case 'lock':return locked('View locked · retry reopens with your saved session')
 case 'refresh':return refresh()
 case 'tab':page=id;search='';draw();return
 case 'tool':return compose(id)
 case 'draft':return draft(state.entries.find(e=>e.id===id))
 case 'edit':return editDraft()
 case 'episode':case 'all':search=id||'';page='History';draw();return
 case 'done':return commit(d=>{d.entries.find(e=>e.id===id).done=true})
 case 'delete':if(confirm('Delete this history entry? Episodes, guide settings and shared posts are separate.'))return commit(d=>{d.entries=d.entries.filter(e=>e.id!==id)});return
 case 'context':return context()
 case 'export':{
 if(!confirm('Download all private notes and episodes as an unencrypted file?'))return
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));a.download='ataraxia-private.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000);return}
 case 'copy':case 'link':await navigator.clipboard.writeText(guest?visitor.id:new URL('../../ariadne/',location.href).href);status('Copied');return
 case 'grant':return popup('Approve one companion',line('account','Their Ariadne account ID'),fd=>{
 const id=fd.get('account').trim()
 if(!/^[\w-]{8,128}$/.test(id))throw Error('Check their account ID.')
 if(confirm('Allow '+id+' to see posts you publish from now on?'))return publish('grant',{id})
 },'Approve access')
 case 'pause':return publish('pause')
 case 'revoke':if(confirm('Revoke access and clear all shared posts? Your private records will stay intact.'))return publish('revoke');return
 case 'remove':if(confirm('Remove this shared post?'))return publish('remove',{id});return
 case 'availability':return popup('Availability',field('text','Optional message · leave blank to clear',visitor.availability?.text,false,300),async fd=>{
 await api('/ariadne',{revision:visitor.revision,text:fd.get('text')});modal.close();await refresh()
 },'Update availability')
 }
 })
})
header()
if('serviceWorker' in navigator)navigator.serviceWorker.register(root+'sw.js').catch(()=>{})
if(guest){
 const clear=()=>{modal.close();modal.innerHTML='';visitor=null;main.innerHTML=btn('Refresh','refresh');status('Checking access…')}
 document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();else run(refresh)})
 setInterval(()=>{if(document.hidden||busy)return
 if(visitor?.posts?.some(p=>p.until&&p.until<=Date.now()))guestView()
 },1000)
 setInterval(()=>{if(!document.hidden&&!busy)run(async()=>{await refresh();if(!visitor?.access)modal.close()})},20000)
}
window.addEventListener('pagehide',()=>locked('View hidden'))
window.addEventListener('pageshow',e=>{if(e.persisted)run(refresh)})
run(refresh)
