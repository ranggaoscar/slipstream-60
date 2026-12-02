// Ephemeral spectator telemetry. Scores still sync via localStorage when BroadcastChannel is unavailable.
const TOPIC='slipstream60:whitepass:timing:v2';
function channel(){try{return new BroadcastChannel(TOPIC);}catch{return null;}}
export function uplink(){const bc=channel();let latest=null,at=0;
  if(bc)bc.onmessage=e=>{if(e.data?.type==='hello' && latest && (latest.phase!=='run'||Date.now()-at<3000))bc.postMessage(latest);};
  return data=>{at=Date.now();latest={type:'timing',...data};bc?.postMessage(latest);};
}
export function downlink(receive){const bc=channel();if(!bc)return;let last=0;
  bc.onmessage=e=>{if(e.data?.type!=='timing')return;last=Date.now();receive(e.data);};
  const hello=()=>bc.postMessage({type:'hello'});hello();window.addEventListener('focus',hello);
  setInterval(()=>{if(last && Date.now()-last>4200){last=0;receive(null);}hello();},1800);
}
