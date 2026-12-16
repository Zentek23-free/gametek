

function ensureSoundTruckAudio() {
  if (soundTruck.ctx) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = window.extAudioCtx || new Ctx();
    soundTruck.ctx = ctx;
    const master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    if (window.extAnalyser) { try { master.connect(window.extAnalyser); } catch (e) {} }
    const bass = ctx.createOscillator();
    bass.type = 'sawtooth';
    bass.frequency.value = 55;
    const bassFilter = ctx.createBiquadFilter();
    bassFilter.type = 'lowpass';
    bassFilter.frequency.value = 140;
    const bassGain = ctx.createGain();
    bassGain.gain.value = 0.22;
    bass.connect(bassFilter); bassFilter.connect(bassGain); bassGain.connect(master);
    bass.start();
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 2.1;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 0.18;
    lfo.connect(lfoGain);
    const kickGain = ctx.createGain();
    kickGain.gain.value = 0.15;
    lfoGain.connect(kickGain.gain);
    const kickOsc = ctx.createOscillator();
    kickOsc.type = 'sine';
    kickOsc.frequency.value = 70;
    kickOsc.connect(kickGain); kickGain.connect(master);
    kickOsc.start(); lfo.start();
    const mid = ctx.createOscillator();
    mid.type = 'square';
    mid.frequency.value = 110;
    const midFilter = ctx.createBiquadFilter();
    midFilter.type = 'bandpass';
    midFilter.frequency.value = 420;
    midFilter.Q.value = 2.5;
    const midGain = ctx.createGain();
    midGain.gain.value = 0.06;
    mid.connect(midFilter); midFilter.connect(midGain); midGain.connect(master);
    mid.start();
    const bufferSize = 2 * ctx.sampleRate;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * 0.4;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const noiseFilter = ctx.createBiquadFilter();
    noiseFilter.type = 'highpass';
    noiseFilter.frequency.value = 2500;
    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.03;
    noise.connect(noiseFilter); noiseFilter.connect(noiseGain); noiseGain.connect(master);
    noise.start();
    soundTruck.gain = master;
    soundTruck.bass = bass;
    soundTruck.mid = mid;
    soundTruck.noise = noise;
    soundTruck.midFilter = midFilter;
  } catch (e) {
    console.warn('Audio camion sono indisponible', e);
  }
}

function updateSoundTruck(dt) {
  if (!gameStarted || fatal || (typeof extPaused !== 'undefined' && extPaused)) {
    if (soundTruck.gain && soundTruck.ctx) soundTruck.gain.gain.setTargetAtTime(0, soundTruck.ctx.currentTime, 0.08);
    return;
  }
  ensureSoundTruckAudio();
  const st = soundTruck;
  st.t += dt;
  // Cycle : 2 min de route, 30 s d'arrêt
  st.cycleT += dt;
  const cycle = 150;
  const phase = st.cycleT % cycle;
  const scheduleStop = phase >= 120;
  // Arrêt si un joueur est devant le camion (cône frontal)
  const personAhead = (px, pz) => {
    const toPx = px - st.pos.x, toPz = pz - st.pos.z;
    const forward = Math.sin(st.h) * toPx + Math.cos(st.h) * toPz;
    const lateral = Math.cos(st.h) * toPx - Math.sin(st.h) * toPz;
    return forward > 1.5 && forward < 14 && Math.abs(lateral) < 3.6;
  };
  let yieldStop = false;
  if (!st.boarded && personAhead(player.position.x, player.position.z)) yieldStop = true;
  else if (typeof netPlayers === 'function') {
    for (const o of netPlayers()) {
      const ox = o.x != null ? o.x : o.pos && o.pos.x;
      const oz = o.z != null ? o.z : o.pos && o.pos.z;
      if (ox != null && oz != null && personAhead(ox, oz)) { yieldStop = true; break; }
    }
  }
  st.yieldStop = yieldStop;
  const wasStopped = st.stopped;
  st.stopped = scheduleStop || yieldStop;
  if (scheduleStop && !wasStopped && !yieldStop) toast('Le camion sono s’arrête 30 s');
  if (!st.stopped && wasStopped && !yieldStop) toast('Le camion sono repart');

  if (!st.stopped && !st.godParked) {
    const target = st.route[st.idx];
    const dx = target.x - st.pos.x, dz = target.z - st.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 2.5) st.idx = (st.idx + 1) % st.route.length;
    else {
      const desired = Math.atan2(dx, dz);
      let dh = desired - st.h;
      while (dh > Math.PI) dh -= Math.PI * 2;
      while (dh < -Math.PI) dh += Math.PI * 2;
      st.h += Math.max(-1.1, Math.min(1.1, dh)) * dt * 2.2;
      const step = st.speed * dt;
      st.pos.x += Math.sin(st.h) * step;
      st.pos.z += Math.cos(st.h) * step;
    }
  }
  st.y = groundY(st.pos.x, st.pos.z);
  st.g.position.set(st.pos.x, st.y, st.pos.z);
  st.g.rotation.y = st.h;
  if (!st.stopped) for (const w of st.wheels) w.rotation.x += st.speed * dt / 0.55;
  for (const s of st.speakers) {
    const pulse = 1 + Math.sin(st.t * 14 + s.position.x * 3) * 0.06;
    s.scale.set(pulse, pulse, 1);
  }
  for (const L of st.lights) {
    const flash = 0.35 + 0.65 * Math.max(0, Math.sin(st.t * 6.5 + L.phase));
    L.pl.intensity = 0.25 + flash * 1.1;
    L.bulb.material.opacity = 0.5 + flash * 0.5;
  }
  if (Math.random() < dt * (st.stopped ? 5 : 3.5)) {
    spawnPuff(st.pos.x - Math.sin(st.h) * 3.3, st.y + 1.9, st.pos.z - Math.cos(st.h) * 3.3, 0xd0d6dc, 0.9 + Math.random() * 0.5);
  }

  // Platines + PNJ DJ du biome ville accrochés au plateau (face arrière du mur de son)
  const cityDeck = window.__rbCityDeck;
  if (cityDeck && cityDeck.g) {
    const localZ = -1.55;
    const wx = st.pos.x + Math.sin(st.h) * localZ;
    const wz = st.pos.z + Math.cos(st.h) * localZ;
    cityDeck.x = wx;
    cityDeck.z = wz;
    cityDeck.g.position.set(wx, st.y + 0.15, wz);
    cityDeck.g.rotation.y = st.h + Math.PI;
  }

  // Joueur monté face aux platines pendant la lecture
  if (st.boarded && plugged) {
    const seatZ = -0.35;
    player.position.set(
      st.pos.x + Math.sin(st.h) * seatZ,
      st.y + 1.35,
      st.pos.z + Math.cos(st.h) * seatZ
    );
    player.rotation.y = st.h + Math.PI;
    player.visible = true;
    vy = 0;
    grounded = true;
  }

  if (st.gain && st.ctx) {
    const d = Math.hypot(st.pos.x - player.position.x, st.pos.z - player.position.z);
    const maxR = 95;
    const vol = d > maxR ? 0 : Math.pow(1 - d / maxR, 1.35) * 0.85 * (typeof extAudioSettings !== 'undefined' ? (extAudioSettings.music * extAudioSettings.master) : 0.7);
    st.gain.gain.setTargetAtTime(vol, st.ctx.currentTime, 0.05);
    if (st.midFilter) st.midFilter.frequency.setTargetAtTime(380 + Math.sin(st.t * 0.7) * 80, st.ctx.currentTime, 0.1);
    if (st.bass) st.bass.frequency.setTargetAtTime(48 + Math.sin(st.t * 0.35) * 8, st.ctx.currentTime, 0.2);
    window.__rbSoundTruckActive = vol > 0.04;
    window.__rbSoundTruckPos = st.pos;
  }
}

// Végétation et décors sur la grande île au large (agrandie)
{
  const island = (typeof ISLAND !== 'undefined' ? ISLAND : window.ISLAND) || {x: 42, z: 365, rOuter: 88};
  const volcano = (typeof VOLCANO !== 'undefined' ? VOLCANO : window.VOLCANO) || {x: island.x + 18, z: island.z + 10, rBase: 22, rCrater: 6.5, h: 26};
  window.VOLCANO = volcano;
  window.ISLAND = island;
  for (let i = 0; i < 70; i++) {
    const a = i * 2.39996 + (i % 3) * 0.17;
    const ring = i < 28 ? 0 : i < 50 ? 1 : 2;
    const dist = ring === 0 ? 38 + (i % 6) * 4.2
      : ring === 1 ? 18 + (i % 7) * 2.8
      : 8 + (i % 5) * 2.2;
    const px = island.x + Math.cos(a) * dist;
    const pz = island.z + Math.sin(a) * dist;
    if (Math.hypot(px - volcano.x, pz - volcano.z) < volcano.rBase * 0.85) continue;
    if (groundY(px, pz) > 0.2) palm(px, pz);
  }
  for (let i = 0; i < 22; i++) {
    const a = i * 1.73 + 0.4;
    const dist = 48 + (i % 5) * 4.2;
    const bx = island.x + Math.cos(a) * dist;
    const bz = island.z + Math.sin(a) * dist;
    if (Math.hypot(bx - volcano.x, bz - volcano.z) < volcano.rBase * 0.7) continue;
    boulder(bx, bz, 0.75 + (i % 3) * 0.4, 0xcbb98a);
  }
  for (let i = 0; i < 16; i++) {
    const a = i * 0.4 + 0.1;
    const dist = volcano.rCrater + 2 + (i % 4) * 2.2;
    const bx = volcano.x + Math.cos(a) * dist;
    const bz = volcano.z + Math.sin(a) * dist;
    boulder(bx, bz, 0.9 + (i % 3) * 0.55, 0x3a322e);
  }
  {
    const lava = new THREE.Mesh(
      new THREE.CircleGeometry(volcano.rCrater * 0.72, 24),
      new THREE.MeshBasicMaterial({color: 0xff4a12, transparent: true, opacity: 0.85})
    );
    lava.rotation.x = -Math.PI / 2;
    lava.position.set(volcano.x, volcano.h * 0.78 + 0.15, volcano.z);
    scene.add(lava);
    const glow = new THREE.PointLight(0xff5520, 1.6, 48, 2);
    glow.position.set(volcano.x, volcano.h * 0.85, volcano.z);
    scene.add(glow);
    window.__rbVolcano = {lava, glow, t: 0};
  }
}
// Ponton côté sud de l'île (vers le large)
{
  const pierDir = Math.PI * 0.5; // sud
  const shoreR = ISLAND.rOuter * 0.92;
  const baseX = ISLAND.x + Math.sin(pierDir) * shoreR;
  const baseZ = ISLAND.z + Math.cos(pierDir) * shoreR;
  const g = new THREE.Group();
  const wood = M(0x8a6a45), dark = M(0x5a4530), rope = M(0xc9b48a);
  const len = 28, w = 3.2, planks = 18;
  // plate-forme
  for (let i = 0; i < planks; i++) {
    const t = i / (planks - 1);
    const px = Math.sin(pierDir) * (t * len);
    const pz = Math.cos(pierDir) * (t * len);
    const plank = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, 1.35), wood);
    plank.position.set(px, 0.55 + Math.sin(i * 0.7) * 0.02, pz);
    plank.rotation.y = pierDir;
    plank.castShadow = plank.receiveShadow = true;
    g.add(plank);
  }
  // piles
  for (let i = 0; i < 7; i++) {
    const t = i / 6;
    const px = Math.sin(pierDir) * (t * len);
    const pz = Math.cos(pierDir) * (t * len);
    for (const side of [-1.35, 1.35]) {
      const pile = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 2.4, 8), dark);
      pile.position.set(px + Math.cos(pierDir) * side, -0.4, pz - Math.sin(pierDir) * side);
      pile.castShadow = true;
      g.add(pile);
    }
  }
  // garde-corps simple
  for (const side of [-1.45, 1.45]) {
    for (let i = 0; i < 12; i++) {
      const t = i / 11;
      const px = Math.sin(pierDir) * (t * len * 0.98);
      const pz = Math.cos(pierDir) * (t * len * 0.98);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 6), dark);
      post.position.set(px + Math.cos(pierDir) * side, 1.05, pz - Math.sin(pierDir) * side);
      g.add(post);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, len * 0.96), rope);
    rail.position.set(Math.sin(pierDir) * (len * 0.48) + Math.cos(pierDir) * side, 1.45, Math.cos(pierDir) * (len * 0.48) - Math.sin(pierDir) * side);
    rail.rotation.y = pierDir;
    g.add(rail);
  }
  // bout du ponton un peu plus large
  const end = new THREE.Mesh(new THREE.BoxGeometry(w * 1.45, 0.18, 3.2), wood);
  end.position.set(Math.sin(pierDir) * len, 0.58, Math.cos(pierDir) * len);
  end.rotation.y = pierDir;
  end.castShadow = end.receiveShadow = true;
  g.add(end);
  g.position.set(baseX, 0, baseZ);
  scene.add(g);
  // obstacles pour collision joueur
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    obstacles.push({
      x: baseX + Math.sin(pierDir) * (t * len),
      z: baseZ + Math.cos(pierDir) * (t * len),
      r: 1.6, h: 99
    });
  }
  window.__rbPier = g;
}

// Échantillonnage multi-points sous le châssis pour éviter l'enfoncement dans les bosses et talus
function sampleVehicleGround(v) {
  const sn = Math.sin(v.h), cs = Math.cos(v.h), kk = VEH[v.type];
  const hl = kk.len / 2 - 0.25, hw = kk.wid / 2;
  const fPts = [], bPts = [], rPts = [], lPts = [], allPts = [];

  for (const lz of [-hl, -hl * 0.45, 0, hl * 0.45, hl]) {
    for (const lx of [-hw, 0, hw]) {
      const wx = v.pos.x + sn * lz + cs * lx;
      const wz = v.pos.z + cs * lz - sn * lx;
      const gy = groundY(wx, wz);
      allPts.push(gy);
      if (lz > 0) fPts.push(gy);
      if (lz < 0) bPts.push(gy);
      if (lx > 0) rPts.push(gy);
      if (lx < 0) lPts.push(gy);
    }
  }

  const yf = Math.max(...fPts);
  const yb = Math.max(...bPts);
  const yr = Math.max(...rPts);
  const yl = Math.max(...lPts);
  const center = groundY(v.pos.x, v.pos.z);
  const peak = Math.max(...allPts);
  const wheelAvg = (yf + yb + yr + yl) / 4;

  const y = Math.max(wheelAvg, center - 0.08, peak - 0.22);
  const pitchAng = -Math.atan2(yf - yb, hl * 1.45);
  const rollAng = Math.atan2(yr - yl, hw * 2);

  return { y, pitchAng, rollAng };
}

function driveStep(v, dt, mx, my, brake) {
  if (v.type === 'helicopter' || v.type === 'bomber') {
    const k = VEH[v.type];
    const hover = v.type === 'bomber' ? 3.2 : 1.25;
    if (v.y === undefined) v.y = groundY(v.pos.x, v.pos.z) + hover;
    if (v.vertical === undefined) v.vertical = 0;
    const descend = act.run || keys['shift'];
    const collective = brake ? 1 : (descend ? -1 : 0);
    const climbRate = v.type === 'bomber' ? 8 : 6;
    if (collective) {
      v.vertical += (collective * climbRate - v.vertical) * Math.min(1, 3.2 * dt);
      v.vertical -= v.vertical * .12 * dt;
    } else {
      v.vertical = 0;
    }

    v.steer += (mx - v.steer) * Math.min(1, 5 * dt);
    v.h -= v.steer * k.turn * dt;
    v.md = v.h;

    const thrust = -my;
    if (thrust > .08) v.speed += k.acc * thrust * dt;
    else if (thrust < -.08) v.speed -= k.acc * .65 * -thrust * dt;
    else v.speed -= Math.sign(v.speed) * Math.min(Math.abs(v.speed), k.drag * dt);
    v.speed = Math.max(-k.max * .25, Math.min(k.max, v.speed));

    v.pos.x += Math.sin(v.md) * v.speed * dt;
    v.pos.z += Math.cos(v.md) * v.speed * dt;
    v.y += v.vertical * dt;

    const floor = groundY(v.pos.x, v.pos.z) + hover;
    if (v.y < floor) {
      v.y = floor;
      v.vertical = Math.max(0, v.vertical);
    }
    v.y = Math.min(v.type === 'bomber' ? 220 : 160, v.y);
    clampWorldBounds(v.pos, 5);
    v.pitch = thrust * (v.type === 'bomber' ? .12 : .18);
    v.roll = -mx * (v.type === 'bomber' ? .16 : .24);
    // tir laser bomber (Espace / clic gauche maintenu via keys)
    if (v.type === 'bomber') {
      v.laserCd = Math.max(0, (v.laserCd || 0) - dt);
      if (keys[' '] || keys['f'] || act.jump) {
        if (typeof rbFireBomberLaser === 'function') rbFireBomberLaser(v);
      }
      if (v.turret) v.turret.rotation.y += (mx * 0.9 - v.turret.rotation.y) * Math.min(1, 3 * dt);
      if (v.turretGuns) v.turretGuns.rotation.x += ((-0.15 - my * 0.2) - v.turretGuns.rotation.x) * Math.min(1, 3 * dt);
    }
    v.rotorPower = 1;
    return;
  }
  const k = VEH[v.type], thr = -my;
  if (thr > .1) v.speed += (v.speed < 0 ? k.acc * 2 : k.acc) * thr * dt;
  else if (thr < -.1) v.speed -= (v.speed > 0 ? k.acc * 2.2 : k.acc * .6) * -thr * dt;
  else v.speed -= Math.sign(v.speed) * Math.min(Math.abs(v.speed), k.drag * dt);
  const drift = brake && ['car', 'pickup', 'bike', 'velo'].includes(v.type) && Math.abs(v.speed) > 5;
  if (brake) v.speed *= Math.max(0, 1 - (drift ? .8 : 3) * dt);
  v.steer += (mx - v.steer) * Math.min(1, 7 * dt);
  const soft = 1 - .4 * Math.min(1, Math.abs(v.speed) / k.max);
  v.speed = Math.max(-k.max * .35, Math.min(k.max, v.speed));
  v.h -= v.steer * k.turn * (drift ? 1.6 : soft) * Math.max(-1, Math.min(1, v.speed / (k.max * .3))) * dt;
  v.md += angDiff(v.h, v.md) * Math.min(1, (drift ? 1.8 : 12) * dt);
  const bio = biomeAt(v.pos.x, v.pos.z);
  if (!['boat','surf','brigantine','sloop','galleon','swimraft'].includes(v.type)) v.speed *= Math.max(0, 1 - (1 - Math.min(1, bio.speed + .3)) * 1.2 * dt);
  const ox = v.pos.x, oz = v.pos.z;
  v.pos.x += Math.sin(v.md) * v.speed * dt; v.pos.z += Math.cos(v.md) * v.speed * dt;
  collideVehicle(v);
  const st = Math.hypot(v.pos.x - ox, v.pos.z - oz);
  const isShip = ['boat','surf','brigantine','sloop','galleon','swimraft'].includes(v.type);
  if (!isShip && st > 1e-4 && (groundY(v.pos.x, v.pos.z) - groundY(ox, oz)) / st > .85) { v.pos.x = ox; v.pos.z = oz; v.speed *= .3; }
  const n = Math.sign(v.speed) * k.len / 2, fx = v.pos.x + Math.sin(v.h) * n, fz = v.pos.z + Math.cos(v.h) * n;
  if (isShip ? terrainY(fx, fz) > WL - .25 : groundY(fx, fz) < WL - .05) { v.pos.x = ox; v.pos.z = oz; v.speed = 0; }
}
let snd = null, muted = false, dustCd = 0;
function initSound() {
  const A = window.AudioContext || window.webkitAudioContext;
  if (!A) return;
  if (!snd) {
    const ctx = new A(), osc = ctx.createOscillator(), filt = ctx.createBiquadFilter(), gain = ctx.createGain();
    osc.type = 'sawtooth'; filt.type = 'lowpass'; filt.frequency.value = 320; gain.gain.value = 0;
    osc.connect(filt).connect(gain).connect(ctx.destination); osc.start();
    snd = {ctx, osc, gain};
  }
  snd.ctx.resume();
}
function driveFx(dt) {
  const v = driving, sp = v ? Math.abs(v.speed) : 0, r = v ? Math.min(1, sp / VEH[v.type].max) : 0;
  const fov = 65 + r * 12;
  if (Math.abs(camera.fov - fov) > .05) { camera.fov += (fov - camera.fov) * Math.min(1, 4 * dt); camera.updateProjectionMatrix(); }
  if (snd) {
    snd.osc.frequency.setTargetAtTime(45 + r * 110, snd.ctx.currentTime, .08);
    snd.gain.gain.setTargetAtTime(v && !muted ? .03 + r * .04 : 0, snd.ctx.currentTime, .1);
  }
  $('spd').style.display = v ? 'block' : 'none';
  $('hb').style.display = v && ['car', 'pickup', 'bike', 'velo'].includes(v.type) ? '' : 'none';
  if (!v) return;
  $('spdV').textContent = Math.round(sp * 3.6);
  $('spdB').style.width = r * 100 + '%';
  if (!['boat','surf','helicopter','bomber','brigantine','sloop','galleon','swimraft'].includes(v.type) && sp > 6 && (dustCd -= dt) <= 0) {
    dustCd = .09;
    const b = v.hz * Math.sign(v.speed);
    spawnPuff(v.pos.x - Math.sin(v.h) * b, v.y + .25, v.pos.z - Math.cos(v.h) * b, 0xc9a875, .7 + r);
  }
}
function nearestVehicle(all) {
  let best = null, bd = 1e9;
  for (const v of vehicles) {
    if (v.type === 'caravan' && !all) continue;
    const d = Math.hypot(v.pos.x - player.position.x, v.pos.z - player.position.z) - Math.max(v.hx, v.hz);
    if (d < bd) { bd = d; best = v; }
  }
  return bd < 2.5 ? best : null;
}
let _eb = '';
function updateEnterBtn() {
  const lab = driving ? 'SORTIR' : (nearestVehicle() ? 'ENTRER' : '');
  if (lab === _eb) return;
  _eb = lab; const b = $('bEnter'); b.style.display = lab ? 'flex' : 'none'; b.textContent = lab;
}

const smoothCamTarget = new THREE.Vector3();
const smoothCamPos = new THREE.Vector3();
let camInitialized = false;

function toggleVehicle() {
  if (invOpen || !gameStarted || plugged) return;
  if (driving) {
    const v = driving, c = Math.cos(v.h), s = Math.sin(v.h), off = v.hx + .9;
    const exitX = v.pos.x - c * off, exitZ = v.pos.z + s * off;
    player.position.set(exitX, (v.type === 'helicopter' || v.type === 'bomber') ? Math.max(groundY(exitX, exitZ), v.y - 3) : groundY(exitX, exitZ), exitZ);
    driving = null;
    document.body.classList.remove('driving');
    document.body.classList.remove('helicopter');
    act.run = false;
    syncBtns();
    $('bJump').textContent = 'SAUT';
    $('bRun').textContent = 'COURIR';
    player.visible = true;
    playerRig.nameSprite.visible = true;
    player.scale.set(1, crouchK, 1);
    vy = 0; grounded = true;
    if (typeof window.__rbTeleHUDSync === 'function') window.__rbTeleHUDSync();
    toast('Descendu');
  } else {
    const v = nearestVehicle(); if (!v) return;
    driving = v;
    initSound();
    v.md = v.h; v.steer = 0;
    document.body.classList.add('driving');
    document.body.classList.toggle('helicopter', v.type === 'helicopter' || v.type === 'bomber');
    if (v.type === 'helicopter' || v.type === 'bomber') {
      $('bJump').textContent = 'MONTER';
      $('bRun').textContent = 'DESC.';
    } else {
      $('bJump').textContent = 'SAUT';
      $('bRun').textContent = 'COURIR';
    }
    // Aligne immédiatement la caméra derrière le véhicule dans son sens de marche
    yaw = v.h + Math.PI;
    pitch = 0.28;
    camOrbitTimer = 0;
    const k = VEH[v.type];
    DIST = k.cam;
    const vy0 = v.y !== undefined ? v.y : groundY(v.pos.x, v.pos.z);
    smoothCamTarget.set(v.pos.x, vy0 + (k.camH || 2.0), v.pos.z);
    smoothCamPos.set(
      smoothCamTarget.x + Math.sin(yaw) * Math.cos(pitch) * DIST,
      smoothCamTarget.y + Math.sin(pitch) * DIST,
      smoothCamTarget.z + Math.cos(yaw) * Math.cos(pitch) * DIST
    );
    smoothCamPos.y = Math.max(groundY(smoothCamPos.x, smoothCamPos.z) + 0.65, smoothCamPos.y);
    camInitialized = true;

    act.run = false; act.crouch = false; syncBtns();
    if (!k.rider) {
      player.visible = false;
      playerRig.nameSprite.visible = false;
    }
    toast(v.type === 'helicopter'
      ? 'Hélicoptère : stick = inclinaison, MONTER/DESC. = altitude'
      : v.type === 'bomber'
        ? 'Bomber : stick = vol, MONTER/DESC., F/Espace = lasers'
        : v.type === 'telehandler'
          ? 'Chariot télescopique : stick = conduite, faders bras / pieds'
          : ['boat','surf','brigantine','sloop','galleon','swimraft'].includes(v.type)
            ? k.name + ' : stick = diriger, ▲ avancer'
            : k.name + ' : stick = direction, ▲ accélérer');
    if (typeof window.__rbTeleHUDSync === 'function') window.__rbTeleHUDSync();
  }
}
bindBtn('bEnter', toggleVehicle);
addEventListener('keydown', e => {
  if (!gameStarted || document.activeElement.tagName === 'INPUT') return;
  if (e.key === 'e' || e.key === 'E') toggleVehicle();
});
function hitchPoint(v) { const l = v.hz + .2; return {x: v.pos.x - Math.sin(v.h) * l, z: v.pos.z - Math.cos(v.h) * l}; }
function caravanNear() {
  if (!driving || ['bike', 'velo', 'boat'].includes(driving.type)) return null;
  const q = hitchPoint(driving);
  return vehicles.find(c => c.type === 'caravan' && Math.hypot(c.pos.x - q.x, c.pos.z - q.z) < 6);
}
bindBtn('bTow', () => {
  if (!driving) return;
  if (driving.tow) { driving.tow = null; toast('Caravane dételée'); }
  else { const c = caravanNear(); if (c) { driving.tow = c; toast('Caravane attelée'); } }
});
bindBtn('bTail', () => {
  if (!driving || !driving.lift) return;
  driving.liftTarget = driving.liftTarget ? 0 : 1;
  toast(driving.liftTarget ? 'Hayon abaissé' : 'Hayon relevé');
});

// HUD telehandler : stabilisateurs + faders bras
(function rbTeleHUD() {
  if (document.getElementById('rbTeleHUD')) return;
  const box = document.createElement('div');
  box.id = 'rbTeleHUD';
  box.style.cssText = 'display:none;position:fixed;left:12px;bottom:120px;z-index:40;background:rgba(0,0,0,.55);padding:10px 12px;border-radius:10px;color:#fff;font:12px/1.3 system-ui;min-width:180px';
  box.innerHTML = [
    '<div style="font-weight:700;margin-bottom:6px">Chariot télescopique</div>',
    '<button id="rbTeleStab" type="button" style="width:100%;margin-bottom:8px;padding:6px;border:0;border-radius:6px;background:#e3a31b;color:#111;font-weight:700;cursor:pointer">Pieds ⬇</button>',
    '<label style="display:block;margin:4px 0">Bras <input id="rbTeleBoom" type="range" min="0" max="100" value="0" style="width:100%"></label>',
    '<label style="display:block;margin:4px 0">Téléscope <input id="rbTeleExt" type="range" min="0" max="100" value="0" style="width:100%"></label>',
    '<label style="display:block;margin:4px 0">Fourches <input id="rbTeleFork" type="range" min="0" max="100" value="50" style="width:100%"></label>'
  ].join('');
  document.body.appendChild(box);
  const sync = () => {
    const v = driving;
    const show = !!(v && v.type === 'telehandler');
    box.style.display = show ? 'block' : 'none';
    if (!show || !v.th) return;
    const b = document.getElementById('rbTeleBoom');
    const e = document.getElementById('rbTeleExt');
    const f = document.getElementById('rbTeleFork');
    const s = document.getElementById('rbTeleStab');
    if (b) b.value = Math.round(v.th.boom * 100);
    if (e) e.value = Math.round(v.th.extend * 100);
    if (f) f.value = Math.round(v.th.forks * 100);
    if (s) s.textContent = v.th.stabilisers > 0.5 ? 'Pieds ⬆' : 'Pieds ⬇';
  };
  document.getElementById('rbTeleStab').onclick = () => {
    if (!driving || driving.type !== 'telehandler') return;
    const on = !(driving.th.stabilisers > 0.5);
    if (typeof rbTelehandlerSet === 'function') rbTelehandlerSet('stabilisers', on);
    else { driving.th.stabilisers = on ? 1 : 0; if (typeof rbApplyTelehandler === 'function') rbApplyTelehandler(driving); }
    toast(on ? 'Stabilisateurs plantés' : 'Stabilisateurs relevés');
    sync();
  };
  const bind = (id, key) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.oninput = () => {
      if (!driving || driving.type !== 'telehandler') return;
      const val = (+el.value) / 100;
      if (typeof rbTelehandlerSet === 'function') rbTelehandlerSet(key, val);
      else { driving.th[key] = val; if (typeof rbApplyTelehandler === 'function') rbApplyTelehandler(driving); }
    };
  };
  bind('rbTeleBoom', 'boom');
  bind('rbTeleExt', 'extend');
  bind('rbTeleFork', 'forks');
  window.__rbTeleHUDSync = sync;
})();

function updateVehicles(dt, mx, my, brake) {
  for (const v of vehicles) {
    if (v === driving) driveStep(v, dt, mx, my, brake); else v.speed = 0;
    if (v.lift) rbDoorStep(v, dt);
    const t = v.type === 'caravan' && vehicles.find(o => o.tow === v);
    if (t) { const q = hitchPoint(t); v.h = Math.atan2(q.x - v.pos.x, q.z - v.pos.z); v.pos.x = q.x - Math.sin(v.h) * 3; v.pos.z = q.z - Math.cos(v.h) * 3; }

    if (v.type === 'helicopter' || v.type === 'bomber') {
      const hover = v.type === 'bomber' ? 3.2 : 1.25;
      const floor = groundY(v.pos.x, v.pos.z) + hover;
      if (v.y === undefined) v.y = floor;
      if (v !== driving) {
        v.vertical = Math.max(-1.25, Math.min(0, v.vertical || 0) - 1.2 * dt);
        v.y = Math.max(floor, v.y + v.vertical * dt);
        if (v.y <= floor) v.vertical = 0;
        v.pitch = (v.pitch || 0) * Math.max(0, 1 - 2 * dt);
        v.roll = (v.roll || 0) * Math.max(0, 1 - 2 * dt);
      }
      v.g.position.set(v.pos.x, v.y, v.pos.z);
      v.g.rotation.order = 'YXZ';
      const curPitch = v.g.rotation.x || 0;
      const curRoll = v.g.rotation.z || 0;
      v.g.rotation.set(
        curPitch + ((v.pitch || 0) - curPitch) * Math.min(1, 5 * dt),
        v.h,
        curRoll + ((v.roll || 0) - curRoll) * Math.min(1, 5 * dt)
      );
      if (v.mainRotor && v === driving) v.mainRotor.rotation.y += dt * (28 + Math.abs(v.speed) * .15);
      if (v.tailRotor && v === driving) v.tailRotor.rotation.x += dt * 38;
      // portes soute bomber (ouvrir en vol)
      if (v.type === 'bomber' && v === driving) {
        const want = Math.abs(v.speed) > 8 || v.y > floor + 8 ? 1 : 0;
        v.bayOpen = (v.bayOpen || 0) + (want - (v.bayOpen || 0)) * Math.min(1, 1.5 * dt);
        const leafL = v.bayL && v.bayL.children[0];
        const leafR = v.bayR && v.bayR.children[0];
        if (leafL) leafL.rotation.z = -v.bayOpen * 115 * Math.PI / 180;
        if (leafR) leafR.rotation.z = v.bayOpen * 115 * Math.PI / 180;
      }
    } else if (['boat','surf','brigantine','sloop','galleon','swimraft'].includes(v.type)) {
      const water = terrainY(v.pos.x,v.pos.z) < WL - .25;
      const sink = v.type === 'surf' ? 0.06 : v.type === 'boat' ? 0.15 : v.type === 'swimraft' ? 0.2 : 0.4;
      v.y = water ? WL - sink + Math.sin(wT * 2) * .05 : groundY(v.pos.x,v.pos.z);
      v.g.position.set(v.pos.x, v.y, v.pos.z);
      v.g.rotation.order = 'YXZ';
      const rock = water && Math.abs(v.speed) > 0.5 ? Math.sin(wT * 1.6) * 0.03 : 0;
      v.g.rotation.set(rock, v.h, rock * 0.6);
      // anim mât / gouvernail
      if (v.rudder) v.rudder.rotation.y = (v.steer || 0) * -0.5;
      if (v.mastMain) v.mastMain.rotation.y = Math.sin(wT * 0.4) * 0.04;
      if (v.mastFore) v.mastFore.rotation.y = Math.sin(wT * 0.35 + 1) * 0.035;
      if (v.type === 'boat') {
        const oars = v.body.userData.rbBoatOars || [];
        const rowing = v === driving ? Math.min(1, Math.abs(v.speed)) : 0;
        const stroke = Math.sin(wT * 5.4) * rowing;
        if (oars[0]) { oars[0].rotation.y = stroke * .22; oars[0].rotation.z = -.08 + Math.cos(wT * 5.4) * rowing * .12; }
        if (oars[1]) { oars[1].rotation.y = -stroke * .22; oars[1].rotation.z = .08 - Math.cos(wT * 5.4) * rowing * .12; }
      }
      if (Math.abs(v.speed) > 1) waterDrop(v.pos.x - Math.sin(v.h) * 2, v.pos.z - Math.cos(v.h) * 2, .05);
    } else {
      const gInfo = sampleVehicleGround(v);
      const blend = v.y === undefined ? 1 : Math.min(1, 18 * dt);
      v.y = v.y === undefined ? gInfo.y : v.y + (gInfo.y - v.y) * blend;
      v.g.position.set(v.pos.x, v.y, v.pos.z);
      v.g.rotation.order = 'YXZ';
      const curPitch = v.g.rotation.x || 0;
      const curRoll = v.g.rotation.z || 0;
      v.g.rotation.set(
        curPitch + (gInfo.pitchAng - curPitch) * blend,
        v.h,
        curRoll + (gInfo.rollAng - curRoll) * blend
      );
    }

    const acc = (v.speed - v.prev) / Math.max(dt, .001); v.prev = v.speed;
    const soup = ['semi', 'bus', 'camping', 'fourgon', 'truck', 'boxtruck'].includes(v.type) ? 1.6 : 1;
    const roll = (v === driving ? v.steer : 0) * Math.min(1, Math.abs(v.speed) / 12) * (['bike', 'velo'].includes(v.type) ? .28 : -.045 * soup);
    const tang = ['boat','surf','brigantine','sloop','galleon','swimraft'].includes(v.type) ? 0 : Math.max(-.06, Math.min(.06, -acc * .004 * soup));
    if (v.type !== 'helicopter' && v.type !== 'bomber') {
      v.body.rotation.z += (roll - v.body.rotation.z) * Math.min(1, 6 * dt);
      v.body.rotation.x += (tang - v.body.rotation.x) * Math.min(1, 6 * dt);
    }
    for (const w of v.wheels) w.rotation.x += v.speed * dt / (v.wr || 0.35);
    if (v.type === 'telehandler' && typeof rbApplyTelehandler === 'function') rbApplyTelehandler(v);
    if (v.polyWheels && v.polyWheels.length) {
      const spin = (v.speed || 0) * dt * 0.9;
      for (const w of v.polyWheels) w.rotation.x += spin;
    }
    if (v.polySteer && v.polySteer.length) {
      const st = (v.steer || 0) * 0.5;
      for (const s of v.polySteer) s.rotation.y = st;
    }
    if ((v.type === 'velo' || v.type === 'bike') && v.pedals && v.pedals.length) {
      const spin = v.speed * dt / (v.wr || 0.34);
      v.pedalPhase = (v.pedalPhase || 0) + spin * 1.15;
      for (const p of v.pedals) p.rotation.x = v.pedalPhase;
      if (v.pedalKeepLevel) for (const ped of v.pedalKeepLevel) ped.rotation.x = -v.pedalPhase;
    }
  }
  if (driving) {
    const v = driving, k = VEH[v.type];
    player.position.set(v.pos.x, v.y + k.seatY - (v.type === 'boat' ? .86 * .85 : v.type === 'surf' ? 0.02 : 0), v.pos.z);
    player.rotation.y = v.h;
    if (k.rider) player.scale.setScalar(v.type === 'boat' ? .85 : v.type === 'surf' ? .8 : (v.type === 'velo' || v.type === 'bike') ? .72 : .65);
    vy = 0; grounded = true;

    const speedRatio = Math.min(1, Math.abs(v.speed) / Math.max(1, k.max));
    const desiredDist = k.cam * (1.0 + speedRatio * 0.22);
    DIST += (desiredDist - DIST) * Math.min(1, 6 * dt);

    // Maintient fermement la caméra dans le sens du véhicule sauf si le joueur regarde manuellement autour
    if (camId === null && camOrbitTimer <= 0) {
      const followRate = Math.abs(v.speed) > 0.25 ? 8.5 : 5.0;
      yaw += angDiff(v.h + Math.PI, yaw) * Math.min(1, followRate * dt);
      pitch += (0.28 - pitch) * Math.min(1, 4.0 * dt);
    }
  } else {
    DIST += (9.5 - DIST) * Math.min(1, 5 * dt);
    collidePlayer();
  }
  updateEnterBtn();
}

// ---------- Hangar ----------
const camBlockers = [], camRay = new THREE.Raycaster(), _cd = new THREE.Vector3();
const hg = new THREE.Group(); hg.position.set(HX, 0, HZ); scene.add(hg);
const S = (lx, lz, w, d, hgt) => solids.push({pos: {x: HX + lx, z: HZ + lz}, h: 0, hx: w / 2, hz: d / 2, height: hgt});
const T = .4, WH = 7, DOOR = 3.8;
function wall(lx, lz, w, d) {
  const m = vbox(hg, w, WH, d, 0xaeb6c0, lx, WH / 2, lz); camBlockers.push(m); S(lx, lz, w, d, 99);
}
const seg = HW / 2 - DOOR;
wall(-(DOOR + seg / 2), HD / 2, seg, T); wall(DOOR + seg / 2, HD / 2, seg, T);
wall(0, -HD / 2, HW, T); wall(-HW / 2, 0, T, HD + T); wall(HW / 2, 0, T, HD + T);
camBlockers.push(vbox(hg, DOOR * 2, 1.8, T, 0xaeb6c0, 0, 6.1, HD / 2));
for (const s of [-1, 1]) vbox(hg, .3, 5.2, .5, 0xf2c230, s * DOOR, 2.6, HD / 2);

const ang = Math.atan2(3, HW / 2), rl = Math.hypot(HW / 2, 3) + .8;
for (const s of [-1, 1]) {
  const r = vbox(hg, rl, .3, HD + 1, 0x7a8089, s * HW / 4, 8.65, 0); r.rotation.z = -s * ang; camBlockers.push(r);
}
const gs = new THREE.Shape(); gs.moveTo(-HW / 2, WH); gs.lineTo(HW / 2, WH); gs.lineTo(0, 10); gs.closePath();
for (const z of [-HD / 2, HD / 2]) {
  const gm = new THREE.Mesh(new THREE.ShapeGeometry(gs), new THREE.MeshLambertMaterial({color: 0xaeb6c0, side: THREE.DoubleSide}));
  gm.position.z = z; hg.add(gm); camBlockers.push(gm);
}
const apron = new THREE.Mesh(new THREE.PlaneGeometry(HW + 4, HD + 10), new THREE.MeshLambertMaterial({color: 0x8d9096}));
apron.rotation.x = -Math.PI / 2; apron.position.set(0, .03, 5); apron.receiveShadow = true; hg.add(apron);

const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 180;
const cg = cv.getContext('2d'); cg.fillStyle = '#1f2a44'; cg.fillRect(0, 0, 1024, 180); cg.textAlign = 'center';
cg.fillStyle = '#ffd36b'; cg.font = 'bold 84px system-ui,sans-serif'; cg.fillText('L’ATELIER', 512, 92);
cg.fillStyle = '#ffffff'; cg.font = '34px system-ui,sans-serif'; cg.fillText('Garage · Bricolage · Menuiserie · Électronique', 512, 148);
const sign = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.4), new THREE.MeshBasicMaterial({map: new THREE.CanvasTexture(cv)}));
sign.position.set(0, 6.1, HD / 2 + .25); hg.add(sign);

for (const x of [-10, -3.3, 3.3, 10]) vbox(hg, .3, .3, HD, 0x3a4250, x, 6.9, 0);
const lampGeo = new THREE.BoxGeometry(2.2, .1, .4), lampMat = new THREE.MeshBasicMaterial({color: 0xfff6d8});
for (const x of [-9, 0, 9]) for (const z of [-5, 5]) { const l = new THREE.Mesh(lampGeo, lampMat); l.position.set(x, 6.6, z); hg.add(l); }
for (const x of [-8, 8]) { const pl = new THREE.PointLight(0xfff1d6, .7, 32); pl.position.set(x, 6, 0); hg.add(pl); }

for (const z of [-3, 3]) { vbox(hg, .4, 3.8, .4, 0xf2c230, -12.8, 1.9, z); S(-12.8, z, .4, .4, 4); }
vbox(hg, .4, .3, 6.4, 0xf2c230, -12.8, 3.7, 0);
for (const x of [-11.4, -9.6]) vbox(hg, .3, .12, 5.4, 0x555d68, x, .1, 0);
vbox(hg, .7, 1.1, 1.4, 0xc0392b, -14.4, .55, -7); S(-14.4, -7, .7, 1.4, 1.2);
for (const y of [.35, .6, .85]) vbox(hg, .04, .12, 1.2, 0x222222, -14.04, y, -7);
for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .26, 16), mat(0x1c1c1c)); t.position.set(-13.5, .13 + i * .26, 8); hg.add(t); }
S(-13.5, 8, .8, .8, 1.1);
for (const [x, z, c] of [[-13.8, 5.2, 0x2c6fb0], [-13, 6.1, 0xc0392b]]) {
  const b = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .9, 16), mat(c)); b.position.set(x, .45, z); hg.add(b); S(x, z, .6, .6, .95);
}
vbox(hg, 3.6, .95, .9, 0x7a5b3a, -6, .48, -10.2); S(-6, -10.2, 3.6, .9, 1);
vbox(hg, 3.6, 1.6, .06, 0xc9a46b, -6, 2.2, -10.75);
[[-7.4, 0xe0483e], [-6.7, 0x3a7bd5], [-6, 0x2e9e5b], [-5.3, 0xf2c230], [-4.6, 0x888c94]].forEach(([x, c]) => vbox(hg, .12, .4, .06, c, x, 2.2, -10.68));
vbox(hg, 1.4, 2.2, .6, 0x4a6fa5, -2.6, 1.1, -10.4); S(-2.6, -10.4, 1.4, .6, 2.3);
vbox(hg, 4.2, .95, 1.6, 0xc79a62, 2.5, .48, -7.5); S(2.5, -7.5, 4.2, 1.6, 1);
vbox(hg, 1.8, .9, 1.1, 0x6b7480, 8, .45, -7.5); S(8, -7.5, 1.8, 1.1, 1);
{ const bl = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, .03, 20), mat(0x2a2a2a)); bl.rotation.z = Math.PI / 2; bl.position.set(8, 1.02, -7.5); hg.add(bl); }
for (let i = 0; i < 3; i++) vbox(hg, 2.4, .25, .9, i % 2 ? 0xb98a54 : 0xa87a48, 0, .13 + i * .25, -10.3);
S(0, -10.3, 2.4, .9, .8);
spawnPickup('bois', HX, HZ - 10.3); spawnPickup('bois', HX + 5, HZ - 9.2); spawnPickup('bois', HX + 6.5, HZ - 5);
vbox(hg, .9, .95, 6, 0xdfe3ea, 14.3, .48, -4); S(14.3, -4, .9, 6, 1);
for (const z of [-5.4, -3.2, -1.6]) {
  const sc = new THREE.Mesh(new THREE.BoxGeometry(.06, .5, .8), new THREE.MeshBasicMaterial({color: 0x3fb6ff})); sc.position.set(14.55, 1.4, z); hg.add(sc);
  vbox(hg, .1, .3, .1, 0x333840, 14.6, 1.1, z);
}
vbox(hg, .5, .35, .6, 0x2f7d4f, 14.1, 1.13, -.6);
vbox(hg, .5, 2.3, 3, 0x555d68, 14.5, 1.15, 3.5); S(14.5, 3.5, .5, 3, 2.4);
for (let j = 0; j < 4; j++) vbox(hg, .3, .22, .8, [0xe0483e, 0x3a7bd5, 0xf2c230, 0x2e9e5b][j], 14.15, .6 + j * .5, 3.5);
{ const ch = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, .08, 16), mat(0x222833)); ch.position.set(13, .55, -4); hg.add(ch); }

hg.traverse(o => { if (o.isMesh && !camBlockers.includes(o)) o.castShadow = false; });
hg.updateMatrixWorld(true);

// ---------- Hangar désaffecté (nord-ouest, 200×50×30) ----------
{
  const ag = new THREE.Group();
  ag.position.set(AHX, 0, AHZ);
  scene.add(ag);
  const wallCol = 0x7a7870, rust = 0x8a5a3a, roofCol = 0x3a3c40, frame = 0x555555;
  const WT = 1.2;
  const AS = (lx, lz, w, d, hgt) => solids.push({ pos: { x: AHX + lx, z: AHZ + lz }, h: 0, hx: w / 2, hz: d / 2, height: hgt });
  const AWall = (lx, lz, w, d, hgt, col) => {
    const m = vbox(ag, w, hgt, d, col || wallCol, lx, hgt / 2, lz);
    camBlockers.push(m);
    AS(lx, lz, w, d, hgt);
    return m;
  };
  // Murs : grande ouverture au sud (portail)
  const gateW = 32;
  const sideSeg = (AHW - gateW) / 2;
  AWall(-(gateW / 2 + sideSeg / 2), AHD / 2, sideSeg, WT, AHH);
  AWall(gateW / 2 + sideSeg / 2, AHD / 2, sideSeg, WT, AHH);
  // Linteau haut seulement (visuel, sans collision pour laisser passer)
  {
    const lintelH = 5;
    const lintel = vbox(ag, gateW + 2, lintelH, WT, wallCol, 0, AHH - lintelH / 2, AHD / 2);
    camBlockers.push(lintel);
  }
  AWall(0, -AHD / 2, AHW, WT, AHH); // nord
  AWall(-AHW / 2, 0, WT, AHD, AHH); // ouest
  AWall(AHW / 2, 0, WT, AHD, AHH); // est
  // Toiture plate + poutres
  {
    const roof = vbox(ag, AHW + 4, 1.2, AHD + 4, roofCol, 0, AHH + 0.6, 0);
    camBlockers.push(roof);
  }
  for (let i = -4; i <= 4; i++) {
    vbox(ag, 0.8, 1.0, AHD - 2, frame, i * 22, AHH - 0.5, 0);
  }
  // Sol intérieur (dalle)
  {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(AHW - 2, AHD - 2), new THREE.MeshLambertMaterial({ color: 0x5c5852 }));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0.08, 0);
    floor.receiveShadow = true;
    ag.add(floor);
  }
  // Tags / graffitis sur les murs intérieurs
  const makeTag = (text, w, h, bg, fg) => {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 512, 256);
    g.fillStyle = fg;
    g.font = 'bold 72px system-ui,sans-serif';
    g.textAlign = 'center';
    g.fillText(text, 256, 120);
    g.font = '32px system-ui,sans-serif';
    g.fillStyle = '#ffffffaa';
    g.fillText('FREE PARTY', 256, 180);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true }));
    return m;
  };
  const tags = [
    makeTag('RAVE', 18, 9, '#1a1a22', '#ff2d95'),
    makeTag('TEKNO', 16, 8, '#102218', '#39ff88'),
    makeTag('NO COPS', 14, 7, '#221108', '#ffd36b'),
    makeTag('UFO', 12, 6, '#0a1020', '#29c5f6')
  ];
  tags[0].position.set(-40, 12, -AHD / 2 + 0.7); ag.add(tags[0]);
  tags[1].position.set(50, 14, -AHD / 2 + 0.7); ag.add(tags[1]);
  tags[2].position.set(-AHW / 2 + 0.7, 11, 5); tags[2].rotation.y = Math.PI / 2; ag.add(tags[2]);
  tags[3].position.set(AHW / 2 - 0.7, 13, -8); tags[3].rotation.y = -Math.PI / 2; ag.add(tags[3]);
  // Quelques tags au hasard sur le long mur nord
  for (let i = 0; i < 6; i++) {
    const t = makeTag(['ACID', '99%', 'CREW', 'SOUND', 'BASS', 'ILLEGAL'][i], 10 + (i % 3) * 2, 5, '#111', ['#f44', '#4f4', '#48f', '#ff0', '#f8f', '#0ff'][i]);
    t.position.set(-80 + i * 28, 6 + (i % 3) * 4, -AHD / 2 + 0.65);
    ag.add(t);
  }
  // Structure rouillée intérieure / débris
  for (const [x, z] of [[-70, -10], [60, 8], [-20, 12], [30, -15]]) {
    vbox(ag, 4, 3.5, 3, rust, x, 1.75, z);
    AS(x, z, 4, 3, 3.5);
  }
  for (let i = 0; i < 8; i++) {
    const bx = -90 + i * 24, bz = (i % 2 ? 10 : -12);
    vbox(ag, 2.2, 1.4, 1.6, 0x4a5058, bx, 0.7, bz);
    AS(bx, bz, 2.2, 1.6, 1.4);
  }
  // Piliers
  for (let i = -3; i <= 3; i++) for (const z of [-14, 14]) {
    vbox(ag, 1.4, AHH - 2, 1.4, frame, i * 28, (AHH - 2) / 2, z);
    AS(i * 28, z, 1.4, 1.4, AHH - 2);
  }
  // Lumières faibles (ambiance abandonnée)
  for (const x of [-60, 0, 60]) {
    const pl = new THREE.PointLight(0xffc080, 0.35, 55);
    pl.position.set(x, 18, 0);
    ag.add(pl);
  }
  // Panneau extérieur
  {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 200;
    const g = c.getContext('2d');
    g.fillStyle = '#2a2a28'; g.fillRect(0, 0, 1024, 200);
    g.fillStyle = '#c9a24a'; g.font = 'bold 64px system-ui,sans-serif'; g.textAlign = 'center';
    g.fillText('HANGAR DÉSAFFECTÉ', 512, 90);
    g.fillStyle = '#aaaaaa'; g.font = '36px system-ui,sans-serif';
    g.fillText('Entrée sud · 200 × 50 × 30 m', 512, 150);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(24, 4.5), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c) }));
    panel.position.set(0, 16, AHD / 2 + 1.2);
    ag.add(panel);
  }
  // Clôture complète corrigée : muret + grillage (boîtes stables) + collisions + gros portail ouvert
  {
    const concrete = 0x9a968e;
    const meshCol = 0x7a828c;
    const postCol = 0x4a4e52;
    const railCol = 0x5a6066;
    const fenceH = 2.1;
    const curbH = 0.5;
    const minX = -AHW / 2 - 14, maxX = AHW / 2 + 14;
    const minZ = -AHD / 2 - 10, maxZ = AHD / 2 + AH_APRON;
    const gateW = 16; // gros portail toujours ouvert
    const matC = new THREE.MeshLambertMaterial({ color: concrete });
    const matM = new THREE.MeshLambertMaterial({ color: meshCol, transparent: true, opacity: 0.72, depthWrite: true });
    const matP = new THREE.MeshLambertMaterial({ color: postCol });
    const matR = new THREE.MeshLambertMaterial({ color: railCol });

    // Segment axe-aligné (plus stable) : alongX true = mur E-O
    const addFenceRun = (x1, z1, x2, z2) => {
      const dx = x2 - x1, dz = z2 - z1;
      const len = Math.hypot(dx, dz);
      if (len < 0.4) return;
      const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
      const alongX = Math.abs(dx) >= Math.abs(dz);
      const thick = 0.18;
      // Muret béton
      const curb = new THREE.Mesh(
        new THREE.BoxGeometry(alongX ? len : 0.5, curbH, alongX ? 0.5 : len),
        matC
      );
      curb.position.set(cx, curbH / 2, cz);
      curb.receiveShadow = true;
      ag.add(curb);
      // Panneau grillage (volume mince, visible des 2 côtés)
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(alongX ? len : thick, fenceH, alongX ? thick : len),
        matM
      );
      panel.position.set(cx, curbH + fenceH / 2, cz);
      ag.add(panel);
      // Grille horizontale / verticale (lignes)
      const nH = 4, nV = Math.max(2, Math.floor(len / 1.2));
      for (let i = 1; i < nH; i++) {
        const y = curbH + (fenceH * i) / nH;
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(alongX ? len : 0.04, 0.04, alongX ? 0.04 : len),
          matR
        );
        bar.position.set(cx, y, cz);
        ag.add(bar);
      }
      for (let i = 1; i < nV; i++) {
        const t = i / nV;
        const px = x1 + dx * t, pz = z1 + dz * t;
        const bar = new THREE.Mesh(
          new THREE.BoxGeometry(alongX ? 0.04 : thick + 0.02, fenceH, alongX ? thick + 0.02 : 0.04),
          matR
        );
        bar.position.set(px, curbH + fenceH / 2, pz);
        ag.add(bar);
      }
      // Rail haut
      const rail = new THREE.Mesh(
        new THREE.BoxGeometry(alongX ? len : 0.1, 0.1, alongX ? 0.1 : len),
        matR
      );
      rail.position.set(cx, curbH + fenceH, cz);
      ag.add(rail);
      // Poteaux
      const nPost = Math.max(1, Math.ceil(len / 5));
      for (let i = 0; i <= nPost; i++) {
        const t = i / nPost;
        const px = x1 + dx * t, pz = z1 + dz * t;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, fenceH + curbH, 0.16), matP);
        post.position.set(px, (fenceH + curbH) / 2, pz);
        post.castShadow = true;
        ag.add(post);
      }
      // Collision (AABB fin)
      solids.push({
        pos: { x: AHX + cx, z: AHZ + cz },
        h: 0,
        hx: alongX ? len / 2 : 0.22,
        hz: alongX ? 0.22 : len / 2,
        height: curbH + fenceH
      });
    };

    // Nord, ouest
    addFenceRun(minX, minZ, maxX, minZ);
    addFenceRun(minX, minZ, minX, maxZ);
    // Est : ouverture portail camion vers la ville
    const cityGateW = 14;
    const cityGateZ = (minZ + maxZ) * 0.4;
    addFenceRun(maxX, minZ, maxX, cityGateZ - cityGateW / 2);
    addFenceRun(maxX, cityGateZ + cityGateW / 2, maxX, maxZ);
    // Sud avec ouverture portail mer
    addFenceRun(minX, maxZ, -gateW / 2, maxZ);
    addFenceRun(gateW / 2, maxZ, maxX, maxZ);

    // Helper portail ouvert (mer ou ville)
    const makeOpenGate = (gx0, gz0, alongX, width) => {
      const pillarH = fenceH + curbH + 1.4;
      const half = width / 2;
      for (const s of [-1, 1]) {
        const px = alongX ? gx0 + s * half : gx0;
        const pz = alongX ? gz0 : gz0 + s * half;
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.6, pillarH, 0.6), matP);
        pillar.position.set(px, pillarH / 2, pz);
        pillar.castShadow = true;
        ag.add(pillar);
        solids.push({ pos: { x: AHX + px, z: AHZ + pz }, h: 0, hx: 0.32, hz: 0.32, height: pillarH });
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.35, 1.2), matC);
        base.position.set(px, 0.18, pz);
        ag.add(base);
      }
      // Lintel
      const lintel = new THREE.Mesh(
        new THREE.BoxGeometry(alongX ? width + 1 : 0.3, 0.28, alongX ? 0.3 : width + 1),
        matR
      );
      lintel.position.set(gx0, pillarH - 0.2, gz0);
      ag.add(lintel);
      // Vantaux ouverts (sans collision)
      for (const s of [-1, 1]) {
        if (alongX) {
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(0.12, fenceH, width * 0.4), matM);
          leaf.position.set(gx0 + s * (half + 0.4), curbH + fenceH / 2, gz0 + width * 0.2);
          ag.add(leaf);
        } else {
          const leaf = new THREE.Mesh(new THREE.BoxGeometry(width * 0.4, fenceH, 0.12), matM);
          leaf.position.set(gx0 + width * 0.2, curbH + fenceH / 2, gz0 + s * (half + 0.4));
          ag.add(leaf);
        }
      }
      // Seuil
      const sill = new THREE.Mesh(
        new THREE.BoxGeometry(alongX ? width + 2 : 2.4, 0.22, alongX ? 2.4 : width + 2),
        matC
      );
      sill.position.set(gx0, 0.11, gz0);
      sill.receiveShadow = true;
      ag.add(sill);
    };

    // Portail mer (sud)
    makeOpenGate(0, maxZ, true, gateW);
    // Portail camion vers la ville (est)
    makeOpenGate(maxX, cityGateZ, false, cityGateW);

    // Cailloux entre le grillage (sud) et la mer
    {
      let sd = 90127;
      const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
      const cols = [0x8a8580, 0x6e6a64, 0xa09a90, 0x5c5852, 0x9a9488];
      for (let i = 0; i < 90; i++) {
        const lx = minX + rnd() * (maxX - minX);
        const lz = maxZ + 1.5 + rnd() * 14;
        const s = 0.35 + rnd() * 1.1;
        const c = cols[(rnd() * cols.length) | 0];
        // positions monde
        boulder(AHX + lx, AHZ + lz, s, c);
      }
      // Quelques plus gros blocs
      for (let i = 0; i < 12; i++) {
        const lx = minX + 8 + rnd() * (maxX - minX - 16);
        const lz = maxZ + 3 + rnd() * 10;
        boulder(AHX + lx, AHZ + lz, 1.4 + rnd() * 1.6, cols[(rnd() * cols.length) | 0]);
      }
    }
  }
  ag.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
}
boxes.push(...vehicles, ...solids);

// ---------- Grotte ----------
{
  const R = 28;
  const g = new THREE.SphereGeometry(R, 36, 18, 0, Math.PI*2, 0, Math.PI/2).toNonIndexed(), p = g.attributes.position;
  const garde = [];
  for (let i = 0; i < p.count; i += 3) {
    const tri = [0, 1, 2].map(k => {
      const x = p.getX(i+k), y = p.getY(i+k), z = p.getZ(i+k);
      const n = 1 + .09*Math.sin(x*.41 + y*.63)*Math.cos(z*.47 - y*.29) + .05*Math.sin((x - z)*.9);
      return [x*n, y*n*.72, z*n];
    });
    const mx = (tri[0][0]+tri[1][0]+tri[2][0])/3, my = (tri[0][1]+tri[1][1]+tri[2][1])/3, mz = (tri[0][2]+tri[1][2]+tri[2][2])/3;
    if (!(mx > 0 && Math.abs(mz) < 7 && my < 9)) garde.push(...tri.flat());
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(garde, 3)); geo.computeVertexNormals();
  const dome = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({color:0x6b6468, side:THREE.DoubleSide}));
  dome.position.set(CX, -.3, CZ); scene.add(dome); camBlockers.push(dome);
  for (let a = 0; a < 360; a += 4) {
    const t = a*Math.PI/180, x = Math.cos(t)*(R - .5), z = Math.sin(t)*(R - .5);
    if (!(x > 0 && Math.abs(z) < 7)) obstacles.push({x: CX + x, z: CZ + z, r: 1.6, h: 99});
  }
  const pose = (geom, mat, x, y, z, sy = 1) => { const m = new THREE.Mesh(geom, mat); m.position.set(CX + x, y, CZ + z); m.scale.y = sy; scene.add(m); return m; };
  const roc = M(0x7a7378), rocGeo = new THREE.IcosahedronGeometry(2.6, 0), pic = new THREE.ConeGeometry(.9, 3.5, 10);
  for (const z of [-8, 8]) for (const y of [1, 4.5]) pose(rocGeo, roc, R - 1, y, z);
  for (const z of [-5, 0, 5]) pose(rocGeo, roc, R - 2.5, 10, z);
  const lueurs = [0x35e0d0, 0xff2d95, 0x39ff88].map(c => new THREE.MeshBasicMaterial({color:c}));
  const gemme = new THREE.ConeGeometry(.4, 2, 10);
  for (let i = 0; i < 36; i++) {
    const t = .5 + (i % 18) * .3, d = R - 4 - (i % 3)*1.5, x = Math.cos(t)*d, z = Math.sin(t)*d;
    if (i % 2) pose(gemme, lueurs[i % 3], x, .8, z).rotation.z = (i % 5 - 2)*.2;
    else pose(pic, roc, x, 1.5, z);
  }
  for (let i = 0; i < 24; i++) {
    const t = i*2.4, d = 3 + (i % 8)*2.4, hy = R*.72*Math.sqrt(1 - (d/R)**2) - 1.8;
    pose(pic, roc, Math.cos(t)*d, hy, Math.sin(t)*d).rotation.x = Math.PI;
  }
  const lampe = new THREE.PointLight(0xb06cff, 1.1, 45); lampe.position.set(CX - 4, 10, CZ); scene.add(lampe);
}