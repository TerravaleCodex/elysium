// Original pen-line landscape for the library masthead.
export function landscape(){
 let seed=17;
 const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
 const line=(x,y,w)=>`M${x|0} ${y|0}h${w|0}`;
 const tree=(x,y,h)=>`<path d="M${x} ${y} q-10 -${h*.38} 0 -${h} q10 ${h*.75} 0 ${h}Z"/>`;
 return `<svg viewBox="0 0 960 224" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
 <defs>
 <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#102231"/><stop offset=".55" stop-color="#395864"/><stop offset=".86" stop-color="#cc9969"/><stop offset="1" stop-color="#33515b"/></linearGradient>
 <radialGradient id="halo"><stop stop-color="#ffcc86" stop-opacity=".44"/><stop offset="1" stop-color="#ffdf9a" stop-opacity="0"/></radialGradient>
 <g id="pillar" fill="#20343b" stroke="#d7b888" stroke-width=".8"><path d="M0 0h11v3H9l1 44h2v4H-1v-4h2L2 3H0Z"/><path d="M3 5v40M6 5v40M0 4h10M0 47h10"/></g>
 </defs>
 <path fill="url(#sky)" d="M0 0h960v224H0z"/>
 <circle cx="647" cy="105" r="170" fill="url(#halo)"/>
 <g fill="#ffe5af">${repeat(102,()=>`<circle cx="${380+rand()*580|0}" cy="${rand()*107|0}" r="${rand()*.9+.24}"/>`)}
 <circle cx="647" cy="105" r="41"/></g>
 <g stroke="#f4d7a1" fill="none" stroke-width=".7" opacity=".7">
 <circle cx="647" cy="105" r="49"/><circle cx="647" cy="105" r="78"/>
 ${repeat(52,i=>`<path transform="rotate(${i*360/52} 647 105)" d="M647 52v-${i%4?4:15}"/>`)}
 <path d="M647 0v24l3-5-3-5-3 5 3 5 M522 105h250"/>
 <path opacity=".6" d="${repeat(55,()=>line(290+rand()*620,87+rand()*55,10+rand()*84))}"/>
 </g>
 ${['#586366','#364f55','#233e46'].map((color,j)=>{
 let y=125+j*14;
 const path=repeat(121,i=>{const x=i*8;return 'L'+x+' '+Math.round(y+Math.sin(i*.12+j)*12+Math.sin(i*.39+j)*6-rand()*5-Math.abs(x-647)*.09)});
 return `<path fill="${color}" stroke="#eac08b" stroke-width=".55" d="M0 182${path}V182Z"/>`}).join('')}
 <path fill="#24404b" d="M0 167h960v57H0z"/>
 <path stroke="#a7bbc0" opacity=".4" stroke-width=".65" d="${repeat(165,()=>line(rand()*940,167+rand()*57,rand()*42))}"/>
 <path stroke="#efd09a" opacity=".8" d="${repeat(55,()=>line(611+rand()*56,167+rand()*57,rand()*24))}"/>
 <g fill="#102832"><path d="M681 174l21-9 21-4 15-14 64-8 30-13 31 1 97-51v148H798l-25-18 13-11-44-13z"/>
 ${repeat(11,i=>tree(839+i*11,140-i*4,38+rand()*75))}
 ${tree(716,161,45)}${tree(705,166,34)}
 </g>
 <g transform="translate(729 91)" stroke="#e6c58f" stroke-width="1" fill="#152d36">
 <path d="M-9 60h112v4H-9zM-5 56H99v4H-5zM-2 52h98v4H-2z"/>
 ${repeat(6,i=>`<use href="#pillar" x="${i*16.5}" y="1"/>`)}
 <path d="M-5 0H99v-8H-5zM-10-8L47-30 104-8zM1-11l46-15 46 15zM-4-4H99"/>
 <path d="M47-24l3 6-3 5-3-5Z" fill="#f5d595"/>
 </g>
 <g fill="#0c2028"><path d="M0 92Q355 109 469 161l69 9 32 15-88 6 117 33H0Z"/>
 ${repeat(12,i=>tree(352+i*13,150+i*2,24+rand()*65))}
 <path d="M960 144l-29 12-33 28-70 12-47 28h179z"/></g>
 <path fill="none" stroke="#cdaf81" stroke-width=".75" opacity=".6" d="${repeat(56,()=>line(755+rand()*166,162+rand()*52,rand()*24))}"/>
 </svg>`;
}
