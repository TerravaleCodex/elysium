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
 async function poster(canvas,week,events,size,art){
   const [w,h]=size.split('x').map(Number),wide=w>h;
   const pic=new Image();pic.src='haruki/'+art+'.webp';await pic.decode();
   canvas.width=w;canvas.height=h;
   const c=canvas.getContext('2d'),g=c.createLinearGradient(0,0,w,h);
   g.addColorStop(0,'#191429');g.addColorStop(1,'#513052');c.fillStyle=g;c.fillRect(0,0,w,h);
   function text(s,x,y,font,color='#fff6f5',max=w-110){c.fillStyle=color;c.font=font;c.fillText(s,x,y,max)}
   for(let i=0;i<85;i++)text('✦',i*421%w,i*119%h,'20px serif','#ffffff24');
   const iw=wide?650:355,ih=iw*pic.height/pic.width,x=w-iw-(wide?54:20),y=wide?(h-ih)/2:0;
   c.save();c.beginPath();c.roundRect(x,y,iw,wide?ih:340,65);c.clip();
   c.drawImage(pic,x,wide?y:Math.min(0,(340-ih)/2),iw,ih);c.restore();
   text('☾   H A R U K I   K U R O S U N E',56,84,'bold 29px sans-serif','#e4b9da',w-iw-100);
   text('Stream schedule',52,182,'italic 80px Georgia','#fff',w-iw-100);
   text(fmt(week)+' – '+fmt(add(week,6),{day:'numeric',month:'short',year:'numeric'})+'   /   UK TIME',56,253,'29px monospace','#d6c6e6',w-iw-100);
   const top=wide?306:370,width=wide?w-iw-180:w-112;
   const rows=[];
   for(let i=0;i<7;i++){const d=add(week,i),items=events.filter(e=>uk(e.at)===d);for(const e of items.length?items:[null])rows.push({d,e})}
   const gap=(h-top-105)/rows.length;
   if(gap<51)throw Error('Too many sessions for this layout. Choose Story or reduce the number of entries.');
   rows.forEach(({d,e},i)=>{
     const yy=top+i*gap;
     c.fillStyle='#140f2199';c.beginPath();c.roundRect(54,yy,width,gap-7,13);c.fill();
     text(fmt(d,{weekday:'short',day:'numeric'}).toUpperCase(),76,yy+gap*.56,'bold 26px monospace','#e0bce5',132);
     if(e)text(clock(e.at),235,yy+gap*.56,'bold 29px monospace','#fff',110);
     const label=e?((e.status==='Published'?'':e.status.toUpperCase()+' · ')+e.title):'—';
     const sub=e?[e.game,e.guest].filter(Boolean).join(' · '):'';
     text(label+(gap<76&&sub?' / '+sub:''),370,yy+gap*(sub&&gap>=76?.43:.56),'bold 31px sans-serif',e?.status==='Cancelled'?'#ffaebc':'#fff',width-340);
     if(gap>=76)text(sub,370,yy+gap*.78,'23px sans-serif','#d4c2de',width-340);
   });
   text('twitch.tv/Haruki_Kurosune_VT',56,h-44,'28px monospace');
 }
 return {api,uk,add,monday,fmt,clock,stamp,read,poster};
})();
