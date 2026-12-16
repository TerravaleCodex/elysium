// Reference rates in units per GBP. No financial records are transmitted.
const cacheKey='mammon.public.fx.v1';
export const currencies=['GBP','USD','EUR','PLN','CAD','AUD','NZD','CHF','JPY','SEK','NOK','DKK','CZK','HUF','INR','SGD','HKD','MXN','ZAR','BRL','KRW','CNY','ISK','IDR','ILS','MYR','PHP','RON','THB','TRY'];
export let fx={rates:{GBP:1},date:null,source:'unavailable'};
export async function loadFX(){try{const r=await fetch('https://api.frankfurter.dev/v1/latest?base=GBP',{credentials:'omit',signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error('FX unavailable');const d=await r.json();if(d.base!=='GBP'||!Number.isFinite(d.rates?.USD)||!d.date)throw Error('Invalid rates');fx={rates:{...d.rates,GBP:1},date:d.date,source:'reference'};try{localStorage.setItem(cacheKey,JSON.stringify(fx))}catch{};return}catch{}try{const c=JSON.parse(localStorage.getItem(cacheKey));if(c?.rates?.GBP===1&&c.date)fx={...c,source:'cached'}}catch{}}
export const rate=c=>fx.rates[c||'GBP'];
export function convert(n,from='GBP',to='GBP'){if(from===to)return n;const a=rate(from),b=rate(to);return a>0&&b>0?n/a*b:NaN}
export function format(n,c='GBP'){return Number.isFinite(n)?new Intl.NumberFormat('en-GB',{style:'currency',currency:c,minimumFractionDigits:2,maximumFractionDigits:2}).format(n/100):'Rate unavailable'}
export function options(selected='GBP'){return currencies.map(c=>'<option value="'+c+'" '+(c===selected?'selected':'')+'>'+c+'</option>').join('')}
