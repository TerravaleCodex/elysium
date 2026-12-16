// Public GOV.UK data only. No account information is sent.
export const regions={'england-and-wales':'England & Wales',scotland:'Scotland','northern-ireland':'Northern Ireland'};
let data=null,source='unavailable';
const key='elysium.public.uk-bank-holidays.v1';
function valid(x){return Object.keys(regions).every(k=>Array.isArray(x?.[k]?.events)&&x[k].events.length>0&&x[k].events.every(e=>typeof e.title==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(e.date)))}
export async function loadHolidays(){try{const r=await fetch('https://www.gov.uk/bank-holidays.json',{signal:AbortSignal.timeout(5000),credentials:'omit'});if(!r.ok)throw Error('Holiday source unavailable');const x=await r.json();if(!valid(x))throw Error('Invalid holiday data');data=x;source='live';try{localStorage.setItem(key,JSON.stringify(x))}catch{};return}catch{}try{const x=JSON.parse(localStorage.getItem(key));if(valid(x)){data=x;source='cached';return}}catch{}}
export function holidays(region='england-and-wales'){return data?.[region]?.events||[]}
export function holidayCoverage(region,year){return holidays(region).some(e=>e.date.startsWith(String(year)+'-'))}
export function holidayStatus(region,year){return !holidayCoverage(region,year)?'Official holiday data unavailable for this year · dates may need checking':source==='cached'?'Using cached GOV.UK bank holidays':'GOV.UK bank holidays · loaded'}
export function isHoliday(date,region){return holidays(region).some(e=>e.date===date)}
