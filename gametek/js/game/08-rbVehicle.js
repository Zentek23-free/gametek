

// 2) Véhicules conduisibles
VEH.velo = {name: 'Vélo', rider: true, seatY: .55, cam: 5.2, camH: 1.6, max: 11, acc: 6, drag: 3, turn: 2.4, len: 1.8, wid: .6, height: 1.1};
function rbAttachBikeAnims(v, root) {
  // Récupère roues / pédales par nom si le GLB est découpé, sinon crée manivelles procédurales
  const wheels = [], pedals = [];
  root.traverse(o => {
    if (!o.isMesh && !o.isGroup) return;
    const n = (o.name || '').toLowerCase();
    if (/wheel|roue|tire|tyre|rim/.test(n)) wheels.push(o);
    if (/pedal|crank|manivelle|pedale/.test(n)) pedals.push(o);
  });
  if (wheels.length) {
    for (const w of v.wheels) if (w.parent) w.parent.remove(w);
    v.wheels = wheels;
    v.wr = 0.32;
  }
  if (pedals.length) {
    v.pedals = pedals;
  } else {
    // Manivelles + pédales low-poly (axe central typique vélo)
    const crankMat = new THREE.MeshStandardMaterial({color: 0x2a2e34, metalness: 0.7, roughness: 0.35});
    const pedalMat = new THREE.MeshStandardMaterial({color: 0x1a1a1a, metalness: 0.2, roughness: 0.8});
    const crank = new THREE.Group();
    crank.position.set(0, 0.32, 0.02);
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.28), crankMat);
    armL.position.z = 0.12;
    const armR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.28), crankMat);
    armR.position.z = -0.12;
    const pedL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.06), pedalMat);
    pedL.position.set(0.02, 0, 0.26);
    const pedR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 0.06), pedalMat);
    pedR.position.set(-0.02, 0, -0.26);
    const axis = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.14, 10), crankMat);
    axis.rotation.x = Math.PI / 2;
    crank.add(armL, armR, pedL, pedR, axis);
    root.add(crank);
    v.pedals = [crank];
    v.pedalKeepLevel = [pedL, pedR];
  }
  v.pedalPhase = 0;
  v.wr = v.wr || 0.34;
}
function rbVehicle(type, model, x, z, h, turn = 0) {
  const v = makeVehicle(type, x, z, h);
  v.paint = []; v.parts = null;
  rbWhen(model, M => {
    for (const w of v.wheels) v.g.remove(w);
    v.wheels = [];
    while (v.body.children.length) v.body.remove(v.body.children[0]);
    const long = turn ? 'x' : 'z', m = rbClone(M, long, VEH[type].len, turn);
    v.body.add(m);
    if (type === 'boat') { rbAddBoatDetails(v.body); return; }
    if (type === 'velo' || type === 'bike') rbAttachBikeAnims(v, m);
    // Peinture : le matériau le plus présent reçoit la couleur « Caisse »
    const by = new Map();
    m.traverse(o => { if (o.isMesh) { const l = by.get(o.material) || []; l.push(o); by.set(o.material, l); } });
    const count = l => l.reduce((s, o) => s + o.geometry.attributes.position.count, 0);
    const main = [...by.values()].sort((a, b) => count(b) - count(a)).find(l => { const c = l[0].material.color; return c.r + c.g + c.b > .3; });
    if (main) { const mt = main[0].material.clone(); for (const o of main) o.material = mt; v.parts = [{meshes: main, mat: mt}, null]; }
  });
  return v;
}
const placeholderBoat=vehicles.find(v=>v.type==='boat');
if(placeholderBoat){scene.remove(placeholderBoat.g);vehicles.splice(vehicles.indexOf(placeholderBoat),1);}
// Camion fourgon à hayon, conduisible : modèle inline (window.BoxTruck), hayon animé
function rbBoxTruck(x, z, h) {
  const v = makeVehicle('boxtruck', x, z, h);
  v.paint = []; v.parts = null; v.wr = .55;
  rbWhen('boxtruck', M => {
    while (v.body.children.length) v.body.remove(v.body.children[0]);
    const m = rbClone(M, 'z', VEH.boxtruck.len, 0);
    v.body.add(m);
    v.wheels = ['wheel-fl', 'wheel-fr', 'wheel-ml', 'wheel-mr', 'wheel-rl', 'wheel-rr'].map(n => m.getObjectByName(n)).filter(Boolean);
    v.lift = m.getObjectByName('tail-lift') || null;
    // Rideau : pivot au bord supérieur, pour qu'il se rétracte vers le haut
    const cur = m.getObjectByName('door-rear');
    const mesh = cur && cur.getObjectByName('door-rear-mesh');
    if (cur && mesh && cur.parent) {
      mesh.geometry.computeBoundingBox();
      const topY = mesh.geometry.boundingBox.max.y;
      const pivot = new THREE.Group();
      pivot.position.y = topY;
      cur.parent.add(pivot);
      pivot.add(cur);
      cur.position.y -= topY;
      v.curtainPivot = pivot;
    }
    v.liftT = 0; v.curT = 0; v.liftTarget = 0;
  });
  return v;
}
// Séquence du hayon : ouverture = hayon baisse puis rideau monte ; fermeture = rideau baisse puis hayon monte
function rbDoorStep(v, dt) {
  const rate = 1.6; // progression par seconde (environ 0,6 s par étape)
  const step = (x, to) => x + Math.sign(to - x) * Math.min(Math.abs(to - x), rate * dt);
  if ((v.liftTarget || 0) > 0) {
    v.liftT = step(v.liftT || 0, 1);
    if (v.liftT >= 1 - 1e-3) v.curT = step(v.curT || 0, 1);
  } else {
    v.curT = step(v.curT || 0, 0);
    if ((v.curT || 0) <= 1e-3) v.liftT = step(v.liftT || 0, 0);
  }
  v.lift.rotation.x = -(v.liftT || 0) * Math.PI / 2;
  if (v.curtainPivot) v.curtainPivot.scale.y = Math.max(.03, 1 - (v.curT || 0) * .97);
}
try {
  RB_M.boxtruck = rbPrepare('boxtruck', {scene: BoxTruck.createAsset({rearDoor: 'tail-lift', colorway: 'civic-blue'}), animations: []});
  rbBoxTruck(6, 16, Math.PI);
} catch (e) { console.error('Camion à hayon indisponible', e); }

// Compact Hatchback / Taxi / Telehandler (polyfork)
function rbPolyCar(type, libName, x, z, h, opts, scale) {
  const v = makeVehicle(type, x, z, h);
  v.paint = []; v.parts = null; v.wr = 0.35;
  try {
    const Lib = window[libName];
    if (!Lib || !Lib.createAsset) throw new Error(libName + ' manquant');
    const m = Lib.createAsset(opts || {});
    if (!m) throw new Error(libName + '.createAsset() => null');
    while (v.body && v.body.children.length) v.body.remove(v.body.children[0]);
    // si body absent, attacher directement au groupe véhicule
    const host = v.body || v.g;
    m.scale.setScalar(scale || 1);
    host.add(m);
    v.modelRoot = m;
    v.polyWheels = [];
    m.traverse(o => {
      if (!o.name) return;
      if (/^wheel-/.test(o.name)) v.polyWheels.push(o);
      if (/^steer-/.test(o.name)) {
        v.polySteer = v.polySteer || [];
        v.polySteer.push(o);
      }
      if (o.isMesh) {
        o.visible = true;
        o.frustumCulled = false;
        if (o.material) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          for (const mat of mats) {
            mat.visible = true;
            if (mat.opacity !== undefined && mat.opacity < 0.05) mat.opacity = 1;
            if (mat.transparent && mat.opacity >= 0.99) mat.transparent = false;
          }
        }
      }
    });
    // bbox safety: si volume quasi nul, scale up
    const box = new THREE.Box3().setFromObject(m);
    const size = new THREE.Vector3(); box.getSize(size);
    if (size.length() < 0.2) {
      console.warn(libName, 'bbox trop petit', size);
      m.scale.multiplyScalar(10);
    }
  } catch (e) {
    console.error(libName, e);
    // fallback visible pour debug
    try {
      const ph = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 2.2, 5),
        new THREE.MeshStandardMaterial({ color: 0xe3a31b, roughness: 0.8 })
      );
      ph.position.y = 1.1;
      (v.body || v.g).add(ph);
    } catch (_) {}
  }
  return v;
}
function rbTelehandler(x, z, h) {
  const v = rbPolyCar('telehandler', 'Telehandler', x, z, h, {
    colorway: 'plant-yellow', boom: 0, extend: 0, forks: 0.5, stabilisers: 1, load: 'none', steer: 0.5, wear: 0.2
  }, 1.0);
  v.th = { boom: 0, extend: 0, forks: 0.5, stabilisers: 0 };
  if (v.modelRoot) {
    v.modelRoot.visible = true;
    v.modelRoot.position.y = 0;
    v.lift = v.modelRoot.getObjectByName('lift');
    v.extendG = v.modelRoot.getObjectByName('extend');
    v.tiltG = v.modelRoot.getObjectByName('tilt');
    v.stabs = [];
    for (const nm of ['stab-fl', 'stab-fr', 'stab-rl', 'stab-rr']) {
      const n = v.modelRoot.getObjectByName(nm);
      if (n) v.stabs.push(n);
    }
    // force meshes on
    v.modelRoot.traverse(o => {
      if (o.isMesh) { o.visible = true; o.frustumCulled = false; }
    });
  } else {
    console.error('Telehandler modelRoot manquant — lib non chargée ou createAsset a échoué');
  }
  try {
    v.g.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(v.g), sz = bb.getSize(new THREE.Vector3());
    console.info('Telehandler placé', {x: +v.g.position.x.toFixed(1), y: +v.g.position.y.toFixed(1), z: +v.g.position.z.toFixed(1), taille: [sz.x, sz.y, sz.z].map(n => +n.toFixed(1)), visible: v.g.visible, dansScene: v.g.parent === scene});
  } catch (e) { console.warn('Diagnostic Telehandler impossible', e); }
  return v;
}
function rbApplyTelehandler(v) {
  if (!v || v.type !== 'telehandler') return;
  const t = v.th || { boom: 0, extend: 0, forks: 0.5, stabilisers: 0 };
  // boom lift: 0 → 0°, 1 → -62°
  if (v.lift) v.lift.rotation.x = -t.boom * 62 * Math.PI / 180;
  // telescope slide along local Z of boom
  if (v.extendG) v.extendG.position.z = t.extend * 1.8;
  // fork tilt: 0.5 level, 0 tip down, 1 roll back
  if (v.tiltG) v.tiltG.rotation.x = (0.5 - t.forks) * 18 * Math.PI / 180;
  // stabilisers plant (approx swing)
  for (const s of v.stabs || []) {
    s.rotation.z = t.stabilisers * 1.8;
  }
}

try {
  rbPolyCar('crashtender', 'AirportCrashTender', 28, -22, 0, { colorway: 'fire-red', turret: 'stowed', bumperTurret: true, wear: 0.2 }, 0.55);
} catch (e) { console.error('crashtender', e); }


try { rbPolyCar('campervan','PopTopCamperVan', -22, 6, 0.2, {colorway:'turquoise'}, 0.9); } catch(e){ console.error('campervan',e); }
try { rbPolyCar('quadbike','RentalQuadBike', 6, -20, 0.3, {colorway:'rental-terracotta'}, 1); } catch(e){ console.error('quadbike',e); }
try { rbPolyCar('swimraft','SwimRaft', 30, 190, 0, {}, 1); } catch(e){ console.error('swimraft',e); }

window.rbTelehandlerSet = function (key, val) {
  const v = typeof vehicle !== 'undefined' ? vehicle : null;
  if (!v || v.type !== 'telehandler' || !v.th) return;
  if (key === 'stabilisers') v.th.stabilisers = val ? 1 : 0;
  else if (key in v.th) v.th[key] = Math.max(0, Math.min(1, +val));
  rbApplyTelehandler(v);
};
try {
  rbPolyCar('hatchback', 'CompactHatchback', -14, -8, 0.4, { colorway: 'mustard' }, 1);
  rbPolyCar('hatchback', 'CompactHatchback', -18, -6, -0.9, { colorway: 'steel-blue' }, 1);
  rbPolyCar('taxi', 'CityTaxi', 8, -20, Math.PI * 0.15, { colorway: 'tokyo-black', roofSign: true }, 1);
  rbPolyCar('taxi', 'CityTaxi', 12, -22, -0.3, { colorway: 'cream-green', roofSign: true }, 1);
  rbTelehandler(30, 12, Math.PI * 0.6);
  rbTelehandler(-26, 18, -0.8);
} catch (e) { console.error('Poly cars', e); }

// Heavy Bomber low-poly (vol + lasers)
const rbBomberLasers = [];
function rbBomber(x, z, h) {
  const v = makeVehicle('bomber', x, z, h);
  v.paint = []; v.parts = null; v.wr = 1.2;
  v.laserCd = 0; v.bayOpen = 0;
  try {
    if (!window.HeavyBomber || !HeavyBomber.createAsset) throw new Error('HeavyBomber lib manquante');
    const m = HeavyBomber.createAsset({ colorway: 'night-ops', wingSpan: 1.05, hullBays: 3, greebles: 0.7 });
    while (v.body.children.length) v.body.remove(v.body.children[0]);
    m.scale.setScalar(0.52);
    v.body.add(m);
    v.turret = m.getObjectByName('turret') || null;
    v.turretGuns = m.getObjectByName('turret-guns') || null;
    v.bayL = m.getObjectByName('bay-door-l') || null;
    v.bayR = m.getObjectByName('bay-door-r') || null;
    // points de tir lasers (ailes)
    v.laserMuzzles = [];
    m.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(m);
    const midY = (bb.min.y + bb.max.y) * 0.45;
    v.laserMuzzles.push(new THREE.Vector3(bb.min.x * 0.85, midY, bb.max.z * 0.2));
    v.laserMuzzles.push(new THREE.Vector3(bb.max.x * 0.85, midY, bb.max.z * 0.2));
  } catch (e) { console.error('Heavy Bomber indisponible', e); }
  return v;
}
function rbFireBomberLaser(v) {
  if (!v || v.type !== 'bomber' || (v.laserCd || 0) > 0) return;
  v.laserCd = 0.12;
  const origin = new THREE.Vector3(v.pos.x, (v.y || 0) + 2.2, v.pos.z);
  const dir = new THREE.Vector3(Math.sin(v.h), -0.04, Math.cos(v.h)).normalize();
  const muzzles = v.laserMuzzles && v.laserMuzzles.length ? v.laserMuzzles : [new THREE.Vector3(0, 1.5, 2)];
  for (const local of muzzles) {
    const start = local.clone();
    // transform local (body scale already applied) roughly into world offset
    const s = 1;
    const wx = v.pos.x + Math.sin(v.h) * local.z * s + Math.cos(v.h) * local.x * s;
    const wz = v.pos.z + Math.cos(v.h) * local.z * s - Math.sin(v.h) * local.x * s;
    const wy = (v.y || 0) + local.y * s;
    const len = 48;
    const geo = new THREE.CylinderGeometry(0.06, 0.02, len, 5);
    geo.translate(0, len / 2, 0);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff3355, transparent: true, opacity: 0.95 });
    const beam = new THREE.Mesh(geo, mat);
    beam.position.set(wx, wy, wz);
    beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    scene.add(beam);
    rbBomberLasers.push({ mesh: beam, life: 0.18, dir: dir.clone(), speed: 160 });
  }
}
function rbUpdateBomberLasers(dt) {
  for (let i = rbBomberLasers.length - 1; i >= 0; i--) {
    const L = rbBomberLasers[i];
    L.life -= dt;
    L.mesh.position.addScaledVector(L.dir, L.speed * dt);
    L.mesh.material.opacity = Math.max(0, L.life / 0.18);
    if (L.life <= 0) {
      scene.remove(L.mesh);
      if (L.mesh.geometry) L.mesh.geometry.dispose();
      if (L.mesh.material) L.mesh.material.dispose();
      rbBomberLasers.splice(i, 1);
    }
  }
}
try { rbBomber(42, -28, Math.PI * 0.25); } catch (e) { console.error(e); }

rbVehicle('boat','boat',22,195,0,-Math.PI/2);
try {
  makeVehicle('surf', 12, 112, 0.8);
  makeVehicle('surf', 16, 108, -0.4);
  makeVehicle('surf', 28, 200, Math.PI * 0.5);
} catch (e) { console.error('Surf', e); }

function rbPirateShip(type, libName, x, z, h, opts) {
  const v = makeVehicle(type, x, z, h);
  v.paint = []; v.parts = null; v.wr = 1.5;
  try {
    const Lib = window[libName];
    if (!Lib || !Lib.createAsset) throw new Error(libName + ' manquant');
    const m = Lib.createAsset(opts || {});
    while (v.body.children.length) v.body.remove(v.body.children[0]);
    const s = type === 'galleon' ? 0.42 : type === 'brigantine' ? 0.55 : 0.7;
    m.scale.setScalar(s);
    m.rotation.y = Math.PI / 2;
    v.body.add(m);
    v.rudder = m.getObjectByName('rudder') || null;
    v.mastMain = m.getObjectByName('mast-main') || m.getObjectByName('mast') || null;
    v.mastFore = m.getObjectByName('mast-fore') || null;
    v.mastMizzen = m.getObjectByName('mast-mizzen') || null;
  } catch (e) { console.error('Navire ' + type, e); }
  return v;
}
try {
  rbPirateShip('sloop', 'PirateSloop', 18, 210, Math.PI, { colorway: 'black-hull-raider', sailState: 'set' });
  rbPirateShip('brigantine', 'PirateBrigantine', 35, 220, -0.4, { colorway: 'tarred-black', gunPorts: 3 });
  rbPirateShip('galleon', 'PirateGalleon', 55, 205, 0.6, { colorway: 'weathered-oak', gunPorts: 6, furledSails: false });
} catch (e) { console.error(e); }
rbVehicle('car', 'Car', 6, -10, 0);
rbVehicle('car', 'Car2', -6, -12, 0);
rbVehicle('velo', 'Bicycle', 4, -3, 0, -Math.PI / 2);
rbVehicle('bus', 'Bus', 27, -14, 0);
// Pocket bike low-poly : manivelles procédurales
for (const v of vehicles) {
  if (v.type === 'bike' && !v.pedals) rbAttachBikeAnims(v, v.body || v.g);
}

// 3) Mobilier : à placer depuis le menu construction
const RB_PROPS = [
  {id:'m_bench', glb:'Bench', name:'Banc urbain', icon:'🪑', cat:'Urbain', w:1.6, d:.8, h:1.0, r:.85},
  {id:'m_atm', glb:'ATM', name:'Distributeur de billets', icon:'🏧', cat:'Urbain', w:.8, d:.8, h:1.9, r:.55},
  {id:'m_ac', glb:'Air_conditioner', name:'Climatiseur', icon:'❄️', cat:'Urbain', w:1.1, d:.5, h:.8, r:.55},
  {id:'m_box', glb:'Box', name:'Carton', icon:'📦', cat:'Divers', w:.6, d:.6, h:.5, r:.36},
  {id:'m_billboard', glb:'Billboard', name:'Panneau publicitaire', icon:'🪧', cat:'Urbain', w:4.4, d:1, h:5, r:1.2},
  {id:'m_busstop', glb:'Bus_stop_sign', name:'Panneau d’arrêt de bus', icon:'🚏', cat:'Urbain', w:.6, d:.3, h:3, r:.3},
  {id:'m_boat', glb:'boat', name:'Bateau en bois', icon:'🛶', cat:'Véhicules', w:5.2, d:2.4, h:2.3, r:2.8, axis:'x', modelSize:5.2, turn:-Math.PI/2},
  {id:'a_mouton', glb:'Sheep', name:'Mouton', icon:'🐑', cat:'Animaux',godOnly:true, w:0.46, d:1.22, h:0.9, r:0.61, axis:'y', modelSize:0.9, anim:'Idle'},
  {id:'a_zebre', glb:'Zebra', name:'Zèbre', icon:'🦓', cat:'Animaux',godOnly:true, w:0.49, d:1.76, h:1.35, r:0.88, axis:'y', modelSize:1.35, anim:'Idle'},
  {id:'a_vache', glb:'Cow', name:'Vache', icon:'🐄', cat:'Animaux',godOnly:true, w:0.62, d:2.49, h:1.4, r:1.25, axis:'y', modelSize:1.4, anim:'Idle'},
  {id:'a_carlin', glb:'Pug', name:'Carlin', icon:'🐶', cat:'Animaux',godOnly:true, w:0.22, d:0.53, h:0.4, r:0.27, axis:'y', modelSize:0.4, anim:'Idle'},
  {id:'a_cochon', glb:'Pig', name:'Cochon', icon:'🐷', cat:'Animaux',godOnly:true, w:0.65, d:1.92, h:0.9, r:0.96, axis:'y', modelSize:0.9, anim:'Idle'},
  {id:'a_cheval', glb:'Horse', name:'Cheval', icon:'🐴', cat:'Animaux',godOnly:true, w:0.59, d:2.14, h:1.6, r:1.07, axis:'y', modelSize:1.6, anim:'Idle'},
  {id:'a_lama', glb:'Llama', name:'Lama', icon:'🦙', cat:'Animaux',godOnly:true, w:0.48, d:1.51, h:1.8, r:0.76, axis:'y', modelSize:1.8, anim:'Idle'},
  {id:'pk_generator', glb:'pk_generator', name:'Générateur', icon:'⚡', cat:'Énergie', w:2.29, d:1.07, h:1.22, r:1.15, axis:'y', modelSize:1.218},
  {id:'pk_box_01', glb:'pk_box_01', name:'Caisse alimentaire 1', icon:'🗃️', cat:'Divers', w:0.37, d:0.37, h:0.37, r:0.18, axis:'y', modelSize:0.366},
  {id:'pk_box_02', glb:'pk_box_02', name:'Caisse alimentaire 2', icon:'🗃️', cat:'Divers', w:0.37, d:0.37, h:0.37, r:0.18, axis:'y', modelSize:0.366},
  {id:'pk_box_03', glb:'pk_box_03', name:'Caisse alimentaire 3', icon:'🗃️', cat:'Divers', w:0.37, d:0.37, h:0.37, r:0.18, axis:'y', modelSize:0.366},
  {id:'pk_box_04', glb:'pk_box_04', name:'Caisse industrielle', icon:'🗃️', cat:'Divers', w:0.55, d:0.55, h:0.55, r:0.28, axis:'y', modelSize:0.549},
  {id:'pk_guard_rail', glb:'pk_guard_rail', name:'Glissière de sécurité', icon:'🛣️', cat:'Structure', w:1.88, d:0.23, h:0.9, r:0.94, axis:'y', modelSize:0.9},
  {id:'pk_yellow_post', glb:'pk_yellow_post', name:'Potelet jaune', icon:'🟡', cat:'Structure', w:0.2, d:0.2, h:1.47, r:0.1, axis:'y', modelSize:1.465},
  {id:'pk_pump_station', glb:'pk_pump_station', name:'Station de pompage', icon:'🚰', cat:'Urbain', w:2.04, d:2.0, h:2.14, r:1.02, axis:'y', modelSize:2.144},
  {id:'pk_manhole', glb:'pk_manhole', name:'Bouche d’égout', icon:'🕳️', cat:'Urbain', w:0.6, d:0.6, h:0.03, r:0.3, axis:'x', modelSize:0.6},
  {id:'pk_extincteur', glb:'pk_extincteur', name:'Extincteur', icon:'🧯', cat:'Urbain', w:0.25, d:0.2, h:0.56, r:0.12, axis:'y', modelSize:0.559},
  {id:'pk_sign_no_parking', glb:'pk_sign_no_parking', name:'Stationnement interdit', icon:'🚫', cat:'Urbain', w:0.28, d:0.02, h:1.83, r:0.14, axis:'y', modelSize:1.829},
  {id:'pk_sign_reserved', glb:'pk_sign_reserved', name:'Place réservée', icon:'🅿️', cat:'Urbain', w:0.29, d:0.02, h:1.83, r:0.14, axis:'y', modelSize:1.829},
  {id:'pk_sign_nosmoking', glb:'pk_sign_nosmoking', name:'Non-fumeur', icon:'🚭', cat:'Urbain', w:0.46, d:0.03, h:0.46, r:0.23, axis:'y', modelSize:0.457},
  {id:'pk_sign_confined', glb:'pk_sign_confined', name:'Espace confiné', icon:'⚠️', cat:'Urbain', w:0.15, d:0.15, h:0.01, r:0.07, axis:'y', modelSize:0.008},
  {id:'pk_can_1', glb:'pk_can_1', name:'Canette de soda 1', icon:'🥤', cat:'Divers',godOnly:true, w:0.12, d:0.12, h:0.15, r:0.06, axis:'y', modelSize:0.152},
  {id:'pk_can_2', glb:'pk_can_2', name:'Canette de soda 2', icon:'🥤', cat:'Divers',godOnly:true, w:0.12, d:0.12, h:0.15, r:0.06, axis:'y', modelSize:0.152},
  {id:'pk_can_3', glb:'pk_can_3', name:'Canette de soda 3', icon:'🥤', cat:'Divers',godOnly:true, w:0.12, d:0.12, h:0.15, r:0.06, axis:'y', modelSize:0.152},
  {id:'pk_shed', glb:'pk_shed', name:'Remise', icon:'🛖', cat:'Bâtiments', w:10.26, d:13.07, h:9.47, r:6.54, axis:'y', modelSize:9.473},
  {id:'pk_volvo', glb:'pk_volvo', name:'Volvo (décor)', icon:'🚗', cat:'Véhicules', w:1.7, d:4.7, h:1.28, r:2.35, axis:'z', modelSize:4.7},
  {id:'pk_bush_1', glb:'pk_bush_1', name:'Buisson 1', icon:'🌿', cat:'Nature',godOnly:true, w:1.25, d:1.15, h:1.17, r:0.62, axis:'y', modelSize:1.173},
  {id:'pk_bush_2', glb:'pk_bush_2', name:'Buisson 2', icon:'🌿', cat:'Nature',godOnly:true, w:1.14, d:1.32, h:1.31, r:0.66, axis:'y', modelSize:1.306},
  {id:'pk_bush_3', glb:'pk_bush_3', name:'Buisson 3', icon:'🌿', cat:'Nature',godOnly:true, w:0.95, d:1.01, h:1.01, r:0.51, axis:'y', modelSize:1.007},
  {id:'pk_bush_4', glb:'pk_bush_4', name:'Buisson 4', icon:'🌿', cat:'Nature',godOnly:true, w:1.11, d:1.1, h:1.0, r:0.56, axis:'y', modelSize:1.004},
  {id:'pk_bush_5', glb:'pk_bush_5', name:'Buisson 5', icon:'🌿', cat:'Nature',godOnly:true, w:1.1, d:1.1, h:1.03, r:0.55, axis:'y', modelSize:1.027},
  {id:'pk_sapling', glb:'pk_sapling', name:'Jeune arbre', icon:'🌱', cat:'Nature',godOnly:true, w:1.56, d:1.01, h:1.33, r:0.78, axis:'y', modelSize:1.327},
  {id:'pk_tree_trunk', glb:'pk_tree_trunk', name:'Tronc', icon:'🪵', cat:'Nature', w:1.11, d:0.86, h:0.52, r:0.56, axis:'y', modelSize:0.519},
  {id:'pk_rock_1', glb:'pk_rock_1', name:'Rocher 1', icon:'🪨', cat:'Nature',godOnly:true, w:1.63, d:1.65, h:0.94, r:0.82, axis:'y', modelSize:0.943},
  {id:'pk_rock_2', glb:'pk_rock_2', name:'Rocher 2', icon:'🪨', cat:'Nature',godOnly:true, w:1.29, d:0.81, h:1.96, r:0.65, axis:'y', modelSize:1.964},
  {id:'pk_rock_3', glb:'pk_rock_3', name:'Rocher 3', icon:'🪨', cat:'Nature',godOnly:true, w:1.8, d:1.88, h:0.82, r:0.94, axis:'y', modelSize:0.816},
  {id:'pk_rock_4', glb:'pk_rock_4', name:'Rocher 4', icon:'🪨', cat:'Nature',godOnly:true, w:1.76, d:2.46, h:1.36, r:1.23, axis:'y', modelSize:1.363},
  {id:'pk_rock_5', glb:'pk_rock_5', name:'Rocher 5', icon:'🪨', cat:'Nature',godOnly:true, w:1.67, d:1.65, h:1.05, r:0.83, axis:'y', modelSize:1.055},
  {id:'pk_building', glb:'pk_building', name:'Petit bâtiment', icon:'🏠', cat:'Bâtiments',godOnly:true, w:5.69, d:9.38, h:4.72, r:4.69, axis:'y', modelSize:4.721},
  {id:'pk_shovel', glb:'pk_shovel', name:'Pelle', icon:'🪏', cat:'Divers', w:0.25, d:0.06, h:1.2, r:0.12, axis:'y', modelSize:1.2},
  {id:'pk_tool_chest', glb:'pk_tool_chest', name:'Servante d’atelier', icon:'🛠️', cat:'Divers', w:0.77, d:0.46, h:1.0, r:0.39, axis:'y', modelSize:1.0}
];
const rbPrevMake = makeBuildModel;
const rbAnimalHerd = [];
function rbPickAnim(anims, prefer) {
  for (const name of prefer) {
    const c = anims.find(a => a.name === name || a.name.toLowerCase() === name.toLowerCase());
    if (c) return c;
  }
  return anims[0] || null;
}
function rbPlayAnimal(g, prefer) {
  const ud = g.userData;
  if (!ud || !ud.mixer || !ud.anims) return;
  const clip = rbPickAnim(ud.anims, prefer);
  if (!clip || ud.animName === clip.name) return;
  const next = ud.mixer.clipAction(clip);
  next.reset().play();
  if (ud.action) ud.action.crossFadeTo(next, 0.25, false);
  else next.fadeIn(0.2);
  ud.action = next;
  ud.animName = clip.name;
}
makeBuildModel = function (t) {
  if (!t.glb) return rbPrevMake(t);
  const g = new THREE.Group();
  rbWhen(t.glb, M => {
    const c = rbClone(M, t.axis || 'y', t.modelSize || t.h, t.turn || 0); g.add(c);
    if (t.id && t.id.startsWith('a_') && M.anims && M.anims.length) {
      const inner = c.userData.inner || c;
      const mx = new THREE.AnimationMixer(inner);
      g.userData.mixer = mx;
      g.userData.anims = M.anims;
      g.userData.isAnimal = true;
      g.userData.animalId = t.id;
      rbPlayAnimal(g, [t.anim || 'Idle', 'Idle', 'WalkSlow']);
      mx.update(0);
    } else if (t.anim) {
      const clip = M.anims.find(a => a.name === t.anim);
      if (clip) {
        const mx = new THREE.AnimationMixer(c.userData.inner || c);
        mx.clipAction(clip).play();
        mx.update(0);
        g.userData.mixer = mx;
        g.userData.anims = M.anims;
      }
    }
    if (t.id === 'm_boat') rbAddBoatDetails(g);
  });
  return g;
};
function rbRegisterAnimal(o) {
  if (!o || !o.group || !o.type || !String(o.type.id || '').startsWith('a_')) return;
  if (rbAnimalHerd.some(a => a.obj === o)) return;
  const home = {x: o.group.position.x, z: o.group.position.z};
  const id = o.type.id;
  rbAnimalHerd.push({
    obj: o,
    home,
    h: o.group.rotation.y || Math.random() * 6.28,
    t: 0.3 + Math.random() * 1.2,
    rest: false,
    speed: id === 'a_cheval' ? 2.6 : id === 'a_carlin' ? 2.0 : id === 'a_zebre' ? 2.2 : 1.35,
    radius: 12 + Math.random() * 8,
    walkT: 3 + Math.random() * 5
  });
}
function rbUpdateAnimals3d(dt) {
  for (let i = rbAnimalHerd.length - 1; i >= 0; i--) {
    const a = rbAnimalHerd[i];
    const o = a.obj;
    if (!o || !o.group || !o.group.parent || (typeof buildObjects !== 'undefined' && !buildObjects.includes(o))) {
      rbAnimalHerd.splice(i, 1);
      continue;
    }
    const g = o.group;
    const locked = o === carriedBuild || o === selectedBuild;
    a.t -= dt;
    const px = player.position.x, pz = player.position.z;
    const dp = Math.hypot(g.position.x - px, g.position.z - pz);
    const flee = dp < (driving ? 9 : 3.5);
    if (!locked) {
      if (flee) {
        a.h = Math.atan2(g.position.x - px, g.position.z - pz);
        a.rest = false;
        a.t = 1.5;
      } else if (a.t <= 0) {
        // marche 3–8 s, pause courte 0.6–1.8 s
        if (a.rest) {
          a.rest = false;
          a.t = 3 + Math.random() * 5;
          a.h = Math.random() * Math.PI * 2;
        } else {
          a.rest = Math.random() < 0.22;
          a.t = a.rest ? (0.6 + Math.random() * 1.2) : (2.5 + Math.random() * 4);
          const away = Math.hypot(g.position.x - a.home.x, g.position.z - a.home.z) > a.radius;
          a.h = away
            ? Math.atan2(a.home.x - g.position.x, a.home.z - g.position.z) + (Math.random() - 0.5) * 0.8
            : Math.random() * Math.PI * 2;
        }
      }
      const v = flee ? a.speed * 1.85 : a.rest ? 0 : a.speed;
      if (v > 0) {
        const nx = g.position.x + Math.sin(a.h) * v * dt;
        const nz = g.position.z + Math.cos(a.h) * v * dt;
        const gy = groundY(nx, nz);
        const curY = groundY(g.position.x, g.position.z);
        const ok = gy > WL - 0.15 && Math.abs(gy - curY) < 1.2;
        if (ok) {
          g.position.x = nx;
          g.position.z = nz;
          g.position.y = gy;
          o.y = gy;
        } else {
          a.h += 1.2 + Math.random() * 1.5;
          a.t = 0.4;
        }
      } else {
        g.position.y = groundY(g.position.x, g.position.z);
        o.y = g.position.y;
      }
      let dy = a.h - g.rotation.y;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      g.rotation.y += dy * Math.min(1, 5 * dt);
      rbPlayAnimal(g, v > a.speed * 1.2 ? ['Run', 'Walk', 'WalkSlow'] : v > 0.05 ? ['Walk', 'WalkSlow', 'Idle'] : ['Idle', 'WalkSlow']);
    } else {
      rbPlayAnimal(g, ['Idle', 'WalkSlow']);
    }
    if (g.userData.mixer) g.userData.mixer.update(dt);
  }
}
// re-scan placés + bootstrap immédiat
function rbScanAnimals() {
  if (typeof buildObjects === 'undefined') return;
  for (const o of buildObjects) rbRegisterAnimal(o);
}
setInterval(rbScanAnimals, 800);
setTimeout(rbScanAnimals, 200);
for (const t of RB_PROPS) {
  BUILD_TYPES.push(t);
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'buildItem'; b.dataset.buildId = t.id;
  b.innerHTML = '<b>' + t.icon + '</b>' + t.name;
  b.onclick = e => { e.preventDefault(); e.stopPropagation(); buildCreate(t.id); };
  $('buildGrid').appendChild(b);
}

// Ferme : à placer depuis le menu construction
const RB_FARM_PROPS = [
  ['Barn','Grange','🏚️',1.4,10.8,11.5,8.4,5.6], ['BigBarn','Grande grange','🛖',1.4,10.8,11.5,11,5.6], ['SmallBarn','Petite grange','🏠',1.4,8.5,8.8,7,4.4],
  ['OpenBarn','Abri ouvert','⛱️',1.4,8,8.7,6.6,4.2], ['Silo','Silo','🛢️',1.2,4.4,4.2,10.8,2.2], ['TowerWindmill','Moulin','🎡',1.2,9.5,6,13.7,4],
  ['Windmill','Éolienne de ferme','🌀',.9,5.9,1.7,10,1.4], ['WaterTower','Château d’eau','🗼',1.2,3,3,10,1.6], ['Well','Puits','🪣',1.2,1.6,1.8,2.6,.9],
  ['ChickenCoop','Poulailler','🐔',1.1,2.7,2.4,2,1.5], ['Fence','Clôture bois','🪵',1,5.9,.2,1.1,1], ['Fence2','Palissade','🚧',1,5.9,.2,1.2,1]
].map(([model, name, icon, scale, w, d, h, r]) => ({id:'farm_' + model, model, name, icon, cat:'Ferme', scale, w, d, h, r}));
const rbFarmMake = makeBuildModel;
makeBuildModel = function (t) {
  if (!t.model) return rbFarmMake(t);
  const g = new THREE.Group(); g.add(farmModel(t.model, t.scale)); return g;
};
for (const t of RB_FARM_PROPS) {
  BUILD_TYPES.push(t);
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'buildItem'; b.dataset.buildId = t.id;
  b.innerHTML = '<b>' + t.icon + '</b>' + t.name;
  b.onclick = e => { e.preventDefault(); e.stopPropagation(); buildCreate(t.id); };
  $('buildGrid').appendChild(b);
}

// Décors naturels et accessoires de biome accessibles en GOD MODE.
// Catégorie du menu pour chaque décor de biome (source unique, lue par ui-01.js via type.cat)
const RB_GOD_BIOME_CATS = {
  lampadaire:'Lumière',
  transfo:'Énergie',
  bobine:'Énergie',
  parasol:'Structure',
  palettes:'Structure',
  banc:'Urbain',
  fontaine:'Urbain',
  foin:'Ferme',
  epouvantail:'Ferme',
  cloture:'Ferme',
  bois:'Nature',
  souche:'Nature',
  rondins:'Nature',
  amanite:'Nature',
  sapinneige:'Nature',
  bonhomme:'Nature',
  glace:'Nature',
  roseaux:'Nature',
  galets:'Nature',
  surf:'Divers',
  mancheair:'Divers',
  barils:'Divers'
};
const RB_GOD_BIOME_PROPS = [
  ['parasol','Parasol','⛱️',1.8,1.8,2.8,1.3], ['bois','Bois flotté','🪵',1.5,1.2,2.6,1],
  ['surf','Planches de surf','🏄',1.2,.5,2, .8], ['lampadaire','Lampadaire de ville','💡',.5,.5,3.8,.4],
  ['banc','Banc de parc','🪑',1.4,.5,.9,.8], ['fontaine','Fontaine','⛲',1.5,1.5,1.4,1],
  ['foin','Botte de foin','🌾',1.6,1.6,1.2,1], ['epouvantail','Épouvantail','🧑‍🌾',1.5,.8,2.6,.8],
  ['cloture','Clôture champêtre','🚧',2.6,.5,1,.6], ['souche','Souche','🪵',1.2,1.2,.7,.7],
  ['rondins','Tas de rondins','🪵',2,1.2,.9,1], ['amanite','Champignon rouge','🍄',.9,.9,.9,.6],
  ['mancheair','Manche à air','🎏',1.2,.8,4.8,.6], ['transfo','Transformateur','⚡',1.8,1.3,1.9,1],
  ['bobine','Bobine électrique','🛞',1.6,1.5,1.6,.9], ['sapinneige','Sapin enneigé','🎄',2,2,4.5,1.2],
  ['bonhomme','Bonhomme de neige','☃️',1.2,1.2,2.5,.8], ['glace','Pics de glace','🧊',1.4,1.4,2,.8],
  ['roseaux','Roseaux','🌿',1.5,1.5,1.5,.7], ['galets','Groupe de galets','🪨',1.2,1.2,.6,.7],
  ['palettes','Pile de palettes','📦',1.4,1.2,1.2,.8], ['barils','Barils','🛢️',1.5,1.4,1.2,.9]
].map(([biomeDecorator, name, icon, w, d, h, r]) => ({
  id:'god_biome_' + biomeDecorator, biomeDecorator, name, icon, cat:RB_GOD_BIOME_CATS[biomeDecorator], w, d, h, r, godOnly:true
}));
const RB_GOD_NATURE_PROPS = [
  ['daisy','Marguerite','🌼',1.2,1.2,1.2,.5], ['lavender','Lavande','🪻',1.8,1.8,1.8,.7],
  ['fern','Fougère','🌿',1.8,1.8,1.8,.8], ['mushroom','Champignon','🍄',.8,.8,.8,.5],
  ['river_rock','Rocher de rivière','🪨',1.4,1.4,1.35,.8], ['azalea','Azalée','🌸',1.8,1.8,1.4,.8],
  ['juniper','Genévrier','🌲',2,2,1.8,.9], ['oak','Chêne','🌳',4,4,7.5,2],
  ['sakura','Sakura','🌸',4,4,7,2], ['spruce','Épicéa','🌲',4,4,7.5,2]
].map(([natureModel, name, icon, w, d, h, r]) => ({
  id:'god_nature_' + natureModel, natureModel, name, icon, cat:'Nature', w, d, h, r, godOnly:true
}));
// Libellés des immeubles, dans l'ordre de RB_BUILDINGS (07-extStarPos.js)
const RB_BUILDING_LABELS = {
  Big_Building:'Grand immeuble', Brown_Building:'Immeuble brun', Building_Green:'Immeuble vert',
  Building_Red:'Immeuble rouge', Building_Red_Corner:'Immeuble rouge d’angle'
};
const RB_GOD_BUILDING_PROPS = RB_BUILDINGS.map((glb, i) => ({
  id:'god_building_' + i, glb, name:RB_BUILDING_LABELS[glb] || ('Immeuble ' + (i + 1)), icon:'🏢', cat:'Bâtiments',
  w:16, d:16, h:20, r:9, godOnly:true
}));
const RB_GOD_PROPS = [...RB_GOD_BIOME_PROPS, ...RB_GOD_NATURE_PROPS, ...RB_GOD_BUILDING_PROPS];
const rbGodMake = makeBuildModel;
makeBuildModel = function (t) {
  if (t.biomeDecorator) {
    const builder = window.RB_BIOME_DECOR_BUILDERS[t.biomeDecorator];
    if (typeof builder !== 'function') throw new Error('Décor de biome inconnu : ' + t.biomeDecorator);
    const g = new THREE.Group();
    builder(g);
    return g;
  }
  if (t.natureModel) {
    const g = new THREE.Group();
    rbNatureWhen(t.natureModel, model => g.add(rbClone(model, 'y', t.h)));
    return g;
  }
  return rbGodMake(t);
};
for (const t of RB_GOD_PROPS) {
  BUILD_TYPES.push(t);
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'buildItem'; b.dataset.buildId = t.id;
  b.innerHTML = '<b>' + t.icon + '</b>' + t.name;
  b.dataset.godOnly = 'true';
  b.onclick = e => { e.preventDefault(); e.stopPropagation(); buildCreate(t.id); };
  $('buildGrid').appendChild(b);
}

// Décor fixe le long des rues de la ville
{
  let n = 0;
  const kinds = ['m_bench', 'm_busstop', 'm_atm', 'm_bench', 'm_billboard', 'm_ac', 'm_box'];
  for (const L of CITY_ROADS) for (let i = 1; i < L.length; i++) for (const f of [.3, .75]) {
    const [ax, az] = L[i - 1], [bx, bz] = L[i], len = Math.hypot(bx - ax, bz - az), side = n % 2 ? 1 : -1;
    const x = ax + (bx - ax) * f - (bz - az) / len * 4.2 * side, z = az + (bz - az) * f + (bx - ax) / len * 4.2 * side;
    const t = RB_PROPS.find(p => p.id === kinds[n % kinds.length]); n++;
    if (truckRouteDist(x, z) < 4 || cityRoadDist(x, z) < 3.5 || groundY(x, z) < -.1 || obstaclesNear(x, z, t.r)) continue;
    const g = makeBuildModel(t);
    g.rotation.y = Math.atan2(ax + (bx - ax) * f - x, az + (bz - az) * f - z);
    addDecor(g, x, z, {x, z, r: t.r, h: t.h});
  }
}

// 4) Personnages modulaires : sélecteur de création + habitants
const RB_NAMES = {Adventurer:'Aventure', Astronaut:'Astronaute', Beach:'Plage', BusinessMan:'Affaires', Casual:'Décontracté', Farmer:'Fermier', Hoodie:'Sweat', King:'Roi', Punk:'Punk', Swat:'Intervention', Worker:'Ouvrier', Formal:'Habillé', Medieval:'Médiéval', SciFi:'Futuriste', Soldier:'Militaire', Suit:'Tailleur', Witch:'Sorcière'};
const RB_CHARS = ["m_Adventurer", "m_Astronaut", "m_Beach", "m_BusinessMan", "m_Casual", "m_Farmer", "m_Hoodie", "m_King", "m_Punk", "m_Swat", "m_Worker", "w_Adventurer", "w_Casual", "w_Formal", "w_Medieval", "w_Punk", "w_SciFi", "w_Soldier", "w_Suit", "w_Witch", "w_Worker"];
const RB_SLOTS = [['head','Tête'], ['body','Haut'], ['legs','Bas'], ['feet','Chaussures']];
const RB_SCALE = 2.05 / 1.8;
const rbList = g => RB_CHARS.filter(k => g === 'homme' ? k[0] === 'm' : g === 'femme' ? k[0] === 'w' : true);
const rbLabel = k => (RB_NAMES[k.slice(2)] || k.slice(2)) + (charConfig.gender === 'androgyne' ? (k[0] === 'm' ? ' ♂' : ' ♀') : '');
function rbSlot(o) {
  for (; o; o = o.parent) {
    const n = (o.name || '').toLowerCase();
    if (/sword|pistol/.test(n)) return 'none';
    if (/head/.test(n)) return 'head';
    if (/body|backpack/.test(n)) return 'body';
    if (/legs|pants/.test(n)) return 'legs';
    if (/feet/.test(n)) return 'feet';
  }
  return 'body';
}
function rbAnim(part, name) {
  if (part.anim === name) return;
  const clip = part.clips.find(c => c.name.split('|').pop() === name);
  if (!clip) return;
  const next = part.mixer.clipAction(clip);
  if (part.action) part.action.fadeOut(.2);
  next.reset().fadeIn(part.action ? .2 : 0).play();
  part.action = next; part.anim = name;
}
function rbCharPart(M, anim) {
  const inner = THREE.SkeletonUtils.clone(M.scene), g = new THREE.Group();
  g.add(inner); g.scale.setScalar(RB_SCALE); g.position.y = -M.box.min.y * RB_SCALE;
  const part = {g, inner, clips: M.anims, mixer: new THREE.AnimationMixer(inner), anim: null, action: null};
  rbAnim(part, anim);
  return part;
}
function rbAttachAvatar(rig) {
  const gear = rig.bodyPivot.children[rig.bodyPivot.children.length - 1];
  const holder = new THREE.Group(); rig.bodyPivot.add(holder);
  const av = rig.avatar = {holder, parts: [], key: '', token: 0, anim: 'Idle', mats: []};
  const baseConfig = rig.applyConfig, baseGear = rig.applyEquipment;
  const hideOld = () => { if (!av.parts.length) return; for (const c of rig.bodyPivot.children) c.visible = c === holder || c === gear; };
  const tint = cfg => { for (const m of av.mats) m.color.set(m.name === 'Eye' ? cfg.eyeColor : cfg.skinColor).convertSRGBToLinear(); };
  rig.applyConfig = cfg => {
    baseConfig(cfg);
    const look = rbLook(), key = RB_SLOTS.map(s => look[s[0]]).join('|');
    if (key !== av.key) {
      av.key = key;
      const token = ++av.token, models = [...new Set(Object.values(look))];
      let left = models.length;
      for (const k of models) rbWhen(k, () => {
        if (--left || token !== av.token) return;
        while (holder.children.length) holder.remove(holder.children[0]);
        av.mats = [];
        av.parts = models.map(name => {
          const part = rbCharPart(RB_M[name], av.anim), own = new Map();
          part.inner.traverse(o => {
            if (!o.isMesh) return;
            o.visible = look[rbSlot(o)] === name;
            if (/^(Skin|Skin_Darker|Eye)$/.test(o.material.name)) {
              let m = own.get(o.material);
              if (!m) { m = o.material.clone(); own.set(o.material, m); if (m.name !== 'Skin_Darker') av.mats.push(m); }
              o.material = m;
            }
          });
          holder.add(part.g);
          return part;
        });
        tint(charConfig); hideOld();
      });
    }
    tint(cfg); hideOld();
  };
  // Seuls chapeau, animal et collier s'adaptent aux nouveaux corps
  rig.applyEquipment = eq => { baseGear(eq && (av.parts.length ? {chapeau: eq.chapeau, animal: eq.animal, collier: eq.collier} : eq)); hideOld(); };
}
function rbAvatarUpdate(rig, dt, anim) {
  const av = rig.avatar; if (!av) return;
  av.anim = anim;
  for (const p of av.parts) { rbAnim(p, anim); p.mixer.update(dt); }
}
function rbLook() {
  const list = rbList(charConfig.gender), saved = charConfig.look || {}, look = {};
  const first = list.find(k => k.endsWith('_Casual')) || list[0];
  for (const [s] of RB_SLOTS) look[s] = list.includes(saved[s]) ? saved[s] : first;
  return look;
}

// Sélecteur sur l'écran de création
if (RB_CHARS.length) {
  const box = document.createElement('div'); box.className = 'cGroup';
  const labels = {};
  const refresh = () => {
    const look = rbLook(), same = new Set(Object.values(look)).size === 1;
    labels.all.textContent = same ? rbLabel(look.head) : 'Mélange';
    for (const [s] of RB_SLOTS) labels[s].textContent = rbLabel(look[s]);
  };
  const set = look => { charConfig.look = look; syncAllCharacterRigs(); refresh(); };
  const step = (slot, d) => {
    const list = rbList(charConfig.gender), look = rbLook();
    const k = list[(list.indexOf(look[slot === 'all' ? 'body' : slot]) + d + list.length) % list.length];
    if (slot === 'all') for (const [s] of RB_SLOTS) look[s] = k; else look[slot] = k;
    set(look);
  };
  for (const [slot, title] of [['all', 'Personnage'], ...RB_SLOTS]) {
    const row = document.createElement('div'); row.className = 'cRow';
    row.innerHTML = '<span style="min-width:86px">' + title + '</span><div class="segBtns" style="align-items:center"><button type="button" aria-label="Précédent" style="flex:0 0 44px">◀</button><b style="flex:1;text-align:center"></b><button type="button" aria-label="Suivant" style="flex:0 0 44px">▶</button></div>';
    const [prev, next] = row.querySelectorAll('button');
    prev.onclick = () => step(slot, -1); next.onclick = () => step(slot, 1);
    labels[slot] = row.querySelector('b'); box.appendChild(row);
  }
  const rnd = document.createElement('div'); rnd.className = 'segBtns';
  rnd.innerHTML = '<button type="button">🎲 Au hasard</button>';
  rnd.firstChild.onclick = () => { const list = rbList(charConfig.gender), look = {}; for (const [s] of RB_SLOTS) look[s] = list[Math.random() * list.length | 0]; set(look); };
  box.appendChild(rnd);
  const groups = document.querySelectorAll('#customScreen .cGroup');
  groups[0].after(box);
  for (const b of document.querySelectorAll('#btnGender button')) b.addEventListener('click', refresh);
  rbAttachAvatar(playerRig); rbAttachAvatar(previewRig);
  playerRig.applyConfig(charConfig); previewRig.applyConfig(charConfig);
  refresh();
}

// Habitants
function rbNpc(model, x, z, opt={}) {
  const id='map_npc_'+rbNpcIndex++,original={x,z,ry:0},saved=window.__rbNpcPositions[id];
  const g = new THREE.Group(); g.position.set(saved?.x??x, groundY(saved?.x??x,saved?.z??z), saved?.z??z);g.rotation.y=Number.isFinite(saved?.ry)?saved.ry:0;g.userData.rbGodNpcId=id;g.userData.rbGodOriginalPosition=original;scene.add(g);
  const n = Object.assign({id,g,part:null,k:1,dir:1,rbGodOriginalPosition:original,rbGodMoved:!!saved},opt);
  if(saved){n.path=null;n.speed=0;}
  rbNpcs.push(n);
  rbWhen(model, M => {
    n.part = rbCharPart(M, n.path ? 'Walk' : n.anim);
    n.part.inner.traverse(o => { if (o.isMesh && rbSlot(o) === 'none') o.visible = false; });
    g.add(n.part.g);
  });
}
rbNpc('m_Punk', 2.5, -6, {anim: 'Wave'}); rbNpc('w_Punk', -2.5, -7, {anim: 'Idle'});
rbNpc('w_Witch', -4, -6, {anim: 'Wave'}); rbNpc('m_Hoodie', 3.5, 7, {anim: 'Idle'});
const RB_PEOPLE = ['m_Casual', 'w_Formal', 'm_BusinessMan', 'w_Casual', 'm_Worker', 'w_Suit', 'm_Farmer', 'w_Adventurer'];
for (let i = 0; i < 8; i++) {
  const L = CITY_ROADS[i % 2], off = (i % 4 < 2 ? 2.6 : -2.6);
  const path = L.map((p, j) => { const a = L[Math.max(0, j - 1)], b = L[Math.min(L.length - 1, j + 1)], len = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] - (b[1] - a[1]) / len * off, p[1] + (b[0] - a[0]) / len * off]; });
  const s = 1 + (i % (path.length - 1)), from = path[s - 1];
  rbNpc(RB_PEOPLE[i], from[0], from[1], {path, k: s, dir: 1, speed: 1.2 + (i % 3) * .15});
}
function rbNpcUpdate(dt) {
  for (const n of rbNpcs) {
    const p = n.g.position, dist = Math.hypot(p.x - player.position.x, p.z - player.position.z), near = dist < 80;
    n.g.visible = near;
    if (n.path) {
      const t = n.path[n.k], dx = t[0] - p.x, dz = t[1] - p.z, d = Math.hypot(dx, dz);
      if (d < .3) { if (n.k + n.dir < 0 || n.k + n.dir >= n.path.length) n.dir *= -1; n.k += n.dir; }
      else { p.x += dx / d * n.speed * dt; p.z += dz / d * n.speed * dt; p.y = groundY(p.x, p.z); n.g.rotation.y = Math.atan2(dx, dz); }
    } else if (!n.rbGodMoved&&dist < 6) n.g.rotation.y = Math.atan2(player.position.x - p.x, player.position.z - p.z);
    if (near && n.part) n.part.mixer.update(dt);
  }
}

// Petits poissons de rivière (Fish1–3, animation Swim), suivent la rivière
const RIVER_CUM = [0];
for (let i = 1; i < RIVER.length; i++) RIVER_CUM.push(RIVER_CUM[i - 1] + Math.hypot(RIVER[i][0] - RIVER[i - 1][0], RIVER[i][1] - RIVER[i - 1][1]));
const RIVER_LEN = RIVER_CUM[RIVER_CUM.length - 1];
function riverAt(s) {
  s = Math.max(0, Math.min(RIVER_LEN, s));
  let i = 1; while (i < RIVER.length - 1 && RIVER_CUM[i] < s) i++;
  const a = RIVER[i - 1], b = RIVER[i], seg = RIVER_CUM[i] - RIVER_CUM[i - 1];
  const u = seg > 0 ? (s - RIVER_CUM[i - 1]) / seg : 0;
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
  return {x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, dx, dz, nx: -dz, nz: dx};
}
const rbFishes = [];
function rbFishSpawn(name, len, k) {
  const f = {g: new THREE.Group(), s: RIVER_LEN * (0.1 + 0.27 * k + Math.random() * 0.05), dir: k % 2 ? 1 : -1,
    speed: 0.8 + Math.random() * 0.5, off: (k - 1) * 1.2, ph: Math.random() * 6.28, ready: false, mixer: null};
  scene.add(f.g); rbFishes.push(f);
  rbWhen(name, M => {
    const c = rbClone(M, 'z', len, 0);
    f.g.add(c);
    f.mixer = new THREE.AnimationMixer(c.userData.inner);
    const clip = M.anims.find(a => /swim/i.test(a.name)) || M.anims[0];
    if (clip) f.mixer.clipAction(clip).play();
    f.ready = true;
  });
}
[['fish1', 1.1], ['fish2', .9], ['fish3', .8]].forEach(([name, len]) => { for (let k = 0; k < 3; k++) rbFishSpawn(name, len, k); });
function rbFishUpdate(dt) {
  const t = performance.now() / 1000;
  for (const f of rbFishes) {
    if (!f.ready) continue;
    f.s += f.dir * f.speed * dt;
    if (f.s < 0) { f.s = -f.s; f.dir = 1; } else if (f.s > RIVER_LEN) { f.s = 2 * RIVER_LEN - f.s; f.dir = -1; }
    const p = riverAt(f.s), w = f.off + Math.sin(t * 1.7 + f.ph) * .9;
    let x = p.x + p.nx * w, z = p.z + p.nz * w;
    if (terrainY(x, z) > WL - .45) { x = p.x; z = p.z; }
    const y = Math.min(WL - .2, Math.max(terrainY(x, z) + .25, WL - .75));
    f.g.position.set(x, y, z);
    f.g.rotation.y = Math.atan2(p.dx * f.dir, p.dz * f.dir);
    f.g.visible = Math.hypot(x - player.position.x, z - player.position.z) < 90;
    if (f.g.visible) f.mixer.update(dt);
  }
}

// Chargement immédiat du décor et des véhicules
// Décodage étalé pour ne pas bloquer le démarrage
(window.RB_EXTERNAL || []).filter(n => !/^[mw]_/.test(n)).forEach((n, i) => setTimeout(() => rbLoad(n), 40 * i));
// Pré-compilation des shaders et textures : évite le gel au premier véhicule / premier objet vu
function rbWarmup() {
  try {
    renderer.compile(scene, camera);
    const seen = new Set();
    scene.traverse(o => { if (!o.isMesh) return; for (const m of [].concat(o.material)) if (m && m.map && !seen.has(m.map)) { seen.add(m.map); try { renderer.initTexture(m.map); } catch (e) {} } });
  } catch (e) { console.warn('Pré-chargement ignoré', e); }
}
[1200, 3500, 7000].forEach(t => setTimeout(rbWarmup, t));
setTimeout(() => { window.rbBoot && rbBoot('Optimisation…', 85); }, 0);
setTimeout(() => { try { rbWarmup(); } catch (e) {} window.rbBoot && rbBoot('Prêt', 100); setTimeout(() => window.rbBootDone && rbBootDone(), 150); }, 700);

// ---------- Fusion des maillages du décor (moins d'appels de dessin) ----------
function rbMergeGroup(g) {
  if (g.userData.rbMerged) return;
  g.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(g.matrixWorld).invert();
  const buckets = new Map();
  let ok = true, found = 0;
  g.traverse(o => {
    if (o === g || !ok) return;
    if (o.isLight || o.isPoints || o.isLine || o.isSprite || o.isSkinnedMesh || o.isCamera) { ok = false; return; }
    if (!o.isMesh) return;
    if (!o.visible) return;
    const m = o.material;
    if (Array.isArray(m) || !m || m.transparent || !o.geometry || !o.geometry.attributes.position || (o.userData && Object.keys(o.userData).length)) { ok = false; return; }
    found++;
    const key = [m.type, m.color ? m.color.getHex() : 0, m.map ? m.map.uuid : '', m.vertexColors ? 1 : 0, m.side, m.flatShading ? 1 : 0, m.emissive ? m.emissive.getHex() : 0, m.emissiveIntensity, m.roughness, m.metalness, m.shininess, o.castShadow ? 1 : 0, o.receiveShadow ? 1 : 0, m.opacity, m.alphaTest].join('|');
    let b = buckets.get(key); if (!b) buckets.set(key, b = []); b.push(o);
  });
  if (!found) return;
  g.userData.rbMerged = true;
  if (!ok || found < 2) return;
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const m0 = list[0].material, useUv = !!m0.map, useCol = !!m0.vertexColors;
    let total = 0, idxTotal = 0;
    for (const o of list) { total += o.geometry.attributes.position.count; idxTotal += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; }
    if (total > 4000000) continue;
    const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = useUv ? new Float32Array(total * 2) : null, col = useCol ? new Float32Array(total * 3).fill(1) : null;
    const index = total > 65535 ? new Uint32Array(idxTotal) : new Uint16Array(idxTotal);
    let vo = 0, io = 0;
    for (const o of list) {
      let geo = o.geometry;
      if (!geo.attributes.normal) { geo = geo.clone(); geo.computeVertexNormals(); }
      o.updateWorldMatrix(true, false);
      const mtx = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      nm.getNormalMatrix(mtx);
      const flip = mtx.determinant() < 0;
      const P = geo.attributes.position, N = geo.attributes.normal, U = geo.attributes.uv, C = geo.attributes.color, n = P.count;
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(mtx); pos[(vo + i) * 3] = v.x; pos[(vo + i) * 3 + 1] = v.y; pos[(vo + i) * 3 + 2] = v.z;
        v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); nor[(vo + i) * 3] = v.x; nor[(vo + i) * 3 + 1] = v.y; nor[(vo + i) * 3 + 2] = v.z;
        if (uv && U) { uv[(vo + i) * 2] = U.getX(i); uv[(vo + i) * 2 + 1] = U.getY(i); }
        if (col && C) { col[(vo + i) * 3] = C.getX(i); col[(vo + i) * 3 + 1] = C.getY(i); col[(vo + i) * 3 + 2] = C.getZ(i); }
      }
      const I = geo.index, cnt = I ? I.count : n;
      for (let i = 0; i < cnt; i += 3) {
        const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, c = I ? I.getX(i + 2) : i + 2;
        index[io++] = vo + a; index[io++] = vo + (flip ? c : b); index[io++] = vo + (flip ? b : c);
      }
      vo += n;
    }
    const mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    mg.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    if (uv) mg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    if (col) mg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    mg.setIndex(new THREE.BufferAttribute(index, 1));
    mg.computeBoundingSphere();
    const mesh = new THREE.Mesh(mg, m0.clone());
    mesh.castShadow = list[0].castShadow; mesh.receiveShadow = list[0].receiveShadow;
    for (const o of list) if (o.parent) o.parent.remove(o);
    g.add(mesh);
  }
}
function rbMergeAllDecor() {
  const todo = decor.filter(g => !g.userData.rbMerged);
  let i = 0;
  (function step() {
    const t = performance.now();
    while (i < todo.length && performance.now() - t < 8) { try { rbMergeGroup(todo[i]); } catch (e) { todo[i].userData.rbMerged = true; console.warn('Fusion ignorée', e); } i++; }
    if (i < todo.length) setTimeout(step, 16);
  })();
}
[500, 2500, 5000, 9000, 15000, 25000].forEach(t => setTimeout(rbMergeAllDecor, t));
if (!THREE.GLTFLoader || !THREE.SkeletonUtils) console.warn('Chargeur de modèles indisponible');

// Restauration des objets sauvegardés après déclaration complète du moteur de build.
if(savedGame&&Array.isArray(savedGame.builtVehicles)){
  for(const item of savedGame.builtVehicles.slice(0,100)){
    if(!VEH[item.type]||!Number.isFinite(item.x)||!Number.isFinite(item.z))continue;
    try{
      const v=makeVehicle(item.type,item.x,item.z,Number(item.ry)||0);
      v.rbGodId=typeof item.id==='string'?item.id:'built_vehicle_restored_'+rbBuiltVehicles.length;
      v.rbGodBuilt=true;v.rbGodOriginalPosition={x:item.x,z:item.z,ry:Number(item.ry)||0};
      if(Number.isFinite(item.y))v.y=item.y;
      v.g.position.set(v.pos.x,v.y,v.pos.z);v.g.rotation.y=v.h;
      rbBuiltVehicles.push(v);
    }catch(e){console.warn('Véhicule sauvegardé ignoré',e);}
  }
}
if(savedGame && Array.isArray(savedGame.objects)){
  for(const item of savedGame.objects.slice(0,250)){
    const t=buildType(item.type);if(!t||!Number.isFinite(item.x)||!Number.isFinite(item.z))continue;
    try{const g=makeBuildModel(t);g.position.set(item.x,Number.isFinite(item.y)?item.y:groundY(item.x,item.z),item.z);g.rotation.y=Number(item.ry)||0;scene.add(g);const o={id:item.id||('restored_'+Date.now()+'_'+Math.random()),type:t,group:g,y:g.position.y};buildObjects.push(o);buildRegisterBoat(o);}catch(e){console.warn('Objet sauvegardé ignoré',e);}
  }
  buildUpdateCables();
}
// Chargement du monde : indicateur non bloquant, terrain pré-calculé conservé tel quel.
// La génération historique est synchrone dans v10 ; on affiche le loader uniquement au boot court.
if(savedGame?.position){player.position.set(savedGame.position.x||0, savedGame.position.y||0, savedGame.position.z||0);}
setTimeout(()=>{$x('loadingWorld').style.display='none';},0);
loop();

// Qualité automatique : une seule fois par appareil, uniquement vers le bas
(function rbAutoQuality() {
  if (safeStorage.get('rbAutoQ')) return;
  const rank = { low: 0, medium: 1, high: 2 };
  const iv = setInterval(() => {
    if (!gameStarted || extPaused) return;
    clearInterval(iv);
    setTimeout(() => {
      let n = 0; const t0 = performance.now();
      (function f() {
        n++;
        if (performance.now() - t0 < 3000) return requestAnimationFrame(f);
        const fps = n / ((performance.now() - t0) / 1000);
        safeStorage.set('rbAutoQ', '1');
        const target = fps < 24 ? 'low' : (fps < 42 ? 'medium' : null);
        if (target && rank[target] < rank[extAudioSettings.quality]) {
          const b = document.querySelector('#setQualityRow [data-q="' + target + '"]');
          if (b) { b.click(); extToast('Qualité ajustée automatiquement : ' + (target === 'low' ? 'Léger' : 'Moyen') + ' (modifiable dans Paramètres)'); }
        }
      })();
    }, 9000);
  }, 1000);
})();

addEventListener('resize', () => {
  camera.aspect = innerWidth/innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight); resetPos();
  resizePreview();
});


// Animate polyfork props (smoke / hammock / foliage)
;(function(){
  let _pt = 0;
  const _prev = typeof window.rbAfterVehicleUpdate === 'function' ? window.rbAfterVehicleUpdate : null;
  window.rbAfterVehicleUpdate = function(dt){
    if(_prev) _prev(dt);
    _pt += dt;
    const list = window.rbPolyTicks || [];
    for(let i=list.length-1;i>=0;i--){
      const g = list[i];
      if(!g || !g.parent){ list.splice(i,1); continue; }
      const ticks = g.userData.polyTicks || [];
      for(const o of ticks){
        try{
          const loop = o.userData.tickLoop || 0;
          o.userData.tick(loop ? (_pt % loop) : _pt);
        }catch(e){}
      }
    }
  };
})();
