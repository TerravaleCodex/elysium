// Calendar-month schedules. Dates are local calendar dates, not UTC timestamps.
export function scheduledDate(month,day,weekend='fixed',early=0){
 if(day==null||day===''||Number(day)===0)return null;
 const [y,m]=month.split('-').map(Number),last=new Date(y,m,0).getDate();
 const d=new Date(y,m-1,Math.min(last,Math.max(1,Number(day))),12);
 const step=n=>d.setDate(d.getDate()+n);
 if(weekend==='previous')while(d.getDay()===0||d.getDay()===6)step(-1);
 if(weekend==='next')while(d.getDay()===0||d.getDay()===6)step(1);
 for(let i=0;i<Number(early);i++){step(-1);while(d.getDay()===0||d.getDay()===6)step(-1)}
 return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
export function plannedFor(s,month){
 const latest=new Map();
 for(const x of s.schedules||[]){if(x.from>month)continue;const old=latest.get(x.series);if(!old||old.from<=x.from)latest.set(x.series,x)}
 return [...latest.values()].filter(x=>!x.paused).map(x=>({...x,date:scheduledDate(month,x.day,x.weekend,x.early),scheduleMonth:month,actual:(s[x.kind]||[]).find(r=>r.scheduleId===x.series&&r.scheduleMonth===month)}));
}
