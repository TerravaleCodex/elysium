import {isHoliday} from '../uk-holidays.js?v=1';
// Calendar-month schedules. Dates are local calendar dates, not UTC timestamps.
export function scheduledDate(month,day,weekend='fixed',early=0,region='england-and-wales',bankHolidays=true){
 if(day==null||day===''||Number(day)===0)return null;
 const [y,m]=month.split('-').map(Number),last=new Date(y,m,0).getDate();
 const d=new Date(y,m-1,Math.min(last,Math.max(1,Number(day))),12);
 const step=n=>d.setDate(d.getDate()+n);
 const iso=()=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
 const closed=()=>d.getDay()===0||d.getDay()===6||(bankHolidays&&isHoliday(iso(),region));
 if(weekend==='previous')while(closed())step(-1);
 if(weekend==='next')while(closed())step(1);
 for(let i=0;i<Number(early);i++){step(-1);while(closed())step(-1)}
 return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
export const isSalary=x=>x?.kind==='income'&&/^(salary|payslip|net pay)$/i.test((x.name||'').trim());
export function plannedFor(s,month){
 const latest=new Map();
 for(const x of s.schedules||[]){if(x.from>month||x.onlyMonth)continue;const old=latest.get(x.series);if(!old||old.from<=x.from)latest.set(x.series,x)}
 for(const x of s.schedules||[]){if(x.onlyMonth===month&&latest.has(x.series)&&!latest.get(x.series).paused)latest.set(x.series,x)}
 const active=[...latest.values()].filter(x=>!x.paused);const salaries=active.filter(isSalary);const chosen=salaries.find(x=>(s.income||[]).some(r=>r.scheduleId===x.series&&r.scheduleMonth===month))||salaries.at(-1);return active.filter(x=>!isSalary(x)||x===chosen).map(x=>({...x,date:scheduledDate(x.overrideDate?.slice(0,7)||month,x.overrideDate?Number(x.overrideDate.slice(-2)):x.day,x.weekend,x.early,x.holidayRegion||'england-and-wales',x.bankHolidays!==false),scheduleMonth:month,actual:(s[x.kind]||[]).find(r=>r.scheduleId===x.series&&r.scheduleMonth===month)}));
}
