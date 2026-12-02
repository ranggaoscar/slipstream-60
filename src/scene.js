import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeCourse } from './game.js';

const LANES = 3.25;
const SPEED = 21;
const PLAYER_Z = -1.2;
const LOOKAHEAD = 4.5;
const CARDS = 12;
const SPAN = 12;
const SKY = 0x718eb7;
const PALETTE = { chalk: 0xd9ebfa, navy: 0x22385a, lime: 0xdafa67, amber: 0xff9864 };
const basic = color => new THREE.MeshBasicMaterial({ color });
const solid = (color, roughness = 0.6, metalness = 0.12) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
function box(parent, name, geo, mat, position) {
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.fromArray(position);
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}
function frame(width, height, bevel, cut) {
  const polygon = (w,h) => [[-w/2+cut,-h/2],[w/2-cut,-h/2],[w/2,-h/2+cut],[w/2,h/2-cut],[w/2-cut,h/2],[-w/2+cut,h/2],[-w/2,h/2-cut],[-w/2,-h/2+cut]];
  const points = polygon(width,height);
  const shape = new THREE.Shape(points.map(([x,y]) => new THREE.Vector2(x,y)));
  shape.holes.push(new THREE.Path(polygon(width-2*bevel,height-2*bevel).reverse().map(([x,y]) => new THREE.Vector2(x,y))));
  return new THREE.ExtrudeGeometry(shape, { depth: 0.23, bevelEnabled: false });
}
function eventPool(scene) {
  const gateFrame = frame(2.75, 2.67, .14, .39);
  const gateFace = frame(2.75, 2.67, .054, .39);
  const amberFrame = frame(2.30, 1.86, .10, .26);
  const limeBody = solid(0x516d22), lime = basic(PALETTE.lime), amber = basic(PALETTE.amber);
  const cage = solid(0x613d37), warningStripe = new THREE.PlaneGeometry(.14, 1.24);
  const base = new THREE.BoxGeometry(1.91, .1, .6);
  return Array.from({length: 11}, () => {
    const group = new THREE.Group();
    scene.add(group);
    const gate = new THREE.Group();
    group.add(gate);
    box(gate,'Relay frame',gateFrame,limeBody,[0,1.39,0]);
    box(gate,'Relay light',gateFace,lime,[0,1.39,.245]);
    box(gate,'Gate floor light',base,lime,[0,.10,0]);
    const walls = [-1,0,1].map(lane => {
      const g = new THREE.Group();
      g.position.x = lane * LANES;
      group.add(g);
      box(g,'Blocker body',new THREE.BoxGeometry(2.06,1.54,.44),cage,[0,.89,0]);
      box(g,'Blocker light',amberFrame,amber,[0,.92,.27]);
      for(let i=-2;i<=2;i++) {
        const strip = box(g,'Hazard stripe',warningStripe,amber,[i*.26,.89,.275]);
        strip.rotation.z = -.57;
      }
      return g;
    });
    return {group, gate, walls};
  });
}
function road(scene) {
  const group = new THREE.Group();
  scene.add(group);
  const timber = solid(0x2e435f), plate = solid(0x45618b), darker = solid(0x30496a), aluminum = solid(0x5f7f9d);
  const line = basic(0xc2d9f1), beacon = basic(0x8edaff);
  const panel = new THREE.BoxGeometry(3.13,.20,SPAN-.15), base = new THREE.BoxGeometry(10.8,.46,SPAN-.06);
  const dash = new THREE.BoxGeometry(.041,.023,1.28), edge = new THREE.BoxGeometry(.08,.04,SPAN-.22);
  const rail = new THREE.BoxGeometry(.16,.45,SPAN-.10), seam = new THREE.BoxGeometry(.16,.041,2.1);
  const post = new THREE.BoxGeometry(.22,.82,.22), marker = new THREE.BoxGeometry(.24,.075,.24);
  const parts = new Map();
  function add(geo, material, x, y, z) {
    const key = `${geo.id}:${material.id}`;
    if (!parts.has(key)) parts.set(key,{geo, material, rows:[]});
    parts.get(key).rows.push([x,y,z]);
  }
  add(base,timber,0,-.31,0);
  for (const x of [-LANES,0,LANES]) add(panel,x ? plate : darker,x,-.10,0);
  for(const x of [-4.92,4.92]) {
    add(edge,line,x,.045,0);
    add(rail,aluminum,Math.sign(x)*5.25,.12,0);
    add(post,timber,Math.sign(x)*5.26,.62,-4.25);
    add(marker,beacon,Math.sign(x)*5.26,1.05,-4.25);
    for(const z of [-4,0,4]) add(seam,aluminum,Math.sign(x)*4.79,.016,z);
  }
  for (const x of [-LANES/2,LANES/2]) for(const z of [-4,0,4]) add(dash,line,x,.012,z);
  const meshGroups = [];
  const matrix = new THREE.Matrix4();
  for (const {geo,material,rows} of parts.values()) {
    const mesh = new THREE.InstancedMesh(geo,material,rows.length*CARDS);
    mesh.frustumCulled = false;
    for(let i=0;i<CARDS;i++) rows.forEach(([x,y,z],j)=>mesh.setMatrixAt(i*rows.length+j,matrix.makeTranslation(x,y,z-i*SPAN+SPAN/2)));
    group.add(mesh); meshGroups.push(mesh);
  }
  return group;
}
function environment(scene) {
  const disk = new THREE.Mesh(new THREE.CircleGeometry(12,64),basic(0xf3e7c4));
  disk.position.set(25,14,-116);
  scene.add(disk);
  const atmosphere = new THREE.Mesh(new THREE.PlaneGeometry(520,240),new THREE.ShaderMaterial({
    uniforms: { topColor: {value:new THREE.Color(0x385884)}, lowColor: {value:new THREE.Color(0xabbddb)} },
    vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `
      varying vec2 vUv;
      uniform vec3 topColor;
      uniform vec3 lowColor;
      void main() {
        gl_FragColor = vec4(mix(lowColor, topColor, smoothstep(.40, .82, vUv.y)), 1.);
        #include <colorspace_fragment>
      }
    `,
    depthWrite: false, fog:false,
  }));
  atmosphere.position.set(0,-5,-174);
  atmosphere.renderOrder = -10;
  scene.add(atmosphere);
  let rng = 132900;
  const rnd = () => ((rng = (1664525 * rng + 1013904223) >>> 0) / 4294967296);
  const peaks = [
    { z:-103, baseline:-21, colour:0x768eaf, count:21, width:14 },
    { z:-72, baseline:-17, colour:0x536c91, count:17, width:13 },
    { z:-49, baseline:-19, colour:0x40597d, count:15, width:11 },
  ];
  for (const layer of peaks) {
    const shape = new THREE.Shape();
    const half = layer.count * layer.width / 2;
    shape.moveTo(-half,layer.baseline-42);
    shape.lineTo(-half,layer.baseline);
    for(let i=0;i<layer.count;i++) {
      const x = -half + i*layer.width;
      const ridge = layer.baseline + 4 + rnd()*13;
      shape.lineTo(x+layer.width*.32,ridge-rnd()*4);
      shape.lineTo(x+layer.width*.62,ridge);
      shape.lineTo(x+layer.width*.86,layer.baseline + rnd()*5);
    }
    shape.lineTo(half,layer.baseline-42);
    const ridge = new THREE.Mesh(new THREE.ShapeGeometry(shape),basic(layer.colour));
    ridge.position.z = layer.z;
    scene.add(ridge);
  }
  const cloud = document.createElement('canvas'); cloud.width=256; cloud.height=96;
  const ctx = cloud.getContext('2d');
  for(let i=0;i<15;i++) {
    const x = 30+rnd()*195, y = 31+rnd()*37, rx=24+rnd()*48, ry=11+rnd()*23;
    ctx.save(); ctx.translate(x,y);ctx.scale(rx,ry);
    const grad = ctx.createRadialGradient(0,0,0,0,0,1);
    grad.addColorStop(0,'rgba(227,237,249,.68)');grad.addColorStop(.46,'rgba(208,225,247,.35)');grad.addColorStop(1,'rgba(197,218,247,0)');
    ctx.fillStyle=grad;ctx.fillRect(-1,-1,2,2);ctx.restore();
  }
  const tex = new THREE.CanvasTexture(cloud); tex.colorSpace=THREE.SRGBColorSpace;
  const puffs = [];
  for(let n=0;n<38;n++) {
    const spiral = n%2 ? 1 : -1;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({map:tex, fog:false, transparent:true,opacity:.32+rnd()*.30,depthWrite:false}));
    const x=spiral*(7+rnd()*66), y=(n<29 ? -4-rnd()*17 : 4+rnd()*11), z=-9-rnd()*110;
    const w=12+rnd()*36;
    s.position.set(x,y,z); s.scale.set(w,w*.32,1); scene.add(s);
    puffs.push({s,x,phase:rnd()*6.3});
  }
  const orbital = new THREE.Group();
  orbital.position.set(-8,6,-81);
  const ringOuter = new THREE.Mesh(new THREE.RingGeometry(10.1,10.35,96),basic(0xe1edfe));
  const ringInner = new THREE.Mesh(new THREE.RingGeometry(9.63,9.70,96),basic(0xb2cae9));
  orbital.add(ringOuter,ringInner);
  const strut = new THREE.BoxGeometry(.22,2.3,.28);
  for(let i=0;i<12;i++) {
    const a=i*Math.PI/6;
    const part=box(orbital,'Orbital relay',strut,basic(i%3===0?0xe7eacf:0x9ab5d7),[Math.sin(a)*10.27,Math.cos(a)*10.27,.02]);
    part.rotation.z=-a;
  }
  orbital.rotation.z=.11; orbital.rotation.y=-.18;
  scene.add(orbital);
  return puffs;
}

export async function createTrack(host) {
  const renderer = new THREE.WebGLRenderer({antialias:true, alpha:false, powerPreference:'high-performance'});
  renderer.setClearColor(SKY);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.55));
  renderer.domElement.setAttribute('aria-hidden','true');
  host.append(renderer.domElement);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x8da8cc,.012);
  const camera = new THREE.PerspectiveCamera(52,1,.1,230);
  scene.add(new THREE.HemisphereLight(0xcbe4ff,0x687ba0,2.15));
  const sun = new THREE.DirectionalLight(0xffeacc,2.6);
  sun.position.set(7,10,3);scene.add(sun);
  const puffs = environment(scene), highway = road(scene), gates = eventPool(scene);
  const model = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}models/relay-ship.glb`);
  const ship = model.scene;
  ship.scale.setScalar(.73);
  scene.add(ship);
  const trail = new THREE.Group(); scene.add(trail);
  const streakGeo = new THREE.PlaneGeometry(.16,1.6);
  const streakMat = new THREE.MeshBasicMaterial({color:0x8bdbff, transparent:true, opacity:.58, side:THREE.DoubleSide, depthWrite:false});
  for(const x of [-.73,.73]) box(trail,'Drive trail',streakGeo,streakMat,[x,.015,1.44]).rotation.x=-Math.PI/2;
  const preview = makeCourse(0);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let prev = performance.now(), laneX = 0, aimX=0, width=0, height=0, mode='lobby', phase=0;
  const resize = () => {
    const w=host.clientWidth, h=host.clientHeight;
    if(!w||!h||width===w&&height===h) return;
    width=w;height=h;
    camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
  };
  return {
    draw(now, run, phaseName) {
      resize();
      const dt = Math.min(.1,Math.max(0,(now-prev)/1000));prev=now;
      const active = phaseName === 'run';
      const narrow = width / height < .82;
      if(mode!==phaseName) {mode=phaseName; laneX=active?0:laneX; aimX=active?0:aimX;}
      phase = reduced ? 0 : now * .001;
      const elapsed = active ? run.elapsed : phaseName==='result' ? 60 : (reduced ? 0 : phase*.18%2.7);
      const course = active ? run.course : preview;
      const travel = active ? elapsed*SPEED : reduced ? 0 : phase*4;
      highway.position.z = travel % SPAN;
      const player = active ? run.lane*LANES : 0;
      laneX = THREE.MathUtils.lerp(laneX,player,1-Math.exp(-dt*22));
      aimX = THREE.MathUtils.lerp(aimX,active? laneX*.22 : 0,1-Math.exp(-dt*4));
      ship.position.set(laneX,(active?.72:.84)+(reduced?0:Math.sin(phase*4)*.045),PLAYER_Z);
      ship.rotation.z = reduced ? 0 : THREE.MathUtils.clamp((laneX-player)*.28,-.24,.24);
      trail.position.copy(ship.position);
      const camBack = narrow ? 14.5 : 9.2;
      camera.fov = narrow ? 44 : 50;
      camera.position.set(aimX, narrow ? 7.9 : active ? 5.8 : 5.45, camBack);
      camera.lookAt(aimX*.78, narrow ? .53 : active ? .43 : .98, -11.9);
      camera.updateProjectionMatrix();
      const visible = phaseName==='result' ? [] : course.slice(active?run.index:0).filter(e=>e.at-elapsed<LOOKAHEAD).slice(0,gates.length);
      gates.forEach(({group,gate,walls},i)=>{
        const e=visible[i]; group.visible=Boolean(e);
        if(!e) return;
        group.position.z = PLAYER_Z-(e.at-elapsed)*SPEED;
        gate.position.x=e.lane*LANES;
        walls.forEach((wall,i)=>wall.visible=e.blocked.includes(i-1));
      });
      for (const {s,x,phase:offset} of puffs) s.position.x=x+Math.sin(phase*.23+offset)*2;
      renderer.render(scene,camera);
      host.dataset.calls=String(renderer.info.render.calls);
      host.dataset.triangles=String(renderer.info.render.triangles);
    },
  };
}
