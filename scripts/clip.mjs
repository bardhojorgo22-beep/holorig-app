#!/usr/bin/env node
/**
 * The 28-second vertical clip (MP4, 1080x1920, no sound) that shows the shop builder: the PC goes together, the shop's
 * prices, a problem with its fix, the order. Recorded from the built site with Chrome's own MP4 recorder.
 *   npm run build && npm run preview, then: BASE=http://127.0.0.1:4173 node scripts/clip.mjs sq   (or en)
 * Needs Google Chrome and a computer with a graphics chip. Writes holorig-<language>.mp4 here (don't commit it: 15 MB).
 */
import { writeFileSync } from "node:fs";
import { chromium } from "playwright";

const LANG = process.argv[2] === "en" ? "en" : "sq", BASE = process.env.BASE ?? "http://127.0.0.1:4173";
const T={sq:{url:'/shop/demo-sq/',c:[['Klienti e ndërton','PC-në në 3D'],['Me pjesët dhe','çmimet tuaja'],['Kontrollon nëse','pjesët përputhen'],['Porosia ju vjen','e plotë në WhatsApp']],end:['Ndërtues PC-je në 3D','për dyqanin tuaj'],demo:'Demo me çmime shembull'},
 en:{url:'/shop/demo/',c:[['Customers build','their PC in 3D'],['Your parts,','your prices'],['It checks that','the parts fit'],['You get the full','order on WhatsApp']],end:['A 3D PC builder','for your shop'],demo:'Demo with example prices'}}[LANG];
const b=await chromium.launch({channel:'chrome',headless:true,args:['--ignore-gpu-blocklist','--enable-gpu']});
const PH={viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true};
const ready=p=>p.waitForFunction(()=>document.body.dataset.ready==='1',null,{timeout:60000});
// screens
const s=await(await b.newContext(PH)).newPage(); await s.addInitScript(()=>localStorage.setItem('holorig.intro','done')); await s.goto(BASE+T.url); await ready(s); await s.waitForTimeout(7000);
const shots=[]; const skip=s.locator('text=/^(Kapërce|Skip)$/').first(); if(await skip.count()) await skip.click().catch(()=>{});
await s.evaluate(()=>document.querySelector('.row')?.scrollIntoView({block:'start'})); await s.evaluate(()=>scrollBy(0,-70)); await s.waitForTimeout(600); shots.push(await s.screenshot({type:'jpeg',quality:88}));
const good=await s.evaluate(()=>JSON.parse(JSON.stringify(window.holorig.build))); await s.evaluate(()=>{scrollTo(0,0);const h=window.holorig;h.setBuild({...h.build,motherboard:'asus-prime-b550m-k-wifi'})}); await s.waitForTimeout(4500); shots.push(await s.screenshot({type:'jpeg',quality:88}));
await s.evaluate(g=>window.holorig.setBuild(g),good); await s.waitForTimeout(4000); await s.locator('.send').click(); await s.waitForTimeout(700); shots.push(await s.screenshot({type:'jpeg',quality:88}));
// film
const p=await(await b.newContext({viewport:{width:540,height:960},deviceScaleFactor:2,isMobile:true,hasTouch:true})).newPage(); p.on('pageerror',e=>console.log('ERR',e.message)); await p.goto(BASE+T.url); await ready(p);
await p.addStyleTag({content:'.site-header{display:none!important}.stage{position:fixed!important;inset:0!important;width:540px!important;height:960px!important;max-height:none!important;z-index:999}.stage>*:not(canvas):not(:has(canvas)){display:none!important}'}); await p.evaluate(()=>{const s=window.holorig.view.stage;s.ratioFor=()=>2;s.resize();}); await p.waitForTimeout(9000);
const out=await p.evaluate(async({T,imgs})=>{
 const W=1080,H=1920,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d',{alpha:false}); const v=window.holorig.view, gl=[...document.querySelectorAll('.stage canvas')].sort((a,b)=>b.width*b.height-a.width*a.height)[0];
 const im=await Promise.all(imgs.map(async s=>{const i=new Image();i.src='data:image/jpeg;base64,'+s;await i.decode();return createImageBitmap(i)}));
 const stream=c.captureStream(30),rec=new MediaRecorder(stream,{mimeType:'video/mp4;codecs=avc1.640028',videoBitsPerSecond:4.5e6}),parts=[];rec.ondataavailable=e=>parts.push(e.data);
 const cats=['case','psu','motherboard','cpu','ram','storage','cooler','gpu'];
 v.resetView?.(); v.setPower(true); await new Promise(r=>setTimeout(r,1500));
 const ease=x=>1-Math.pow(1-Math.min(1,Math.max(0,x)),3); const F='"Segoe UI", system-ui, sans-serif';
 const cap=(lines,t,d)=>{const a=ease(t/.5)*(1-ease((t-d+.35)/.35));g.globalAlpha=a;g.textAlign='center';g.fillStyle='#fff';g.shadowColor='rgba(0,0,0,.55)';g.shadowBlur=28;g.font='800 98px '+F;lines.forEach((l,i)=>g.fillText(l,W/2,220+i*112+(1-ease(t/.5))*40));g.shadowBlur=0;g.globalAlpha=1;};
 const drawGl=()=>{const tt=(performance.now()-t0)/1000,k=Math.max(W/gl.width,H/gl.height)*(1.16+Math.min(tt,13)*.012);v.stage.pcRoot.rotation.y=Math.sin(tt*.45)*.28;g.drawImage(gl,(W-gl.width*k)/2,(H-gl.height*k)/2+130,gl.width*k,gl.height*k);const s=g.createLinearGradient(0,0,0,520);s.addColorStop(0,'rgba(10,6,20,.75)');s.addColorStop(1,'rgba(10,6,20,0)');g.fillStyle=s;g.fillRect(0,0,W,520);};
 const small=t=>{g.textAlign='center';g.font='500 34px '+F;g.fillStyle='rgba(255,255,255,.75)';g.fillText(t,W/2,H-60);};
 const SC=[13.4,3.8,4,4.2,3.2]; let n=0,last=-1; const total=SC.reduce((a,b)=>a+b);
 rec.start(500); const t0=performance.now();
 await new Promise(done=>{const f=()=>{const t=(performance.now()-t0)/1000; if(t>=total){done();return;} let k=0,u=t;while(u>=SC[k]){u-=SC[k];k++;}
  if(k===0||k===4){ if(k===0){const step=Math.floor((u-1.5)/1.05);if(step!==last&&step>=0&&step<cats.length){last=step;if(step===0)v.setPower(false);v.setStaged(cats.slice(0,step+1),step>0);} if(u>11&&last<99){last=99;v.setStaged(null,true);v.setPower(true);} } drawGl();
   if(k===0)cap(T.c[0],u,13.4); else {const a=ease(u/.5);g.fillStyle=`rgba(10,6,20,${.68*a})`;g.fillRect(0,0,W,H);g.globalAlpha=a;g.fillStyle='#fff';g.textAlign='center';g.font='800 150px '+F;g.fillText('HoloRig',W/2,860);g.font='600 66px '+F;T.end.forEach((l,i)=>g.fillText(l,W/2,990+i*84));g.globalAlpha=1;}
  } else { drawGl(); g.fillStyle='rgba(14,8,26,.82)';g.fillRect(0,0,W,H); const i=im[k-1],w=790,h=w*i.height/i.width,a=ease(u/.55),x=(W-w)/2,y=430+(1-a)*260,ph=1380; g.globalAlpha=a; g.save();g.beginPath();g.roundRect(x-12,y-12,w+24,ph+24,62);g.fillStyle='#05040a';g.fill();g.beginPath();g.roundRect(x,y,w,ph,50);g.clip();g.drawImage(i,x,y-Math.max(0,h-ph)*ease((u-1)/2.2),w,h);g.restore();g.globalAlpha=1;cap(T.c[k],u,SC[k]); }
  small(T.demo); n++; requestAnimationFrame(f);};requestAnimationFrame(f);});
 await new Promise(r=>{rec.onstop=r;rec.stop();}); const buf=new Uint8Array(await new Blob(parts).arrayBuffer());let s='';for(let i=0;i<buf.length;i+=32768)s+=String.fromCharCode(...buf.subarray(i,i+32768));return{fps:n/total,gl:[gl.width,gl.height],b64:btoa(s)};
},{T,imgs:shots.map(x=>x.toString('base64'))});
writeFileSync(`holorig-${LANG}.mp4`,Buffer.from(out.b64,'base64')); console.log('fps',out.fps.toFixed(1),out.gl,'MB',(out.b64.length*.75/1e6).toFixed(1));
await b.close();
