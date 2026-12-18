import {esc,uid,day} from '../realm.js?v=3';
import {plannedFor,scheduledDate,isSalary} from './schedules.js?v=5';
import {options,format} from './fx.js';
import {regions} from '../uk-holidays.js?v=1';

function shift(m,n){
 const [y,k]=m.split('-').map(Number);
 return day(new Date(y,k-1+n,1,12)).slice(0,7);
}
const pretty=d=>d?new Date(d+'T12:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'Flexible';
const pennies=v=>/^(?:\d+|\d*\.\d{1,2})$/.test(v)?Math.round(Number(v)*100):0;
const choices=(list,value)=>list.map(([v,label])=>`<option value="${esc(v)}" ${v===value?'selected':''}>${esc(label)}</option>`).join('');
const waiting=(x,t)=>x.received===false||x.date>t;
function dueFor(s,m,t){
 const list=plannedFor(s,m).filter(x=>!x.actual&&!(isSalary(x)&&s.income.some(a=>!a.scheduleId&&a.date.startsWith(m)&&!waiting(a,t)&&isSalary({...a,kind:'income'}))));
 for(const a of s.income.filter(x=>x.date.startsWith(m)&&waiting(x,t))){
  const match=list.findIndex(x=>isSalary(x)&&isSalary({...a,kind:'income'}));
  const entry={...a,kind:'income',legacy:true,scheduleMonth:a.scheduleMonth||m};
  if(match>=0)list.splice(match,1,{...entry,series:list[match].series});else list.push(entry);
 }
 return list;
}
export function paymentDesk(s,month,cats,display,commit){
 const today=day(),current=today.slice(0,7);
 s.confirmFrom??='2026-12';
 const pending=dueFor(s,month,today);
 const rows=[...pending];
 if(month===current){
  const start=s.confirmFrom;
  for(let m=start;m<current;m=shift(m,1))rows.push(...dueFor(s,m,today));
 }
 rows.sort((a,b)=>(a.date||a.scheduleMonth+'-32').localeCompare(b.date||b.scheduleMonth+'-32'));
 const paid=plannedFor(s,month).filter(x=>x.actual&&!(x.kind==='income'&&waiting(x.actual,today)));
 function line(x,i){
  const income=x.kind==='income',late=(x.date||x.scheduleMonth+'-32')<today;
  return `<div class="bill"><div><strong>${esc(x.name)}</strong><small>${late?'Overdue · ':''}${x.date?pretty(x.date):'Flexible · '+x.scheduleMonth}${x.part?' · '+x.part+' of '+x.parts:x.once?' · Once':x.legacy?' · Estimate':' · Monthly'}</small></div>
  <b class="${income?'plus':''}">${income?'+':'−'}${esc(format(x.amount,x.currency||'GBP'))}</b>
  <div class="bill-actions"><button data-adjust="${i}">Edit</button><button data-settle="${i}">${income?'Confirm received':'Confirm paid'}</button></div></div>`;
 }
 const list=rows.map(line).join('')||'<p class="muted">No payments waiting for confirmation.</p>';
 const page=`<section class="plans"><div class="row between"><h2>Scheduled</h2><button data-newplan="expenses">+ Schedule</button></div>
 <div class="plan-tools"><button data-newplan="salary">Payslip</button><button data-newplan="monthly">Monthly bill</button><button data-newplan="split">Pay in parts</button></div>
 <small>Estimates affect your forecast. Confirm a payment to update your balance.</small>${list}
 ${paid.length?'<h2>Confirmed this month</h2>':''}${paid.map((x,i)=>`<div class="bill"><span>${esc(x.name)}<small>${pretty(x.actual.date)} · Confirmed</small></span><b>${esc(format(x.actual.amount,x.actual.currency||'GBP'))}</b>${!x.once?'<button data-next="'+i+'">Edit future</button>':''}</div>`).join('')}</section>`;
 function modal(title,html){
  const d=document.createElement('dialog');d.className='sheet pay-sheet';
  d.innerHTML=`<div class="row between"><h2>${esc(title)}</h2><button aria-label="Close">×</button></div><form>${html}<small role="alert"></small></form>`;
  document.body.append(d);d.querySelector('button').onclick=()=>d.close();d.onclose=()=>d.remove();d.showModal();
  const f=d.querySelector('form');
  f.fail=msg=>f.querySelector('[role=alert]').textContent=msg;
  f.finish=m=>{d.close();commit(m)};
  return f;
 }
 function settle(x){
  const income=x.kind==='income',verb=income?'received':'paid';
  const f=modal(x.name,`<small>Expected ${pretty(x.date)} · ${esc(format(x.amount,x.currency||'GBP'))}</small>
  <label>Amount ${verb} (${esc(x.currency||'GBP')})<input name="amount" type="number" min=".01" step=".01" inputmode="decimal" required value="${x.amount/100}"></label>
  <label>Date ${verb}<input name="date" type="date" max="${today}" required value="${today}"></label>
  ${income?'':method(x)}<button class="commit">Confirm ${verb}</button>`);
  f.onsubmit=e=>{
   e.preventDefault();const v=Object.fromEntries(new FormData(f)),amount=pennies(v.amount);
   if(!Number.isSafeInteger(amount)||amount<=0||v.date>today)return f.fail('Check the amount and date.');
   const a={id:x.legacy?x.id:uid(),name:x.name,date:v.date,currency:x.currency||'GBP',amount};
   if(x.series||x.scheduleId)Object.assign(a,{scheduleId:x.series||x.scheduleId,scheduleMonth:x.scheduleMonth});
   if(income)a.received=true;else Object.assign(a,{category:x.category||'Other',priority:x.priority||'',method:v.method});
   if(x.legacy)Object.assign(s.income.find(y=>y.id===x.id),a);
   else s[x.kind].push(a);
   f.finish(v.date.slice(0,7));
  };
 }
 function method(x){return '<label>Payment method<select name="method">'+choices([['cash','Cash / debit'],['credit','Credit card']],x.method)+'</select></label>'}
 function plan(x={},mode='once',editing=false){
  const m=x.scheduleMonth||x.date?.slice(0,7)||month,salary=isSalary(x),fixed=editing||salary;
  const due=x.overrideDate||(editing?scheduledDate(m,x.day):x.date)|| (m===current?today:m+'-01');
  const f=modal((editing?'Edit schedule':'Schedule payment')+(editing?' · '+m:''),`
   <div class="duo"><select aria-label="Direction" name="kind" ${fixed?'disabled':''}>${choices([['expenses','Expense'],['income','Income']],x.kind)}</select>
   <select aria-label="Frequency" name="mode" ${editing?'disabled':''}>${choices([['once','Once'],['monthly','Monthly'],...(!salary?[['split','Pay in parts']]:[])],mode)}</select></div>
   <input aria-label="Description" name="name" required placeholder="What is it for?" maxlength="160" value="${esc(x.name)}" ${salary?'readonly':''}>
   <div class="duo"><select aria-label="Currency" name="currency">${options(x.currency||display)}</select><input name="amount" aria-label="Amount" placeholder="Amount" required type="number" inputmode="decimal" min=".01" step=".01" value="${x.amount?x.amount/100:''}"></div>
   <label id="parts">Number of monthly payments · enter the full total above<input name="parts" type="number" value="3" min="2" max="60" required></label>
   <label><span id="date-label">First due date</span><input name="date" type="date" required value="${due}"></label>
   <label class="check"><input type="checkbox" name="flex" ${editing&&!x.day&&!x.legacy?'checked':''}> No fixed day</label>
   <div class="duo" id="out-fields"><label>Category<select name="category">${choices(cats.map(c=>[c,c]),x.category||'Other')}</select></label>${method(x)}</div>
   <label class="check"><input type="checkbox" name="calendar" ${x.showChronos?'checked':''}> Show in Chronos</label>
   ${editing&&!x.once&&!x.legacy?'<select name="scope" aria-label="Apply changes to"><option value="month">This month only</option><option value="future">This and future months</option></select>':''}
   <button type="button" id="timing">Payment date rules</button>
   <div id="rules" hidden><label>Weekends<select name="weekend">${choices([['fixed','Keep date'],['previous','Previous working day'],['next','Next working day']],x.weekend)}</select></label>
   <label>Working days early<input name="early" type="number" min="0" max="7" value="${Number(x.early)||0}"></label>
   <label class="check"><input type="checkbox" name="holidays" ${x.bankHolidays!==false?'checked':''}> Skip UK bank holidays</label>
   <select name="region" aria-label="Region">${choices(Object.entries(regions),x.holidayRegion||'england-and-wales')}</select></div>
   <small id="projection"></small><button class="commit">Save schedule</button>
   ${editing?'<button type="button" id="stop">Cancel payment</button>':''}`);
  const el=f.elements,q=k=>f.querySelector('#'+k);
  q('timing').onclick=()=>q('rules').hidden=!q('rules').hidden;
  function read(){
   const v=Object.fromEntries(new FormData(f)),split=el.mode.value==='split',n=split?Number(v.parts):1;
   const date=el.date.value,from=date.slice(0,7),amount=pennies(v.amount||''),flex=el.flex.checked&&!split;
   const a={kind:el.kind.value,name:v.name.trim(),amount,currency:v.currency,category:v.category,method:v.method,day:flex?null:Number(date.slice(-2)),weekend:v.weekend,early:Number(v.early),bankHolidays:!!v.holidays,holidayRegion:v.region,showChronos:!!v.calendar&&!flex,flexible:flex,from,once:el.mode.value!=='monthly'};
   return {a,n,split,flex,date,scope:v.scope};
  }
  function preview(){
   const {a,n,split,flex,date,scope}=read();
   el.parts.disabled=q('parts').hidden=!split;
   el.flex.closest('label').hidden=split||x.legacy;
   el.date.disabled=flex;el.calendar.closest('label').hidden=flex||x.legacy;
   q('timing').hidden=flex||x.legacy;q('out-fields').hidden=a.kind==='income';
   q('date-label').textContent=isSalary(a)?'Official payday':split?'First payment':'Due date';
   if(editing)q('stop').textContent=x.part?'Cancel this instalment':scope==='future'?'Stop from this month':'Cancel this payment';
   q('projection').textContent=split&&n>=2&&n<=60&&date?Array.from({length:n},(_,i)=>pretty(scheduledDate(shift(a.from,i),a.day,a.weekend,a.early,a.holidayRegion,a.bankHolidays))+' · '+format(Math.floor(a.amount/n)+(i<a.amount%n?1:0),a.currency)).join('  /  '):flex?'Flexible · '+a.from:date?'Expected '+pretty(scheduledDate(a.from,a.day,a.weekend,a.early,a.holidayRegion,a.bankHolidays)):'Choose a date';
  }
  f.oninput=preview;preview();
  if(editing)q('stop').onclick=()=>{
   if(!confirm(q('stop').textContent+'?'))return;
   if(x.legacy)s.income=s.income.filter(y=>y.id!==x.id);
   if(x.series||x.scheduleId)s.schedules.push({series:x.series||x.scheduleId,kind:x.kind,from:m,paused:true,onlyMonth:el.scope?.value==='future'?null:m});
   f.finish(m);
  };
  f.onsubmit=e=>{
   e.preventDefault();const {a,n,split,date,scope}=read();
   if(!a.name||!a.from||!Number.isSafeInteger(a.amount)||a.amount<n)return f.fail('Enter a name and at least one penny per payment.');
   if(!/^20[0-9]{2}-/.test(a.from))return f.fail('Choose a year from 2000 to 2099.');
   
   if(editing&&a.from!==m)return f.fail('Keep the payment in '+m+'.');
   if(x.legacy){Object.assign(s.income.find(y=>y.id===x.id),{date,name:a.name,currency:a.currency,amount:a.amount,received:false});return f.finish(m)}
   if(isSalary(a)&&(split||(!editing&&plannedFor(s,a.from).some(isSalary))))return f.fail('Edit your existing payslip or use a different income name.');
   for(let i=0;i<n;i++){
    const from=shift(a.from,i),series=editing?x.series:uid();
    const item={...a,series,from,amount:Math.floor(a.amount/n)+(i<a.amount%n?1:0),paused:false};
    if(split)Object.assign(item,{part:i+1,parts:n});
    if(editing&&x.part)Object.assign(item,{part:x.part,parts:x.parts});
    if(scope==='month')item.onlyMonth=from;
    if(scope==='future')s.schedules=s.schedules.filter(y=>y.series!==series||y.onlyMonth!==from);
    s.schedules.push(item);
    if(item.once&&!editing)s.schedules.push({...item,from:shift(from,1),paused:true});
   }
   f.finish(a.from);
  };
 }
 function click(b){
  const a=b.dataset;
  if(a.settle!=null)settle(rows[+a.settle]);
  else if(a.adjust!=null){const x=rows[+a.adjust];plan(x,x.once||x.legacy?'once':'monthly',true)}
  else if(a.next!=null){
   const x=paid[+a.next],m=shift(month,1),y=plannedFor(s,m).find(t=>t.series===x.series);
   if(y)plan(y,'monthly',true);else alert('No further payments scheduled.');
  }else if(a.newplan==='salary'){
   const x=plannedFor(s,month).find(isSalary);
   if(x?.actual){const next=plannedFor(s,shift(month,1)).find(isSalary);if(next)plan(next,'monthly',true);else alert('This payslip is already recorded. Select another month to add one.')}
   else if(x)plan(x,x.once?'once':'monthly',true);
   else plan({name:'Salary',kind:'income',currency:'GBP',date:month+'-28',weekend:'previous',early:1,showChronos:true},'monthly');
  }else if(a.newplan)plan({},a.newplan==='expenses'?'once':a.newplan);
  else return false;
  return true;
 }
 return {click,list,page,pending,plan};
}
