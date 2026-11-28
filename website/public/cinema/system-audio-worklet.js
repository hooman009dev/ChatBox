class ChatBoxScreenAudio extends AudioWorkletProcessor{
 constructor(){super();this.data=new Float32Array(192000);this.read=0;this.write=0;this.count=0;this.port.onmessage=event=>{const input=event.data;for(let i=0;i<input.length;i++){if(this.count===this.data.length){this.read=(this.read+2)%this.data.length;this.count-=2;}this.data[this.write]=input[i];this.write=(this.write+1)%this.data.length;this.count++;}};}
 process(_input,outputs){const channels=outputs[0];for(let frame=0;frame<channels[0].length;frame++){for(let channel=0;channel<2;channel++){let sample=0;if(this.count){sample=this.data[this.read];this.read=(this.read+1)%this.data.length;this.count--;}if(channels[channel])channels[channel][frame]=sample;}}return true;}
}
registerProcessor('chatbox-screen-audio',ChatBoxScreenAudio);
