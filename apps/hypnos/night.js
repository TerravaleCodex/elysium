import {paintMoon} from "./moon.js?v=1539";
import {connect,day,esc,uid} from '../realm.js?v=3';
import {startSleep,currentSleep,onSleep,bindSleep} from '../sleep-schedule.js?v=1535';

const $=s=>document.querySelector(s);
const tabs=['Morning','History','Dreams'];
const shift=(date,n)=>{const d=new Date(date+'T12:00');d.setDate(d.getDate()+n);return day(d)};
const label=(date,options={weekday:'short',day:'numeric',month:'short'})=>new Date(date+'T12:00').toLocaleDateString('en-GB',options);
const clock=x=>/^\d{2}:\d{2}$/.test(x.slice(11,16))?x.slice(11,16):'';
const minutes=x=>Math.round((new Date(x.end)-new Date(x.start))/60000);
const duration=m=>m>0?Math.floor(m/60)+'h '+String(m%60).padStart(2,'0')+'m':'—';
const avg=a=>a.length?Math.round(a.reduce((n,m)=>n+m,0)/a.length):0;
let pending=null,extra=false;
const timeOf=d=>String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');
function napTimes(n){
 const end=new Date(),start=new Date(+end-n*60000);
 return {start:timeOf(start),end:timeOf(end)};
}
function shortcut(){
 const pref=currentSleep();
 return pref?`<button type="button" data-usual>Use preferred · ${pref.start} – ${pref.end}</button>`:'<button type="button" data-routine>Set preferred times</button>';
}
let s,save,tab=0,date=day(),editing=null,period=7,dirty=false,tag='',kind='Night';
const nights=()=>s.sleep.filter(x=>x.kind==='Night');
const goal=()=>Number(s.goal)||8;
const onDate=d=>nights().filter(x=>x.end.startsWith(d));
const sorted=()=>s.sleep.slice().sort((a,b)=>b.end.localeCompare(a.end));
function choices(title,key,items,value){
 return `<fieldset><legend>${title}</legend><div class="options">${items.map(t=>`<label><input type="radio" name="${key}" value="${t}" ${value===t?'checked':''}><span>${t}</span></label>`).join('')}</div></fieldset>`;
}
function rhythm(){
 const days=Array.from({length:period},(_,i)=>shift(day(),1-period+i));
 const values=days.map(d=>onDate(d).reduce((n,x)=>n+minutes(x),0));
 const max=Math.max(...values,goal()*60,600),logged=values.filter(Boolean);
 const hits=logged.filter(n=>n>=goal()*60).length;
 return `<section class="rhythm"><div class="line"><h2>Sleep rhythm</h2><div>${[7,14].map(n=>`<button data-period="${n}" aria-pressed="${n===period}">${n}d</button>`).join('')}</div></div>
 <div class="chart" style="--target:${100*goal()*60/max}%">${days.map((d,i)=>`<button data-day="${d}" aria-label="${label(d)} · ${duration(values[i])}" title="${label(d)} · ${duration(values[i])}" aria-pressed="${date===d}"><i style="height:${100*values[i]/max}%"></i><small>${period===7?label(d,{weekday:'short'}):Number(d.slice(-2))}</small></button>`).join('')}</div>
 <div class="stats"><div>Average<b>${duration(avg(logged))}</b></div><div>Logged<b>${logged.length} / ${period}</b></div><div>At target<b>${hits} / ${logged.length||'—'}</b></div></div>
 <small>By wake date · dashed line at ${goal()}h · naps excluded</small></section>`;
}
function morning(){
 const x=editing||(kind==='Night'&&!extra?onDate(date)[0]:null),pref=currentSleep(),nap=napTimes(30);
 const a=x?clock(x.start):kind==='Nap'?nap.start:extra?'':pref?.start||'',b=x?clock(x.end):kind==='Nap'?nap.end:extra?'':pref?.end||'';
 const typical=['Sun','Mon','Tue','Wed','Thu'].includes(label(date,{weekday:'short'}))?'Work day':'Day off';
 const count=kind==='Night'?onDate(date).length:0;
 return `<div class="layout"><section class="review">
 <div class="line"><h2>${kind==='Nap'?'Record nap':extra?'New sleep':'Morning review'}</h2><button data-routine>Routine</button></div>
 <div class="modes"><button aria-pressed="${kind==='Night'&&!extra}" data-night>${onDate(date).length?'Edit night':'Night'}</button><button data-new>+ New sleep</button><button aria-pressed="${kind==='Nap'}" data-nap>+ Nap</button></div>
 <form id="review">
 ${kind==='Night'?'<div class="usual">'+shortcut()+'</div>':`<div class="presets"><small>Ending now</small>${[15,30,60,90].map(n=>`<button type="button" data-minutes="${n}">${n}m</button>`).join('')}</div>`}
 <label>Wake date<input type="date" required max="${day()}" id="wake" value="${date}"></label>
 <div class="sleep-times"><label>Fell asleep<input name="start" required type="time" value="${a}"></label><label>Woke up<input name="end" required type="time" value="${b}"></label></div>
 <div class="line"><small id="range"></small><button type="button" data-now>Woke up now</button></div>
 <small role="alert"></small><button class="primary">${x?'Update':'Save'} ${kind==='Nap'?'nap':extra?'sleep':'night'}</button>
 <small>Optional details</small>
 ${choices('Sleep quality','quality',['Poor','Fair','Good','Excellent'],x?.quality)}
 ${choices('Waking mood','mood',['Low','Flat','Calm','Bright'],x?.mood)}
 <div class="sleep-times"><label>Times awake<input name="interruptions" type="number" inputmode="numeric" min="0" max="999" placeholder="Optional" value="${esc(x?.interruptions)}"></label>
 <label>Wake day<select name="type">${['Work day','Day off'].map(t=>`<option ${(x?.type||typical)===t?'selected':''}>${t}</option>`).join('')}</select></label></div>
 <textarea aria-label="Sleep notes" name="note" rows="1" placeholder="Notes (optional)">${esc(x?.note)}</textarea>

 ${x?'<small>Already recorded · saving updates this entry.</small>':''}
 ${count>1?'<small>Multiple nights recorded. Select a session in History.</small>':''}
 </form></section>
 <aside><section class="sky"><div class="stars" aria-hidden="true"></div><div class="moon" aria-hidden="true"></div><small>${label(date)} · ${x?'Recorded':'Preview'}</small><h2 id="span"></h2><p id="compare"></p><small id="phase"></small>
 <button data-routine>${pref?'Preferred · '+pref.start+' – '+pref.end:'Set preferred times'}</button></section>
 ${rhythm()}<div class="line"><button data-dream>+ Remember a dream</button></div></aside></div>`;
}
function session(f){
 const a=f.elements.start.value,b=f.elements.end.value;
 return {start:(a>b?shift(date,-1):date)+'T'+a,end:date+'T'+b};
}
function measure(f){
 const t=session(f),n=minutes(t),delta=n-goal()*60;
 const pref=currentSleep();
 const usual=pref&&f.elements.start.value===pref.start&&f.elements.end.value===pref.end;
 const existing=editing||(!extra&&kind==='Night'&&onDate(date)[0]);
 f.querySelector('.primary').textContent=existing?'Update '+kind.toLowerCase():kind==='Nap'?'Save nap':usual?'Save preferred hours':extra?'Save sleep':'Save night';
 if(!f.elements.start.value||!f.elements.end.value){
  $('#span').textContent='—';$('#compare').textContent='Enter sleep times';$('#range').textContent='Choose both times';return;
 }
 if(kind==='Nap'){
  $('#span').textContent=duration(n);$('#compare').textContent='Nap · separate from nightly target';
  $('#range').textContent=label(date)+' · '+duration(n);return;
 }
 $('#span').textContent=duration(n);
 $('#compare').textContent=n>0?(delta?duration(Math.abs(delta))+(delta>0?' over':' under')+' target':'Target reached'):'Check your times';
 $('#range').textContent=label(t.start.slice(0,10))+' → '+label(date)+' · '+duration(n);
}
function actions(x){return `<div class="tools"><button data-edit="${esc(x.id)}">Edit</button><button data-remove="${esc(x.id)}">Remove</button></div>`}
function history(){
 const groups=['Work day','Day off'].map(t=>`<p>${t} average · ${duration(avg(nights().filter(x=>x.type===t).map(minutes)))}</p>`).join('');
 return `<div class="layout"><aside>${rhythm()}<section><h2>Across all nights</h2>${groups}<small>Only nights with a wake day selected are compared.</small></section></aside><section><div class="line"><h2>Sleep log</h2><button data-nap>+ Nap</button></div>
 ${sorted().map(x=>`<article><small>${label(x.end.slice(0,10))} ${x.end.slice(0,4)} · ${esc(x.kind)}</small><h3>${duration(minutes(x))} · ${clock(x.start)} – ${clock(x.end)}</h3>
 <p>${esc([x.quality,x.mood,x.interruptions!==''&&x.interruptions!=null?'Times awake '+x.interruptions:'',x.type].filter(Boolean).join(' · '))}</p><p>${esc(x.note)}</p>${actions(x)}</article>`).join('')||'<p>Saved sessions will appear here.</p>'}</section></div>`;
}
function dreams(){
 const tags=new Map();
 for(const x of s.dream)for(const t of x.tags||[])tags.set(t,(tags.get(t)||0)+1);
 return `<div class="layout"><section><h2>${editing?'Edit dream':'Remember a dream'}</h2><form id="dream">
 <input aria-label="Dream date" type="date" name="date" required value="${editing?.date||date}">
 <input aria-label="Dream title" name="title" placeholder="Title" value="${esc(editing?.title)}" required>
 <textarea aria-label="Dream" name="note" rows="7" placeholder="What stayed with you?" required>${esc(editing?.note)}</textarea>
 <input aria-label="Tags" name="tags" value="${esc(editing?.tags?.join(', '))}" placeholder="Tags, separated by commas"><button class="primary">Save dream</button></form></section>
 <section><h2>Dream journal · ${s.dream.length}</h2>${tags.size?'<button data-tag="">All</button> ':''}${[...tags].map(([t,n])=>`<button data-tag="${esc(t)}" aria-pressed="${tag===t}">${esc(t)} · ${n}</button>`).join(' ')}
 ${s.dream.slice().reverse().sort((a,b)=>b.date.localeCompare(a.date)).filter(x=>!tag||x.tags?.includes(tag)).map(x=>`<article><small>${esc(x.date)}</small><h3>${esc(x.title)}</h3><p>${esc(x.note)}</p><small>${esc(x.tags?.join(' · '))}</small>${actions(x)}</article>`).join('')||'<p>No dreams recorded yet.</p>'}</section></div>`;
}
function render(){
 $('nav').innerHTML=tabs.map((t,i)=>`<button data-tab="${i}" aria-pressed="${tab===i}">${t}</button>`).join('');
 $('#content').innerHTML=[morning,history,dreams][tab]();
 if(tab===0)paintMoon();
 const f=$("#review")||$('#dream');dirty=false;
 if(!f)return;
 if(!tab){
  measure(f);
  $('#wake').onchange=e=>{
   if(!e.target.value||e.target.value>day())return;
   const before=date;date=e.target.value;
   if(editing||extra||kind==='Nap'){measure(f);return}
   if(!dirty||onDate(date).length||onDate(before).length){
    if(dirty&&!confirm('Change the wake date and discard unsaved changes?')){date=before;e.target.value=date;return}
    render();
   }else measure(f);
  };

 }
 f.oninput=e=>{if(e.target.id!=='wake')dirty=true;if(!tab){measure(f);$('.sky>small').textContent=label(date)+' · Preview'}};
 f.onsubmit=e=>{
  e.preventDefault();
  const v=Object.fromEntries(new FormData(f)),records=tab?s.dream:s.sleep;
  let old=editing;
  if(!tab){
   Object.assign(v,session(f),{kind,quality:v.quality||'Unrated'});
   const fail=msg=>f.querySelector('[role=alert]').textContent=msg;
   if(!(minutes(v)>0)||minutes(v)>1440)return fail('Check the start and wake times.');
   if(new Date(v.end)>new Date())return fail('Choose a wake time that has already passed.');
   
   if(!old&&!extra&&kind==='Night')old=onDate(date)[0];
   if(records.some(x=>x!==old&&x.start<v.end&&v.start<x.end))return fail('This overlaps a saved session. Check History to edit it.');
  }else{
   v.tags=[...new Set(v.tags.toLowerCase().split(',').map(t=>t.trim()).filter(Boolean))];tag='';
  }
  if(pending){alert('New records arrived from another device. Copy your unsaved notes and reload before saving.');return}
  if(old)Object.assign(old,v);else records.push({...v,id:uid()});
  save();dirty=false;editing=null;
  if(kind==='Nap'||extra||onDate(date).length>1)tab=1;extra=false;
  kind='Night';render();
  $('#content').insertAdjacentHTML('afterbegin','<p class="saved" role="status">Entry saved · '+esc(v.date||date)+'</p>');
  window.scrollTo(0,0);
 };
}
$('#account').onclick=()=>$('#account-dialog').showModal();
document.querySelectorAll('.close').forEach(b=>b.onclick=()=>b.closest('dialog').close());
const syncLabel=()=>{
 const msg=$('#sync').textContent;
 document.querySelector('header').classList.toggle('cloud-ok',msg==='Synced privately');
 $('#account').textContent=msg==='Synced privately'?'Cloud · Synced':msg==='Saving…'?'Cloud · Saving':msg.startsWith('Pending')?'Cloud · Pending':'Account';
};
new MutationObserver(syncLabel).observe($('#sync'),{childList:true,subtree:true,characterData:true});
$('#goal').onsubmit=e=>{
 e.preventDefault();if(pending)return alert('Review changes from your other device first.');s.goal=Number(e.target.elements.goal.value);save();$('#prefs').close();
 if(dirty)measure($('#review'));else render();
};
$('#workspace').onclick=e=>{
 const b=e.target.closest('button');if(!b)return;
 const d=b.dataset;
 if('usual' in d||'minutes' in d||'now' in d){
  const f=$('#review'),times='usual' in d?currentSleep():'minutes' in d?napTimes(+d.minutes):{end:timeOf(new Date())};
  if(!times)return;
  if(!('usual' in d)&&date!==day()){
   if(!confirm('Use today as the wake date?'))return;
   date=day();$('#wake').value=date;
   f.elements.type.value=[5,6].includes(new Date().getDay())?'Day off':'Work day';
   if(!editing&&kind==='Night'&&onDate(date).length)extra=true;
  }
  if(times.start)f.elements.start.value=times.start;
  f.elements.end.value=times.end;dirty=true;measure(f);
  $('.sky>small').textContent=label(date)+' · Preview';return;
 }
 if('routine' in d){
  const root=document.createElement('div');root.id='shared';$('#shared').replaceWith(root);
  bindSleep(root,sorted().find(x=>x.kind==='Night'));$('#goal input').value=goal();$('#prefs').showModal();return;
 }
 if(d.period){period=+d.period;$('.rhythm').outerHTML=rhythm();return}
 if(!Object.keys(d).length)return;
 if(dirty&&!confirm('Discard unsaved changes?'))return;
 if(pending){s=pending.state;save=pending.persist;pending=null;editing=null;dirty=false;render();return}
 const list=tab===2?s.dream:s.sleep;
 if(d.remove&&!confirm('Remove this entry?'))return;
 editing=null;kind='Night';extra=false;
 if(d.tab!=null){tab=+d.tab;date=day();tag=''}
 else if(d.day){date=d.day;tab=0}
 else if('new' in d){extra=true;tab=0}
 else if('nap' in d){tab=0;kind='Nap';date=day()}
 else if('dream' in d)tab=2;
 else if(d.tag!=null)tag=d.tag;
 else if(d.edit){
  editing=list.find(x=>x.id===d.edit);
  if(tab!==2){tab=0;date=editing.end.slice(0,10);kind=editing.kind}
 }else if(d.remove){

  list.splice(list.findIndex(x=>x.id===d.remove),1);tag='';save();
 }
 render();window.scrollTo(0,0);
};
onSleep(()=>{if(!s||tab!==0)return;if(!dirty&&!editing&&kind==='Night'&&!extra)render();else{
 const p=currentSleep();if($('.usual'))$('.usual').innerHTML=shortcut();$('.sky button').textContent=p?'Preferred · '+p.start+' – '+p.end:'Set preferred times';
}});
connect('hypnos',{sleep:[],dream:[]},(state,persist)=>{
 state.sleep??=[];state.dream??=[];
 if(dirty){pending={state,persist};return}
 s=state;save=persist;editing=null;render();startSleep();
});

setInterval(()=>{if(!document.hidden)paintMoon()},60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)paintMoon()});
window.addEventListener('pageshow',paintMoon);
