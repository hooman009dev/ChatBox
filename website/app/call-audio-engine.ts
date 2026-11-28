export type AudioConnection={engine:'livekit';url:string;room:string;identity:string;userId:string;generation:string;token:string;expiresAt:number};
export type AudioPeerTrack={id:string;userId:string;source:'microphone';kind:'audio';stream:MediaStream};
export interface CallAudioEngine {
 readonly ready:boolean;
 readonly received:string[];
 connect(connection:AudioConnection):Promise<void>;
 setMicrophone(enabled:boolean):Promise<MediaStream|null>;
 close():void;
}
