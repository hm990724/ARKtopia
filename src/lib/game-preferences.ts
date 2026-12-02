export const PREFERENCES_KEY='arktopia:preferences';
export const audioChannels=['master','music','effects','ambient','warning'] as const;
export type AudioChannel=typeof audioChannels[number];
export type GamePreferences={
 quality:'auto'|'low'|'standard'|'high';
 shake:boolean;
 flashes:boolean;
 volume:Record<AudioChannel,number>;
};
export const defaultPreferences:GamePreferences={
 quality:'auto',shake:true,flashes:true,volume:{master:0,music:32,effects:75,ambient:42,warning:70},
};

export function parsePreferences(raw:string|null):GamePreferences {
 try{
  const saved=JSON.parse(raw??'null') as Partial<GamePreferences>|null;
  const volume={...defaultPreferences.volume};
  for(const channel of audioChannels){
   const amount=saved?.volume?.[channel];
   if(typeof amount==='number'&&Number.isFinite(amount))volume[channel]=Math.round(Math.min(100,Math.max(0,amount)));
  }
  return {
   quality:saved?.quality==='low'||saved?.quality==='standard'||saved?.quality==='high'?saved.quality:'auto',
   shake:saved?.shake!==false,flashes:saved?.flashes!==false,volume,
  };
 }catch{return defaultPreferences}
}
