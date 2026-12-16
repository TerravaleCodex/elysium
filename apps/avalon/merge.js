// Pure three-way merge: preserve independent edits; never silently resolve divergent fields.
export function mergeLibraries(base,local,remote){
 const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const conflicts=[];
 function pick(b,l,r,path){if(equal(l,r))return l;if(equal(l,b))return r;if(equal(r,b))return l;conflicts.push(path);return l}
 const maps=[base,local,remote].map(s=>new Map((s?.rows||[]).map(r=>[String(r.id),r])));
 const ids=new Set(maps.flatMap(m=>[...m.keys()]));
 const rows=[];
 for(const id of ids){const [b,l,r]=maps.map(m=>m.get(id));const row={id};for(const k of new Set([...Object.keys(b||{}),...Object.keys(l||{}),...Object.keys(r||{})])){if(k==='id'||k==='updated')continue;if(k==='ratings'){const values=Array.from({length:5},(_,i)=>pick(b?.ratings?.[i]??null,l?.ratings?.[i]??null,r?.ratings?.[i]??null,id+'.ratings.'+i));row[k]=values;continue}const v=pick(b?.[k],l?.[k],r?.[k],id+'.'+k);if(v!==undefined)row[k]=v}row.updated=[b?.updated,l?.updated,r?.updated].filter(Boolean).sort().pop()||null;rows.push(row)}
 return {payload:{rows,titleMode:pick(base?.titleMode,local?.titleMode,remote?.titleMode,'titleMode')||'english'},conflicts};
}
