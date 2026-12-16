
let fatal = false;
window.rbBoot&&rbBoot('Construction du monde…',35);
function showFatal(message, error) {
  if (fatal) return;
  fatal = true;
  console.error(message, error || '');
  let panel = document.getElementById('fatalError');
  if (!panel) {
    panel = document.createElement('div');
    panel.id = 'fatalError';
    panel.style.cssText = 'position:fixed;z-index:9999;inset:12px;padding:18px;background:#171b25;color:#fff;font:14px/1.5 system-ui,sans-serif;overflow:auto;border:2px solid #e0483e;border-radius:12px;white-space:pre-wrap';
    document.body.appendChild(panel);
  }
  panel.textContent = message + (error && error.message ? '\n\nDétail : ' + error.message : '');
}
window.addEventListener('error', event => {
  if (event.message) showFatal('Une erreur JavaScript empêche le jeu de fonctionner.', event.error || new Error(event.message));
});
window.addEventListener('unhandledrejection', event => {
  showFatal('Une ressource ou une opération du jeu a échoué.', event.reason);
});

if (!window.THREE) {
  showFatal('Three.js ne s’est pas chargé. Vérifie ta connexion Internet puis recharge la page.');
  throw new Error('Three.js indisponible : le CDN n’a pas répondu.');
}

// ---------- Moteur de rendu principal ----------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({antialias:true});
} catch (error) {
  showFatal('Impossible de créer le moteur 3D WebGL.', error);
  throw error;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.domElement.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  fatal = true;
  showFatal('La connexion graphique WebGL a été interrompue.', new Error('Recharge la page pour redémarrer le rendu 3D.'));
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
if (THREE.ACESFilmicToneMapping !== undefined) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
}
if (renderer.physicallyCorrectLights !== undefined) renderer.physicallyCorrectLights = true;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xcfe1ef);
scene.fog = new THREE.FogExp2(0x87a0b8, 0.00165);
const camera = new THREE.PerspectiveCamera(62, innerWidth/innerHeight, 0.1, 1400);

// ---------- Variables d'état globales ----------
let buildOpen = false, buildMode = null, selectedBuild = null, buildDragId = null, buildPointer = null, carriedBuild = null;
let nearbyCarryBuild = null, buildPreview = null, buildHighlightPulse = 0;
const buildObjects = [], buildCables = [], buildVelocities = new Map();
function nearbyBuilds(x,z,r=4){return buildObjects.filter(o=>Math.abs(o.group.position.x-x)<=r+o.type.r&&Math.abs(o.group.position.z-z)<=r+o.type.r);}

// ---------- Ciel et éclairage ----------
const SUN_DIR = new THREE.Vector3(10, 20, 8).normalize();
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(150, 24, 20),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: {sunDir: {value: SUN_DIR}},
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec3 vDir; uniform vec3 sunDir;
      void main(){
        vec3 d = normalize(vDir);
        vec3 horizon = vec3(.82,.87,.92), zenith = vec3(.11,.34,.74);
        vec3 col = mix(horizon, zenith, pow(clamp(d.y,0.,1.), .42));
        float s = max(dot(d, sunDir), 0.);
        col += vec3(1.,.72,.42) * pow(s, 3.) * .16;
        col += vec3(1.,.85,.6) * pow(s, 24.) * .35;
        col += vec3(1.,.95,.8) * pow(s, 900.) * 3.;
        col = mix(col, horizon, 1.0 - smoothstep(-.08, 0.0, d.y));
        gl_FragColor = vec4(col, 1.);
      }`
  })
);
sky.renderOrder = -2; sky.frustumCulled = false;
scene.add(sky); sky.scale.setScalar(5.5);

const cc = document.createElement('canvas'); cc.width = 256; cc.height = 128;
const cx = cc.getContext('2d');
for (let i = 0; i < 14; i++) {
  const x = 40 + Math.random()*176, y = 50 + Math.random()*30, r = 20 + Math.random()*26;
  const g = cx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  cx.fillStyle = g; cx.fillRect(0, 0, 256, 128);
}
const cloudTex = new THREE.CanvasTexture(cc);
const cloudGroup = new THREE.Group();
for (let i = 0; i < 22; i++) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: cloudTex, transparent: true, depthWrite: false, fog: false, opacity: .75 + Math.random()*.25}));
  const a = Math.random() * Math.PI * 2, el = .12 + Math.random() * .55;
  const dist = 100 + Math.random() * 50;
  sp.position.set(Math.cos(a)*Math.cos(el)*dist, Math.sin(el)*dist * 0.9, Math.sin(a)*Math.cos(el)*dist);
  const w = 48 + Math.random() * 55; sp.scale.set(w, w * .42, 1);
  sp.renderOrder = -1; cloudGroup.add(sp);
}
scene.add(cloudGroup);

scene.add(new THREE.HemisphereLight(0xc5ddff, 0x3a5a32, 0.62));
scene.add(new THREE.AmbientLight(0xffe8c8, 0.28));
const fillLight = new THREE.DirectionalLight(0xb8d4ff, 0.28);
fillLight.position.set(-12, 10, -8);
scene.add(fillLight);
const sun = new THREE.DirectionalLight(0xfff2d8, 1.15);
sun.position.set(10, 20, 8);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.00045;
sun.shadow.normalBias = 0.035;
Object.assign(sun.shadow.camera, {left:-48, right:48, top:48, bottom:-48, near:1, far:110});
scene.add(sun, sun.target);

// ---------- Carte et Biomes ----------
const K = 1.5;
const MAP = 290;
const LIMIT = 240;
const ISLAND = {x: 42, z: 365, rOuter: 88, rTop: 48};
const VOLCANO = {x: ISLAND.x + 18, z: ISLAND.z + 10, rBase: 22, rCrater: 6.5, h: 26};
window.ISLAND = ISLAND;
window.VOLCANO = VOLCANO;

const ground = new THREE.Mesh(new THREE.PlaneGeometry(1100, 1100), new THREE.MeshLambertMaterial({color:0x6aa84f}));
ground.rotation.x = -Math.PI/2; ground.position.y = -2.2;
ground.receiveShadow = true;
scene.add(ground);

const obstacles = [];

// Hachage spatial des obstacles (cellules de 10 m), reconstruit uniquement si la liste change.
let _obsHash=new Map(),_obsHashCount=-1;
function nearbyObstacleList(x,z,radius=3){if(_obsHashCount!==obstacles.length){_obsHash.clear();for(const o of obstacles){const k=Math.floor(o.x/10)+','+Math.floor(o.z/10);if(!_obsHash.has(k))_obsHash.set(k,[]);_obsHash.get(k).push(o);}_obsHashCount=obstacles.length;}const out=[],cx=Math.floor(x/10),cz=Math.floor(z/10),span=Math.ceil(radius/10)+1;for(let ix=cx-span;ix<=cx+span;ix++)for(let iz=cz-span;iz<=cz+span;iz++)for(const o of _obsHash.get(ix+','+iz)||[])if(Math.hypot(o.x-x,o.z-z)<o.r+radius)out.push(o);return out;}
function obstaclesNear(x,z,radius=3){return nearbyObstacleList(x,z,radius).length>0;}
const HX = 0, HZ = -52, HW = 30, HD = 22;
const inHangarZone = (x, z) => Math.abs(x - HX) < HW/2 + 6 && z > HZ - HD/2 - 4 && z < HZ + HD/2 + 16;
// Hangar désaffecté — nord-ouest (200 m × 50 m × 30 m) + grande zone ouverte vers la mer
const AHX = -160, AHZ = 175, AHW = 200, AHD = 50, AHH = 30;
// Tablier / zone libre au sud (côté mer) ≈ 3× l’ancien écart
const AH_APRON = 72;
const inAbHangarZone = (x, z) => {
  if (Math.abs(x - AHX) < AHW / 2 + 10 && Math.abs(z - AHZ) < AHD / 2 + 10) return true;
  // Zone élargie entre l’entrée sud et la mer
  if (Math.abs(x - AHX) < AHW / 2 + 24 && z >= AHZ + AHD / 2 - 4 && z <= AHZ + AHD / 2 + AH_APRON) return true;
  return false;
};

const BIOMES = [
  {id:'beach',name:'Grande Île',cx:ISLAND.x/K,cz:ISLAND.z/K,r:ISLAND.rOuter/K,col:0xe8d9a0,speed:.85,sink:.25,reverb:.35,visib:1,wind:.4},
  {id:'snow',name:'Neige (altitude)',cx:135,cz:-17,r:50,col:0xeef4fa,speed:.8,sink:.2,reverb:.3,visib:.9,wind:.6},
  {id:'beach',  name:'Plage',         cx:19,cz:106,r:48, col:0xe8d9a0, speed:.62, sink:.55, reverb:.4, visib:.9, wind:0},
  {id:'jungle', name:'Ville française', cx:-93,cz:45,r:42, col:0x3a3c40, speed:.72, sink:0,   reverb:.3, visib:.3, wind:0},
  {id:'field',  name:'Champ',         cx:93,cz:42,r:45, col:0xc9b458, speed:1.1, sink:0,   reverb:.8, visib:1,  wind:.1},
  {id:'forest', name:'Forêt',         cx:-61,cz:-93,r:62, col:0x35592f, speed:.9,  sink:0,   reverb:.5, visib:.35,wind:0},
  {id:'wind',   name:'Parc éolien',   cx:93,cz:-80,r:45, col:0x8fa38a, speed:1.0, sink:0,   reverb:.6, visib:.95,wind:1},
  {id:'river',  name:'Rivière',       col:0x7fae6e, speed:.6,  sink:.2,  reverb:.7, visib:.7, wind:.1, water:true},
  {id:'cave',name:'Grotte',cx:-148,cz:-16.667,r:38,col:0x5a545c,speed:.95,sink:0,reverb:1,visib:.6,wind:0},
  {id:'abhangar', name:'Hangar désaffecté', cx:AHX/K, cz:(AHZ + AH_APRON * 0.25)/K, r:(Math.max(AHW, AHD + AH_APRON) * 0.62)/K, col:0x6a6560, speed:.85, sink:0, reverb:.9, visib:.55, wind:.15},
  {id:'prairie',name:'Prairie',       col:0x6aa84f, speed:1, sink:0, reverb:.55, visib:.8, wind:.2}
];
const RIVER = [[89,0],[72,0],[52,28],[40,70],[30,105],[28,150]];
const ROAD = [[70,24],[86,40],[112,48],[132,37.3],[120,22.7],[142.7,20],[136.7,-1.3]], SNOWH = 30;
const SX = 202.5, SZ = -25.5;
const CX = -222, CZ = -25;
const PATHS = [
  [[-40,18],[-90,-5],[-126,-16.667]],
  [[0,0],[5,50],[12,100],[12,116]], [[0,0],[-40,18],[-86,42]], [[0,0],[35,18],[70,24]],
  [[0,0],[-28,-30],[-32,-62],[-58,-88]], [[0,0],[30,-30],[88,-76]]
];
// Routes de la ville française : 2 axes traversants (sans cul-de-sac)
// Coordonnées avant scale K ; centre ville ≈ (-93, 45)
const CITY_ROADS = [
  [[-130, 45], [-110, 42], [-93, 45], [-75, 48], [-55, 45]],
  [[-93, 5], [-90, 22], [-93, 45], [-96, 65], [-93, 85]]
];
for (const b of BIOMES) if (b.r) { b.cx *= K; b.cz *= K; b.r *= K; }
for (const L of [RIVER, ROAD, ...PATHS, ...CITY_ROADS]) for (const q of L) { q[0] *= K; q[1] *= K; }
function pathDist(x, z) { let d = 1e9; for (const L of PATHS) d = Math.min(d, lineDist(x, z, L)); return d; }
function cityRoadDist(x, z) { let d = 1e9; for (const L of CITY_ROADS) d = Math.min(d, lineDist(x, z, L)); return d; }
function segInfo(x, z, L) {
  let best = 1e9, at = 0, run = 0;
  for (let i = 1; i < L.length; i++) {
    const [ax, az] = L[i-1], dx = L[i][0]-ax, dz = L[i][1]-az, len = Math.hypot(dx, dz);
    const t = Math.max(0, Math.min(1, ((x-ax)*dx + (z-az)*dz) / (len*len))), d = Math.hypot(x-ax-dx*t, z-az-dz*t);
    if (d < best) { best = d; at = run + t*len; }
    run += len;
  }
  return {d: best, t: at / run};
}
function lineDist(x, z, L) { return segInfo(x, z, L).d; }
// Boucle du PNJ camion sono (route sol + exclusion bâtiments + IA)
{
  const villeLoop = BIOMES.find(b => b.id === 'jungle') || { cx: -93 * K, cz: 45 * K, r: 42 * K };
  const halfLoop = Math.min(28, villeLoop.r * 0.42);
  var TRUCK_LOOP = [
    [villeLoop.cx - halfLoop, villeLoop.cz - halfLoop],
    [villeLoop.cx + halfLoop, villeLoop.cz - halfLoop],
    [villeLoop.cx + halfLoop, villeLoop.cz + halfLoop],
    [villeLoop.cx - halfLoop, villeLoop.cz + halfLoop],
    [villeLoop.cx - halfLoop, villeLoop.cz - halfLoop]
  ];
}
function truckRouteDist(x, z) { return lineDist(x, z, TRUCK_LOOP); }
function biomeAt(x, z) {
  if (inAbHangarZone(x, z)) return BIOMES.find(b => b.id === 'abhangar');
  for (const b of BIOMES) {
    if (b.id === 'river') { if (lineDist(x, z, RIVER) < 8) return b; }
    else if (b.id === 'abhangar') { if (Math.hypot(x - b.cx, z - b.cz) < b.r) return b; }
    else if (b.r && Math.hypot(x - b.cx, z - b.cz) < b.r) return b;
  }
  return BIOMES.find(b => b.id === 'prairie');
}
let curBiome = null;
const biomeTag = document.getElementById('biomeTag');
function announceBiome(b) {
  if (curBiome === b) return;
  curBiome = b;
  biomeTag.textContent = '📍 ' + b.name;
  biomeTag.style.opacity = 1;
  clearTimeout(announceBiome.t);
  announceBiome.t = setTimeout(() => biomeTag.style.opacity = 0, 3500);
}

// ---------- Terrain déformable (étendu au sud pour accueillir la grande île au large) ----------
const TC = 2, TNX = 289, TNZ = 385, TOX = -288, TOZ = -288;
const H = new Float32Array(TNX * TNZ);
const sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
for (let j = 0; j < TNZ; j++) for (let i = 0; i < TNX; i++) {
  const x = TOX + i * TC, z = TOZ + j * TC, r = Math.hypot(x, z);
  const dxh = Math.max(Math.abs(x - HX) - (HW / 2 + 5), 0), dzh = Math.max(HZ - HD / 2 - 5 - z, z - (HZ + HD / 2 + 17), 0);
  const mask = sm(16, 32, r) * (1 - sm(210, 232, r)) * sm(0, 8, Math.hypot(dxh, dzh));
  let h = Math.max(0, Math.sin(x*.08 + 1.3) * Math.cos(z*.07) + Math.sin((x+z)*.04) * .7) * 1.6 * mask;
  const ds = Math.hypot(x - SX, z - SZ);
  h += (SNOWH - h) * (1 - sm(57, 74, ds));
  const rd = segInfo(x, z, ROAD);
  h += (rd.t * SNOWH - h) * (1 - sm(4.5, 11, rd.d));
  if (ds > 71) h += (-1.6 - h) * (1 - sm(4, 8.5, lineDist(x, z, RIVER)));
  h += (-2.2 - h) * sm(118*K, 135*K, z);
  // Grande île éloignée au large (relief doux + plage + plateau central + volcan)
  const dIsl = Math.hypot(x - ISLAND.x, z - ISLAND.z);
  const islPlateau = 2.1 + Math.sin(x * 0.055) * Math.cos(z * 0.055) * 0.55;
  h += (islPlateau - h) * (1 - sm(ISLAND.rTop, ISLAND.rOuter, dIsl));
  // Cône volcanique (cratère plat au sommet)
  {
    const dv = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
    if (dv < VOLCANO.rBase) {
      const t = 1 - sm(VOLCANO.rCrater, VOLCANO.rBase, dv);
      const cone = VOLCANO.h * t * t;
      const craterFloor = VOLCANO.h * 0.78;
      const peak = dv < VOLCANO.rCrater ? craterFloor + (dv / VOLCANO.rCrater) * 1.2 : cone;
      h += (peak - h) * (1 - sm(VOLCANO.rBase * 0.92, VOLCANO.rBase, dv));
    }
  }
  if (ds > 73 && z < 210) h += (-1.6 * (1 - sm(4, 8.5, lineDist(x, z, RIVER))) - h) * (1 - sm(4, 9, pathDist(x, z)));
  h *= sm(34, 46, Math.hypot(x - CX, z - CZ));
  // Dalle plate hangar + grand tablier vers la mer (sud) — au-dessus du niveau d'eau
  {
    const dxa = Math.max(Math.abs(x - AHX) - (AHW / 2 + 10), 0);
    const dzaB = Math.max(Math.abs(z - AHZ) - (AHD / 2 + 8), 0);
    const dPad = Math.hypot(dxa, dzaB);
    h += (0.28 - h) * (1 - sm(0, 14, dPad));
    // Tablier allongé au sud (3× l’écart précédent)
    if (Math.abs(x - AHX) < AHW / 2 + 22 && z > AHZ + AHD / 2 - 2 && z < AHZ + AHD / 2 + AH_APRON + 8) {
      h += (0.26 - h) * 0.95;
    }
  }
  H[j * TNX + i] = h;
}
const H0 = H.slice();
const tGeo = new THREE.PlaneGeometry((TNX - 1) * TC, (TNZ - 1) * TC, TNX - 1, TNZ - 1);
tGeo.rotateX(-Math.PI / 2);
tGeo.translate(0, 0, TOZ + ((TNZ - 1) * TC) / 2);
const tPos = tGeo.attributes.position, tNor = tGeo.attributes.normal;
const tCol = new THREE.BufferAttribute(new Float32Array(TNX * TNZ * 3), 3); tGeo.setAttribute('color', tCol);
const SOIL = new THREE.Color(0x7a5a3a), _c = new THREE.Color();
function refreshTerrain(i0, i1, j0, j1) {
  i0 = Math.max(0, i0); j0 = Math.max(0, j0); i1 = Math.min(TNX - 1, i1); j1 = Math.min(TNZ - 1, j1);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const k = j * TNX + i, h = H[k];
    const hl = H[i > 0 ? k - 1 : k], hr = H[i < TNX - 1 ? k + 1 : k], hu = H[j > 0 ? k - TNX : k], hd = H[j < TNZ - 1 ? k + TNX : k];
    const nx = (hl - hr) / (2 * TC), nz = (hu - hd) / (2 * TC), l = Math.hypot(nx, 1, nz);
    tPos.setY(k, h); tNor.setXYZ(k, nx / l, 1 / l, nz / l);
    const wx = TOX + i * TC, wz = TOZ + j * TC;
    const n = .94 + (Math.abs(Math.sin(i * 12.9898 + j * 78.233) * 43758.5453) % 1) * .12, s = Math.min(1, Math.abs(h - H0[k]) / .3);
    _c.setHex(biomeAt(wx, wz).col).multiplyScalar(n).lerp(SOIL, s);
    // Cœur verdoyant sur le plateau de la grande île + roche volcanique
    const dIsl = Math.hypot(wx - ISLAND.x, wz - ISLAND.z);
    if (dIsl < ISLAND.rTop * 0.78 && h > 0.45) _c.lerp(new THREE.Color(0x5d9c45), 0.72);
    const dVol = Math.hypot(wx - VOLCANO.x, wz - VOLCANO.z);
    if (dVol < VOLCANO.rBase) {
      const vt = 1 - sm(VOLCANO.rCrater * 0.7, VOLCANO.rBase, dVol);
      _c.lerp(new THREE.Color(0x3a322e), vt * 0.85);
      if (dVol < VOLCANO.rCrater * 0.85 && h > VOLCANO.h * 0.7)
        _c.lerp(new THREE.Color(0x1a1210), 0.55);
    }
    const bioCol = biomeAt(wx, wz);
    if (bioCol.id === 'jungle') {
      // Tout le sol de la ville en bitume
      _c.setHex(0x3a3c40).multiplyScalar(.92 + (n - .94) * 1.6);
      const dC = Math.hypot(wx - bioCol.cx, wz - bioCol.cz);
      // Place centrale en pavés gris
      if (dC < bioCol.r * 0.32) {
        const tile = ((Math.floor(wx * 0.9) + Math.floor(wz * 0.9)) & 1);
        _c.setHex(tile ? 0x90949c : 0x6c7076);
      }
    }
    if (inAbHangarZone(wx, wz) || bioCol.id === 'abhangar') {
      const tile = ((Math.floor(wx * 0.35) + Math.floor(wz * 0.35)) & 1);
      _c.setHex(tile ? 0x6e6a64 : 0x5a5650).multiplyScalar(n);
    }
    if (lineDist(wx, wz, ROAD) < 4) _c.setHex(0x55504a).multiplyScalar(n);
    else if (truckRouteDist(wx, wz) < 3.4) _c.setHex(0x2e3034).multiplyScalar(n); // route du camion sono
    else if (truckRouteDist(wx, wz) < 5.2) _c.setHex(0x5a5c60).multiplyScalar(n); // trottoirs du tracé
    else if (cityRoadDist(wx, wz) < 2.6) _c.setHex(0x323438).multiplyScalar(n);
    else if (bioCol.id === 'jungle' && cityRoadDist(wx, wz) < 4.6) {
      _c.setHex(0x5a5c60).multiplyScalar(n);
    }
    else if (bioCol.id !== 'jungle' && wz < 210 && pathDist(wx, wz) < 2.8) _c.setHex(0x8a6238).multiplyScalar(n);
    // pente / altitude
    const slope = Math.min(1, Math.hypot(nx, nz) * 2.2);
    const alt = Math.max(0, Math.min(1, (h + 1.2) / 4.5));
    if (slope > 0.45) _c.lerp(new THREE.Color(0x6a5a4a), Math.min(1, (slope - 0.45) * 1.4));
    else if (alt > 0.7) _c.lerp(new THREE.Color(0xc8c4b8), Math.min(1, (alt - 0.7) * 1.8));
    tCol.setXYZ(k, _c.r, _c.g, _c.b);
  }
  tPos.needsUpdate = tNor.needsUpdate = tCol.needsUpdate = true;
}
refreshTerrain(0, TNX - 1, 0, TNZ - 1);
const terrain = new THREE.Mesh(tGeo, new THREE.MeshPhongMaterial({
  vertexColors: true,
  shininess: 8,
  specular: 0x222222,
  map: (() => {
    const tc = document.createElement('canvas'); tc.width = tc.height = 128;
    const tg = tc.getContext('2d'); const img = tg.createImageData(128, 128);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 205 + Math.floor(Math.random() * 35);
      img.data[i] = img.data[i+1] = img.data[i+2] = v; img.data[i+3] = 255;
    }
    tg.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(tc);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(144, 192);
    return tex;
  })()
}));
terrain.receiveShadow = true; scene.add(terrain);

const BR = {x:56.5*K, z:21.7*K, dx:.986, dz:.169, L:11, W:2.8};
let underBridge = false;
const deckH = a => .06 + .55 * (1 - (a / BR.L) ** 2);
const _flatZones = [];
const FLAT_STRENGTH = 0.9;
function getTerrainHeight(x, z) {
  const fx = (x - TOX) / TC, fz = (z - TOZ) / TC;
  if (fx < 0 || fz < 0 || fx >= TNX - 1 || fz >= TNZ - 1) return -2.2;
  const i = fx | 0, j = fz | 0, tx = fx - i, tz = fz - j, k = j * TNX + i;
  let h = (H[k] * (1 - tx) + H[k + 1] * tx) * (1 - tz) + (H[k + TNX] * (1 - tx) + H[k + TNX + 1] * tx) * tz;
  for (let f = 0; f < _flatZones.length; f++) {
    const zf = _flatZones[f];
    const d = Math.hypot(x - zf.x, z - zf.z);
    if (d < zf.r) {
      const t = 1 - d / zf.r;
      const w = t * t * (3 - 2 * t) * FLAT_STRENGTH;
      h = h * (1 - w) + zf.h * w;
    }
  }
  return h;
}
function terrainY(x, z) { return getTerrainHeight(x, z); }
function groundY(x, z) {
  const t = getTerrainHeight(x, z), a = (x-BR.x)*BR.dx + (z-BR.z)*BR.dz, c = (z-BR.z)*BR.dx - (x-BR.x)*BR.dz;
  return !underBridge && Math.abs(a) < BR.L && Math.abs(c) < BR.W ? Math.max(t, deckH(a)) : t;
}
function addFlattenZone(x, z, r = 4.2, h) {
  if (h === undefined) h = getTerrainHeight(x, z);
  _flatZones.push({x, z, r, h});
  const i0 = Math.max(0, ((x - r - TOX) / TC) | 0);
  const i1 = Math.min(TNX - 1, ((x + r - TOX) / TC) | 0);
  const j0 = Math.max(0, ((z - r - TOZ) / TC) | 0);
  const j1 = Math.min(TNZ - 1, ((z + r - TOZ) / TC) | 0);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const wx = TOX + i * TC, wz = TOZ + j * TC;
    const d = Math.hypot(wx - x, wz - z);
    if (d < r) {
      const t = 1 - d / r;
      const w = t * t * (3 - 2 * t) * FLAT_STRENGTH;
      H[j * TNX + i] = H[j * TNX + i] * (1 - w) + h * w;
    }
  }
  refreshTerrain(i0, i1, j0, j1);
}
function clampWorldBounds(pos, margin = 0) {
  const dIsl = Math.hypot(pos.x - ISLAND.x, pos.z - ISLAND.z);
  if (dIsl <= ISLAND.rOuter + 14) return;
  if (Math.hypot(pos.x - SX, pos.z - SZ) < 70 || Math.hypot(pos.x - CX, pos.z - CZ) < 30) return;
  if (pos.z > 195) {
    pos.x = Math.max(-275 + margin, Math.min(275 - margin, pos.x));
    pos.z = Math.min(460 - margin, pos.z);
    return;
  }
  const r = Math.hypot(pos.x, pos.z);
  const lim = LIMIT - margin;
  if (r > lim) {
    pos.x *= lim / r;
    pos.z *= lim / r;
  }
}

// ---------- Décor & Rochers solides ----------
let seed = 7; const rnd = () => (seed = (seed*16807) % 2147483647) / 2147483647;
const M = c => new THREE.MeshPhongMaterial({color:c, flatShading:false, shininess:22, specular:0x3a3a3a});
const decor = [], godMovableRocks = []; let decorCd = 0, boulderIndex = 0, godDecorIndex = 0;
window.__rbGodMode = false;
window.__rbGodFlight = false;
window.__rbGodSpeed = false;
window.__rbGodRise = false;
window.__rbGodDescend = false;
window.__rbRockPositions = {};
window.__rbDecorPositions = {};
window.__rbVehiclePositions = {};
window.__rbNpcPositions = {};
window.__rbSoundTruckPosition = null;
const RB_HOUSES = [];
function registerGodDecor(g, x, z, ob, id) {
  const y = groundY(x, z);
  const decorId = id || 'world_decor_' + godDecorIndex++;
  g.userData.rbGodDecorId = decorId;
  g.userData.rbGodObstacle = ob || null;
  g.userData.rbGodOriginalPosition = {x, y, z, ry:g.rotation.y};
  g.position.set(x, y, z);
  const saved = window.__rbDecorPositions[decorId];
  if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.z)) {
    g.position.set(saved.x, groundY(saved.x, saved.z), saved.z);
    if (Number.isFinite(saved.ry)) g.rotation.y = saved.ry;
    if (ob) { ob.x = saved.x; ob.z = saved.z; }
  }
}
function applyGodDecorPosition(g, saved) {
  if (!saved || !Number.isFinite(saved.x) || !Number.isFinite(saved.z)) return;
  g.position.set(saved.x, groundY(saved.x, saved.z), saved.z);
  if (Number.isFinite(saved.ry)) g.rotation.y = saved.ry;
  const obstacle = g.userData.rbGodObstacle;
  if (obstacle) { obstacle.x = saved.x; obstacle.z = saved.z; }
}
function addDecor(g, x, z, ob, id) {
  decor.push(g);
  registerGodDecor(g, x, z, ob, id);
  scene.add(g);
  if (ob) obstacles.push(ob);
}

function palm(x, z) {
  const g = new THREE.Group(), lean = rnd()*.5 - .25;
  for (let s = 0; s < 5; s++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(.15 - .018*s, .22 - .02*s, .95, 13), M(0x7d5d36)); t.position.set(lean*s*.35, .45 + s*.82, 0); t.rotation.z = lean*s*.1; t.castShadow = true; g.add(t); }
  for (let f = 0; f < 8; f++) {
    const a = f * Math.PI / 4, up = .42 + rnd() * .14;
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(1.25, .05, .4), M(0x2f8f3a)); p1.position.set(Math.cos(a)*.6, 4.05, Math.sin(a)*.6);
    p1.rotation.y = -a; p1.rotation.z = up; p1.castShadow = true;
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(1.15, .045, .3), M(0x3ca447)); p2.position.set(Math.cos(a)*1.55, 4.05 + up*1.0, Math.sin(a)*1.55);
    p2.rotation.y = -a; p2.rotation.z = up - .55; p2.castShadow = true;
    g.add(p1, p2);
  }
  for (let c = 0; c < 3; c++) { const coco = new THREE.Mesh(new THREE.SphereGeometry(.12, 14, 12), M(0x6b4a2b)); coco.position.set((rnd()-.5)*.4, 3.85, (rnd()-.5)*.4); g.add(coco); }
  addDecor(g, x, z, {x, z, r:.55, h:99});
}

function frenchHouse(x, z, facing) {
  const g = new THREE.Group();
  // Immeuble parisien à l'échelle du joueur (taille max 1.20 → ~2.2 m)
  // Porte ~2.35 m de haut, ~1.05 m de large pour le plus grand personnage
  const floors = 3 + (rnd() * 3 | 0);
  const floorH = 3.15;
  const h = 2.55 + floors * floorH;
  const w = 5.5 + rnd() * 3.5;
  const d = 6.0 + rnd() * 2.5;
  const stone = new THREE.MeshPhongMaterial({color:0xc8c0b0, shininess:14, specular:0x333333});
  const slate = new THREE.MeshPhongMaterial({color:0x4a5560, shininess:28, specular:0x555555});
  const brick = new THREE.MeshPhongMaterial({color:0xc9a08a, shininess:12, specular:0x332211});
  const iron = new THREE.MeshPhongMaterial({color:0x333840, shininess:40, specular:0x666666});
  const cream = new THREE.MeshPhongMaterial({color:0xe8e0d0, shininess:16, specular:0x444444});
  const ochre = new THREE.MeshPhongMaterial({color:0xd4b896, shininess:14, specular:0x443322});
  const facadeMat = [stone, brick, cream, ochre][rnd() * 4 | 0];
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), facadeMat);
  body.position.y = h / 2; body.castShadow = true; body.receiveShadow = true; g.add(body);
  if (rnd() < .6) {
    const roof = new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d) * .72, 2.4 + rnd(), 4), slate);
    roof.position.y = h + 1.1; roof.rotation.y = Math.PI / 4; roof.castShadow = true; g.add(roof);
  } else {
    const roof = new THREE.Mesh(new THREE.BoxGeometry(w * 1.06, 1.3, d * 1.06), slate);
    roof.position.y = h + 0.65; roof.castShadow = true; g.add(roof);
  }
  const doorH = 2.35, doorW = 1.05;
  const door = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.12), M(0x4a3220));
  door.position.set(0, doorH / 2, d / 2 + 0.04); g.add(door);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.25, doorH + 0.2, 0.08), M(0x8a8070));
  frame.position.set(0, doorH / 2 + 0.05, d / 2 + 0.02); g.add(frame);
  for (let f = 0; f < floors; f++) {
    const fy = 2.55 + f * floorH + floorH * 0.35;
    const cols = w > 7 ? [-w * 0.32, 0, w * 0.32] : [-w * 0.25, w * 0.25];
    for (const fx of cols) {
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.25, 0.08), M(0x7ec8e8));
      win.position.set(fx, fy, d / 2 + 0.03); g.add(win);
      if (rnd() < 0.45) {
        const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.25, 0.06), M(0x3a5a8a));
        shutter.position.set(fx - 0.55, fy, d / 2 + 0.04); g.add(shutter);
      }
    }
    if (rnd() < 0.65) {
      const bal = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.08, 0.45), iron);
      bal.position.set(0, fy - 0.7, d / 2 + 0.28); g.add(bal);
      for (let i = -3; i <= 3; i++) {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.55, 0.05), iron);
        bar.position.set(i * w * 0.1, fy - 0.42, d / 2 + 0.28); g.add(bar);
      }
    }
  }
  g.rotation.y = facing != null ? facing : rnd() * 6;
  addDecor(g, x, z, {x, z, r: Math.max(w, d) * 0.52, h: h + 2});
  RB_HOUSES.push({g, w, d, h});
}

function pine(x, z) {
  const g = new THREE.Group();
  const t = new THREE.Mesh(new THREE.CylinderGeometry(.18, .32, 1.9, 13), M(0x5d3f24)); t.position.y = .95; t.castShadow = true;
  g.add(t);
  const greens = [0x1f6b2a, 0x2e7d32, 0x3c9440];
  for (let k = 0; k < 3; k++) {
    const c = new THREE.Mesh(new THREE.ConeGeometry(1.5 - k * .38, 1.6, 12), M(greens[k]));
    c.position.y = 2.4 + k * 1.05; c.rotation.y = k * .6; c.castShadow = true; g.add(c);
  }
  if (biomeAt(x, z).id === 'forest') g.scale.setScalar(1.5 + rnd()*.5);
  addDecor(g, x, z, {x, z, r:.55, h:99});
}

function wheatPatch(x, z) {
  const g = new THREE.Group();
  for (let i = 0; i < 8; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(.9 + rnd(), .8 + rnd()*.4, .9 + rnd()), M(0xc9a83c)); b.position.set(rnd()*3 - 1.5, .5, rnd()*3 - 1.5); b.rotation.y = rnd(); g.add(b); }
  addDecor(g, x, z, null);
}

function createSolidRockGeometry(radius, seedOffset) {
  const geo = new THREE.IcosahedronGeometry(radius, 1);
  const pos = geo.attributes.position;
  const sx = 0.88 + ((seedOffset * 13) % 25) / 100;
  const sy = 0.68 + ((seedOffset * 29) % 24) / 100;
  const sz = 0.88 + ((seedOffset * 47) % 25) / 100;

  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const n = Math.sin(vx * 3.1 + seedOffset) * Math.cos(vy * 3.7 - seedOffset) * Math.sin(vz * 2.9 + seedOffset * 0.5);
    const disp = 1.0 + n * 0.16;
    const flatBottom = vy < -radius * 0.35 ? 0.82 : 1.0;
    pos.setXYZ(i, vx * sx * disp, vy * sy * disp * flatBottom, vz * sz * disp);
  }
  geo.computeVertexNormals();
  return geo;
}

function boulder(x, z, s, c) {
  const id = 'boulder_' + boulderIndex++, originalX = x, originalZ = z;
  const saved = window.__rbRockPositions[id];
  if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.z)) { x = saved.x; z = saved.z; }
  const g = new THREE.Group();
  const baseColor = c || 0x848a92;
  const rockMat = new THREE.MeshPhongMaterial({
    color: baseColor,
    flatShading: false,
    shininess: 16,
    specular: 0x333333,
    side: THREE.FrontSide
  });

  const rockSeed = Math.abs(Math.sin(originalX * 12.9898 + originalZ * 78.233)) * 100;
  const mainGeo = createSolidRockGeometry(s, rockSeed);
  const r = new THREE.Mesh(mainGeo, rockMat);
  r.position.y = s * 0.45;
  r.rotation.y = rnd() * Math.PI * 2;
  r.castShadow = true;
  r.receiveShadow = true;
  g.add(r);

  for (let k = 0; k < 2; k++) {
    const subS = s * (0.28 + rnd() * 0.1);
    const pebGeo = createSolidRockGeometry(subS, rockSeed + (k + 1) * 17.3);
    const peb = new THREE.Mesh(pebGeo, rockMat);
    const angle = rnd() * Math.PI * 2;
    const dist = s * (0.65 + rnd() * 0.25);
    peb.position.set(Math.cos(angle) * dist, subS * 0.38, Math.sin(angle) * dist);
    peb.rotation.y = rnd() * Math.PI * 2;
    peb.castShadow = true;
    peb.receiveShadow = true;
    g.add(peb);
  }

  const obstacle = {x, z, r: s * 0.85, h: s * 1.15};
  g.userData.rbGodWorldRock = true;
  addDecor(g, x, z, obstacle);
  if (saved && Number.isFinite(saved.ry)) g.rotation.y = saved.ry;
  godMovableRocks.push({id, group:g, obstacle, type:{id:'world_rock', name:'Rocher', h:s*1.15, r:s*.85}, y:groundY(x,z), worldRock:true});
}

const turbines = [];
function windTurbine(x, z) {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.35, .6, 22, 14), M(0xdfe4e8)); pole.position.y = 11; pole.castShadow = true;
  const nac = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1, 1), M(0xcfd6dc)); nac.position.set(0, 22, 0); nac.castShadow = true;
  const hub = new THREE.Group(); hub.position.set(.8, 22, 0);
  for (let b = 0; b < 3; b++) { const bl = new THREE.Mesh(new THREE.BoxGeometry(7.5, .18, .5), M(0xf2f5f7)); bl.position.set(3.6, 0, 0); const arm = new THREE.Group(); arm.rotation.z = b * Math.PI * 2 / 3; arm.add(bl); hub.add(arm); }
  g.add(pole, nac, hub); turbines.push(hub); addDecor(g, x, z, {x, z, r:.9, h:99});
}

// ---------- Eau ----------
const waters = [];
const WL = -.1, WN = 129, WC = .375, WS = (WN - 1) * WC;
let wA = new Float32Array(WN*WN), wB = new Float32Array(WN*WN), wox = 1e9, woz = 1e9, wAcc = 0, wT = 0;
const wWet = new Uint8Array(WN*WN);
const wMat = new THREE.MeshPhongMaterial({color:0x2f8fc8, transparent:true, opacity:.84, shininess:160, specular:0xd8f0ff, reflectivity:0.4});
const wGeo = new THREE.PlaneGeometry(WS, WS, WN-1, WN-1); wGeo.rotateX(-Math.PI/2);
const wMesh = new THREE.Mesh(wGeo, wMat); wMesh.frustumCulled = false; scene.add(wMesh);
const farGeo = new THREE.PlaneGeometry(1, 1); farGeo.rotateX(-Math.PI/2);
const wFar = [0,1,2,3].map(() => { const m = new THREE.Mesh(farGeo, wMat); scene.add(m); return m; });
function waterDrop(x, z, f) {
  const i = Math.round((x - wox) / WC), j = Math.round((z - woz) / WC);
  if (i > 1 && j > 1 && i < WN-2 && j < WN-2) { const k = j*WN + i; wA[k] -= f; wA[k-1] -= f/2; wA[k+1] -= f/2; wA[k-WN] -= f/2; wA[k+WN] -= f/2; }
}
function waterCurrent(x, z) {
  let best = 8, c = null;
  for (let i = 1; i < RIVER.length; i++) {
    const seg = [RIVER[i-1], RIVER[i]], d = lineDist(x, z, seg);
    if (d < best) { best = d; const dx = seg[1][0]-seg[0][0], dz = seg[1][1]-seg[0][1], l = Math.hypot(dx, dz); c = [dx/l, dz/l]; }
  }
  return c;
}
let wPx = 0, wPz = 0, swimming = false;
{
  const g = new THREE.PlaneGeometry(7, 1, 1, 8), p = g.attributes.position, ux = -.94, uz = .342;
  for (let i = 0; i < p.count; i++) {
    const side = p.getX(i), k = .5 - p.getY(i), d = 56 + k * 19;
    p.setXYZ(i, SX + ux*d - uz*side, SNOWH + .4 - (SNOWH + .5) * sm(0, 1, k), SZ + uz*d + ux*side);
  }
  g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, new THREE.MeshPhongMaterial({color:0xbfe8ff, emissive:0x336688, transparent:true, opacity:.85, side:THREE.DoubleSide})));
}

const GB = new THREE.BoxGeometry(1,1,1), GC = new THREE.CylinderGeometry(.5, .5, 1, 16), GK = new THREE.ConeGeometry(.5, 1, 14), GS = new THREE.SphereGeometry(.5, 18, 14);
const NATIVE = {
  beach: [[[GC,0x8a6a4a,0,.3,0,.5,3,.5,1.5]], [[GC,0xeeeeee,0,1,0,.1,2,.1],[GK,0xe0533d,0,2.2,0,2.4,.7,2.4]]],
  jungle: [[[GB,0xc8c0b0,0,.9,0,1.8,1.8,1.6],[GK,0x4a5560,0,2.1,0,1.4,.9,1.4]], [[GB,0xc9a08a,0,1,0,1.4,2,1.4],[GC,0x333840,0,2.3,0,.08,.5,.08]], [[GB,0xb8b0a0,0,.7,0,1.2,1.4,1],[GB,0x5a3d28,0,.35,0,.35,.7,.08]]],
  field: [[[GC,0xd9b44a,0,.8,0,1.6,1.4,1.6,1.571]], [[GC,0x6b4a2f,0,1,0,.2,2,.2],[GB,0x8a2f2f,0,1.4,0,1.4,.5,.3],[GS,0xe8c98a,0,2.2,0,.6,.6,.6]]],
  forest: [[[GC,0xe8dcc0,0,.3,0,.25,.6,.25],[GK,0xb5482e,0,.75,0,.9,.5,.9]], [[GC,0x5a3d28,0,.4,0,.8,3.2,.8,1.571]]],
  wind: [[[GC,0x777d84,0,2.5,0,.25,5,.25],[GB,0x777d84,0,4.6,0,2,.15,.15]], [[GB,0x9a5b32,0,.6,0,2,1.2,1.2]]],
  river: [[[GC,0x8fa84f,-.3,.8,0,.12,1.6,.12],[GC,0x8fa84f,.2,.7,.2,.12,1.4,.12]], [[GC,0x6e5a44,0,.3,0,.6,3,.6,1.4]]],
  snow: [[[GC,0x5a3d28,0,.5,0,.4,1,.4],[GK,0xdde9ee,0,2.2,0,2.4,3,2.4]], [[GB,0xbfe6f5,0,.6,0,1.3,1.2,1.3,.2]], [[GS,0xffffff,0,.6,0,1.4,1.3,1.4],[GS,0xffffff,0,1.6,0,.9,.9,.9],[GK,0xe8802f,.5,1.65,0,.2,.6,.2,-1.571]]],
  prairie: [[[GS,0x4f8a3a,0,.5,0,1.6,1.1,1.4]], [[GS,0xf2d14a,-.3,.3,0,.4,.4,.4],[GS,0xe06a9a,.3,.3,.3,.4,.4,.4]]],
  abhangar: [[[GB,0x555555,0,.5,0,1.2,1,1],[GB,0x8a3a2a,.8,.4,0,.8,.8,.8]], [[GC,0x1f4e79,0,.5,0,.4,1,.4],[GC,0xa93226,.7,.5,.2,.4,1,.4]]]
};
const MATS = {};
function native(id, x, z) {
  const g = new THREE.Group(), L = NATIVE[id];
  for (const [geo, c, px, py, pz, w, h, d, rz] of L[rnd() * L.length | 0]) {
    const m = new THREE.Mesh(geo, MATS[c] || (MATS[c] = M(c))); m.position.set(px, py, pz); m.scale.set(w, h, d); m.rotation.z = rz || 0; g.add(m);
  }
  g.rotation.y = rnd() * 6; addDecor(g, x, z, null);
}

for (let i = 0; i < 1400; i++) {
  const a0 = rnd() * Math.PI * 2, r0 = Math.sqrt(rnd()) * (LIMIT - 2);
  const x = Math.cos(a0) * r0, z = Math.sin(a0) * r0;
  if (Math.hypot(x, z) < 18 || inHangarZone(x, z) || inAbHangarZone(x, z) || lineDist(x, z, ROAD) < 6 || cityRoadDist(x, z) < 5.5 || truckRouteDist(x, z) < 6 || Math.hypot(x, z) < 28 || pathDist(x, z) < 5 || groundY(x, z) < -.3 || Math.hypot(x - CX, z - CZ) < 36) continue;
  const bio = biomeAt(x, z);
  if ((bio.id === 'snow' || rnd() < .35) && NATIVE[bio.id]) native(bio.id, x, z);
  else if (bio.id === 'beach') { if (rnd() < .3) palm(x, z); else if (rnd() < .25) boulder(x, z, .6 + rnd()*.7, 0xcbb98a); }
  else if (bio.id === 'jungle') { if (rnd() < .12) frenchHouse(x, z); else if (rnd() < .2) boulder(x, z, .45 + rnd()*.4, 0x8a8580); }
  else if (bio.id === 'field') { if (rnd() < .75) wheatPatch(x, z); else boulder(x, z, .55 + rnd()*.55); }
  else if (bio.id === 'forest') { pine(x, z); if (rnd() < .5) pine(x + rnd()*2 - 1, z + rnd()*2 - 1); }
  else if (bio.id === 'wind') { if (rnd() < .14) windTurbine(x, z); else if (rnd() < .3) boulder(x, z, .6 + rnd()*.75, 0x9aa5a0); }
  else if (bio.id === 'river') { if (rnd() < .5) boulder(x, z, .55 + rnd()*.85, 0x7d8890); }
  else { if (rnd() < .6) pine(x, z); else boulder(x, z, .6 + rnd()*.9); }
}

for (let i = 1; i < RIVER.length - 1; i++) for (const o of [-9, 9]) boulder(RIVER[i][0] + o, RIVER[i][1], .6 + rnd()*.7, 0x8b949c);

// ---------- Rues alignées parisiennes (Ville française) ----------
{
  const ville = BIOMES.find(b => b.id === 'jungle');
  if (ville && ville.r) {
    const cx = ville.cx, cz = ville.cz, R = ville.r * 0.9;
    const streetAngle = 0.28;
    const cosA = Math.cos(streetAngle), sinA = Math.sin(streetAngle);
    // Largeur rue + profondeur immeuble pour alignement propre
    const streetW = 9.5;   // largeur de la rue (passage libre)
    const blockD = 8.5;    // profondeur d'un immeuble
    const facadeStep = 7.2; // pas le long de la façade (immeubles collés / alignés)
    // Rues principales (direction streetAngle)
    for (let row = -5; row <= 5; row++) {
      const rowOff = row * (streetW + blockD);
      for (let col = -7; col <= 7; col++) {
        const along = col * facadeStep;
        // Centre de la rue
        const rx = cx + along * cosA - rowOff * sinA;
        const rz = cz + along * sinA + rowOff * cosA;
        if (Math.hypot(rx - cx, rz - cz) > R) continue;
        if (inHangarZone(rx, rz) || lineDist(rx, rz, ROAD) < 6 || cityRoadDist(rx, rz) < 6 || truckRouteDist(rx, rz) < 6) continue;
        // Deux côtés de la rue, bâtiments face à face (reculés pour laisser chaussée + trottoirs)
        for (const side of [-1, 1]) {
          const hx = rx - sinA * side * (streetW * 0.5 + blockD * 0.5);
          const hz = rz + cosA * side * (streetW * 0.5 + blockD * 0.5);
          if (Math.hypot(hx - cx, hz - cz) > R) continue;
          if (groundY(hx, hz) < -0.15) continue;
          if (cityRoadDist(hx, hz) < 5.5 || truckRouteDist(hx, hz) < 6) continue;
          if (obstaclesNear(hx, hz, 3.2)) continue;
          const facing = streetAngle + (side > 0 ? 0 : Math.PI);
          frenchHouse(hx, hz, facing);
        }
        // Lampadaires au milieu de la rue, tous les 2 pas
        if (col % 2 === 0 && Math.abs(row) <= 4) {
          const lx = rx, lz = rz;
          if (!obstaclesNear(lx, lz, 1.2) && groundY(lx, lz) > -0.1) {
            const g = new THREE.Group();
            const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 4.2, 12), M(0x333840));
            pole.position.y = 2.1; g.add(pole);
            const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 12), M(0xffe9b0));
            lamp.position.y = 4.25; g.add(lamp);
            addDecor(g, lx, lz, {x: lx, z: lz, r: 0.3, h: 4.5});
          }
        }
      }
    }
    // Rues perpendiculaires (croisées, alignées)
    const perpA = streetAngle + Math.PI / 2;
    const cosP = Math.cos(perpA), sinP = Math.sin(perpA);
    for (let row = -4; row <= 4; row++) {
      const rowOff = row * (streetW + blockD);
      for (let col = -6; col <= 6; col++) {
        const along = col * facadeStep;
        const rx = cx + along * cosP - rowOff * sinP;
        const rz = cz + along * sinP + rowOff * cosP;
        if (Math.hypot(rx - cx, rz - cz) > R * 0.88) continue;
        if (inHangarZone(rx, rz) || lineDist(rx, rz, ROAD) < 6 || cityRoadDist(rx, rz) < 6 || truckRouteDist(rx, rz) < 6) continue;
        for (const side of [-1, 1]) {
          const hx = rx - sinP * side * (streetW * 0.5 + blockD * 0.5);
          const hz = rz + cosP * side * (streetW * 0.5 + blockD * 0.5);
          if (Math.hypot(hx - cx, hz - cz) > R * 0.88) continue;
          if (groundY(hx, hz) < -0.15) continue;
          if (cityRoadDist(hx, hz) < 5.5 || truckRouteDist(hx, hz) < 6) continue;
          if (obstaclesNear(hx, hz, 3.2)) continue;
          const facing = perpA + (side > 0 ? 0 : Math.PI);
          frenchHouse(hx, hz, facing);
        }
      }
    }
  }
}

// ---------- Ferme rouge et blanche (biome Champ) ----------
// ---------- Ferme low poly (modèles Quaternius) ----------
function rbB64(b64){b64=String(b64||'').replace(/[\s]/g,'').replace(/-/g,'+').replace(/_/g,'/');while(b64.length%4)b64+='=';const bin=atob(b64),n=bin.length,u=new Uint8Array(n);for(let i=0;i<n;i++)u[i]=bin.charCodeAt(i);return u;}
var farmData;
function farmModel(name, scale, own) {
  if (!window.RB_FARM) { console.warn('assets/rb-farm.js manquant : ferme ignorée'); const empty = new THREE.Group(); empty.scale.setScalar(scale); return empty; }
  farmData = farmData || new Response(new Blob([rbB64(window.RB_FARM)]).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  const g = new THREE.Group();
  farmData.then(all => {
    for (const [kd, b64] of all[name]) {
      const raw = rbB64(b64), pos = Float32Array.from(new Int16Array(raw.buffer), v => v / 1000);
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color: new THREE.Color(kd[0], kd[1], kd[2]).multiplyScalar(1.7), roughness: .9, side: THREE.DoubleSide}));
      m.castShadow = true; m.receiveShadow = true; g.add(m);
    }
  }).catch(e => console.warn('Ferme : ' + name, e));
  g.scale.setScalar(scale);
  return g;
}
function buildFarm(cx, cz) {
  const overlapsSnowRoad = (x, z, radius) => lineDist(x, z, ROAD) < 4.5 + radius;
  const put = (name, lx, lz, scale, w, d, h, ry = 0) => {
    const x = cx + lx, z = cz + lz;
    if (overlapsSnowRoad(x, z, Math.max(w || 2.6, d || 2.6) / 2)) return;
    const g = farmModel(name, scale); g.position.set(x, groundY(x, z), z); g.rotation.y = ry; scene.add(g);
    if (w) solids.push({ pos: { x, z }, h: 0, hx: w / 2, hz: d / 2, height: h });
  };
  put('BigBarn', 8, -2, 1.4, 10.8, 11.5, 11);
  put('SmallBarn', -8, -3, 1.4, 8.5, 8.8, 7);
  put('Silo_House', 17, -4, 1.2, 6.4, 4.2, 10.8);
  put('Windmill', -1, -6, .9, 2, 1.7, 10);
  put('WaterTower', 24, 2, 1.2, 3, 3, 10);
  put('Well', 0, 5, 1.2, 1.6, 1.8, 2.5);
  put('ChickenCoop', -10, 6, 1.1, 2.7, 2.4, 2);
  for (let i = 0; i < 6; i++) { const x = -14 + 34 / 6 * (i + .5); put('Fence', x, -9, .96); if (i !== 2 && i !== 3) put('Fence2', x, 9, .96); }
  for (let i = 0; i < 3; i++) for (const x of [-14, 20]) put('Fence', x, -6 + i * 6, 1.02, 0, 0, 0, Math.PI / 2);
  const hay = new THREE.MeshLambertMaterial({ color: 0xd8b64c });
  for (const [hx, hz] of [[-12, 3], [13, 7], [16, 6]]) {
    const x = cx + hx, z = cz + hz;
    if (overlapsSnowRoad(x, z, 1.1)) continue;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 1.4, 10), hay);
    m.rotation.z = Math.PI / 2; m.position.set(x, groundY(x, z) + 1.1, z); m.castShadow = true; scene.add(m);
  }
}

// buildFarm est appelé après l'init de solids (plus bas)

// ---------- Montagnes ----------
function mtGeometry(seedM, neige) {
  const g = new THREE.ConeGeometry(1, 1, 18, 12, true).toNonIndexed(), p = g.attributes.position;
  const bruit = (x, y, z) => Math.sin(x*5.3 + y*3.1 + seedM) * Math.cos(z*4.7 - y*6.2 + seedM*2) + .5*Math.sin((x - z)*11 + y*9);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), t = y + .5, n = bruit(x, y, z), k = 1 + n*.22 + .25*(1 - t)*(1 - t);
    p.setXYZ(i, x*k, t > .02 && t < .98 ? y + n*.035 : y, z*k);
  }
  const cols = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i += 3) {
    const t = (p.getY(i) + p.getY(i+1) + p.getY(i+2)) / 3 + .5, v = bruit(p.getX(i)*2, t, p.getZ(i)*2) * .06;
    c.setHex(neige && t + v > .66 ? 0xf4f7fb : t + v < .2 ? 0x4f6b3a : t + v < .42 ? 0x6e6250 : 0x87837f).offsetHSL(0, 0, v*.6);
    for (let k = 0; k < 3; k++) cols.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  g.computeVertexNormals();
  return g;
}