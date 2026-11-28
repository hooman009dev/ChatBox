"use client";
import {useEffect,useRef} from 'react';

/** Light cues follow drawing, gathering, coloring and docking, then settle. */
export function AuthAtmosphere({intro,reduced}:{intro:boolean;reduced:boolean}){
  const root=useRef<HTMLDivElement>(null),epoch=useRef<number|null>(null);
  useEffect(()=>{
    if(intro)epoch.current=performance.now();
    else if(epoch.current===null)epoch.current=performance.now()-11600;
    const node=root.current!,lights=[...node.querySelectorAll<HTMLElement>('.authLight')],bloom=node.querySelector<HTMLElement>('.authLightBloom')!;
    const motion=matchMedia('(prefers-reduced-motion: reduce)');
    let still=reduced||document.documentElement.dataset.renderQuality==='low'||motion.matches;
    let frame=0;
    const unit=(n:number)=>Math.max(0,Math.min(1,n)),ease=(n:number)=>{n=unit(n);return n*n*(3-2*n);};
    const mix=(a:number,b:number,p:number)=>a+(b-a)*p;
    // Finite gestures, rather than an orbit: arrive, accompany the stroke,
    // dip toward the pulled corner, then pause beside the completed dots.
    const cues=[
      [0,-1.35,-.72,-28],[700,-.9,-.4,-20],[2200,.62,-.55,14],
      [3000,.55,.4,28],[4150,-.46,.6,-30],[5600,-.48,.08,-18],[5900,-.48,.08,-18]
    ];
    const destinations=[[-.95,.62,-28,1.25],[.92,-.65,-28,1.16],[-.88,-.67,28,1.05],[.94,.72,26,1.2],[.12,-1,-13,1.35],[-.13,1.08,-13,1.3]];
    let collecting:Keyframe[][]|null=null;
    let bloomFrames:Keyframe[]=[];
    let mixedFrames:Keyframe[]=[];
    const tick=(now:number)=>{
      const t=Math.min(11000,!intro||still?11000:now-epoch.current!),gather=ease((t-5900)/1050),scatter=ease((t-7250)/1700),awaken=ease((t-6600)/900),settle=ease((t-8900)/2100);
      const rx=Math.min(innerWidth*.38,560),ry=Math.min(innerHeight*.34,330);
      if(!collecting)node.style.setProperty('--violet-awake',String(awaken));
      else mixedFrames.push({opacity:awaken});
      lights.forEach((light,index)=>{
        const purePurple=index>=4;
        const sign=index%2===0?1:-1,secondary=index===2||index===3;
        const next=cues.findIndex((cue,i)=>i<cues.length-1&&t<cues[i+1][0]);
        const segment=next<0?cues.length-2:next;
        const a=cues[segment],b=cues[Math.min(segment+1,cues.length-1)],p=ease((t-a[0])/(b[0]-a[0]||1));
        const cueX=mix(a[1],b[1],p)*sign,cueY=mix(a[2],b[2],p)*sign,cueAngle=mix(a[3],b[3],p)*sign;
        const approach=secondary?.72:1;
        const x0=purePurple?0:cueX*(1-gather)*approach,y0=purePurple?0:cueY*(1-gather)*approach;
        const spreadX=sign*(purePurple?.55:.68),spreadY=-sign*(purePurple?.6:.4);
        const destination=destinations[index];
        const x=mix(mix(x0,spreadX,scatter),destination[0],settle)*rx,y=mix(mix(y0,spreadY,scatter),destination[1],settle)*ry;
        const rotation=mix(mix(cueAngle,sign*-24,scatter),destination[2],settle);
        const dotPulse=[4500,5050,5600].reduce((sum,time)=>sum+Math.sin(unit((t-time)/340)*Math.PI),0);
        const scale=mix(.94-gather*.22+scatter*.18+dotPulse*.035,destination[3],settle);
        const strength=mix(purePurple?awaken*.72:(secondary?.25:.5)+gather*.22+dotPulse*.05,purePurple?.6:secondary?.4:.5,settle);
        const transform=`translate(-50%,-50%) translate(${x}px,${y}px) rotate(${rotation}deg) scale(${scale})`;
        if(collecting)collecting[index].push({transform,opacity:strength});
        else {light.style.transform=transform;light.style.opacity=String(strength);}
      });
      const pulse=unit((t-6600)/1450);
      const bloomFrame={opacity:Math.sin(pulse*Math.PI)*.7,transform:`translate(-50%,-50%) scale(${.3+pulse*2.1})`};
      if(collecting)bloomFrames.push(bloomFrame);
      else {bloom.style.opacity=String(bloomFrame.opacity);bloom.style.transform=bloomFrame.transform;node.dataset.settled=String(t>=11000);}
      if(!collecting&&intro&&!still&&t<11000&&!document.hidden)frame=requestAnimationFrame(tick);
    };
    let animations:Animation[]=[];
    let optimized=document.documentElement.dataset.renderQuality!=='ultra';
    const render=()=>{
      cancelAnimationFrame(frame);animations.forEach(a=>a.cancel());animations=[];
      if(optimized&&intro&&!still){
        // Calculate the finite choreography once; compositor interpolates the
        // painted light textures without JavaScript writes on every frame.
        collecting=lights.map(()=>[]);bloomFrames=[];mixedFrames=[];
        for(let t=0;t<=11000;t+=100)tick(epoch.current!+t);
        const options:KeyframeAnimationOptions={duration:11000,fill:'forwards'};
        animations=lights.map((light,i)=>light.animate(collecting![i],options));
        animations.push(bloom.animate(bloomFrames,options));
        lights.filter(light=>light.classList.contains('mixed')).forEach(light=>{
          const tint=document.createElement('span');tint.className='authMixedTint';light.append(tint);
          animations.push(tint.animate(mixedFrames,options));
        });
        collecting=null;
        const elapsed=Math.max(0,performance.now()-epoch.current!);
        animations.forEach(a=>{a.currentTime=elapsed;if(document.hidden)a.pause();});
        node.dataset.settled=String(elapsed>=11000);
        animations[0].onfinish=()=>{node.dataset.settled='true';};
      }else frame=requestAnimationFrame(tick);
    };
    const visibility=()=>{cancelAnimationFrame(frame);if(optimized){animations.forEach(a=>document.hidden?a.pause():a.play());}else if(!document.hidden)frame=requestAnimationFrame(tick);};
    const resize=()=>{node.querySelectorAll('.authMixedTint').forEach(n=>n.remove());render();};
    const motionChanged=()=>{
      const nextOptimized=document.documentElement.dataset.renderQuality!=='ultra';
      const nextStill=reduced||document.documentElement.dataset.renderQuality==='low'||motion.matches;
      if(nextOptimized===optimized&&nextStill===still)return;
      optimized=nextOptimized;still=nextStill;resize();
    };
    const qualityObserver=new MutationObserver(motionChanged);
    qualityObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-render-quality']});
    render();window.addEventListener('resize',resize);document.addEventListener('visibilitychange',visibility);motion.addEventListener('change',motionChanged);
    return()=>{qualityObserver.disconnect();cancelAnimationFrame(frame);animations.forEach(a=>a.cancel());node.querySelectorAll('.authMixedTint').forEach(n=>n.remove());window.removeEventListener('resize',resize);document.removeEventListener('visibilitychange',visibility);motion.removeEventListener('change',motionChanged);};
  },[intro,reduced]);
  return <div ref={root} className="authAtmosphere" data-intro={intro} aria-hidden="true">
    {['cyan','cyan','mixed','mixed','purple','purple'].map((kind,index)=><i key={index} className={`authLight ${kind}`}/>)}<i className="authLightBloom"/>
  </div>;
}
