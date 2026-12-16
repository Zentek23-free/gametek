
BUILD_TYPES.forEach(t=>{
  const b=document.createElement('button');
  b.className='buildItem';
  b.type='button';
  b.dataset.buildId=t.id;
  if(t.kind)b.dataset.kind=t.kind;
  b.innerHTML='<b>'+t.icon+'</b>'+t.name;
  b.addEventListener('click',e=>{
    e.preventDefault();
    e.stopPropagation();
    buildMode=null;
    buildCreate(t.id);
  });
  buildGrid.appendChild(b);
});
$('buildBtn').addEventListener('click',()=>buildToggle(!buildOpen));$('buildClose').onclick=()=>buildToggle(false);$('buildDone').onclick=()=>buildToggle(false);
$('buildCarry').onclick=buildCarry;$('buildPlace').onclick=buildPlace;$('buildThrow').onclick=buildThrow;$('bCarry').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();buildCarry()});$('bPlace').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();buildPlace()});$('bThrow').addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();buildThrow()});
$('buildRotate').onclick=()=>{const o=carriedBuild||selectedBuild;if(!o)return toast('Sélectionne ou porte un objet');o.group.rotation.y+=Math.PI/2;buildSyncBoat(o);if(!carriedBuild)buildCommitTransform(o);};
$('buildDelete').onclick=()=>buildRemove(selectedBuild);
$('buildPanel').addEventListener('pointerdown',e=>e.stopPropagation());
addEventListener('keydown',e=>{
  if (!gameStarted || document.activeElement.tagName === 'INPUT') return;
  if(String(e.key || '').toLowerCase()==='r'){const o=carriedBuild||selectedBuild;if(o){o.group.rotation.y+=Math.PI/2;buildSyncBoat(o);if(!carriedBuild)buildCommitTransform(o);}}
  if(String(e.key || '').toLowerCase()==='b')buildToggle(!buildOpen);
  if((e.key==='Delete'||e.key==='Backspace')&&selectedBuild)buildRemove(selectedBuild);
});
['buildBtn','buildPanel','bCarry','bPlace','bThrow'].forEach(id=>$(id).addEventListener('pointerdown',e=>e.stopPropagation()));

let gridOn = false, magnetOn = true;
const buildGridHelper = new THREE.GridHelper(40, 80, 0x29c5f6, 0x29c5f6);
buildGridHelper.material.transparent = true; buildGridHelper.material.opacity = .22; buildGridHelper.visible = false; scene.add(buildGridHelper);
for (const id of ['gas', 'rev']) $(id).addEventListener('pointerdown', e => {
  e.stopPropagation(); e.preventDefault(); drive[id] = e.pointerId;
  if (id === 'gas') { camId = e.pointerId; lastX = e.clientX; lastY = e.clientY; }
});
$('spd').addEventListener('pointerdown', e => { e.stopPropagation(); muted = !muted; toast(muted ? 'Son moteur coupé' : 'Son moteur activé'); });
$('hb').addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); drive.hb = e.pointerId; });
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, e => { for (const k in drive) if (drive[k] === e.pointerId) drive[k] = null; });
$('buildGridBtn').onclick = () => { gridOn = !gridOn; buildGridHelper.visible = gridOn; $('buildGridBtn').classList.toggle('on', gridOn); toast(gridOn ? 'Grille 0,5 m activée' : 'Grille désactivée'); };
$('buildMagnet').onclick = () => { magnetOn = !magnetOn; $('buildMagnet').classList.toggle('on', magnetOn); toast(magnetOn ? 'Aimantation des caissons activée' : 'Aimantation désactivée'); };
$('buildRotateFine').onclick = () => { const o = carriedBuild || selectedBuild; if (!o) return toast('Sélectionne ou porte un objet'); o.group.rotation.y += Math.PI / 12; buildSyncBoat(o); if (!carriedBuild) buildCommitTransform(o); };
addEventListener('keydown', e => {
  if (!gameStarted || document.activeElement.tagName === 'INPUT') return;
  const k = String(e.key || '').toLowerCase();
  if (k === 't') { const o = carriedBuild || selectedBuild; if (o) { o.group.rotation.y += Math.PI / 12; if (!carriedBuild) buildCommitTransform(o); } }
});

const hotbar = $('hotbar');
const HOTBAR_IDS = ['sub', 'top', 'gen', 'steamgen', 'light', 'moving', 'laser', 'bar', 'camonet', 'barrier'];
HOTBAR_IDS.map(id => buildType(id)).filter(Boolean).forEach(t => {
  const b = document.createElement('button');
  b.className = 'hslot'; b.type = 'button';
  b.innerHTML = '<b>' + t.icon + '</b>' + t.name.split(' ')[0];
  b.onclick = e => { e.stopPropagation(); buildMode = null; buildCreate(t.id); hotbar.querySelectorAll('.hslot').forEach(x => x.classList.remove('sel')); b.classList.add('sel'); };
  hotbar.appendChild(b);
});
hotbar.addEventListener('pointerdown', e => e.stopPropagation());

// ---------- Particules, Eau, Animaux, Palette ----------
const puffs = [];
function spawnPuff(x, y, z, tint, size) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: cloudTex, transparent: true, depthWrite: false, opacity: .5, color: tint || 0xdfe6ec}));
  sp.position.set(x + (Math.random()-.5)*.2, y, z + (Math.random()-.5)*.2);
  sp.scale.set(size || .8, (size || .8) * .8, 1);
  scene.add(sp); puffs.push({sp, vy: .9 + Math.random()*.5, life: 2.2 + Math.random()*.8, t: 0});
}
let puffCd = 0, flickerT = 0;
function updateWater(dt) {
  wT += dt;
  const P = player.position, ox = Math.round((P.x - WS/2) / 6) * 6, oz = Math.round((P.z - WS/2) / 6) * 6;
  if (ox !== wox || oz !== woz || (wT % 1) < dt) {
    if (ox !== wox || oz !== woz) { wA.fill(0); wB.fill(0); wox = ox; woz = oz; }
    for (let j = 0; j < WN; j++) for (let i = 0; i < WN; i++) {
      const wx = ox + i * WC, wz = oz + j * WC;
      // Pas d'eau sur le hangar désaffecté / tablier béton
      wWet[j * WN + i] = (!inAbHangarZone(wx, wz) && groundY(wx, wz) < WL) ? 1 : 0;
    }
    wMesh.position.set(ox + WS/2, WL, oz + WS/2);
    const E = 1200, box = [[-E,-E,E,oz], [-E,oz+WS,E,E], [-E,oz,ox,oz+WS], [ox+WS,oz,E,oz+WS]];
    box.forEach(([a,b,c,d], n) => { wFar[n].position.set((a+c)/2, WL, (b+d)/2); wFar[n].scale.set(c-a, 1, d-b); });
  }
  const speed = Math.hypot(P.x - wPx, P.z - wPz) / Math.max(dt, .001); wPx = P.x; wPz = P.z;
  const floor = groundY(P.x, P.z);
  if (floor < WL && P.y < WL + .6) {
    if (speed > .5) waterDrop(P.x, P.z, Math.min(.06, speed * (driving ? .008 : .005)));
    const c = floor < -.6 && !driving && !window.__rbGodFlight && waterCurrent(P.x, P.z);
    if (c) { P.x += c[0] * 1.2 * dt; P.z += c[1] * 1.2 * dt; }
  }
  swimming = !driving && !window.__rbGodFlight && terrainY(P.x, P.z) < WL - .9 && P.y < WL + .2;
  underBridge = swimming;
  for (const o of buildObjects) {
    const q = o.group.position;
    if (o === carriedBuild || groundY(q.x, q.z) > WL - .3 || q.y > WL) continue;
    let v = buildVelocities.get(o);
    if (!v || !v.multiplyScalar) { v = new THREE.Vector3(v && v.x || 0, v && v.y || 0, v && v.z || 0); buildVelocities.set(o, v); }
    const sub = Math.min(1, (WL - q.y) / (o.type.h * .6 + .1)), c = waterCurrent(q.x, q.z), k = Math.exp(-2.5 * dt);
    v.y += 24 * sub * dt; v.multiplyScalar(k);
    if (c) { v.x += c[0] * 2.5 * dt; v.z += c[1] * 2.5 * dt; }
    if (Math.abs(v.y) > .5) waterDrop(q.x, q.z, .04);
  }
  wAcc = Math.min(wAcc + dt, .1);
  for (; wAcc >= 1/40; wAcc -= 1/40) {
    for (let j = 1; j < WN-1; j++) for (let i = 1, k = j*WN+1; i < WN-1; i++, k++)
      wB[k] = wWet[k] ? ((wA[k-1] + wA[k+1] + wA[k-WN] + wA[k+WN]) * .5 - wB[k]) * .985 : 0;
    [wA, wB] = [wB, wA];
  }
  const pos = wGeo.attributes.position, nor = wGeo.attributes.normal;
  for (let j = 1; j < WN-1; j++) for (let i = 1, k = j*WN+1; i < WN-1; i++, k++) {
    const x = wox + i*WC, z = woz + j*WC, edge = Math.min(1, Math.min(i, j, WN-1-i, WN-1-j) / 10);
    // Cellules sèches / zone hangar : surface d'eau enfoncée pour ne pas apparaître sur le béton
    if (!wWet[k]) {
      pos.array[k*3+1] = -2.5;
      nor.array[k*3] = 0; nor.array[k*3+1] = 1; nor.array[k*3+2] = 0;
      continue;
    }
    pos.array[k*3+1] = edge * Math.max(-.09, Math.min(.09, wA[k] + Math.sin(x*1.1 + wT*1.6) * Math.cos(z*.9 + wT) * .025));
    const nx = (wA[k-1] - wA[k+1]) * 3 + Math.sin(x*1.7 + wT*2) * .04, nz = (wA[k-WN] - wA[k+WN]) * 3 + Math.cos(z*1.5 + wT*1.7) * .04;
    nor.array[k*3] = nx; nor.array[k*3+1] = 1; nor.array[k*3+2] = nz;
  }
  pos.needsUpdate = nor.needsUpdate = true;
}

function beast(c, c2, size, k) {
  const g = new THREE.Group(), legs = [], wings = [];
  const part = (geo, col, x, y, z, w, h, d) => { const m = new THREE.Mesh(geo, MATS[col] || (MATS[col] = M(col))); m.position.set(x, y, z); m.scale.set(w, h, d); g.add(m); return m; };
  if (k === 'q') {
    part(GB, c, 0, .8, 0, .6, .55, 1.1); part(GB, c2, 0, 1.2, .65, .4, .4, .45);
    for (const x of [-.14, .14]) part(GK, c2, x, 1.52, .6, .12, .3, .12);
    for (const [x, z] of [[-.2,.4],[.2,.4],[-.2,-.4],[.2,-.4]]) legs.push(part(GB, c2, x, .28, z, .14, .56, .14));
  } else if (k === 'b') {
    part(GS, c, 0, .45, 0, .5, .45, .8); part(GS, c, 0, .8, .32, .32, .32, .32); part(GK, c2, 0, .78, .55, .14, .25, .14).rotation.x = 1.57;
    for (const x of [-.45, .45]) wings.push(part(GB, c, x, .5, 0, .55, .05, .35));
  } else {
    part(GS, c, 0, .3, 0, .9, .35, .6);
    for (const x of [-.55, .55]) part(GS, c2, x, .35, .3, .28, .2, .28);
    for (const x of [-.4, .4]) for (const z of [-.2, .05]) legs.push(part(GB, c2, x, .12, z, .08, .24, .08));
  }
  g.scale.setScalar(size); scene.add(g); return {g, legs, wings};
}
const animals = [
  [12,104,0xe0533d,0xb8402f,.7,'c','sol'], [28,108,0xffffff,0xf2a33a,1,'b','vol'],
  [ISLAND.x/K,ISLAND.z/K,0xe0533d,0xb8402f,.85,'c','sol'], [ISLAND.x/K+10,ISLAND.z/K-8,0xffffff,0xf2a33a,1.1,'b','vol'],
  [-93,45,0x6b4a2f,0xd9a878,.7,'q','sol'], [-85,38,0x2fae4a,0xf2c32a,.9,'b','vol'],
  [93,42,0xf1ede4,0x3a3330,1.3,'q','sol'], [85,55,0xc98a4a,0xf4ead8,.5,'q','sol'],
  [-61,-93,0x9a6a3c,0xc9a070,1.15,'q','sol'], [-55,-85,0x4a3a30,0x2e241e,.8,'q','sol'],
  [93,-80,0xeeeae0,0x2e2a28,.85,'q','sol'], [85,-70,0x333844,0xe8a030,.8,'b','vol'],
  [46,49,0x3f7a4a,0xf2a33a,.8,'b','eau'], [34,90,0xf4f4f0,0xf28a2a,.9,'b','eau'],
  [122,-4,0x8a7a66,0x4a4038,1,'q','sol'], [114,-18,0xf4f4f8,0xd8702a,.6,'q','sol'],
  [-28,14,0xa8825a,0xf0e6d6,.45,'q','sol'], [-20,-24,0x7a4a2a,0x241a14,1.4,'q','sol']
].map(([x, z, c, c2, size, k, mode], n) => Object.assign(beast(c, c2, Math.max(1.25, size * 1.55), k), {x: x*K, z: z*K, hx: x*K, hz: z*K, mode, h: n, t: 0, ph: n}));
function updateAnimals(dt) {
  for (const a of animals) {
    a.t -= dt;
    const dp = Math.hypot(a.x - player.position.x, a.z - player.position.z), flee = dp < (driving ? 10 : 4);
    if (flee) a.h = Math.atan2(a.x - player.position.x, a.z - player.position.z);
    else if (a.t <= 0) { a.t = 2 + Math.random()*4; a.rest = Math.random() < .35; a.h = Math.hypot(a.x-a.hx, a.z-a.hz) > 14 ? Math.atan2(a.hx-a.x, a.hz-a.z) : Math.random()*6.28; }
    const fly = a.mode === 'vol', v = fly ? 4 : flee ? 4.5 : a.rest ? 0 : 1.1;
    if (fly) a.h += dt * .5;
    const nx = a.x + Math.sin(a.h)*v*dt, nz = a.z + Math.cos(a.h)*v*dt, gy = groundY(nx, nz);
    const ok = fly || (a.mode === 'eau' ? gy < WL - .3 : gy > WL && Math.abs(gy - groundY(a.x, a.z)) < .3);
    if (ok) { a.x = nx; a.z = nz; } else { a.h += 2; a.t = 1; }
    a.ph += dt * v * 5;
    a.g.position.set(a.x, fly ? groundY(a.x, a.z) + 6 + Math.sin(a.ph*.1) : a.mode === 'eau' ? WL - .2 : groundY(a.x, a.z), a.z);
    a.g.rotation.y = a.h;
    a.legs.forEach((l, i) => l.rotation.x = v ? Math.sin(a.ph + (i % 3 ? 3.14 : 0)) * .5 : 0);
    a.wings.forEach((w, i) => w.rotation.z = fly ? Math.sin(a.ph) * .7 * (i ? 1 : -1) : 0);
    if (a.mode === 'eau' && v && Math.random() < dt*4) waterDrop(a.x, a.z, .02);
  }
}

for (let i = 1; i < ROAD.length; i++) {
  const [ax, az] = ROAD[i-1], dx = ROAD[i][0]-ax, dz = ROAD[i][1]-az, l = Math.hypot(dx, dz);
  for (let d = 0; d < l; d += 1.8) for (const side of [-1, 1]) {
    const o = side * (4.6 + rnd()*.7), x = ax + dx/l*d - dz/l*o, z = az + dz/l*d + dx/l*o;
    if (lineDist(x, z, ROAD) < 4.4 || pathDist(x, z) < 4.5 || groundY(x, z) < 0) continue;
    boulder(x, z, .4 + rnd()*.45, rnd() < .5 ? 0x8b949c : 0x77706a);
  }
}
{
  const g = new THREE.Group(), C = [0x7a5a38, 0x66492e, 0x8a6a45, 0x55402c, 0x6b6a42];
  const bois = (c, x, y, z, w, h, d, ry, rz) => {
    const m = new THREE.Mesh(GB, MATS[c] || (MATS[c] = M(c))); m.position.set(x, y, z); m.scale.set(w, h, d); m.rotation.set(0, ry || 0, rz || 0);
    m.castShadow = m.receiveShadow = true; g.add(m);
  };
  for (let i = 0, a = -BR.L + .3; a < BR.L; a += .55, i++) {
    if (i === 13 || i === 29) continue;
    const r = Math.sin(i * 12.9898);
    bois(C[(i * 7) % 5], r * .18, deckH(a) - .06, a, BR.W*2 - Math.abs(r)*.5, .12, .46, r * .05, r * .025);
  }
  for (let a = -BR.L + .5; a <= BR.L; a += 3) for (const side of [-1, 1]) {
    const x = side * (BR.W - .1), y = deckH(a), i = Math.round(a + BR.L);
    bois(0x4a3624, x, y - 1.2, a, .3, 2.3, .3, 0, side * .04);
    bois(0x5a422c, x, y + .5, a, .18, 1.1, .18, 0, Math.sin(i) * .1);
    if (a + 3 <= BR.L && !(side > 0 && i === 9)) bois(0x7a5a38, x, (y + deckH(a + 3))/2 + .95, a + 1.5, .12, .14, 3.1, 0, Math.sin(i) * .04);
    else if (a + 3 <= BR.L) bois(0x7a5a38, x, y + .45, a + .8, .12, .14, 1.9, 0, .5);
  }
  g.position.set(BR.x, 0, BR.z); g.rotation.y = Math.atan2(BR.dx, BR.dz); scene.add(g);
}

let palObj = null, paintOpen = false, paintShown = '';
bindBtn('bPaint', () => { paintOpen = !paintOpen; });
function colorParts(o) {
  if (o.parts) return o.parts;
  if (o.paint) {
    o.parts = o.paint.map(hex => {
      const meshes = []; o.g.traverse(m => { if (m.isMesh && m.material.color.getHex() === hex) meshes.push(m); });
      return meshes.length && {meshes, mat: meshes[0].material.clone()};
    });
    for (const e of o.parts) if (e) for (const m of e.meshes) m.material = e.mat;
    return o.parts;
  }
  const by = new Map(), size = new THREE.Vector3();
  o.group.traverse(m => {
    if (!m.isMesh || !m.material.color) return;
    m.geometry.computeBoundingBox(); m.geometry.boundingBox.getSize(size);
    const k = m.material.color.getHex(), e = by.get(k) || {vol:0, meshes:[], mat:m.material.clone()};
    e.vol += Math.abs(size.x * size.y * size.z * m.scale.x * m.scale.y * m.scale.z); e.meshes.push(m); by.set(k, e);
  });
  o.parts = [...by.values()].sort((a, b) => b.vol - a.vol).slice(0, 2);
  for (const e of o.parts) for (const m of e.meshes) m.material = e.mat;
  return o.parts;
}
['Extérieur', 'Intérieur'].forEach((nom, part) => {
  const row = document.createElement('div'); row.innerHTML = '<b>' + nom + '</b>'; $('pal').appendChild(row);
  for (const c of ['#17181b','#f4f4f0','#c0392b','#d35400','#ffc928','#27ae60','#2980b9','#8e44ad','#ff5fa2','#7a5638']) {
    const b = document.createElement('button'); b.style.background = c; row.appendChild(b);
    b.addEventListener('pointerdown', e => {
      e.stopPropagation(); e.preventDefault();
      const e2 = palObj && colorParts(palObj)[part]; if (e2) e2.mat.color.set(c);
    });
  }
});
function updatePalette() {
  const near = driving || nearestVehicle(true);
  const flags = (near ? 'p' : '') + (driving && (driving.tow || caravanNear()) ? 't' : '') + (driving && driving.lift ? 'h' : '');
  if (flags !== paintShown) {
    paintShown = flags; if (!near) paintOpen = false;
    $('bPaint').style.display = flags.includes('p') ? 'block' : 'none'; $('bTow').style.display = flags.includes('t') ? 'block' : 'none'; $('bTail').style.display = flags.includes('h') ? 'block' : 'none';
  }
  const target = carriedBuild || (paintOpen ? near : null);
  if (target === palObj) return;
  if (carriedBuild && target === carriedBuild) buildUpdateSelection();
  palObj = target; $('pal').style.display = palObj ? 'flex' : 'none';
  const noms = !palObj || !palObj.paint ? ['Extérieur', 'Intérieur'] : ['Caisse', ['truck', 'semi'].includes(palObj.type) ? 'Cabine' : 'Détails'];
  $('pal').querySelectorAll('b').forEach((b, i) => b.textContent = noms[i]);
}
function updateAmbience(dt) {
  puffCd -= dt; flickerT += dt;
  if (puffCd <= 0) {
    puffCd = .22;
    for (const o of buildObjects) {
      if (o.type.id !== 'steamgen' && o.type.id !== 'gen') continue;
      const p = o.group.position;
      if (Math.hypot(p.x - camera.position.x, p.z - camera.position.z) < 60) spawnPuff(p.x + o.type.w*.15, p.y + o.type.h*1.15, p.z - o.type.d*.2);
    }
  }
  for (let i = puffs.length - 1; i >= 0; i--) {
    const q = puffs[i]; q.t += dt;
    q.sp.position.y += q.vy * dt; q.sp.position.x += Math.sin(q.t * 3) * dt * .25;
    q.sp.material.opacity = .5 * (1 - q.t / q.life);
    q.sp.scale.multiplyScalar(1 + dt * .5);
    if (q.t >= q.life) { scene.remove(q.sp); q.sp.material.dispose(); puffs.splice(i, 1); }
  }
  for (const o of buildObjects) {
    if (o.type.id !== 'gearlamp') continue;
    o.group.traverse(m => {
      if (m.isMesh && m.material && !Array.isArray(m.material) && m.material.emissive && m.material.emissiveIntensity > 1) {
        m.material.emissiveIntensity = 1.2 + Math.sin(flickerT * 9 + o.group.position.x) * .25;
      }
    });
  }
}


// ============================================================================
// EXTENSIONS RAVE BUILDER V11 — sauvegarde, vibe, cycle, pause et bonus
// Les systèmes de décor déjà générés ne sont ni remplacés ni ré-instanciés.
// ============================================================================
const extStyle = document.createElement('style');
extStyle.textContent = `
#vibeHud{position:fixed;z-index:7;top:calc(env(safe-area-inset-top,0px) + 10px);left:50%;transform:translateX(-50%);padding:7px 13px;border:1px solid #ffd93b;border-radius:20px;background:#080c14d9;color:#fff;font:800 12px system-ui;white-space:nowrap;pointer-events:none;display:none;text-shadow:0 1px 3px #000}
#vibeHud strong{color:#ffd93b}#vibeBar{height:4px;background:#ffffff30;border-radius:4px;margin-top:5px;overflow:hidden}#vibeBar i{display:block;width:0;height:100%;background:linear-gradient(90deg,#29c5f6,#ffd93b,#ff4da6)}
#pausePanel,#onboard{position:fixed;inset:0;z-index:90;display:none;align-items:center;justify-content:center;background:#05080ee8;color:#fff;padding:14px;box-sizing:border-box;font:14px system-ui}
#pausePanel.open,#onboard.open{display:flex}#pausePanel .inner,#onboard .inner{width:min(560px,96vw);max-height:90dvh;overflow:auto;background:#111a2b;border:1px solid #ffd93b;border-radius:16px;padding:16px;box-sizing:border-box}
#pausePanel h2,#onboard h2{color:#ffd93b;margin:0 0 12px}#pausePanel button,#onboard button{border:0;border-radius:9px;padding:10px 13px;margin:4px;background:#246da0;color:white;font-weight:700}#pausePanel button.gold,#onboard button.gold{background:#ffd93b;color:#211800}
#pausePanel label{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:6px 0}#pausePanel input[type=range]{width:48%}#pausePanel select,#pausePanel input,#pausePanel button{touch-action:auto;pointer-events:auto;-webkit-user-select:auto;user-select:auto}#pausePanel .actions{display:flex;flex-wrap:wrap;justify-content:center}
#pausePanel .qualRow{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end}
#pausePanel .qualRow button{margin:0;padding:8px 12px;background:#1a2a40;border:1px solid #fff3}
#pausePanel .qualRow button.on{background:#ffd93b;color:#211800;border-color:#ffd93b}
#pausePanel,#pausePanel *{touch-action:manipulation}
#pauseBtn{position:fixed;z-index:16;right:calc(env(safe-area-inset-right,0px) + 14px);top:calc(env(safe-area-inset-top,0px) + 76px);width:42px;height:42px;border-radius:50%;border:1px solid #fff9;background:#101827cc;color:#fff;font-size:20px;pointer-events:auto}
#loadingWorld{position:fixed;inset:0;z-index:85;display:none;align-items:center;justify-content:center;background:#07101bea;color:#ffd93b;font:800 18px system-ui}
@media(prefers-color-scheme:light){#pausePanel .inner,#onboard .inner{background:#182236}}
`;
document.head.appendChild(extStyle);
const extUI=document.createElement('div');
extUI.innerHTML=`<div id="vibeHud">🎉 <strong id="vibeValue">0</strong> vibes · ⏱ <span id="setClock">00:00</span> · 🎵 <span id="deckCount">0 deck</span><div id="vibeBar"><i></i></div></div>
<button id="pauseBtn" aria-label="Pause">Ⅱ</button><div id="loadingWorld">Chargement du monde…</div>
<div id="pausePanel"><div class="inner"><h2>⏸ Rave Builder</h2><div class="actions"><button class="gold" id="resumeGame">Reprendre</button><button id="openSettings">Paramètres</button><button id="showAchievements">Achievements</button><span id="saveTools" hidden><select id="saveSlot" aria-label="Emplacement"><option value="1">Emplacement 1</option><option value="2">Emplacement 2</option><option value="3">Emplacement 3</option></select><button id="saveWorld">💾 Sauvegarder</button><button id="loadSlot">📂 Charger l'emplacement</button><button id="importWorld">⬆ Importer un fichier</button><button id="sendWorld">📡 Envoyer la map aux joueurs</button><input type="file" id="importFile" accept=".json,application/json" hidden></span><button id="leaveGame">Quitter vers le menu</button></div><section id="settingsBox" hidden><h3>Réglages</h3>
<label>Volume master <input id="setMaster" type="range" min="0" max="1" step=".05"></label><label>Musique <input id="setMusic" type="range" min="0" max="1" step=".05"></label><label>Ambiance <input id="setAmbient" type="range" min="0" max="1" step=".05"></label><label>Sensibilité caméra <input id="setCamera" type="range" min=".3" max="2.5" step=".1"></label><label>FOV <input id="setFov" type="range" min="45" max="85" step="1"></label><label>Ombres <input id="setShadows" type="checkbox"></label><label style="flex-wrap:wrap">Qualité graphique <span class="qualRow" id="setQualityRow"><button type="button" data-q="low">Léger</button><button type="button" data-q="medium">Moyen</button><button type="button" data-q="high">Puissant</button></span><small id="qualityStatus" style="width:100%;text-align:right;color:#cbd5e1"></small></label></section><section id="achievementsBox" hidden><h3>🏆 Achievements</h3><div id="achievementList"></div></section></div></div>
<div id="onboard"><div class="inner"><h2 id="onboardTitle">Bienvenue !</h2><p id="onboardText"></p><div class="actions"><button id="onboardSkip">Passer</button><button class="gold" id="onboardNext">Suivant →</button></div></div></div>`;
document.body.appendChild(extUI);
const $x=id=>document.getElementById(id);
let extPaused=false, extSetSeconds=0, extVibes=Number(savedGame?.vibeTotal)||0, extSetVibes=0, extLastSave=0, extAudioCtx=null, extAnalyser=null, extRms=0, extDeckWasOn=false, extWeatherTimer=0, extWeather='sun', extAmbientGain=null, extMusicOutGain=null, extDayGain=null, extNightGain=null;
const extAchievements={firstSet:false,threeMinutes:false,worldTour:false,firstBuild:false};
if(savedGame?.achievements) Object.assign(extAchievements,savedGame.achievements);
const extVisited=new Set(savedGame?.visitedBiomes||[]);
let extSetStart=0, extSetUninterrupted=true, extSetActive=false, extLightShow=false, extSteamUnlocked=false, extBuildExpanded=false;
const extAudioSettings=Object.assign({master:0.8,music:0.8,ambient:0.35,camera:1,fov:65,shadows:true,quality:'medium'},savedGame?.audioSettings||{});
function saveGameState(){
  if(!safeStorage.available()||window.__rbGuestSynced)return;
  try{
    const decorPositions={...window.__rbDecorPositions};
    for(const g of decor){
      const id=g.userData.rbGodDecorId, original=g.userData.rbGodOriginalPosition;
      if(!id||!original||g.userData.rbGodWorldRock)continue;
      const p=g.position, ry=g.rotation.y;
      if(Math.hypot(p.x-original.x,p.z-original.z)>.02||Math.abs(ry-original.ry)>.001)decorPositions[id]={x:p.x,z:p.z,ry};
      else delete decorPositions[id];
    }
    window.__rbDecorPositions=decorPositions;
    const vehiclePositions={...window.__rbVehiclePositions};
    for(const v of vehicles){
      if(v.rbGodBuilt||!v.rbGodOriginalPosition)continue;
      const original=v.rbGodOriginalPosition;
      if(Math.hypot(v.pos.x-original.x,v.pos.z-original.z)>.02||Math.abs(v.h-original.ry)>.001)vehiclePositions[v.rbGodId]={x:v.pos.x,z:v.pos.z,y:v.y,ry:v.h};
      else delete vehiclePositions[v.rbGodId];
    }
    window.__rbVehiclePositions=vehiclePositions;
    const npcPositions={...window.__rbNpcPositions};
    for(const n of rbNpcs)if(n.rbGodMoved)npcPositions[n.id]={x:n.g.position.x,z:n.g.position.z,ry:n.g.rotation.y};
    window.__rbNpcPositions=npcPositions;
    const builtVehicles=vehicles.filter(v=>v.rbGodBuilt).map(v=>({id:v.rbGodId,type:v.type,x:v.pos.x,z:v.pos.z,y:v.y,ry:v.h}));
    const data={version:2,charConfig,position:player?{x:player.position.x,y:player.position.y,z:player.position.z}:savedGame?.position,objects:typeof buildObjects!=='undefined'?buildObjects.map(o=>({id:o.id,type:o.type.id,x:o.group.position.x,y:o.group.position.y,z:o.group.position.z,ry:o.group.rotation.y,color:o.group.userData.customColor||null})):savedGame?.objects,rockPositions:godMovableRocks.reduce((out,r)=>{out[r.id]={x:r.group.position.x,z:r.group.position.z,ry:r.group.rotation.y};return out;},{}),decorPositions,vehiclePositions,builtVehicles,npcPositions,soundTruckPosition:window.__rbSoundTruckPosition,timeOfDay:extTimeOfDay,vibeTotal:extVibes,achievements:extAchievements,visitedBiomes:[...extVisited],audioSettings:extAudioSettings,roomCode:safeStorage.get('raveRoomCode')||''};
    safeStorage.set(SAVE_KEY,JSON.stringify(data));
  }catch(e){console.warn('Sauvegarde non disponible',e);}
}
document.addEventListener('visibilitychange', () => { if (document.hidden) saveGameState(); });
window.addEventListener('pagehide', saveGameState);
function extToast(t){if(typeof toast==='function')toast(t);}
function unlockAchievement(key,title,detail){if(extAchievements[key])return;extAchievements[key]=true;extToast('🏆 '+title+' débloqué !');if(key==='firstSet')extCreateLightShow();saveGameState();}
const extShowLights=[];function extCreateLightShow(){if(extShowLights.length)return;for(let i=0;i<3;i++){const l=new THREE.SpotLight([0x29c5f6,0xff3d9a,0xffd93b][i],1.1,38,Math.PI/7,.45,1.3);l.position.set(player.position.x+(i-1)*5,player.position.y+9,player.position.z-4);l.target.position.set(player.position.x,player.position.y,player.position.z);scene.add(l,l.target);extShowLights.push(l);}}
function extFormatTime(s){s=Math.max(0,Math.floor(s));return String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');}
function extInitAudio(){if(extAudioCtx)return;try{extAudioCtx=new (window.AudioContext||window.webkitAudioContext)();extAnalyser=extAudioCtx.createAnalyser();window.extAnalyser=extAnalyser;window.extAudioCtx=extAudioCtx;extAnalyser.fftSize=256;extAnalyser.smoothingTimeConstant=.78;extMusicOutGain=extAudioCtx.createGain();extMusicOutGain.gain.value=extAudioSettings.music*extAudioSettings.master;extMusicOutGain.connect(extAudioCtx.destination);extAnalyser.connect(extMusicOutGain);extAmbientGain=extAudioCtx.createGain();extAmbientGain.gain.value=extAudioSettings.ambient*extAudioSettings.master;extAmbientGain.connect(extAudioCtx.destination);extDayGain=extAudioCtx.createGain();extNightGain=extAudioCtx.createGain();extDayGain.gain.value=.18;extNightGain.gain.value=0;extDayGain.connect(extAmbientGain);extNightGain.connect(extAmbientGain);extStartAmbient('day');}catch(e){console.warn('Audio Web indisponible',e);}}
function extStartAmbient(kind){if(!extAudioCtx)return;const gain=kind==='day'?extDayGain:extNightGain;const osc=extAudioCtx.createOscillator(),filter=extAudioCtx.createBiquadFilter(),g=extAudioCtx.createGain();osc.type='sine';osc.frequency.value=kind==='day'?420:155;filter.type='lowpass';filter.frequency.value=kind==='day'?850:420;g.gain.value=.035;osc.connect(filter);filter.connect(g);g.connect(gain);osc.start();if(kind==='day')window._rbDayOsc=[osc,g];else window._rbNightOsc=[osc,g];}
function extRMS(){if(!extAnalyser)return 0;const a=new Uint8Array(extAnalyser.frequencyBinCount);extAnalyser.getByteTimeDomainData(a);let sum=0;for(let i=0;i<a.length;i++){const v=(a[i]-128)/128;sum+=v*v;}return Math.sqrt(sum/a.length);}
const rbBeat={bpm:128,phase:0,conf:0,lastPeakT:0,bassSmooth:0,intervals:[],_freq:null};
function rbUpdateBeat(dt){
  const now=performance.now()*0.001;
  let bass=0;
  if(extAnalyser){
    if(!rbBeat._freq)rbBeat._freq=new Uint8Array(extAnalyser.frequencyBinCount);
    extAnalyser.getByteFrequencyData(rbBeat._freq);
    const n=Math.min(8,rbBeat._freq.length);
    for(let i=0;i<n;i++)bass+=rbBeat._freq[i];
    bass/=n*255;
  }else bass=typeof extRms==='number'?extRms:0;
  rbBeat.bassSmooth=rbBeat.bassSmooth*0.82+bass*0.18;
  const thresh=rbBeat.bassSmooth*1.22+0.06;
  if(bass>thresh&&(now-rbBeat.lastPeakT)>0.22){
    if(rbBeat.lastPeakT>0){
      const iv=now-rbBeat.lastPeakT;
      if(iv>0.28&&iv<0.75){
        rbBeat.intervals.push(iv);
        if(rbBeat.intervals.length>10)rbBeat.intervals.shift();
        const avg=rbBeat.intervals.reduce((a,b)=>a+b,0)/rbBeat.intervals.length;
        const est=60/avg;
        const clamped=Math.max(110,Math.min(145,est));
        rbBeat.bpm=rbBeat.bpm*0.7+clamped*0.3;
        rbBeat.conf=Math.min(1,rbBeat.intervals.length/6);
      }
    }
    rbBeat.lastPeakT=now;
    const cycles=Math.round(rbBeat.phase/(Math.PI*2));
    rbBeat.phase=rbBeat.phase*0.35+cycles*Math.PI*2*0.65;
  }
  rbBeat.phase+=dt*(rbBeat.bpm/60)*Math.PI*2;
  if(!window.__rbDeckActive&&window.__rbSoundTruck&&window.__rbSoundTruck.gain){
    const g=window.__rbSoundTruck.gain.gain.value;
    if(g>0.02&&rbBeat.conf<0.25)rbBeat.bpm=rbBeat.bpm*0.9+126*0.1;
  }
  window.__rbBeat=rbBeat;
}
function rbInMusicZone(pos){
  if(window.__rbDeckActive&&window.__rbNearDeck){
    const d=window.__rbNearDeck,r=d.mobile?16:12;
    if(Math.hypot((d.x||0)-pos.x,(d.z||0)-pos.z)<r)return true;
  }
  const st=window.__rbSoundTruck;
  if(st&&st.pos&&((st.gain&&st.gain.gain.value>0.03)||window.__rbSoundTruckActive)){
    if(Math.hypot(st.pos.x-pos.x,st.pos.z-pos.z)<24)return true;
  }
  if(typeof extSetActive!=='undefined'&&extSetActive&&extRms>0.02)return true;
  return false;
}
window.rbInMusicZone=rbInMusicZone;
function bioForestVisible(x,z){return !!(extForest&&Math.hypot(x-extForest.cx,z-extForest.cz)<extForest.r);}
function extUpdate(dt){
  if(fatal||extPaused)return;
  const active=!!window.__rbDeckActive;
  if(active){extSetSeconds+=dt;extSetActive=true;extRms=extRMS();const bio=biomeAt(player.position.x,player.position.z);const bonus=inHangarZone(player.position.x,player.position.z)?.6:(bio.id==='river'?1.2:(groundY(player.position.x,player.position.z)>5?1.5:1));const age=Math.min(1.5,.65+extSetSeconds/240);const rate=Math.max(0,extRms)*bonus*age*10;extVibes+=rate*dt;extSetVibes+=rate*dt;$x('vibeHud').style.display='block';$x('vibeValue').textContent=Math.floor(extVibes).toLocaleString('fr-FR');$x('setClock').textContent=extFormatTime(extSetSeconds);$x('deckCount').textContent='1 deck';$x('vibeHud').style.transform=`translateX(-50%) scale(${1+extRms*.08})`;$x('vibeHud').querySelector('#vibeBar i').style.width=Math.min(100,extRms*260)+'%';
    extVisited.add(bio.id);if(extSetSeconds>=10)unlockAchievement('firstSet','Premier set','');if(extSetSeconds>=180)unlockAchievement('threeMinutes','Set de 3 minutes','');if(extVisited.size>=5)unlockAchievement('worldTour','Tournée mondiale','');
  }else{if(extSetActive){extSetActive=false;extSetSeconds=0;extSetVibes=0;extSetUninterrupted=true;}$x('vibeHud').style.display='none';extRms=extRMS();}
  rbUpdateBeat(dt);
  // Jour complet en 20 minutes réelles ; la luminosité suit une courbe douce.
  extTimeOfDay=(extTimeOfDay+dt/1200)%1;const sunH=Math.sin((extTimeOfDay-.25)*Math.PI*2);SUN_DIR.set(Math.cos(extTimeOfDay*Math.PI*2),sunH,Math.sin(extTimeOfDay*Math.PI*2)).normalize();sun.position.set(player.position.x+SUN_DIR.x*35,player.position.y+Math.max(3,SUN_DIR.y*45),player.position.z+SUN_DIR.z*35);sun.intensity=.12+Math.max(0,sunH)*1.05;scene.fog.color.setHex(sunH<-.05?0x10182c:0xcfe1ef);scene.background.setHex(sunH<-.05?0x10182c:0xcfe1ef);if(extAudioCtx){const day=Math.max(0,Math.min(1,(sunH+.12)/.5));extDayGain.gain.setTargetAtTime(day*.18,extAudioCtx.currentTime,1.2);extNightGain.gain.setTargetAtTime((1-day)*.15,extAudioCtx.currentTime,1.2);}
  const night=Math.max(0,Math.min(1,(-sunH+.08)/.55));extStars.material.opacity=night*.9;extFireflies.material.opacity=night*(bioForestVisible(player.position.x,player.position.z)?.85:0);for(let i=0;i<extShowLights.length;i++){const l=extShowLights[i];l.position.set(player.position.x+Math.sin(performance.now()*.0007+i*2.1)*9,player.position.y+9,player.position.z+Math.cos(performance.now()*.0007+i*2.1)*9);l.target.position.set(player.position.x,player.position.y,player.position.z);l.color.setHSL((performance.now()*.00005+i/3)%1,.95,.58);l.intensity=.7+extRms*2;}
  extWeatherTimer-=dt;if(extWeatherTimer<=0){extWeatherTimer=480+Math.random()*240;extWeather=['sun','cloud','rain','storm'][Math.floor(Math.random()*4)];scene.fog.density=0;}
  if(Math.random()<.0003&&extWeather==='storm'){sun.intensity=2.2;setTimeout(()=>{if(!fatal)sun.intensity=.3;},90);}
  if(extWeather==='rain'&&Math.random()<.22){const p=player.position;extSpawnParticle(new THREE.Vector3(p.x+(Math.random()-.5)*24,p.y+8+Math.random()*5,p.z+(Math.random()-.5)*24),0x9ecfff);}
  for(let i=extParticles.length-1;i>=0;i--){const q=extParticles[i];q.t+=dt;q.m.position.y+=dt*(q.life===1.5?1.8:1);q.m.material.opacity=Math.max(0,.55*(1-q.t/q.life));if(q.t>=q.life){scene.remove(q.m);q.m.material.dispose();extParticles.splice(i,1);}}
  if(performance.now()-extLastSave>8000){extLastSave=performance.now();saveGameState();}
}
let extTimeOfDay=Number(savedGame?.timeOfDay)||.35;
function extApplySettings(){
  const q=['low','medium','high'].includes(extAudioSettings.quality)?extAudioSettings.quality:'medium';
  extAudioSettings.quality=q;
  // Léger / Moyen / Puissant
  const pr=q==='low'?1:(q==='medium'?1.5:2);
  const shadowSize=q==='low'?512:(q==='medium'?1024:2048);
  const shadowSpan=q==='low'?28:(q==='medium'?40:52);
  const fogFar=q==='low'?520:(q==='medium'?720:900);
  const fogNear=q==='low'?90:(q==='medium'?130:150);
  window.__rbDrawDist=q==='low'?150:(q==='medium'?190:220);
  renderer.shadowMap.enabled=!!extAudioSettings.shadows&&q!=='low'?true:!!extAudioSettings.shadows;
  // En Léger : ombres optionnelles mais plus légères ; on respecte la case à cocher
  if(q==='low'){renderer.shadowMap.enabled=!!extAudioSettings.shadows;}
  camera.fov=extAudioSettings.fov;camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio,pr));
  renderer.setSize(innerWidth,innerHeight,false);
  if(sun&&sun.shadow){
    sun.shadow.mapSize.setScalar(shadowSize);
    Object.assign(sun.shadow.camera,{left:-shadowSpan,right:shadowSpan,top:shadowSpan,bottom:-shadowSpan,far:q==='low'?70:110});
    sun.shadow.camera.updateProjectionMatrix();
    if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}
  }
  if(scene.fog){
    if(scene.fog.isFogExp2){
      scene.fog.density = q==='low' ? 0.0024 : (q==='medium' ? 0.00165 : 0.0012);
    } else {
      scene.fog.near=fogNear;scene.fog.far=fogFar;
    }
  }
  if(renderer.toneMappingExposure!==undefined){
    renderer.toneMappingExposure=q==='low'?1.0:(q==='medium'?1.12:1.2);
  }
  // Nuages : masquer une partie en mode léger pour gagner du FPS
  if(typeof cloudGroup!=='undefined'&&cloudGroup){
    cloudGroup.children.forEach((c,i)=>{c.visible=q==='high'?true:(q==='medium'?i%2===0:i%3===0);});
  }
  extSyncQualityButtons();
  try{
    if(extAmbientGain&&extAudioCtx)extAmbientGain.gain.setTargetAtTime(extAudioSettings.ambient*extAudioSettings.master,extAudioCtx.currentTime,.1);
    if(extMusicOutGain&&extAudioCtx)extMusicOutGain.gain.setTargetAtTime(extAudioSettings.music*extAudioSettings.master,extAudioCtx.currentTime,.1);
    if(window.__rbDJAudio)window.__rbDJAudio.volume=Math.max(0,Math.min(1,extAudioSettings.music*extAudioSettings.master));
  }catch(e){}
}
function extOpenPause(){extPaused=true;$x('pausePanel').classList.add('open');$x('saveTools').hidden=!window.__rbGodMode;}
function extClosePause(){extPaused=false;$x('pausePanel').classList.remove('open');$x('settingsBox').hidden=true;$x('achievementsBox').hidden=true;}
$x('pauseBtn').onclick=extOpenPause;$x('resumeGame').onclick=extClosePause;$x('openSettings').onclick=()=>{$x('settingsBox').hidden=!$x('settingsBox').hidden;$x('achievementsBox').hidden=true;};
$x('showAchievements').onclick=()=>{$x('achievementsBox').hidden=!$x('achievementsBox').hidden;$x('settingsBox').hidden=true;$x('achievementList').innerHTML=Object.entries({firstSet:'Premier set — Light Show',threeMinutes:'Set de 3 minutes — Générateur vapeur',worldTour:'Tournée mondiale — 5 biomes',firstBuild:'Premier objet construit — Build étendu'}).map(([k,v])=>`<p>${extAchievements[k]?'✅':'🔒'} ${v}</p>`).join('');};
$x('saveWorld').onclick=()=>{
  if(!window.__rbGodMode)return;
  window.__rbGuestSynced=false;saveGameState();
  try{
    const raw=safeStorage.get(SAVE_KEY);
    if(raw){
      safeStorage.set(SAVE_KEY+':slot'+$x('saveSlot').value,raw);
      const blob=new Blob([raw],{type:'application/json'});
      const a=document.createElement('a');
      a.href=URL.createObjectURL(blob);
      a.download='rave-builder-sauvegarde-'+new Date().toISOString().slice(0,16).replace(/[:T]/g,'-')+'.json';
      document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),2000);
    }
  }catch(e){console.warn('Export impossible',e);}
  extToast('💾 Sauvegardé (emplacement '+$x('saveSlot').value+').');if(rbPrivateHost&&rbPrivateLinks.size)rbSendWorld();
};
$x('loadSlot').onclick=()=>{
  if(!window.__rbGodMode)return;
  const raw=safeStorage.get(SAVE_KEY+':slot'+$x('saveSlot').value);
  if(!raw)return extToast('Emplacement vide');
  if(!confirm('Charger cet emplacement ? La partie actuelle sera remplacée.'))return;
  window.__rbGuestSynced=true;safeStorage.set(SAVE_KEY,raw);location.reload();
};
$x('importWorld').onclick=()=>{if(window.__rbGodMode)$x('importFile').click();};
$x('importFile').onchange=e=>{
  const f=e.target.files&&e.target.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=()=>{try{const d=JSON.parse(r.result);if(!d||d.version!==2)throw new Error('format');if(!confirm('Importer ce fichier ? La partie actuelle sera remplacée.'))return;window.__rbGuestSynced=true;safeStorage.set(SAVE_KEY,JSON.stringify(d));location.reload();}catch(err){extToast('Fichier de sauvegarde invalide');}};
  r.readAsText(f);e.target.value='';
};
$x('sendWorld').onclick=()=>{if(!window.__rbGodMode)return;if(!rbPrivateHost||!rbPrivateLinks.size)return extToast('Crée une salle et attends des joueurs');rbSendWorld();extToast('Map envoyée aux joueurs');};
$x('leaveGame').onclick=()=>{saveGameState();extClosePause();gameStarted=false;$x('menu').style.display='flex';};
['master','music','ambient','camera','fov'].forEach(k=>{$x('set'+k[0].toUpperCase()+k.slice(1)).value=extAudioSettings[k];$x('set'+k[0].toUpperCase()+k.slice(1)).oninput=e=>{extAudioSettings[k]=Number(e.target.value);extApplySettings();saveGameState();};});
$x('setShadows').checked=extAudioSettings.shadows;$x('setShadows').onchange=e=>{extAudioSettings.shadows=e.target.checked;extApplySettings();saveGameState();};
// Qualité : boutons Léger / Moyen / Puissant (fiable sur mobile)
function extSyncQualityButtons(){
  const row=$x('setQualityRow'); if(!row)return;
  const quality=['low','medium','high'].includes(extAudioSettings.quality)?extAudioSettings.quality:'medium';
  row.querySelectorAll('button').forEach(b=>{const selected=b.dataset.q===quality;b.classList.toggle('on',selected);b.setAttribute('aria-pressed',String(selected));});
  const status=$x('qualityStatus');
  if(status)status.textContent=quality==='low'?'Léger':quality==='high'?'Puissant':'Moyen';
}
{
  const row=$x('setQualityRow');
  if(row){
    row.querySelectorAll('button').forEach(b=>{
      b.addEventListener('pointerdown',e=>e.stopPropagation());
      b.onclick=e=>{
        e.preventDefault(); e.stopPropagation();
        extAudioSettings.quality=b.dataset.q;
        extApplySettings();
        saveGameState();
        extToast('Qualité graphique : '+(b.dataset.q==='low'?'Léger':b.dataset.q==='high'?'Puissant':'Moyen'));
      };
    });
  }
}
extSyncQualityButtons();
// Empêche les contrôles du jeu d'avaler les clics dans le panneau pause
const pausePanelEl=$x('pausePanel');
if(pausePanelEl){
  ['pointerdown','pointermove','pointerup','touchstart','touchmove','touchend','click'].forEach(ev=>{
    pausePanelEl.addEventListener(ev,e=>e.stopPropagation(),{passive:false});
  });
}
extApplySettings();
addEventListener('keydown',e=>{if(e.key==='Escape'&&gameStarted){e.preventDefault();extPaused?$x('resumeGame').click():extOpenPause();}});
const onboardSteps=[['Joystick →','Utilise le stick gauche pour marcher et glisse à droite pour orienter la caméra.'],['Ouvre 🧰, pose une enceinte','Choisis un objet, puis touche le terrain pour le placer.'],['🎧 Branche un deck','Approche-toi des platines et charge un fichier audio ou utilise le micro.'],['Monte le vibe meter 🎉','Laisse tourner ton set et explore plusieurs biomes.']];let onboardIndex=0;
function extOnboard(){if(safeStorage.get('raveOnboardingDone')==='1')return;onboardIndex=0;$x('onboard').classList.add('open');extShowOnboard();}
function extShowOnboard(){$x('onboardTitle').textContent=onboardSteps[onboardIndex][0];$x('onboardText').textContent=onboardSteps[onboardIndex][1];$x('onboardNext').textContent=onboardIndex===3?'Terminer':'Suivant →';}
function extEndOnboard(){safeStorage.set('raveOnboardingDone','1');$x('onboard').classList.remove('open');}
$x('onboardSkip').onclick=extEndOnboard;$x('onboardNext').onclick=()=>{if(++onboardIndex>=4)extEndOnboard();else extShowOnboard();};
// Trois objets bonus : feu, enseigne et fumigène. Particules bornées et locales.
const extBonusTypes=[{id:'campfire',name:'Feu de camp',icon:'🔥',cat:'Structure',w:.9,d:.9,h:.7,r:.7},{id:'signboard',name:'Enseigne',icon:'🪧',cat:'Urbain',w:1.5,d:.2,h:1.2,r:.8},{id:'flare',name:'Fumigène',icon:'🧨',cat:'Lumière',w:.35,d:.35,h:.5,r:.3}];
for(const t of extBonusTypes)if(!BUILD_TYPES.some(b=>b.id===t.id))BUILD_TYPES.push(t);
const extBuildGrid=$x('buildGrid');for(const t of extBonusTypes){const b=document.createElement('button');b.className='buildItem';b.dataset.buildId=t.id;b.innerHTML=`<b>${t.icon}</b>${t.name}`;b.onclick=()=>{if(t.id==='campfire'||t.id==='signboard'||t.id==='flare'){buildCreate(t.id);}};extBuildGrid.appendChild(b);}
const oldMakeBuildModel=makeBuildModel;
makeBuildModel=function(t){const g=oldMakeBuildModel(t);if(t.id==='campfire'){const flame=new THREE.Mesh(new THREE.ConeGeometry(.22, .65, 11),new THREE.MeshBasicMaterial({color:0xff7a19,transparent:true,opacity:.8}));flame.position.y=.48;g.add(flame);const l=new THREE.PointLight(0xff7626,1.2,12);l.position.y=.6;g.add(l);}else if(t.id==='signboard'){const c=document.createElement('canvas');c.width=512;c.height=256;const ctx=c.getContext('2d');ctx.fillStyle='#18202a';ctx.fillRect(0,0,512,256);ctx.strokeStyle='#ffd93b';ctx.lineWidth=12;ctx.strokeRect(8,8,496,240);ctx.fillStyle='#fff';ctx.font='bold 54px sans-serif';ctx.textAlign='center';ctx.fillText('FREE PARTY',256,145);const panel=new THREE.Mesh(new THREE.PlaneGeometry(1.45,.72),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),side:THREE.DoubleSide}));panel.position.y=.85;g.add(panel);g.userData.signCanvas=c;}else if(t.id==='flare'){const pl=new THREE.PointLight(0xff33bb,.5,4);pl.position.y=.2;g.add(pl);}return g;};