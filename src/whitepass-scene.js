import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { actAt } from './game.js';
import { frameCamera } from './flight-camera.js';

const X=3.25, Z=-1.15, BASE=import.meta.env.BASE_URL;
const colors={in:0x68e7ff,out:0xd6fb62,block:0xff9358,echo:0xbe9aff};
const basic=(color,props={})=>new T.MeshBasicMaterial({color,...props});
const solid=(color,metalness=.28,roughness=.46)=>new T.MeshStandardMaterial({color,metalness,roughness});
const cube=new T.BoxGeometry(1,1,1);
const pose=new T.Object3D();
function matrix(x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0){pose.position.set(x,y,z);pose.rotation.set(rx,ry,rz);pose.scale.set(w,h,d);pose.updateMatrix();return pose.matrix;}
// Pack built-up scenery by material. A deck stud and a gantry brace don't each need a draw call.
function kit(){
  const sets=new Map();return {
    put(mat,x,y,z,w,h,d,rx=0,ry=0,rz=0,geo=cube){
      let g=geo.index?geo.toNonIndexed():geo.clone();g=g.applyMatrix4(matrix(x,y,z,w,h,d,rx,ry,rz));
      if(!sets.has(mat))sets.set(mat,[]);sets.get(mat).push(g);
    },
    finish(){const group=new T.Group();for(const [mat,geos] of sets){const g=mergeGeometries(geos);group.add(new T.Mesh(g,mat));geos.forEach(o=>o.dispose());}return group;}
  };
}
const add=(obj,geo,material)=>{const m=new T.Mesh(geo,material);obj.add(m);return m;};
const roundRect=(w,h,cut,t)=>{
 const loop=(a,b)=>[[-a+cut,-b],[a-cut,-b],[a,-b+cut],[a,b-cut],[a-cut,b],[-a+cut,b],[-a,b-cut],[-a,-b+cut]].map(([x,y])=>new T.Vector2(x,y));
 const s=new T.Shape(loop(w/2,h/2));s.holes.push(new T.Path(loop(w/2-t,h/2-t).reverse()));return new T.ExtrudeGeometry(s,{depth:.14,bevelEnabled:false});
};
function portals(){
 const graphite=solid(0x374746,.55),silver=solid(0xafbbb4,.57),inLight=basic(colors.in),outLight=basic(colors.out),warm=basic(colors.block),black=solid(0x453b36);
 const intake=kit(),receiver=kit(),wall=kit();
 intake.put(graphite,0,1.48,0,1.51,1.51,1.05,0,0,0,new T.TorusGeometry(1,.076,6,48));
 intake.put(inLight,0,1.48,.095,1.51,1.51,.65,0,0,0,new T.TorusGeometry(1,.04,6,48));
 receiver.put(graphite,0,1.53,0,1,1,2,0,0,0,roundRect(3.18,2.98,.36,.15));
 receiver.put(outLight,0,1.53,.29,1,1,.25,0,0,0,roundRect(3.16,2.96,.36,.095));
 for(const s of [-1,1]){
   for(const k of [intake,receiver])k.put(silver,1.29*s,.21,-.03,.25,.42,.57);
   intake.put(inLight,s*.285,3.11,.1,.43,.11,.17,0,0,s*.55);
   receiver.put(outLight,s*.28,3.13,.1,.44,.105,.19,0,0,-s*.55);
 }
 wall.put(black,0,.83,0,2.55,1.56,.42);wall.put(silver,0,.12,-.04,2.72,.19,.57);
 for(let i=-2;i<=2;i++)wall.put(warm,i*.40,.83,.23,.18,1.06,.035,0,0,-.47);
 wall.put(warm,0,1.58,.23,2.52,.075,.05);
 return {in:intake.finish(),out:receiver.finish(),wall:wall.finish()};
}
function bridge(scene,map,rough){
 const graphite=solid(0x47504f,.57),aluminium=solid(0xa9b3b0,.55), concrete=solid(0xb8b1a2,.09,.83),enamel=solid(0xae652c,.29),lens=basic(0xf4cd86);
 const group=new T.Group(),spars=kit();scene.add(group);
 const deck=add(scene,new T.PlaneGeometry(10.40,304),new T.MeshStandardMaterial({map,roughnessMap:rough,roughness:.88,metalness:.26}));deck.rotation.x=-Math.PI/2;deck.position.z=-57;deck.receiveShadow=true;
 const k=kit();k.put(graphite,0,-.45,-57,10.48,.85,304);
 for(const s of [-1,1]){k.put(aluminium,s*5.27,-.05,-57,.14,.21,304);k.put(graphite,s*5.49,-.36,-57,.21,.26,304);}
 scene.add(k.finish());
 for(let z=48;z>=-192;z-=24){
   spars.put(concrete,0,-12.2,z,2.1,18,3.1);spars.put(graphite,0,-2.85,z,6.5,.65,2.4);
   for(const s of [-1,1]){
     spars.put(aluminium,s*3.49,-2.12,z,.43,5.9,1.12,0,0,-s*.79);
     spars.put(graphite,s*5.41,.12,z,.26,.32,.55);spars.put(lens,s*5.41,.35,z,.22,.085,.36);
     if((z%48===0 && s===-1)||(z%48!==0 && s===1)){
       spars.put(concrete,s*7.2,-6.1,z,1.14,15,1.7);spars.put(enamel,s*7.2,2.1,z,.32,1.7,.41);spars.put(aluminium,s*7.2,3.08,z,.19,.43,.23);spars.put(lens,s*7.2,3.34,z,.20,.11,.25);
       spars.put(graphite,s*6.2,-.65,z,1.90,.47,.78);
     }
   }
 }
 group.add(spars.finish());return group;
}
function textureGlow(){const c=document.createElement('canvas');c.width=128;c.height=128;const ctx=c.getContext('2d');const g=ctx.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'rgba(255,255,255,1)');g.addColorStop(.12,'rgba(255,255,255,.83)');g.addColorStop(.38,'rgba(255,255,255,.21)');g.addColorStop(1,'rgba(255,255,255,0)');ctx.fillStyle=g;ctx.fillRect(0,0,128,128);return new T.CanvasTexture(c);}
function drive(ship){
 const tex=textureGlow(),set=[];
 for(const s of [-1,1]){
   const dot=new T.Sprite(new T.SpriteMaterial({map:tex,color:0x8de5ff,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));dot.scale.setScalar(.69);dot.position.set(s*.73,.14,2.075);ship.add(dot);
   const plume=add(ship,new T.ConeGeometry(.175,1,12,1,true),basic(0x8de5ff,{side:T.DoubleSide,transparent:true,opacity:.20,depthWrite:false,blending:T.AdditiveBlending}));plume.rotation.x=Math.PI*.5;plume.position.set(s*.73,.14,2.5);set.push({dot,plume});
 }return set;
}
function travel(t){return 19*t+3*Math.max(0,t-20)+4*Math.max(0,t-40);}
export async function createTrack(host){
 const requestedLite=new URLSearchParams(location.search).get('quality')==='lite';
 const renderer=new T.WebGLRenderer({antialias:!requestedLite,powerPreference:'high-performance',alpha:false});renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.04;
 const gl=renderer.getContext(), debug=gl.getExtension('WEBGL_debug_renderer_info');
 const lite=requestedLite || Boolean(debug && /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)));
 host.dataset.quality=lite?'lite':'full';
 renderer.shadowMap.enabled=!lite;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.domElement.setAttribute('aria-hidden','true');host.append(renderer.domElement);
 const scene=new T.Scene();scene.fog=new T.FogExp2(0xa2b5bc,.0085);const camera=new T.PerspectiveCamera(52,1,.1,500);
 const tex=new T.TextureLoader();const [gltf,skyTex,map,rough]=await Promise.all([new GLTFLoader().loadAsync(BASE+'models/kestrel.glb'),...['alpine-light.jpg','service-deck.jpg','deck-rough.jpg'].map(f=>tex.loadAsync(BASE+'whitepass/'+f))]);
 skyTex.colorSpace=map.colorSpace=T.SRGBColorSpace;
 const envCanvas=document.createElement('canvas');envCanvas.width=640;envCanvas.height=320;envCanvas.getContext('2d').drawImage(skyTex.image,0,0,640,320);
 const envTex=new T.CanvasTexture(envCanvas);envTex.colorSpace=T.SRGBColorSpace;envTex.mapping=T.EquirectangularReflectionMapping;
 if(!lite){const pmrem=new T.PMREMGenerator(renderer),reflection=pmrem.fromEquirectangular(envTex);scene.environment=reflection.texture;scene.environmentIntensity=.82;pmrem.dispose();}envTex.dispose();
 skyTex.wrapS=T.RepeatWrapping;skyTex.repeat.x=-1;skyTex.offset.x=1;
 const sky=add(scene,new T.SphereGeometry(340,48,24),basic(0xffffff,{map:skyTex,side:T.BackSide,depthWrite:false,toneMapped:false,fog:false}));sky.renderOrder=10;
 for(const t of [map,rough]){t.wrapT=T.RepeatWrapping;t.repeat.y=304/9.0;t.anisotropy=Math.min(lite?1:8,renderer.capabilities.getMaxAnisotropy());}
 const highway=bridge(scene,map,rough);
 scene.add(new T.HemisphereLight(0xd2e5ff,0x92816f,1.14));const sun=new T.DirectionalLight(0xffe4bc,2.85);sun.position.set(-14,14,-16);sun.target.position.z=Z;scene.add(sun,sun.target);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
 Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:.5,far:59});sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.015;sun.shadow.bias=-.00025;
 const ship=gltf.scene;scene.add(ship);ship.updateMatrixWorld(true);
 const parts=[];ship.traverse(m=>{if(!m.isMesh)return;m.castShadow=true;const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();g.applyMatrix4(m.matrixWorld);for(const key of Object.keys(g.attributes))if(key!=='position')g.deleteAttribute(key);parts.push(g);});
 const ghostMat=basic(colors.echo,{transparent:true,opacity:.28,depthWrite:false});const ghost=add(scene,mergeGeometries(parts),ghostMat);parts.forEach(g=>g.dispose());ghost.visible=false;
 const exhaust=drive(ship),templates=portals();const pool=Array.from({length:8},()=>{
   const group=new T.Group(),a=templates.in.clone(),b=templates.out.clone(),walls=[-1,0,1].map(l=>{const w=templates.wall.clone();w.position.x=l*X;return w;});group.add(a,b,...walls);scene.add(group);return {group,a,b,walls};
 });
 const padMat=basic(colors.in,{transparent:true,opacity:.26,depthWrite:false});const pad=add(scene,new T.RingGeometry(.60,.69,40),padMat);pad.rotation.x=-Math.PI/2;pad.scale.set(1,1.62,1);
 const burstMat=basic(colors.out,{transparent:true,opacity:0,depthWrite:false});const burst=add(scene,new T.TorusGeometry(1,.045,5,48),burstMat);burst.visible=false;
 let contact=null;
 if(lite){
   const cache=new Map();scene.traverse(o=>{const m=o.material;if(!m?.isMeshStandardMaterial)return;
     if(!cache.has(m)){const common={map:m.map,color:m.color,emissive:m.emissive,emissiveIntensity:m.emissiveIntensity};const material=ship.getObjectById(o.id)?new T.MeshPhongMaterial({...common,shininess:Math.max(10,70*(1-m.roughness)),specular:0x707572}):new T.MeshLambertMaterial(common);cache.set(m,material);}o.material=cache.get(m);
   });contact=add(scene,new T.PlaneGeometry(1,1),basic(0x101713,{map:textureGlow(),transparent:true,opacity:.65,depthWrite:false}));contact.rotation.x=-Math.PI/2;
 }
 let width=0,height=0,pixelRatio=1,laneX=0,echoX=0,aim=0,prev=0,mode='',flash=-1,burstLane=0,burstColor=colors.out,lastShadow=0,slow=0,fast=0,lastPixelChange=0;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 function resize(){const w=host.clientWidth,h=host.clientHeight;if(!w||!h||width===w&&height===h)return;width=w;height=h;pixelRatio=Math.min(devicePixelRatio,lite?1:1.35,Math.sqrt((lite?480000:1700000)/(w*h)));renderer.setPixelRatio(pixelRatio);renderer.setSize(w,h,false);}
 return {pulse(kind,now,lane){if(kind==='hit'||kind==='charge'||kind==='block'){flash=now;burstLane=lane;burstColor=kind==='charge'?colors.in:kind==='hit'?colors.out:colors.block;}},draw(now,run,phase,echo){
   resize();if(!width||!height)return;const raw=prev?(now-prev)/1000:0;const dt=Math.max(0,Math.min(.12,raw));prev=now;
   const active=phase==='run',changed=mode!==phase;mode=phase;
   if(changed){laneX=0;echoX=0;aim=0;flash=-1;lastShadow=0;slow=0;fast=0;}
   // Only scale raster work under sustained pressure. The clock and input are independent of resolution.
   if(raw>.036 && raw<.45){slow++;fast=0;}else if(raw>0 && raw<.021){fast++;slow=Math.max(0,slow-1);}else{slow=Math.max(0,slow-1);fast=0;}
   if((slow>18||fast>220) && now-lastPixelChange>2300){const cap=Math.min(devicePixelRatio,lite?1:1.35,Math.sqrt((lite?480000:1700000)/(width*height)));const next=Math.max(Math.min(lite?.43:.66,cap),Math.min(cap,pixelRatio+(slow>18?-.16:.10)));if(Math.abs(next-pixelRatio)>.015){pixelRatio=next;renderer.setPixelRatio(next);}slow=0;fast=0;lastPixelChange=now;}
   const portrait=width<=height,t=reduced?0:now/1000,time=active?run.elapsed:0,distance=active?travel(time):0;
   highway.position.z=distance%48;map.offset.y=rough.offset.y=distance/9;
   const target=active?run.lane*X:0;laneX=T.MathUtils.damp(laneX,target,23,dt);aim=T.MathUtils.damp(aim,active?laneX*(portrait?.46:.28):0,4.5,dt);
   const bank=active&&!reduced?T.MathUtils.clamp((laneX-target)*.24,-.33,.33):0;
   ship.scale.setScalar(active?.56:.83);ship.position.set(laneX,(active?.68:.90)+(reduced?0:Math.sin(t*3.6)*.027),Z);ship.rotation.set(active?-.018:.035,active?bank*.28:0,bank);
   if(contact){contact.scale.set(6.2*ship.scale.x,5*ship.scale.x,1);contact.position.set(laneX+.20,.022,Z+.18);}
   exhaust.forEach(({dot,plume})=>{const charge=active&&run.cargo;dot.material.color.setHex(charge?0xccff6e:0xabebff);dot.material.opacity=active?.87:.65;plume.visible=active;plume.scale.y=1+(active?actAt(time)*.33:0);plume.position.z=2.05+.5*plume.scale.y;plume.material.color.copy(dot.material.color);});
   ghost.visible=active&&Boolean(echo);host.dataset.ghost=String(ghost.visible);
   if(ghost.visible){const targetGhost=echo.lane*X;echoX=T.MathUtils.damp(echoX,targetGhost,23,dt);ghost.position.set(echoX,.89,Z-1.72);ghost.scale.setScalar(.49);ghost.rotation.z=reduced?0:T.MathUtils.clamp((echoX-targetGhost)*.22,-.29,.29);ghostMat.opacity=Math.abs(laneX-echoX)<1.0?.20:.40;}
   frameCamera(camera,width,height,active,laneX,aim,reduced?0:Math.sin(t*.13)*.15);sky.position.copy(camera.position);
   let idx=active?run.index:0;const course=active?run.course:[];
   pool.forEach(({group,a,b,walls})=>{const e=course[idx++];group.visible=Boolean(e && e.at-time<5.5);if(!group.visible)return;group.position.z=Z-(travel(e.at)-distance);a.visible=e.type==='in';b.visible=!a.visible;(a.visible?a:b).position.x=e.lane*X;walls.forEach((w,i)=>w.visible=e.blocked.includes(i-1));});
   const gate=course[run?.index];pad.visible=!!gate;if(gate){pad.position.set(gate.lane*X,.024,Z-(travel(gate.at)-distance));padMat.color.setHex(colors[gate.type]);}
   const age=(now-flash)/1000;burst.visible=active&&!reduced&&flash>=0&&age<.34;if(burst.visible){burst.position.set(burstLane*X,1.30,Z+.25+age*5);burst.scale.setScalar(1.1+age*3.4);burstMat.color.setHex(burstColor);burstMat.opacity=.5*(1-age/.34);}
   if(!lite && (!lastShadow || (!reduced&&now-lastShadow>95) || (reduced&&now-lastShadow>70&&Math.abs(target-laneX)>.016))){renderer.shadowMap.needsUpdate=true;lastShadow=now;}
   renderer.render(scene,camera);host.dataset.calls=String(renderer.info.render.calls);host.dataset.triangles=String(renderer.info.render.triangles);host.dataset.scale=pixelRatio.toFixed(2);
 }};
}
