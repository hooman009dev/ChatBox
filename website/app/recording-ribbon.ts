/** A bounded six-second microphone history. New sound enters at the right. */
export class RecordingHistory {
  private points: {at:number;level:number}[]=[];
  readonly windowMs=6000;
  reset(){this.points=[];}
  add(level:number,at:number){
    if(!Number.isFinite(at))return;
    if(this.points.length&&at<this.points[this.points.length-1].at)this.reset();
    this.points.push({at,level:Number.isFinite(level)?Math.max(0,Math.min(1,level)):0});
    while(this.points.length>2&&this.points[1].at<at-this.windowMs-150)this.points.shift();
  }
  value(at:number){
    const points=this.points;if(!points.length||at<points[0].at)return 0;
    let lo=0,hi=points.length-1;
    while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(points[mid].at<=at)lo=mid;else hi=mid-1;}
    const a=points[lo],b=points[lo+1];
    if(!b)return a.level*Math.max(0,1-(at-a.at-100)/250);
    const t=Math.max(0,Math.min(1,(at-a.at)/(b.at-a.at||1))),blend=t*t*(3-2*t);
    return a.level+(b.level-a.level)*blend;
  }
  path(now:number,layer:number,steps=96){
    const points=Array.from({length:steps+1},(_,i)=>{
      const u=i/steps,at=now-this.windowMs+u*this.windowMs;
      const level=(this.value(at-18)+this.value(at)*2+this.value(at+18))/4;
      const ripple=.72+.2*Math.sin(at/170+layer*.8)+.08*Math.sin(at/73-layer);
      const edge=Math.min(1,u*12,(1-u)*20+.2),amp=Math.pow(level,1.6)*(23-layer*4)*ripple*edge;
      return {x:u*320,y:30-amp,bottom:30+amp*(.72+.1*Math.sin(at/240+layer))};
    });
    let d='M0 30';
    for(let i=0;i<points.length-1;i++){const a=points[i],b=points[i+1];d+=`Q${a.x.toFixed(2)} ${a.y.toFixed(2)} ${((a.x+b.x)/2).toFixed(2)} ${((a.y+b.y)/2).toFixed(2)}`;}
    d+='L320 30';
    for(let i=points.length-1;i>0;i--){const a=points[i],b=points[i-1];d+=`Q${a.x.toFixed(2)} ${a.bottom.toFixed(2)} ${((a.x+b.x)/2).toFixed(2)} ${((a.bottom+b.bottom)/2).toFixed(2)}`;}
    return d+'L0 30Z';
  }
}
