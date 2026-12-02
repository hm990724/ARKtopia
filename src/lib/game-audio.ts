import {defaultPreferences,type AudioChannel,type GamePreferences} from './game-preferences';

type Bus=Exclude<AudioChannel,'master'>;
let context:AudioContext|null=null;
let master:GainNode|null=null;
let buses:Record<Bus,GainNode>|null=null;
let preferences=defaultPreferences;
let ambience:GainNode|null=null;
let score:GainNode|null=null;
let filter:BiquadFilterNode|null=null;
let scene='quiet';
let paused=false;

function updateMix(){
 if(!context||!master||!buses||!ambience||!score||!filter)return;
 const time=context.currentTime;
 master.gain.setTargetAtTime(paused?0:preferences.volume.master/100,time,.08);
 for(const channel of Object.keys(buses) as Bus[])buses[channel].gain.setTargetAtTime(preferences.volume[channel]/100,time,.08);
 ambience.gain.setTargetAtTime(scene==='quiet'?0:scene==='rail'?.043:.035,time,.35);
 score.gain.setTargetAtTime(scene==='quiet'?0:.017,time,.6);
 filter.frequency.setTargetAtTime(scene==='cctv'?560:scene==='rail'?155:260,time,.35);
}

function openAudio():AudioContext|null{
 if(!preferences.volume.master||paused)return null;
 try{
  if(!context){
   const ctx=new AudioContext();
   context=ctx;
   master=ctx.createGain();
   master.gain.value=0;
   master.connect(ctx.destination);
   const bus=()=>{const gain=ctx.createGain();gain.connect(master!);return gain;};
   buses={music:bus(),effects:bus(),ambient:bus(),warning:bus()};
   // Cache a small noise buffer for room tone. It is reused as the region changes.
   const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
   const data=buffer.getChannelData(0);
   let previous=0;
   for(let i=0;i<data.length;i++){previous=(previous+(Math.random()*2-1)*.05)/1.05;data[i]=previous;}
   const noise=ctx.createBufferSource();
   noise.buffer=buffer;noise.loop=true;
   filter=ctx.createBiquadFilter();filter.type='lowpass';filter.Q.value=.45;
   ambience=ctx.createGain();ambience.gain.value=0;
   noise.connect(filter).connect(ambience).connect(buses.ambient);
   noise.start();
   score=ctx.createGain();score.gain.value=0;score.connect(buses.music);
   for(const frequency of [49,73.42]){
    const oscillator=ctx.createOscillator();
    oscillator.type='sine';oscillator.frequency.value=frequency;
    oscillator.connect(score);oscillator.start();
   }
  }
  if(context.state==='suspended')void context.resume().catch(()=>{});
  updateMix();
  return context;
 }catch{return null}
}

export function setAudioPreferences(next:GamePreferences){preferences=next;updateMix();}
export function setAudioScene(next:string,isPaused=false){
 scene=next;paused=isPaused;
 updateMix();
 if(paused||!preferences.volume.master)void context?.suspend().catch(()=>{});
 else if(context?.state==='suspended')void context.resume().catch(()=>{});
}
export function playGameTone(frequency=540,duration=.11,channel:Bus='effects',settings?:{pan?:number;delay?:number;fall?:number;gain?:number}){
 const ctx=openAudio();
 if(!ctx||!buses||!preferences.volume[channel])return;
 const tone=ctx.createOscillator(),gain=ctx.createGain();
 const begin=ctx.currentTime+(settings?.delay??0);
 const end=begin+duration;
 tone.type='triangle';tone.frequency.setValueAtTime(frequency,begin);
 if(settings?.fall)tone.frequency.exponentialRampToValueAtTime(settings.fall,end);
 gain.gain.setValueAtTime(.0001,begin);
 gain.gain.linearRampToValueAtTime(settings?.gain??.04,begin+Math.min(.012,duration/3));
 gain.gain.exponentialRampToValueAtTime(.0001,end);
 tone.connect(gain);
 const pan=settings?.pan===undefined?null:ctx.createStereoPanner();
 if(pan){pan.pan.value=Math.max(-1,Math.min(1,settings?.pan??0));gain.connect(pan).connect(buses[channel]);}
 else gain.connect(buses[channel]);
 tone.onended=()=>{tone.disconnect();gain.disconnect();pan?.disconnect()};
 tone.start(begin);tone.stop(end);
}

export function closeGameAudio(){
 if(context&&context.state!=='closed')void context.close().catch(()=>{});
 context=null;master=null;buses=null;ambience=null;score=null;filter=null;
}
