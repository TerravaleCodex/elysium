// Approximate geocentric lunar phase angle (Meeus, Astronomical Algorithms, ch. 48).
// Signed cosine gives the projected radius of the terminator on a sphere.
export function moonPhase(now=Date.now()){
 const d=now/86400000-10957.5; // days since J2000 noon UTC
 const rad=Math.PI/180,sin=a=>Math.sin(a*rad);
 const D=297.8501921+12.19074912*d;
 const M=357.5291092+.98560028*d;
 const L=134.9633964+13.06499295*d;
 const theta=D+6.289*sin(L)-2.1*sin(M)+1.274*sin(2*D-L)+.658*sin(2*D)+.214*sin(2*L)+.11*sin(D);
 const angle=(theta%360+360)%360;
 const names=['New moon','Waxing crescent','First quarter','Waxing gibbous','Full moon','Waning gibbous','Last quarter','Waning crescent'];
 const cos=Math.cos(angle*rad);
 // Reserve the primary phase names for roughly half a day either side.
 const quarter=Math.round(angle/90);
 const index=Math.abs(angle-quarter*90)<=6?quarter*2%8:2*Math.floor(angle/90)+1;
 return {name:names[index],light:(1-cos)/2,waning:angle>180,cos};
}
export function paintMoon(){
 const moon=document.querySelector('.moon');
 if(!moon)return;
 const {name,light,waning,cos}=moonPhase();
 const label=name+' · '+Math.round(light*100)+'% lit';
 moon.title=label;
 moon.style.setProperty('--glow',(.07+light*.35).toFixed(3));
 moon.innerHTML=`<svg viewBox="0 0 100 100" aria-hidden="true">
 <defs><radialGradient id="pearl" cx=".38" cy=".28" r=".76">
 <stop stop-color="#fff9e2"/><stop offset=".68" stop-color="#e6d2ff"/><stop offset="1" stop-color="#a99ccf"/>
 </radialGradient></defs>
 <g transform="${waning?'translate(100 0) scale(-1 1)':''}">
 <path fill="url(#pearl)" d="M50 0 A50 50 0 0 1 50 100 A${50*Math.abs(cos)} 50 0 0 ${cos<0?1:0} 50 0Z"/>
 </g></svg>`;
 document.querySelector('#phase').textContent='Now · '+label;
}
