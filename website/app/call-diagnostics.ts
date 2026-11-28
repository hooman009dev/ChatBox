// Call transport helpers. No logging, recording or diagnostic export.
export function callLog(..._args:unknown[]){}
export function callError(..._args:unknown[]){}
export function resetCallLog(){}
export class CallCandidateOutbox {
  private queue:RTCIceCandidateInit[]=[];private callId:string|null=null;private busy=false;private stopped=false;private retry:ReturnType<typeof setTimeout>|null=null;
  constructor(private send:(id:string,candidate:RTCIceCandidateInit)=>Promise<unknown>){}
  add(candidate:RTCIceCandidateInit){if(this.stopped)return;if(this.queue.length>=128){callLog('candidate-queue-full');return;}this.queue.push(candidate);void this.flush();}
  activate(id:string){if(this.stopped)return;this.callId=id;void this.flush();}
  stop(){this.stopped=true;this.queue=[];if(this.retry)clearTimeout(this.retry);}
  private async flush(){if(this.busy||this.stopped||!this.callId)return;this.busy=true;try{while(this.queue.length&&!this.stopped){await this.send(this.callId,this.queue[0]);this.queue.shift();callLog('candidate-sent');}}catch(e){callError('candidate-send-error',e);if(!this.stopped&&!this.retry)this.retry=setTimeout(()=>{this.retry=null;void this.flush();},1500);}finally{this.busy=false;}}
}
export function observeCallPeer(pc:RTCPeerConnection,onState:(state:RTCPeerConnectionState)=>void){
 const update=()=>onState(pc.connectionState);pc.addEventListener('connectionstatechange',update);update();return()=>pc.removeEventListener('connectionstatechange',update);
}
