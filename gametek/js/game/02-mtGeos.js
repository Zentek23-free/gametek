
const mtGeos = [false, true].map(n => [1, 2, 3, 4].map(i => mtGeometry(i*1.7, n)));
const mtMat = new THREE.MeshLambertMaterial({vertexColors: true});
function mountainRing(n, radius, rMin, rMax, hMin, hMax) {
  for (let i = 0; i < n; i++) {
    const a = (i + rnd()*.6) / n * Math.PI * 2, d = radius + (rnd()-.5) * 10;
    const r = rMin + rnd()*(rMax-rMin), h = hMin + rnd()*(hMax-hMin), ry = rnd() * 6;
    if (Math.sin(a)*d > 120 && Math.abs(Math.cos(a)*d) < 280) continue;
    if (Math.hypot(Math.cos(a)*d - SX, Math.sin(a)*d - SZ) < 135) continue;
    const geos = mtGeos[h > 45 ? 1 : 0];
    for (const [dx, k] of [[0, 1], [r*.65, .6]]) {
      const m = new THREE.Mesh(geos[(i + (dx ? 1 : 0)) % 4], mtMat);
      m.scale.set(r*k, h*k, r*k); m.rotation.y = ry;
      m.position.set(Math.cos(a)*d - Math.sin(a)*dx, h*k/2, Math.sin(a)*d + Math.cos(a)*dx);
      scene.add(m);
    }
  }
}
mountainRing(68, MAP + 5, 22, 34, 32, 60);
mountainRing(56, MAP + 32, 30, 46, 55, 95);
for (let i = 0; i < 7; i++) {
  const a = -.62 + i * .17, h = 75 + rnd()*35, m = new THREE.Mesh(mtGeos[1][i % 4], mtMat);
  m.scale.set(40, h, 40); m.position.set(Math.cos(a)*345, h/2, Math.sin(a)*345); scene.add(m);
}
// Montagne de camouflage de l'entrée de la grotte (même style que les autres)
{
  const caveMx = -222, caveMz = -25;
  const h = 48, r = 28;
  const geos = mtGeos[1];
  for (const [dx, k] of [[0, 1], [r*.55, .55]]) {
    const m = new THREE.Mesh(geos[0], mtMat);
    m.scale.set(r*k, h*k, r*k);
    m.rotation.y = 1.2;
    m.position.set(caveMx - 18 + dx * .4, h*k/2 - 2, caveMz + 8 + dx * .3);
    scene.add(m);
  }
}

// ---------- Décors propres à chaque biome ----------
let plugged = false, djUpdate = () => {};
{
  const mats = {}, geos = {};
  const mat = c => mats[c] || (mats[c] = M(c));
  const geo = (k, f) => geos[k] || (geos[k] = f());
  const part = (g, ge, c, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(ge, mat(c)); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; g.add(m); return m; };
  const box = (g, w, h, d, ...a) => part(g, geo('b'+[w,h,d], () => new THREE.BoxGeometry(w, h, d)), ...a);
  const cyl = (g, a, b, h, ...r) => part(g, geo('c'+[a,b,h], () => new THREE.CylinderGeometry(a, b, h, 14)), ...r);
  const ball = (g, r, ...a) => part(g, geo('s'+r, () => new THREE.IcosahedronGeometry(r, 1)), ...a);
  const E = {
    parasol: g => {
      cyl(g,.05,.05,2.2,0xeeeeee,0,1.1,0);
      cyl(g,.05,1.3,.5,0xe4572e,0,2.3,0);
      // serviettes à plat au sol (XZ), pas debout
      const towel = (cx, cz, w, d, c, ry) => {
        const m = box(g, w, 0.03, d, c, cx, 0.02, cz);
        m.rotation.y = ry || 0;
        return m;
      };
      towel(1.15, 0.15, 0.95, 1.7, 0x2e86c1, 0.25);
      towel(1.05, -0.85, 0.85, 1.5, 0xe74c3c, -0.35);
      // bandes
      box(g, 0.95, 0.032, 0.12, 0xffffff, 1.15, 0.025, 0.55).rotation.y = 0.25;
      box(g, 0.95, 0.032, 0.12, 0xffffff, 1.15, 0.025, -0.25).rotation.y = 0.25;
      return .2;
    },
    bois: g => { cyl(g,.18,.26,2.6,0xa89070,0,.2,0,0,1.5); cyl(g,.08,.12,1,0xa89070,.4,.45,.3,.8,.6); return .7; },
    // planches de surf couchées sur le sable
    surf: g => {
      const board = (x, z, w, l, c, ry) => {
        const m = box(g, w, 0.08, l, c, x, 0.05, z);
        m.rotation.y = ry;
        return m;
      };
      board(0, 0, 0.55, 1.9, 0x1abc9c, 0.4);
      board(0.85, 0.2, 0.55, 1.7, 0xf4d03f, -0.55);
      return .15;
    },
    fougere: g => { for (let i = 0; i < 6; i++) { const l = box(g,1.5,.05,.35,0x3fa34d,0,.7,0,0,.5); l.rotation.y = i*1.05; l.position.set(Math.cos(i*1.05)*.55, .65, -Math.sin(i*1.05)*.55); } return 0; },
    totem: g => { for (let i = 0; i < 3; i++) { box(g,.9-i*.1,.8,.8,0x7f8c6d,0,.4+i*.82,0); box(g,.5,.12,.05,0x39ff88,0,.55+i*.82,.42); } return .6; },
    champilum: g => { for (const [x,z,h] of [[0,0,.8],[.45,.2,.45],[-.3,.4,.3]]) { cyl(g,.06,.09,h,0xf0ead6,x,h/2,z); cyl(g,.05,h*.45,h*.3,0x35e0d0,x,h,z); mat(0x35e0d0).emissive.setHex(0x137a72); } return 0; },
    lampadaire: g => { cyl(g,.06,.08,3.2,0x333840,0,1.6,0); cyl(g,.18,.05,.25,0xcfd6dc,0,3.3,0); box(g,.35,.08,.35,0x222222,0,3.15,0); return .25; },
    banc: g => { box(g,1.4,.08,.4,0x8a6a45,0,.45,0); for (const x of [-.55,.55]) box(g,.08,.45,.08,0x333840,x,.225,0); box(g,1.4,.08,.08,0x8a6a45,0,.7,-.12); return .5; },
    fontaine: g => { cyl(g,.55,.65,.35,0xb8b0a0,0,.18,0); cyl(g,.18,.22,.7,0xc8c0b0,0,.55,0); ball(g,.22,0x7ec8e8,0,1.0,0); return .7; },
    foin: g => { cyl(g,.8,.8,1.2,0xd8b64c,0,.8,0,0,1.57); return .9; },
    epouvantail: g => { cyl(g,.07,.07,2,0x6b4a2f,0,1,0); box(g,1.5,.14,.14,0x6b4a2f,0,1.5,0); box(g,.6,.7,.3,0xa93226,0,1.35,0); ball(g,.26,0xe8c48a,0,2,0); cyl(g,.15,.45,.3,0x5d4020,0,2.28,0); return .3; },
    cloture: g => { for (const x of [-1.2,0,1.2]) box(g,.14,1,.14,0x8a6a45,x,.5,0); for (const y of [.45,.8]) box(g,2.6,.1,.08,0x8a6a45,0,y,0); return .4; },
    souche: g => { cyl(g,.45,.6,.6,0x5d3f24,0,.3,0); cyl(g,.38,.38,.04,0xc8a070,0,.62,0); return .6; },
    rondins: g => { for (const [z,y] of [[-.4,.22],[.05,.22],[.5,.22],[-.18,.6],[.27,.6]]) cyl(g,.22,.22,2,0x7a5230,0,y,z,0,1.57); return 1; },
    amanite: g => { cyl(g,.1,.14,.5,0xf4efe0,0,.25,0); cyl(g,.06,.42,.3,0xd62f1f,0,.6,0); return 0; },
    mancheair: g => { cyl(g,.07,.07,4,0xcfd6dc,0,2,0); cyl(g,.12,.35,1.4,0xff6a00,.75,3.8,0,0,1.57); return .2; },
    transfo: g => { box(g,1.6,1.3,1,0x6d7b72,0,.65,0); for (const x of [-.5,0,.5]) cyl(g,.08,.14,.5,0xb87333,x,1.55,0); box(g,.3,.3,.04,0xf1c40f,0,.8,.52); return .9; },
    bobine: g => { for (const x of [-.5,.5]) cyl(g,.75,.75,.14,0x8a6a45,x,.75,0,0,1.57); cyl(g,.45,.45,.9,0x222222,0,.75,0,0,1.57); return .8; },
    sapinneige: g => { cyl(g,.18,.25,1,0x5d3f24,0,.5,0); for (let k = 0; k < 3; k++) { cyl(g,.05,1.3-k*.3,1.2,0x2b5d46,0,1.4+k*.8,0); cyl(g,.02,.6-k*.13,.5,0xffffff,0,1.85+k*.8,0); } return .6; },
    bonhomme: g => { ball(g,.6,0xffffff,0,.55,0); ball(g,.42,0xffffff,0,1.35,0); ball(g,.28,0xffffff,0,1.95,0); cyl(g,.01,.07,.4,0xff7f11,0,1.95,.4,1.57); cyl(g,.2,.2,.35,0x222222,0,2.3,0); return .6; },
    glace: g => { for (const [x,h] of [[0,1.8],[.5,1.1],[-.45,.8]]) cyl(g,.02,.3,h,0xaee3f5,x,h/2,0,0,-x*.4); return .6; },
    roseaux: g => { for (let i = 0; i < 9; i++) { const x = Math.sin(i*2.4)*.6, z = Math.cos(i*1.7)*.6; cyl(g,.025,.035,1.3,0x6d8f3a,x,.65,z); cyl(g,.07,.07,.3,0x6b4226,x,1.35,z); } return 0; },
    galets: g => { for (const [x,z,r] of [[0,0,.4],[.6,.2,.25],[-.3,.5,.18]]) ball(g,r,0x9aa0a6,x,r*.4,z).scale.y = .6; return 0; },
    palettes: g => { for (let i = 0; i < 5; i++) box(g,1.3,.12,1,i%2?0x8a6a45:0xb08d57,0,.08+i*.16,0); return .8; },
    barils: g => { for (const [x,z,c] of [[0,0,0x1f4e79],[.75,.1,0xa93226],[.35,.7,0x4b5d3a]]) cyl(g,.34,.34,1,c,x,.5,z); return .8; }
  };
  window.RB_BIOME_DECOR_BUILDERS = E;
  const SETS = {beach:['parasol','bois','surf'], jungle:['lampadaire','banc','fontaine'], field:['foin','epouvantail','cloture'],
    forest:['souche','rondins','amanite'], wind:['mancheair','transfo','bobine'], snow:['sapinneige','bonhomme','glace'],
    abhangar:['barils','transfo','bobine']};
  let sd = 4242; const r = () => (sd = (sd*16807) % 2147483647) / 2147483647;
  const put = (name, x, z, angle) => {
    const g = new THREE.Group(), rad = E[name](g); g.rotation.y = angle;
    addDecor(g, x, z, rad ? {x, z, r: rad, h: 2} : null);
  };
  const libre = (x, z) => groundY(x, z) > WL + .15 && pathDist(x, z) > 4 && lineDist(x, z, ROAD) > 5 && cityRoadDist(x, z) > 5.5 && truckRouteDist(x, z) > 6 && Math.hypot(x, z) > 25 && !inHangarZone(x, z) && !inAbHangarZone(x, z)
    && !obstaclesNear(x,z,1.5);
  for (const b of BIOMES) for (const name of SETS[b.id] || []) {
    for (let n = 0, essais = 0, max = b.id === 'snow' ? 28 : (b.id === 'jungle' ? 36 : (b.id === 'field' ? 16 : 14)); n < max && essais < 360; essais++) {
      const a = r()*6.283, d = Math.sqrt(r())*b.r*.88, x = b.cx + Math.cos(a)*d, z = b.cz + Math.sin(a)*d;
      if (libre(x, z) && lineDist(x, z, RIVER) > 9) { put(name, x, z, r()*6.283); n++; }
    }
  }
  for (const name of ['roseaux','galets','bois']) for (let n = 0, essais = 0; n < 14 && essais < 200; essais++) {
    const i = 1 + Math.floor(r()*(RIVER.length-1)), t = r(), [ax,az] = RIVER[i-1], [bx,bz] = RIVER[i];
    const len = Math.hypot(bx-ax, bz-az), off = (r() < .5 ? -1 : 1) * (6 + r()*4);
    const x = ax + (bx-ax)*t - (bz-az)/len*off, z = az + (bz-az)*t + (bx-ax)/len*off;
    if (libre(x, z) && lineDist(x, z, RIVER) > 5.5) { put(name, x, z, r()*6.283); n++; }
  }
  // Hangar : matériel stocké le long des murs
  ['palettes','barils','bobine'].forEach((name, i) => { for (const sx of [-1, 1]) put(name, HX + sx*(HW/2 - 2.5), HZ - 7 + i*6, sx*i); });
  // Platines et DJ de chaque biome
  const decks = [], el = id => document.getElementById(id);
  const audio = new Audio(); audio.loop = true;
  let near = null, stream = null, rbMediaSource = null;
  window.__rbDeckActive = false;
  const nom = {beach:'Plage', jungle:'Ville française', field:'Champ', forest:'Forêt', wind:'Parc éolien', snow:'Neige', river:'Rivière', hangar:'Hangar', cave:'Grotte', abhangar:'Hangar désaffecté'};
  const addDeck = (label, cx, cz) => {
    let x = cx, z = cz;
    for (let i = 0; i < 300 && !(label === nom.hangar || label === nom.abhangar || libre(x, z)); i++) { x = cx + Math.cos(i*2.4)*(3 + i*.1); z = cz + Math.sin(i*2.4)*(3 + i*.1); }
    const g = new THREE.Group(), disques = [];
    box(g,2.2,.1,.9,0x222222,0,1,0); for (const lx of [-1,1]) box(g,.12,1,.7,0x555555,lx,.5,0);
    for (const lx of [-.65,.65]) { const d = new THREE.Group(); d.position.set(lx,1.09,0); cyl(d,.34,.34,.06,0x111111,0,0,0); box(d,.28,.02,.06,0xff2d95,.14,.04,0); g.add(d); disques.push(d); }
    box(g,.45,.1,.6,0xb87333,0,1.1,0);
    const dj = new THREE.Group(); dj.position.z = -.85; g.add(dj);
    for (const lx of [-.18,.18]) box(dj,.25,.85,.28,0x2b2b35,lx,.43,0);
    box(dj,.7,.75,.4,0x7b2cbf,0,1.22,0); ball(dj,.28,0xd9a37c,0,1.88,0); box(dj,.66,.09,.12,0x39ff88,0,2.14,0);
    for (const lx of [-.3,.3]) box(dj,.14,.24,.22,0x39ff88,lx,1.92,0);
    // Le deck ville est monté plus tard sur le camion sono (pas de décor fixe)
    if (label !== nom.jungle) addDecor(g, x, z, {x, z, r:1.3, h:2});
    else scene.add(g);
    decks.push({label, x, z, dj, disques, url:null, titre:'', g, mobile: label === nom.jungle});
  };
  for (const b of BIOMES) if (b.r) addDeck(b.cx > ISLAND.x - 1 && b.cz > 200 ? 'Grande île' : nom[b.id], b.cx, b.cz);
  // Platines du Champ : repositionnées devant les silos à grain, hors de la route
  {
    const fieldB = BIOMES.find(b => b.id === 'field');
    const fd = decks.find(d => d.label === nom.field);
    if (fieldB && fd) {
      const nx = fieldB.cx + 26, nz = fieldB.cz - 14; // silo à (field.cx+26, field.cz-10), platines juste devant
      const oi = obstacles.findIndex(o => Math.hypot((o.x || 0) - fd.x, (o.z || 0) - fd.z) < 0.6);
      if (oi >= 0) obstacles.splice(oi, 1);
      fd.x = nx; fd.z = nz;
      fd.g.position.set(nx, groundY(nx, nz), nz);
      obstacles.push({x: nx, z: nz, r: 1.3, h: 2});
    }
  }
  const [ax, az] = RIVER[3]; addDeck(nom.river, ax + 11, az);
  addDeck(nom.hangar, HX, HZ - 4);
  window.__rbCityDeck = decks.find(d => d.label === nom.jungle) || null;

  const refresh = () => {
    el('djTitre').textContent = plugged ? 'DJ ' + charConfig.pseudo : 'Platines ' + near.label;
    el('djEtat').textContent = plugged === 'mic' ? 'Micro branché, mets un casque'
      : plugged ? 'En lecture : ' + near.titre : 'Qu’est-ce que tu branches ?';
    el('djReplay').style.display = !plugged && near.url ? '' : 'none';
    el('djReplay').textContent = 'Relancer';
    el('djOff').style.display = plugged ? '' : 'none';
  };
  const stop = () => {
    audio.pause(); audio.srcObject = null; window.__rbDeckActive = false;
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null; plugged = false;
    playerRig.applyConfig(charConfig);
    if (window.__rbSoundTruck) window.__rbSoundTruck.boarded = false;
  };
  const boardCityTruck = () => {
    const st = window.__rbSoundTruck;
    if (!st || !near || !near.mobile) return;
    st.boarded = true;
    toast('Tu montes sur le camion sono face aux platines');
  };
  const play = async mode => {
    try {
      if (mode === 'mic') audio.srcObject = stream; else { audio.srcObject = null; audio.src = near.url; }
      await audio.play(); plugged = mode; window.__rbDeckActive = true;
      if (window.extAnalyser && window.extAudioCtx && !rbMediaSource) { try { rbMediaSource = window.extAudioCtx.createMediaElementSource(audio); rbMediaSource.connect(window.extAnalyser); } catch(e) {} }
      playerRig.applyConfig({...charConfig, pseudo: 'DJ ' + charConfig.pseudo});
      boardCityTruck();
    } catch (e) { stop(); toast('Lecture impossible'); }
    refresh();
  };
  el('djBtn').onclick = () => { el('djp').style.display = 'grid'; refresh(); };
  el('djClose').onclick = () => { el('djp').style.display = 'none'; };
  el('djFile').onchange = e => {
    const f = e.target.files[0]; if (!f || !near) return;
    stop(); if (near.url) URL.revokeObjectURL(near.url);
    near.url = URL.createObjectURL(f); near.titre = f.name.replace(/\.[^.]+$/, '');
    e.target.value = ''; e.target.blur(); play('file');
  };
  el('djMic').onclick = async () => {
    stop();
    try { stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true}}); await play('mic'); }
    catch (e) { toast('Micro refusé ou indisponible'); refresh(); }
  };
  el('djReplay').onclick = () => play('file');
  el('djOff').onclick = () => { stop(); refresh(); };
  for (const id of ['djBtn', 'djp']) el(id).addEventListener('pointerdown', e => e.stopPropagation());
  djUpdate = (dt, pos, enVehicule) => {
    el('djZone').style.display = gameStarted ? 'block' : 'none';
    const zone = inHangarZone(pos.x, pos.z) ? 'Hangar' : (inAbHangarZone(pos.x, pos.z) ? 'Hangar désaffecté' : biomeAt(pos.x, pos.z).name);
    const txt = zone + ' : ' + (plugged ? 'DJ ' + charConfig.pseudo : 'aucun DJ');
    if (el('djZone').textContent !== txt) el('djZone').textContent = txt;
    if (!plugged) {
      // Deck mobile du camion : rayon un peu plus large
      near = enVehicule ? null : decks.find(d => Math.hypot(d.x - pos.x, d.z - pos.z) < (d.mobile ? 5.5 : 4)) || null;
      if (!near) el('djp').style.display = 'none';
    }
    // Zone musique pour danse : deck actif le plus proche (rayon large)
    let musicNear = near;
    if (plugged && near) musicNear = near;
    else {
      musicNear = decks.find(d => Math.hypot(d.x - pos.x, d.z - pos.z) < (d.mobile ? 16 : 12)) || null;
    }
    window.__rbNearDeck = plugged && near ? near : (window.__rbDeckActive ? (near || musicNear) : musicNear);
    el('djBtn').style.display = near && el('djp').style.display !== 'grid' ? 'block' : 'none';
    if (plugged && near) { for (const d of near.disques) d.rotation.y += dt * 3.5; near.dj.position.y = Math.abs(Math.sin(performance.now() * .0065)) * .12; }
  };
}

// ---------- Multijoueur : bulles et voix de proximité ----------
let netUpdate = () => {}, netPlayers = () => [];
{
  const el = id => document.getElementById(id);
  const others = new Map(), links = new Set();
  let peer = null, host = false, mic = null, cd = 0, moi = null, maBulle = null;
  const zoneOf = p => inHangarZone(p.x, p.z) ? 'Hangar' : (inAbHangarZone(p.x, p.z) ? 'Hangar désaffecté' : biomeAt(p.x, p.z).name);
  const label = (text, y, bg) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96;
    const x = c.getContext('2d'); x.font = 'bold 34px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    const w = Math.min(504, x.measureText(text).width + 36);
    x.fillStyle = bg; x.fillRect(256 - w/2, 14, w, 68); x.fillStyle = '#fff'; x.fillText(text, 256, 48, 480);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: new THREE.CanvasTexture(c), transparent: true, depthTest: false}));
    sp.scale.set(4.2, .8, 1); sp.position.y = y; return sp;
  };
  const bulle = (cible, text) => {
    if (cible.bulle) cible.g.remove(cible.bulle);
    cible.bulle = label(text, 3.2, '#7b2cbf'); cible.g.add(cible.bulle);
    clearTimeout(cible.t); cible.t = setTimeout(() => cible.g.remove(cible.bulle), 6000);
  };
  const proche = o => !!moi && zoneOf(moi) === zoneOf(o.g.position);
  const send = (m, sauf) => { for (const c of links) if (c !== sauf && c.open) c.send(m); };
  const drop = id => {
    const o = others.get(id); if (!o) return;
    scene.remove(o.g); if (o.out) o.out.close(); if (o.audio) o.audio.srcObject = null; others.delete(id);
  };
  const get = (id, name) => {
    let o = others.get(id);
    if (!o) {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.CylinderGeometry(.3, .4, 1.3, 16), M(0x2e86c1)); body.position.y = .65;
      const head = new THREE.Mesh(new THREE.SphereGeometry(.3, 16, 12), M(0xd9a37c)); head.position.y = 1.6;
      g.add(body, head, label(String(name).slice(0, 18), 2.3, '#0009')); scene.add(g);
      others.set(id, o = {g, name: String(name).slice(0, 18), vu: Date.now()});
    }
    return o;
  };
  const wire = c => {
    links.add(c);
    c.on('data', m => {
      if (host) send(m, c);
      if (m.id === peer.id) return;
      if (m.t === 's') { const o = get(m.id, m.n); o.g.position.set(m.x, m.y, m.z); o.g.rotation.y = m.ry; o.vu = Date.now(); }
      else if (m.t === 'm') { const o = others.get(m.id); if (o && proche(o)) { const t = String(m.text).slice(0, 80); bulle(o, t); note(o.name + ' : ' + t); } }
    });
    c.on('close', () => links.delete(c));
  };
  const listen = () => peer.on('call', call => {
    call.answer();
    call.on('stream', st => {
      const o = others.get(call.peer) || get(call.peer, '…');
      o.audio = o.audio || new Audio(); o.audio.muted = true; o.audio.srcObject = st; o.audio.play().catch(() => {});
    });
  });
  const rbRoom = () => (window.RB_SERVER && window.RB_SERVER.mode === 'public2') ? 'ravebuilder-general-pikidev-2' : 'ravebuilder-general-pikidev';
  let attente = 1;
  const relance = () => {
    if (peer) { const p = peer; peer = null; p.destroy(); }
    links.clear(); [...others.keys()].forEach(drop); attente = 2 + Math.random()*3;
  };
  const RB_PEER_OPTS = { config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }, { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }, { urls: ['turn:openrelay.metered.ca:80', 'turn:openrelay.metered.ca:443', 'turn:openrelay.metered.ca:443?transport=tcp'], username: 'openrelayproject', credential: 'openrelayproject' }].concat(window.RB_ICE_EXTRA || []) } };
  const connect = asHost => {
    host = asHost;
    const p = peer = asHost ? new Peer(rbRoom(), RB_PEER_OPTS) : new Peer(undefined, RB_PEER_OPTS);
    listen(); p.on('connection', wire);
    p.on('open', () => {
      if (host) return toast('Tchat général connecté');
      const c = p.connect(rbRoom()); wire(c);
      c.on('open', () => toast('Tchat général connecté'));
      c.on('close', () => { if (peer === p) relance(); });
    });
    p.on('error', e => {
      if (peer !== p) return;
      if (e.type === 'unavailable-id' && asHost) { peer = null; p.destroy(); connect(false); }
      else relance();
    });
  };
  addEventListener('pointerdown', () => { for (const o of others.values()) if (o.audio && o.audio.paused) o.audio.play().catch(() => {}); });
  const note = text => {
    const d = document.createElement('div'); d.textContent = text; el('netLog').append(d);
    while (el('netLog').children.length > 4) el('netLog').firstChild.remove();
  };
  const say = () => {
    const text = el('netMsg').value.trim().slice(0, 80); if (!text) return;
    if (!peer || peer.id === null || !peer.open) return toast('Connexion en cours…');
    send({t:'m', id: peer.id, text}); el('netMsg').value = ''; el('netMsg').blur();
    if (maBulle) bulle(maBulle, text);
    note(charConfig.pseudo + ' : ' + text);
  };
  el('netSend').onclick = say;
  el('netMsg').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') say(); });
    el('netMic').onclick = async () => {
    if (mic) {
      mic.getTracks().forEach(t => t.stop()); mic = null;
      for (const o of others.values()) if (o.out) { o.out.close(); o.out = o.track = null; }
    } else {
      try { mic = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: true, noiseSuppression: true}}); }
      catch (e) { toast('Micro refusé ou indisponible'); }
    }
    el('netMic').textContent = mic ? '🎤 Couper' : '🎤 Parler';
  };
  el('netBtn').onclick = () => { const s = el('netBox').style; s.display = s.display === 'grid' ? 'none' : 'grid'; };
  for (const id of ['netBtn', 'netBox']) el(id).addEventListener('pointerdown', e => e.stopPropagation());
  netPlayers = () => [...others.values()].map(o => o.g.position);
  netUpdate = (dt, pl) => {
    moi = pl.position;
    if (!maBulle) { maBulle = {g: new THREE.Group()}; scene.add(maBulle.g); }
    maBulle.g.position.copy(moi);
    if (!peer) { if (gameStarted && window.Peer && !(window.RB_SERVER && ['solo','private'].includes(window.RB_SERVER.mode)) && (attente -= dt) <= 0) connect(true); return; }
    if (!peer || peer.id === null || !peer.open || (cd -= dt) > 0) return;
    cd = .12;
    send({t:'s', id: peer.id, n: charConfig.pseudo, x: moi.x, y: moi.y, z: moi.z, ry: pl.rotation.y});
    for (const [id, o] of others) {
      if (Date.now() - o.vu > 8000) { drop(id); continue; }
      const ok = proche(o);
      if (o.audio) { o.audio.muted = !ok; o.audio.volume = ok ? 1 : 0; }
      if (mic && !o.out) { const st = mic.clone(); o.track = st.getAudioTracks()[0]; o.track.enabled = ok; o.out = peer.call(id, st); }
      if (o.track) o.track.enabled = ok;
    }
  };
}

// ---------- Forêt dense ----------
{
  const f = BIOMES.find(b => b.id === 'forest'), N = 800;
  const couche = (geo, c, y) => { geo.translate(0, y, 0); const m = new THREE.InstancedMesh(geo, M(c), N); m.frustumCulled = false; scene.add(m); return m; };
  const parts = [couche(new THREE.CylinderGeometry(.18, .32, 2.2, 12), 0x5d3f24, 1.1), couche(new THREE.ConeGeometry(1.6, 2.2, 11), 0x1f5e2a, 2.8),
    couche(new THREE.ConeGeometry(1.15, 2, 11), 0x2e7d32, 4), couche(new THREE.ConeGeometry(.7, 1.6, 11), 0x3c9440, 5.1)];
  let sd = 991; const r = () => (sd = (sd*16807) % 2147483647) / 2147483647;
  const o = new THREE.Object3D(), pris = [];
  let n = 0;
  for (let e = 0; e < 8000 && n < N; e++) {
    const a = r()*6.283, d = Math.sqrt(r())*f.r, x = f.cx + Math.cos(a)*d, z = f.cz + Math.sin(a)*d;
    if (d < 18 || pathDist(x, z) < 5 || lineDist(x, z, ROAD) < 7 || lineDist(x, z, RIVER) < 10 || groundY(x, z) < WL + .2) continue;
    if (pris.some(([px, pz]) => Math.abs(px - x) < 3 && Math.abs(pz - z) < 3) || obstacles.some(q => Math.hypot(q.x - x, q.z - z) < q.r + 1.5)) continue;
    o.position.set(x, groundY(x, z) - .1, z); o.scale.setScalar(1.2 + r()*1.1); o.rotation.y = r()*6.283; o.updateMatrix();
    for (const m of parts) m.setMatrixAt(n, o.matrix);
    pris.push([x, z]); n++;
  }
  for (const m of parts) m.count = n;
  for (const [x, z] of pris) obstacles.push({x, z, r:.6, h:99});
}

// ---------- Mini-carte et grande carte ----------
let mapUpdate = () => {};
{
  const el = id => document.getElementById(id);
  const X0 = -260, Z0 = -200, W = 550, H = 630;
  const mini = el('miniMap'), big = el('bigMap');
  const mapFull = el('mapFull'), godButton = el('buildGod'), godTools = el('godTools');
  let base = null, cd = 0;
  let pressTimer = 0, pressState = null, pressDidTeleport = false;
  const fond = () => {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    for (let i = 0; i < W; i += 3) for (let j = 0; j < H; j += 3) {
      const wx = X0 + i, wz = Z0 + j;
      x.fillStyle = groundY(wx, wz) < WL ? '#3f8fc4' : '#' + biomeAt(wx, wz).col.toString(16).padStart(6, '0');
      x.fillRect(i, j, 3, 3);
    }
    const trait = (L, couleur, l) => { x.strokeStyle = couleur; x.lineWidth = l; x.beginPath(); L.forEach(([a, b]) => x.lineTo(a - X0, b - Z0)); x.stroke(); };
    trait(RIVER, '#3f8fc4', 9); for (const L of PATHS) trait(L, '#9b7648', 4); trait(ROAD, '#555', 6); for (const L of CITY_ROADS) trait(L, '#666', 5); trait(TRUCK_LOOP, '#444', 5);
    x.fillStyle = '#7a3b2e'; x.fillRect(HX - HW/2 - X0, HZ - HD/2 - Z0, HW, HD);
    x.fillStyle = '#5a5650'; x.fillRect(AHX - AHW/2 - X0, AHZ - AHD/2 - Z0, AHW, AHD);
    x.fillStyle = '#686460'; x.fillRect(AHX - AHW/2 - 12 - X0, AHZ + AHD/2 - Z0, AHW + 24, AH_APRON);
    return c;
  };
  const point = (x, a, b, r, couleur) => { x.fillStyle = couleur; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
  const draw = (cv, pl, entier) => {
    const x = cv.getContext('2d'), p = pl.position;
    const k = entier ? cv.width / W : cv.width / 140;
    const ox = entier ? X0 : p.x - 70, oz = entier ? Z0 : p.z - 70;
    x.fillStyle = '#3f8fc4'; x.fillRect(0, 0, cv.width, cv.height);
    x.drawImage(base, (X0 - ox)*k, (Z0 - oz)*k, W*k, H*k);
    const heli = vehicles.find(v => v.type === 'helicopter');
    if (heli) {
      const hx = (heli.pos.x - ox) * k, hz = (heli.pos.z - oz) * k;
      point(x, hx, hz, entier ? 7 : 5, '#35f2ff');
      x.strokeStyle = '#082a38'; x.lineWidth = entier ? 2 : 1;
      x.beginPath(); x.arc(hx, hz, entier ? 10 : 7, 0, Math.PI * 2); x.stroke();
      if (entier) {
        x.font = 'bold 15px sans-serif'; x.textAlign = 'center'; x.lineWidth = 3;
        x.strokeStyle = '#000'; x.fillStyle = '#35f2ff';
        x.strokeText('Hélicoptère', hx, hz - 13); x.fillText('Hélicoptère', hx, hz - 13);
      }
    }
    for (const o of netPlayers()) point(x, (o.x - ox)*k, (o.z - oz)*k, 5, '#39ff88');
    x.save(); x.translate((p.x - ox)*k, (p.z - oz)*k); x.rotate(-pl.rotation.y);
    x.fillStyle = '#ff2d95'; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 11); x.lineTo(7, -7); x.lineTo(-7, -7); x.closePath(); x.fill(); x.stroke(); x.restore();
    if (!entier) return;
    x.font = 'bold 15px sans-serif'; x.textAlign = 'center'; x.lineWidth = 3; x.strokeStyle = '#000'; x.fillStyle = '#fff';
    const nom = (t, a, b) => { x.strokeText(t, (a - ox)*k, (b - oz)*k); x.fillText(t, (a - ox)*k, (b - oz)*k); };
    for (const b of BIOMES) if (b.r) nom(b.name, b.cx, b.cz);
    nom('Hangar', HX, HZ); nom('Hangar désaffecté', AHX, AHZ); nom('Rivière', ...RIVER[3]);
  };
  const teleportAt = (x, z) => {
    if (!window.__rbGodMode) return;
    const target = {x, z};
    clampWorldBounds(target, 1);
    const floor = groundY(target.x, target.z), inWater = terrainY(target.x, target.z) < WL - .25;
    if (driving) {
      driving.pos.x = target.x; driving.pos.z = target.z; driving.speed = 0; driving.md = driving.h;
      if (driving.type === 'helicopter') driving.y = floor + 1.25;
    } else {
      player.position.set(target.x, inWater ? WL + 1.2 : floor + (window.__rbGodFlight ? 6 : 0), target.z);
      vy = 0; grounded = !inWater && !window.__rbGodFlight;
    }
    camInitialized = false;
    if (typeof saveGameState === 'function') saveGameState();
    toast('Téléporté en ' + Math.round(target.x) + ', ' + Math.round(target.z));
  };
  const clearMapPress = () => { if (pressTimer) clearTimeout(pressTimer); pressTimer = 0; };
  const beginMapPress = (canvas, e, isMini) => {
    e.stopPropagation(); e.preventDefault();
    if (e.button !== undefined && e.button !== 0) return;
    clearMapPress();
    pressDidTeleport = false;
    pressState = {canvas, isMini, pointerId:e.pointerId, x:e.clientX, y:e.clientY, moved:false};
    if (window.__rbGodMode) {
      pressTimer = setTimeout(() => {
        if (!pressState || pressState.pointerId !== e.pointerId || pressState.moved) return;
        const rect = canvas.getBoundingClientRect();
        const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
        const x = isMini ? player.position.x - 70 + px * 140 : X0 + px * W;
        const z = isMini ? player.position.z - 70 + py * 140 : Z0 + py * H;
        pressDidTeleport = true;
        teleportAt(x, z);
        mapFull.style.display = 'none';
      }, 700);
    }
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  };
  const moveMapPress = e => {
    if (!pressState || pressState.pointerId !== e.pointerId) return;
    if (Math.hypot(e.clientX - pressState.x, e.clientY - pressState.y) > 12) {
      pressState.moved = true; clearMapPress();
    }
  };
  const endMapPress = (isMini, e) => {
    if (!pressState || pressState.pointerId !== e.pointerId) return;
    const didTeleport = pressDidTeleport;
    clearMapPress(); pressState = null; pressDidTeleport = false;
    if (!isMini && !didTeleport) mapFull.style.display = 'none';
  };
  mini.addEventListener('pointerdown', e => {
    mapFull.style.display = 'flex'; cd = 0;
    beginMapPress(mini, e, true);
  });
  big.addEventListener('pointerdown', e => beginMapPress(big, e, false));
  for (const canvas of [mini, big]) {
    canvas.addEventListener('pointermove', moveMapPress);
    canvas.addEventListener('pointerup', e => endMapPress(canvas === mini, e));
    canvas.addEventListener('pointercancel', e => endMapPress(canvas === mini, e));
  }
  mapFull.addEventListener('pointerdown', e => {
    if (e.target === big) return;
    e.stopPropagation(); mapFull.style.display = 'none';
  });
  mapUpdate = (dt, pl) => {
    mini.style.display = gameStarted ? 'block' : 'none';
    godButton.style.display = gameStarted ? 'grid' : 'none';
    godTools.style.display = gameStarted && window.__rbGodMode ? 'grid' : 'none';
    godTools.classList.toggle('flying', !!window.__rbGodFlight);
    if (!gameStarted || (cd -= dt) > 0) return;
    cd = .1; base = base || fond();
    draw(mini, pl, false);
    if (el('mapFull').style.display === 'flex') draw(big, pl, true);
  };
}

// ---------- MODÈLE DE PERSONNAGE PARAMÉTRABLE (PROCÉDURAL THREE.JS) ----------
const charConfig = {
  pseudo: 'TeknoNomad',
  gender: 'homme',
  height: 1.0,
  build: 1.0,
  headScale: 1.0,
  hairStyle: 'court',
  hairColor: '#2c1e16',
  eyeStyle: 'standard',
  eyeColor: '#3b82f6',
  skinColor: '#ffd2a8',
  outfitColor: '#5d4633'
};
// Sauvegarde versionnée : les anciennes versions sont ignorées proprement.
// Accès sécurisé à localStorage (bloqué en file:// sur certains navigateurs mobiles).
let SAVE_KEY = 'raveBuilderSaveV2' + (window.RB_SAVE_SUFFIX || ':anon');
window.rbSetSaveKey = k => { SAVE_KEY = k; };
const safeStorage = {
  get(key) { try { return window.localStorage ? localStorage.getItem(key) : null; } catch (e) { return null; } },
  set(key, val) { try { if (window.localStorage) localStorage.setItem(key, val); } catch (e) {} },
  available() { try { return !!window.localStorage; } catch (e) { return false; } }
};
let savedGame = null;
try { const raw = safeStorage.get(SAVE_KEY); if (raw) { const data = JSON.parse(raw); if (data && data.version === 2) { savedGame = data; if (data.charConfig) Object.assign(charConfig, data.charConfig); charConfig.height = 1; charConfig.build = 1; charConfig.headScale = 1; charConfig.hairStyle = 'court'; charConfig.eyeStyle = 'standard'; } } } catch (e) { console.warn('Sauvegarde illisible, démarrage neuf.'); }
window.__rbRockPositions = savedGame?.rockPositions || {};
window.__rbDecorPositions = savedGame?.decorPositions || {};
window.__rbVehiclePositions = savedGame?.vehiclePositions || {};
window.__rbNpcPositions = savedGame?.npcPositions || {};
window.__rbSoundTruckPosition = savedGame?.soundTruckPosition || null;
for (const g of decor) applyGodDecorPosition(g, window.__rbDecorPositions[g.userData.rbGodDecorId]);
for (const rock of godMovableRocks) {
  const saved = window.__rbRockPositions[rock.id];
  if (!saved || !Number.isFinite(saved.x) || !Number.isFinite(saved.z)) continue;
  const y = groundY(saved.x, saved.z);
  rock.group.position.set(saved.x, y, saved.z);
  rock.group.rotation.y = Number.isFinite(saved.ry) ? saved.ry : rock.group.rotation.y;
  rock.y = y;
  rock.obstacle.x = saved.x; rock.obstacle.z = saved.z;
}
_obsHashCount = -1;

function createHumanoidCharacter() {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const skinMat = new THREE.MeshPhongMaterial({color: charConfig.skinColor, shininess: 18, specular: 0x333333});
  const outfitMat = new THREE.MeshPhongMaterial({color: charConfig.outfitColor, shininess: 14, specular: 0x222222});
  const pantsMat = new THREE.MeshPhongMaterial({color: 0x2a3548, shininess: 12, specular: 0x111111});
  const bootMat = new THREE.MeshPhongMaterial({color: 0x1a1a1d, shininess: 20, specular: 0x333333});
  const hairMat = new THREE.MeshPhongMaterial({color: charConfig.hairColor, shininess: 10, specular: 0x222222});
  const eyeMat = new THREE.MeshBasicMaterial({color: charConfig.eyeColor});
  const eyeWhiteMat = new THREE.MeshBasicMaterial({color: 0xffffff});
  const brassMat = new THREE.MeshPhongMaterial({color: 0xcfa14a, shininess: 50, specular: 0x666655});
  const scarfMat = new THREE.MeshPhongMaterial({color: 0x8a2f2f, shininess: 8});

  // Corps low-poly détaillé (couches + volumes)
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.2, 0.3), pantsMat);
  pelvis.position.y = 0.94;
  bodyPivot.add(pelvis);
  // Ceinture
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.07, 0.32), bootMat);
  belt.position.y = 1.05;
  bodyPivot.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.06), brassMat);
  buckle.position.set(0, 1.05, 0.18);
  bodyPivot.add(buckle);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.58, 0.3), outfitMat);
  torso.position.y = 1.34;
  bodyPivot.add(torso);
  // Col / ourlet veste
  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.34), outfitMat);
  collar.position.y = 1.64;
  bodyPivot.add(collar);
  const hem = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.1, 0.32), outfitMat);
  hem.position.y = 1.06;
  bodyPivot.add(hem);

  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.18, 0.32), outfitMat);
  shoulders.position.y = 1.6;
  bodyPivot.add(shoulders);
  // Caps d'épaule
  for (const sx of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), outfitMat);
    cap.position.set(sx * 0.38, 1.58, 0);
    cap.scale.set(1, 0.75, 0.9);
    bodyPivot.add(cap);
  }

  const chest = new THREE.Group();
  chest.position.set(0, 1.4, 0.13);
  const bustL = new THREE.Mesh(new THREE.SphereGeometry(0.105, 10, 8), outfitMat);
  bustL.position.set(-0.12, 0, 0); bustL.scale.set(1, 0.85, 0.7);
  const bustR = bustL.clone(); bustR.position.x = 0.12;
  chest.add(bustL, bustR);
  bodyPivot.add(chest);

  const scarf = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.11, 0.38), scarfMat);
  scarf.position.y = 1.7;
  bodyPivot.add(scarf);
  // Pan de foulard
  const scarfTail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.06), scarfMat);
  scarfTail.position.set(0.18, 1.52, 0.12);
  scarfTail.rotation.z = 0.25;
  bodyPivot.add(scarfTail);

  const headGroup = new THREE.Group();
  headGroup.position.y = 1.74;
  bodyPivot.add(headGroup);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 0.13, 12), skinMat);
  neck.position.y = 0.04;
  headGroup.add(neck);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.235, 14, 12), skinMat);
  skull.position.y = 0.27;
  skull.scale.set(0.9, 1.08, 0.94);
  headGroup.add(skull);

  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), skinMat);
    ear.position.set(sx * 0.21, 0.27, -0.01);
    ear.scale.set(0.4, 1.05, 0.65);
    headGroup.add(ear);
  }

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.07, 0.1), skinMat);
  nose.position.set(0, 0.25, 0.21);
  headGroup.add(nose);

  const chin = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.07, 0.11), skinMat);
  chin.position.set(0, 0.12, 0.15);
  headGroup.add(chin);

  // Joues
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), skinMat);
    cheek.position.set(sx * 0.14, 0.2, 0.12);
    cheek.scale.set(0.7, 0.8, 0.6);
    headGroup.add(cheek);
  }

  // Bouche
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, 0.04), new THREE.MeshPhongMaterial({color: 0x8a3a3a, shininess: 20}));
  mouth.position.set(0, 0.16, 0.2);
  headGroup.add(mouth);

  const eyesGroup = new THREE.Group();
  eyesGroup.position.set(0, 0.29, 0.18);
  headGroup.add(eyesGroup);

  const eyeL = new THREE.Group(); eyeL.position.x = -0.08;
  const eyeR = new THREE.Group(); eyeR.position.x = 0.08;
  for (const eg of [eyeL, eyeR]) {
    const white = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), eyeWhiteMat);
    white.scale.set(1, 0.85, 0.4);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), eyeMat);
    iris.position.z = 0.015;
    iris.scale.set(1, 1, 0.4);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({color: 0x111111}));
    pupil.position.z = 0.022;
    eg.add(white, iris, pupil);
  }
  eyesGroup.add(eyeL, eyeR);

  for (const sx of [-1, 1]) {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.022, 0.03), hairMat);
    brow.position.set(sx * 0.085, 0.35, 0.19);
    brow.rotation.z = sx * -0.15;
    headGroup.add(brow);
  }

  const goggles = new THREE.Group();
  goggles.position.set(0, 0.37, 0.13);
  const strap = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.055, 14), bootMat);
  const lensL = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.06, 12), brassMat);
  lensL.rotation.x = Math.PI / 2; lensL.position.set(-0.085, 0, 0.1);
  const lensR = lensL.clone(); lensR.position.x = 0.085;
  // Verres teintés
  const glassMat = new THREE.MeshPhongMaterial({color: 0x224466, transparent: true, opacity: 0.55, shininess: 80});
  for (const lx of [-0.085, 0.085]) {
    const glass = new THREE.Mesh(new THREE.CircleGeometry(0.055, 12), glassMat);
    glass.position.set(lx, 0, 0.13);
    goggles.add(glass);
  }
  goggles.add(strap, lensL, lensR);
  headGroup.add(goggles);

  const hairContainer = new THREE.Group();
  hairContainer.position.y = 0.26;
  headGroup.add(hairContainer);

  function rebuildHair(style) {
    while (hairContainer.children.length) hairContainer.remove(hairContainer.children[0]);
    if (style === 'chauve') return;
    if (style === 'court') {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat);
      cap.rotation.x = -0.15;
      hairContainer.add(cap);
    } else if (style === 'mohawk') {
      for (let i = 0; i < 7; i++) {
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 8), hairMat);
        const a = -0.55 + i * 0.22;
        spike.position.set(0, Math.cos(a) * 0.28, Math.sin(a) * 0.28);
        spike.rotation.x = a;
        hairContainer.add(spike);
      }
    } else if (style === 'long') {
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.255, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.55, 0.2), hairMat);
      back.position.set(0, -0.2, -0.15);
      const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.48, 0.2), hairMat);
      sideL.position.set(-0.21, -0.16, -0.02);
      const sideR = sideL.clone(); sideR.position.x = 0.21;
      hairContainer.add(top, back, sideL, sideR);
    } else if (style === 'dreads') {
      const top = new THREE.Mesh(new THREE.SphereGeometry(0.25, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.52), hairMat);
      hairContainer.add(top);
      for (let i = 0; i < 12; i++) {
        const ang = (i / 11) * Math.PI * 1.35 + Math.PI * 0.82;
        const dread = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.5, 8), hairMat);
        dread.position.set(Math.cos(ang) * 0.22, -0.16, Math.sin(ang) * 0.22);
        dread.rotation.z = Math.cos(ang) * 0.15;
        dread.rotation.x = Math.sin(ang) * 0.15;
        hairContainer.add(dread);
      }
    }
  }

  // Membres low-poly détaillés (articulations + volumes)
  function makeLeg(x, y) {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.36, 0.2), pantsMat);
    thigh.position.y = -0.18;
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), pantsMat);
    knee.position.y = -0.38;
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.32, 0.17), pantsMat);
    shin.position.y = -0.55;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.14, 0.3), bootMat);
    boot.position.set(0, -0.76, 0.05);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.04, 0.32), bootMat);
    sole.position.set(0, -0.84, 0.05);
    pivot.add(thigh, knee, shin, boot, sole);
    return pivot;
  }
  function makeArm(x, y) {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.32, 0.15), outfitMat);
    upper.position.y = -0.16;
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), skinMat);
    elbow.position.y = -0.34;
    const lower = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.28, 0.13), skinMat);
    lower.position.y = -0.5;
    // Main + doigts simplifiés
    const hand = new THREE.Group();
    hand.position.y = -0.68;
    const palm = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.13), skinMat);
    hand.add(palm);
    for (let f = -1; f <= 1; f++) {
      const finger = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.08, 0.03), skinMat);
      finger.position.set(f * 0.035, -0.07, 0.04);
      hand.add(finger);
    }
    pivot.add(upper, elbow, lower, hand);
    return pivot;
  }
  const legL = makeLeg(-0.15, 0.86);
  const legR = makeLeg( 0.15, 0.86);
  const armL = makeArm(-0.44, 1.58);
  const armR = makeArm( 0.44, 1.58);
  bodyPivot.add(legL, legR, armL, armR);

  const nameCanvas = document.createElement('canvas');
  nameCanvas.width = 512; nameCanvas.height = 128;
  const nameCtx = nameCanvas.getContext('2d');
  const nameTex = new THREE.CanvasTexture(nameCanvas);
  const nameSprite = new THREE.Sprite(new THREE.SpriteMaterial({map: nameTex, transparent: true, depthTest: false}));
  nameSprite.scale.set(2.4, 0.6, 1);
  nameSprite.position.y = 2.45;
  root.add(nameSprite);

  function updateNameTag(text) {
    const clean = (text || '').trim() || 'Voyageur';
    nameCtx.clearRect(0, 0, 512, 128);
    nameCtx.font = '800 42px system-ui, sans-serif';
    const w = Math.min(480, Math.max(160, nameCtx.measureText(clean).width + 54));
    nameCtx.fillStyle = 'rgba(10, 15, 28, 0.72)';
    nameCtx.beginPath();
    if (nameCtx.roundRect) {
      nameCtx.roundRect((512 - w) / 2, 28, w, 72, 36);
    } else {
      nameCtx.rect((512 - w) / 2, 28, w, 72);
    }
    nameCtx.fill();
    nameCtx.strokeStyle = '#ffd93b';
    nameCtx.lineWidth = 4;
    nameCtx.stroke();
    nameCtx.fillStyle = '#ffffff';
    nameCtx.textAlign = 'center';
    nameCtx.textBaseline = 'middle';
    nameCtx.fillText(clean, 256, 65, 450);
    nameTex.needsUpdate = true;
  }

  function applyConfig(cfg) {
    skinMat.color.set(cfg.skinColor);
    outfitMat.color.set(cfg.outfitColor);
    hairMat.color.set(cfg.hairColor);
    eyeMat.color.set(cfg.eyeColor);

    let shoulderMul = 1.0, hipMul = 1.0;
    if (cfg.gender === 'homme') {
      shoulderMul = 1.12; hipMul = 0.94; chest.visible = false;
    } else if (cfg.gender === 'femme') {
      shoulderMul = 0.88; hipMul = 1.12; chest.visible = true;
    } else {
      shoulderMul = 0.98; hipMul = 1.02; chest.visible = false;
    }

    const b = 1; // même carrure pour tous les personnages
    torso.scale.set(b * shoulderMul, 1, b);
    scarf.scale.set(b * shoulderMul, 1, b);
    pelvis.scale.set(b * hipMul, 1, b);
    shoulders.scale.set(b * shoulderMul, 1, b);
    armL.position.x = -0.44 * b * shoulderMul;
    armR.position.x =  0.44 * b * shoulderMul;
    armL.scale.set(b, 1, b);
    armR.scale.set(b, 1, b);
    legL.position.x = -0.15 * b * hipMul;
    legR.position.x =  0.15 * b * hipMul;
    legL.scale.set(b, 1, b);
    legR.scale.set(b, 1, b);

    headGroup.scale.setScalar(1);
    rebuildHair(cfg.hairStyle);

    if (cfg.eyeStyle === 'grand') {
      eyeL.scale.set(1.35, 1.35, 1); eyeR.scale.set(1.35, 1.35, 1);
      goggles.position.set(0, 0.40, 0.16);
    } else if (cfg.eyeStyle === 'percant') {
      eyeL.scale.set(1.15, 0.65, 1); eyeR.scale.set(1.15, 0.65, 1);
      goggles.position.set(0, 0.40, 0.16);
    } else if (cfg.eyeStyle === 'lunettes') {
      eyeL.scale.set(1, 1, 1); eyeR.scale.set(1, 1, 1);
      goggles.position.set(0, 0.30, 0.19);
    } else {
      eyeL.scale.set(1, 1, 1); eyeR.scale.set(1, 1, 1);
      goggles.position.set(0, 0.40, 0.16);
    }

    // La taille agit sur la racine : les offsets morphologiques restent indépendants.
    root.scale.setScalar(1);
    bodyPivot.scale.set(1, 1, 1);
    nameSprite.position.y = 2.5;
    updateNameTag(cfg.pseudo);
  }

  // Accessoires équipables (chapeau, animal, bijoux…)
  const gearRoot = new THREE.Group();
  bodyPivot.add(gearRoot);
  const gearMeshes = {};

  function clearGear() {
    while (gearRoot.children.length) gearRoot.remove(gearRoot.children[0]);
    for (const k of Object.keys(gearMeshes)) {
      const m = gearMeshes[k];
      if (m && m.parent && m.parent !== gearRoot) m.parent.remove(m);
      delete gearMeshes[k];
    }
  }
  function applyEquipment(eq) {
    clearGear();
    if (!eq) return;
    // Chapeau
    if (eq.chapeau) {
      const hat = new THREE.Group();
      if (eq.chapeau === 'chapeau_feutre') {
        const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 14), new THREE.MeshPhongMaterial({color: 0x2a1a10}));
        brim.position.y = 0.48;
        const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.18, 12), new THREE.MeshPhongMaterial({color: 0x2a1a10}));
        crown.position.y = 0.58;
        hat.add(brim, crown);
      } else {
        const cap = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), new THREE.MeshPhongMaterial({color: 0x334455}));
        cap.position.y = 0.48;
        const peak = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.03, 0.12), new THREE.MeshPhongMaterial({color: 0x223344}));
        peak.position.set(0, 0.42, 0.18);
        hat.add(cap, peak);
      }
      hat.position.y = 1.74;
      gearRoot.add(hat);
      gearMeshes.chapeau = hat;
    }
    // Animal sur l'épaule
    if (eq.animal) {
      const pet = new THREE.Group();
      const col = eq.animal === 'animal_renard' ? 0xd2691e : 0xc4a35a;
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshPhongMaterial({color: col}));
      body.scale.set(1.2, 0.9, 0.8);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshPhongMaterial({color: col}));
      head.position.set(0.1, 0.04, 0.06);
      pet.add(body, head);
      pet.position.set(0.38, 1.62, 0.05);
      gearRoot.add(pet);
      gearMeshes.animal = pet;
    }
    // Collier
    if (eq.collier) {
      const col = eq.collier === 'collier_perles' ? 0xc9a24a : 0xaaaaaa;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 16), new THREE.MeshPhongMaterial({color: col, shininess: 40}));
      ring.rotation.x = Math.PI / 2;
      ring.position.y = 1.66;
      gearRoot.add(ring);
      gearMeshes.collier = ring;
    }
    // Bracelet (poignet gauche)
    if (eq.bracelet) {
      const col = eq.bracelet === 'bracelet_cuir' ? 0x8b4513 : 0x888888;
      const br = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.015, 8, 12), new THREE.MeshPhongMaterial({color: col}));
      br.rotation.x = Math.PI / 2;
      br.position.set(-0.44, 1.1, 0);
      gearRoot.add(br);
      gearMeshes.bracelet = br;
    }
    // Bague (main droite simplifiée)
    if (eq.bague) {
      const col = eq.bague === 'bague_or' ? 0xffd700 : 0xc0c0c0;
      const rg = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 6, 10), new THREE.MeshPhongMaterial({color: col, shininess: 60}));
      rg.position.set(0.44, 0.95, 0.08);
      gearRoot.add(rg);
      gearMeshes.bague = rg;
    }
    // Ceinture visuelle renforcée
    if (eq.ceinture) {
      const col = eq.ceinture === 'ceinture_tissu' ? 0x6a2a8a : 0x5c3a1e;
      const beltMesh = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.08, 0.34), new THREE.MeshPhongMaterial({color: col}));
      beltMesh.position.y = 1.05;
      gearRoot.add(beltMesh);
      gearMeshes.ceinture = beltMesh;
    }
    // Tee-shirt : surcouche du torse (fixe) + manches attachées aux bras animés
    if (eq.teeshirt) {
      const col = eq.teeshirt === 'tee_rave' ? 0x8b3df0 : 0xd94f4f;
      const shirtMat = new THREE.MeshPhongMaterial({color: col, shininess: 10});
      const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.54, 0.36), shirtMat);
      shirt.position.y = 1.38;
      gearRoot.add(shirt);
      gearMeshes.teeshirt = shirt;
      for (const [arm, sx] of [[armL, -1], [armR, 1]]) {
        const sleeve = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.3, 0.18), shirtMat);
        sleeve.position.set(0, -0.08, 0);
        arm.add(sleeve);
        gearMeshes['teeshirt_sleeve' + (sx < 0 ? 'L' : 'R')] = sleeve;
      }
    }
    // Pantalon : bassin (fixe) + jambes attachées aux pivots animés
    if (eq.pantalon) {
      const col = eq.pantalon === 'pantalon_jean' ? 0x3f6bb5 : 0x6b7d4a;
      const pantsOvMat = new THREE.MeshPhongMaterial({color: col, shininess: 8});
      const hips = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.24, 0.34), pantsOvMat);
      hips.position.y = 0.98;
      gearRoot.add(hips);
      for (const [leg, side] of [[legL, 'L'], [legR, 'R']]) {
        const pant = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.7, 0.23), pantsOvMat);
        pant.position.set(0, -0.34, 0);
        leg.add(pant);
        gearMeshes['pantalon_leg' + side] = pant;
      }
    }
    // Chaussures : attachées aux pivots des jambes (suivent la marche)
    if (eq.chaussures) {
      const col = eq.chaussures === 'chaussures_bottes' ? 0x7a4a26 : 0xb9c4d6;
      const shoeMat = new THREE.MeshPhongMaterial({color: col, shininess: 18});
      for (const [leg, side] of [[legL, 'L'], [legR, 'R']]) {
        const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.18, 0.36), shoeMat);
        shoe.position.set(0, -0.78, 0.06);
        leg.add(shoe);
        gearMeshes['chaussures_' + side] = shoe;
      }
    }
    gearRoot.traverse(o => { if (o.isMesh) o.castShadow = true; });
  }

  root.traverse(o => { if (o.isMesh) o.castShadow = true; });
  applyConfig(charConfig);

  return { root, bodyPivot, legL, legR, armL, armR, nameSprite, applyConfig, applyEquipment, outfitMat, pantsMat, bootMat };
}