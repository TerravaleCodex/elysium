const HK=(()=>{
 const api='https://elysium-api.hu-cz-yeovil.workers.dev/haruki/schedule',zone='Europe/London';
 const uk=t=>new Date(t).toLocaleDateString('sv-SE',{timeZone:zone});
 const add=(k,n)=>new Date(Date.parse(k)+86400000*n).toISOString().slice(0,10);
 const monday=k=>add(k,-((new Date(k).getUTCDay()+6)%7));
 const fmt=(k,options={day:'numeric',month:'short'})=>new Date(k).toLocaleDateString('en-GB',{...options,timeZone:'UTC'});
 const clock=t=>new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:zone});
 function stamp(k,h){
   if(!h)return '';
   for(const offset of ['+00:00','+01:00']){
     const d=new Date(k+'T'+h+offset);
     if(Number.isFinite(+d)&&uk(d)===k&&clock(d)===h)return d.toISOString();
   }
   return '';
 }
 async function read(){
   const r=await fetch(api,{cache:'no-store',credentials:'omit'});
   if(!r.ok)throw Error('Schedule unavailable');
   return r.json();
 }
 function coverURL(value){
   try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password?u.href:''}catch{return ''}
 }
 function coverImage(url){
   return new Promise(resolve=>{
     const img=new Image();
     const timer=setTimeout(()=>finish(null),5000);
     function finish(result){clearTimeout(timer);img.onload=img.onerror=null;resolve(result)}
     img.crossOrigin='anonymous';img.referrerPolicy='no-referrer';
     img.onload=()=>finish(img.naturalWidth&&img.naturalHeight?img:null);
     img.onerror=()=>finish(null);img.src=url;
   });
 }
 async function poster(canvas,week,events,size,art,source=url=>url){
   const [w,h]=size.split('x').map(Number),wide=w>h;
   const pic=new Image();pic.src='haruki/'+art+'.webp';await pic.decode();
   canvas.width=w;canvas.height=h;
   const c=canvas.getContext('2d'),g=c.createLinearGradient(0,0,w,h);
   g.addColorStop(0,'#191429');g.addColorStop(1,'#513052');c.fillStyle=g;c.fillRect(0,0,w,h);
   function text(s,x,y,font,color='#fff6f5',max=w-110){c.fillStyle=color;c.font=font;c.fillText(s,x,y,max)}
   // Mask only border-connected white in the export layer. Preserve pale costume details.
   const layer=document.createElement('canvas'),W=layer.width=pic.width,H=layer.height=pic.height;
   const ctx=layer.getContext('2d');ctx.drawImage(pic,0,0);
   if(art!=='haru'){
     const pixels=ctx.getImageData(0,0,W,H),p=pixels.data,q=new Int32Array(W*H);
     let a=0,b=0;
     function visit(i){
       const j=i*4;
       if(p[j+3]&&Math.min(p[j],p[j+1],p[j+2])>232){p[j+3]=0;q[b++]=i}
     }
     for(let i=0;i<W;i++){visit(i);visit(W*(H-1)+i)}
     for(let i=0;i<H;i++){visit(i*W);visit(i*W+W-1)}
     while(a<b){const i=q[a++];visit(i-1);visit(i+1);visit(i-W);visit(i+W)}
     ctx.putImageData(pixels,0,0);
   }
   const full=art==='full',chibi=art==='haru',story=h===1920;
   const top=wide?305:story?620:428,width=wide?985:w-112;
   const cx=wide?430:245,cy=wide?513:top*.52,r=wide?372:222;
   const light=c.createRadialGradient(cx,cy,0,cx,cy,r*1.55);
   light.addColorStop(0,'#e8c4e6');light.addColorStop(.62,'#a178ba99');light.addColorStop(1,'#8152ac00');
   c.fillStyle=light;c.fillRect(0,0,w,h);
   c.strokeStyle='#ffdfec88';c.lineWidth=2;
   for(const radius of [r,r+14]){c.beginPath();c.arc(cx,cy,radius,0,Math.PI*2);c.stroke()}
   for(let i=0;i<24;i++){
     const angle=i*Math.PI/12;
     text('✦',cx+Math.cos(angle)*(r+14)-10,cy+Math.sin(angle)*(r+14)+9,'26px Georgia','#f4d9ea');
   }
   const iw=wide?(full?894:chibi?742:910):story?(full?525:chibi?480:470):full?365:chibi?322:380;
   const ih=iw*H/W,y=wide?(full?-173:chibi?100:78):(full?10-iw*.25:14);
   c.save();
   if(!wide){c.beginPath();c.rect(0,0,w,top);c.clip()}
   c.shadowColor='#10091d88';c.shadowBlur=28;c.shadowOffsetY=18;
   c.drawImage(layer,cx-iw/2,y,iw,ih);c.restore();
   if(!wide&&full&&!story){
     const fade=c.createLinearGradient(0,top-82,0,top);
     fade.addColorStop(0,'#25193200');fade.addColorStop(1,'#251932');
     c.fillStyle=fade;c.fillRect(0,top-82,490,82);
   }
   c.save();c.translate(wide?820:465,wide?0:top/2-150);
   const limit=wide?width:512;
   text('☾   H A R U K I   K U R O S U N E',56,79,'bold 28px sans-serif','#edcce3',limit);
   text('Stream schedule',51,184,'italic '+(wide?102:72)+'px Georgia','#fff6fa',limit);
   text(fmt(week)+' – '+fmt(add(week,6),{day:'numeric',month:'short',year:'numeric'})+'   /   UK TIME',56,251,'28px monospace','#e0c8e8',limit);
   c.restore();
   c.translate(wide?820:0,0);
   const rows=[];
   for(let i=0;i<7;i++){const d=add(week,i),items=events.filter(e=>uk(e.at)===d);for(const e of items.length?items:[null])rows.push({d,e})}
   const gap=(h-top-105)/rows.length;
   if(gap<51)throw Error('Too many sessions for this layout. Choose Story or reduce the number of entries.');
   const covers=new Map();
   await Promise.all([...new Set(rows.map(({e})=>coverURL(e?.art)).filter(Boolean))].map(async url=>covers.set(url,await coverImage(await source(url)))));
   let skipped=0;
   rows.forEach(({d,e},i)=>{
     const yy=top+i*gap;
     c.fillStyle=i%2?"#201327bc":"#291d36df";c.beginPath();c.roundRect(54,yy,width,gap-8,13);c.fill();
     const img=covers.get(coverURL(e?.art));
     if(e?.art&&!img)skipped++;
     if(img){
       c.save();c.clip();
       const right=54+width,banner=320,height=gap-8;
       const scale=Math.max(banner/img.naturalWidth,height/img.naturalHeight);
       const dw=img.naturalWidth*scale,dh=img.naturalHeight*scale;
       c.beginPath();c.rect(right-banner,yy,banner,height);c.clip();
       c.globalAlpha=.76;
       c.drawImage(img,right-(banner+dw)/2,yy+(height-dh)*.36,dw,dh);
       const shade=c.createLinearGradient(right-banner,0,right,0);
       shade.addColorStop(0,'#261931');shade.addColorStop(.55,'#261931ad');shade.addColorStop(1,'#26193111');
       c.globalAlpha=1;c.fillStyle=shade;c.fillRect(right-banner,yy,banner,height);c.restore();
     }
     const available=width-340-(img?155:0);
     text(fmt(d,{weekday:'short',day:'numeric'}).toUpperCase(),76,yy+gap*.56,'bold 26px monospace','#e0bce5',132);
     if(e)text(clock(e.at),235,yy+gap*.56,'bold 29px monospace','#fff',110);
     const label=e?((e.status==='Published'?'':e.status.toUpperCase()+' · ')+e.title):'—';
     const sub=e?[e.game,e.guest].filter(Boolean).join(' · '):'';
     text(label+(gap<76&&sub?' / '+sub:''),370,yy+gap*(sub&&gap>=76?.43:.56),'bold 31px sans-serif',e?.status==='Cancelled'?'#ffaebc':'#fff',available);
     if(gap>=76)text(sub,370,yy+gap*.78,'23px sans-serif','#d4c2de',available);
   });
   text('twitch.tv/Haruki_Kurosune_VT',56,h-44,'28px monospace');
   return skipped;
 }
 return {api,uk,add,monday,fmt,clock,stamp,read,poster,coverURL};
})();
