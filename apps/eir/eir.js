import {connect,esc,day,uid} from '../realm.js?v=3';
import {files} from './files.js?v=1541';
const $=q=>document.querySelector(q);
const sections={
 Appointments:['Appointment','Time','Clinician or location'],
 Medications:['Medication','Prescribed dose and schedule','Prescriber'],
 Results:['Test','Result and units','Laboratory reference range'],
 Observations:['Observation','Date','Context'],
 Conditions:['Condition','Status','Clinical source'],
 Vaccinations:['Vaccine','Date','Provider']
};
const keys=Object.keys(sections);
let data,save,tab='Overview',filter='All',query='';
const fmt=d=>/^\d{4}-\d\d-\d\d$/.test(d)?new Date(d+'T12:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):esc(d);
const rows=k=>(data[k]||[]).map(x=>({...x,category:k}));
const newest=(a,b)=>String(b.date||'').localeCompare(a.date||'');
const stamp=x=>x.date+'T'+(x.time||'23:59');
const startOfDay=()=>day()+'T'+new Date().toTimeString().slice(0,5);
const edit=x=>`data-edit="${esc(x.id)}" data-cat="${x.category}"`;
function item(x){
 const med=x.category==='Medications',appointment=x.category==='Appointments';
 const detail=appointment?x.time||x.f1||'All day':['Vaccinations','Observations'].includes(x.category)&&x.f1===x.date?'':x.f1;
 return `<article><div class="line"><small>${x.category} · ${fmt(x.date)}</small><button ${edit(x)}>Edit</button></div>
 <h3>${esc(x.f0)}</h3><p>${esc(detail)}</p><small>${esc(x.f2)}</small>
 ${med?'<small class="status">'+esc(x.status||'Status unknown')+'</small>':appointment&&x.share?'<small class="status">In Chronos</small>':''}
 ${x.note?'<p class="note">'+esc(x.note)+'</p>':''}
 ${x.category==='Results'?comparison(x):''}</article>`;
}
function comparison(x){
 const earlier=rows('Results').filter(y=>y.date<x.date&&y.f0.trim().toLowerCase()===x.f0.trim().toLowerCase()).sort(newest)[0];
 return earlier?`<p class="prior">Previous · ${fmt(earlier.date)}<br>${esc(earlier.f1)}</p>`:'';
}
function panel(title,list,empty,k){
 return `<section><div class="line"><h2>${title}</h2><button data-filter="${k}">View all</button></div>${list.map(item).join('')||'<p class="empty">'+empty+'</p>'}</section>`;
}
function home(){
 const upcoming=rows('Appointments').filter(x=>stamp(x)>=startOfDay()).sort((a,b)=>stamp(a).localeCompare(stamp(b)));
 const next=upcoming.shift();
 const meds=rows('Medications').filter(x=>x.status!=='Stopped').sort(newest);
 return `<div class="grid"><div class="stack"><section class="hero">
 <svg viewBox="0 0 200 200" aria-hidden="true"><g fill="none" stroke="currentColor"><circle cx="100" cy="100" r="97"/><circle cx="100" cy="100" r="79"/><circle cx="100" cy="100" r="61"/><path d="M14 100h48l15-22 20 48 16-68 16 42h57" stroke-width="3"/></g></svg>
 <small>Next appointment</small><h2>${next?esc(next.f0):'No upcoming visits'}</h2>
 ${next?`<strong>${fmt(next.date)} · ${esc(next.time||next.f1||'All day')}</strong><p>${esc(next.f2)}</p><button ${edit(next)}>View appointment</button>`:'<button data-add="Appointments">Schedule a visit</button>'}</section>
 ${upcoming.length?panel('Coming up',upcoming.slice(0,2),'','Appointments'):''}
 ${panel('Medications',meds.slice(0,4),'Add a medication to see your prescribed schedule here.','Medications')}
 ${panel('Latest results',rows('Results').sort(newest).slice(0,2),'Results for the same test appear together for comparison.','Results')}</div>
 <div class="stack"><section><h2>Quick entry</h2><div class="quick">${keys.map((k,i)=>`<button data-add="${k}"><span>＋</span> ${sections[k][0]}</button>`).join('')}</div></section>
 ${panel('Recent history',keys.flatMap(rows).filter(x=>x.category!=='Appointments'||stamp(x)<startOfDay()).sort(newest).slice(0,5),'Your latest records will appear here.','All')}</div></div>`;
}
function matches(){
 const list=(filter==='All'?keys:[filter]).flatMap(rows).filter(x=>[x.category,x.date,x.f0,x.f1,x.f2,x.note,x.status].join(' ').toLowerCase().includes(query.toLowerCase().trim())).sort(newest);
 $('#list').innerHTML=list.map(item).join('')||'<p class="empty">No matching records.</p>';
}
function render(){
 $('nav').innerHTML=['Overview','Records','Files'].map(t=>`<button data-tab="${t}" aria-pressed="${tab===t}">${t}</button>`).join('');
 const root=$('#content');
 if(tab==='Files')return files(root);
 if(tab==='Overview'){root.innerHTML=home();return}
 root.innerHTML=`<section><div class="line"><h2>Health records</h2><button class="primary" data-add="${filter}">+ Add record</button></div>
 <input type="search" id="find" aria-label="Search records" placeholder="Search names, dates or notes" value="${esc(query)}">
 <div class="filters">${['All',...keys].map(k=>`<button data-filter="${k}" aria-pressed="${filter===k}">${k}</button>`).join('')}</div><div id="list"></div></section>`;
 $('#find').oninput=e=>{query=e.target.value;matches()};matches();
}
function editor(k,id){
 const dialog=$('#editor');
 if(k==='All'){
  dialog.innerHTML='<button data-close>Close</button><h2>Add record</h2><div class="quick">'+keys.map(t=>`<button data-add="${t}">${t}</button>`).join('')+'</div>';dialog.showModal();return;
 }
 const x=rows(k).find(r=>r.id===id)||{},appointment=k==='Appointments',labels=sections[k];
 const field=(i,required=false)=>`<label>${labels[i]}<input name="f${i}" value="${esc(x['f'+i])}" ${required?'required':''}></label>`;
 const legacy=appointment&&(x.originalTiming||(!x.time&&x.f1));
 dialog.innerHTML=`<button data-close>Close</button><h2>${id?'Edit':'New'} · ${labels[0]}</h2><form>
 ${field(0,true)}<label>${appointment?'Visit date':'Record date'}<input name="date" type="date" value="${esc(x.date||day())}" required></label>
 ${appointment?`<div class="pair"><label>Start time<input type="time" name="time" value="${esc(x.time)}"></label><label>Minutes<input name="duration" type="number" min="1" max="1440" value="${Number(x.duration)||30}" required></label></div>
 ${legacy?'<small>Previous details · '+esc(legacy)+' · Check the date and time before sharing.</small>':''}
 <label class="check"><input type="checkbox" name="share" ${x.share?'checked':''}> Show in Chronos as “Appointment”</label><small>Enable Eir in Chronos → Layers. Leave time blank for all day.</small>`:['Observations','Vaccinations'].includes(k)&&(!x.f1||x.f1===x.date)?'':field(1)}
 ${field(2)}
 ${k==='Medications'?'<fieldset><legend>Status</legend>'+['Current','Stopped','Unknown'].map(t=>`<label class="check"><input type="radio" name="status" value="${t}" ${(x.status||(id?'Unknown':'Current'))===t?'checked':''}>${t}</label>`).join('')+'</fieldset>':''}
 <label>Notes<textarea rows="3" name="note">${esc(x.note)}</textarea></label><button class="primary">Save record</button>
 ${id?'<button type="button" id="remove">Remove record</button>':''}</form>`;
 if(!dialog.open)dialog.showModal();
 const f=dialog.querySelector('form');
 if(id)$('#remove').onclick=()=>{if(confirm('Remove this record?')){data[k]=data[k].filter(y=>y.id!==id);dialog.close();save();render()}};
 f.onsubmit=e=>{
  e.preventDefault();const v=Object.fromEntries(new FormData(f));v.f0=v.f0.trim();
  if(!v.f0)return f.elements.f0.focus();
  if(appointment){
   v.share=!!v.share;v.duration=Number(v.duration);
   if(v.time){const [h,m]=v.time.split(':').map(Number);if(h*60+m+v.duration>1440)return alert('Choose a duration ending by midnight.')}
   if(legacy)v.originalTiming=legacy;
   v.f1=v.time||legacy||'';
  }else if(!('f1' in v))v.f1=v.date;
  const list=data[k]??=[];
  if(id)Object.assign(list.find(y=>y.id===id),v);else list.push({...v,id:uid()});
  query='';dialog.close();save();render();
 };
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const d=b.dataset;
 if('close' in d)return b.closest('dialog').close();
 if(d.add)return editor(d.add);
 if(d.edit)return editor(d.cat,d.edit);
 if(d.tab||d.filter){filter=d.filter||'All';query='';tab=d.tab||'Records';render();window.scrollTo(0,0)}
});
$('#account').onclick=()=>$('#account-dialog').showModal();
connect('eir',{},(remote,persist)=>{data=remote;save=persist;render()});
