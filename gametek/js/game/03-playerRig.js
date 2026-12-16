

const playerRig = createHumanoidCharacter();
const player = playerRig.root;
scene.add(player);

// ---------- Aperçu 3D temps réel sur l'écran de personnalisation ----------
const previewBox = document.getElementById('custPreviewBox');
const prevRenderer = new THREE.WebGLRenderer({antialias: true, alpha: true});
prevRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
prevRenderer.outputEncoding = THREE.sRGBEncoding;
previewBox.appendChild(prevRenderer.domElement);

const prevScene = new THREE.Scene();
const prevCam = new THREE.PerspectiveCamera(40, 1, 0.1, 30);
prevCam.position.set(0, 1.35, 3.6);
prevCam.lookAt(0, 1.15, 0);

prevScene.add(new THREE.HemisphereLight(0xdbeafe, 0x334155, 0.9));
const prevDir = new THREE.DirectionalLight(0xfff5e4, 1.1);
prevDir.position.set(2.5, 4, 3);
prevScene.add(prevDir);

const pedestal = new THREE.Mesh(
  new THREE.CylinderGeometry(0.85, 0.95, 0.12, 24),
  new THREE.MeshStandardMaterial({color: 0x1e293b, metalness: 0.6, roughness: 0.3})
);
pedestal.position.y = -0.06;
prevScene.add(pedestal);

const previewRig = createHumanoidCharacter();
previewRig.nameSprite.visible = false;
prevScene.add(previewRig.root);

let prevYaw = 0.35, prevDragging = false, prevLastX = 0;
previewBox.addEventListener('pointerdown', e => { prevDragging = true; prevLastX = e.clientX; });
const invPreviewBox = document.getElementById('invPreview');
if (invPreviewBox) invPreviewBox.addEventListener('pointerdown', e => { prevDragging = true; prevLastX = e.clientX; });
addEventListener('pointermove', e => {
  if (!prevDragging) return;
  prevYaw += (e.clientX - prevLastX) * 0.015;
  prevLastX = e.clientX;
});
addEventListener('pointerup', () => { prevDragging = false; });

function resizePreview() {
  const host = prevRenderer.domElement.parentElement || previewBox;
  const rect = host.getBoundingClientRect();
  if (rect.width > 0 && rect.height > 0) {
    prevRenderer.setSize(rect.width, rect.height);
    const aspect = rect.width / rect.height;
    prevCam.aspect = aspect;
    // Cadrage adaptatif : recule la caméra pour que le personnage entier reste visible
    const dist = Math.max(4.1, 2.1 / aspect);
    prevCam.position.set(0, 1.3, dist);
    prevCam.lookAt(0, 1.02, 0);
    prevCam.updateProjectionMatrix();
  }
}

function syncAllCharacterRigs() {
  previewRig.applyConfig(charConfig);
  playerRig.applyConfig(charConfig);
  applyEquipmentVisuals();
  saveGameState();
}

const PALETTES = {
  palHair:   ['#1b1410', '#2c1e16', '#6b4226', '#c68b38', '#e6c875', '#9e2a2b', '#29c5f6', '#a855f7', '#ec4899', '#e2e8f0'],
  palEyes:   ['#3b82f6', '#10b981', '#78350f', '#1e293b', '#f59e0b', '#a855f7', '#ef4444', '#06b6d4'],
  palSkin:   ['#ffe5d0', '#ffd2a8', '#f1b88a', '#d69566', '#a86b43', '#75472a', '#4a2c18'],
  palOutfit: ['#5d4633', '#1f2937', '#7f1d1d', '#14532d', '#1e3a8a', '#581c87', '#b45309', '#374151', '#0f766e']
};

function setupSwatches(containerId, configKey) {
  const el = document.getElementById(containerId);
  PALETTES[containerId].forEach(hex => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'swatch' + (String(charConfig[configKey] || '').toLowerCase() === hex.toLowerCase() ? ' on' : '');
    btn.style.background = hex;
    btn.onclick = () => {
      charConfig[configKey] = hex;
      el.querySelectorAll('.swatch').forEach(s => s.classList.remove('on'));
      btn.classList.add('on');
      syncAllCharacterRigs();
    };
    el.appendChild(btn);
  });
}
setupSwatches('palEyes', 'eyeColor');
setupSwatches('palSkin', 'skinColor');

function setupSegButtons(containerId, configKey) {
  const el = document.getElementById(containerId);
  el.querySelectorAll('button').forEach(btn => {
    btn.onclick = () => {
      charConfig[configKey] = btn.dataset.val;
      el.querySelectorAll('button').forEach(b => b.classList.remove('on'));
      btn.classList.add('on');
      syncAllCharacterRigs();
    };
  });
}
setupSegButtons('btnGender', 'gender');

document.getElementById('inpPseudo').addEventListener('input', e => {
  charConfig.pseudo = e.target.value;
  syncAllCharacterRigs();
});

let gameStarted = false;
document.getElementById('menuPlay').onclick = () => {
  document.getElementById('menu').style.display = 'none';
  document.getElementById('customScreen').classList.add('open');
  resizePreview();
  syncAllCharacterRigs();
};
document.getElementById('custBack').onclick = () => {
  document.getElementById('customScreen').classList.remove('open');
  document.getElementById('menu').style.display = 'flex';
};
document.getElementById('custStart').onclick = () => {
  const val = document.getElementById('inpPseudo').value.trim();
  charConfig.pseudo = val || 'Voyageur';
  document.getElementById('inpPseudo').value = charConfig.pseudo;
  syncAllCharacterRigs();
  document.getElementById('customScreen').classList.remove('open');
  gameStarted = true;
  setTimeout(() => { try { rbWarmup(); } catch (e) {} }, 60);
  setTimeout(() => window.rbApplyServerChoice && rbApplyServerChoice(), 1500);
  extInitAudio();
  extOnboard();
  saveGameState();
  if (savedGame && savedGame.position && Number.isFinite(savedGame.position.x) && Number.isFinite(savedGame.position.z)) { player.position.set(savedGame.position.x, Math.max(groundY(savedGame.position.x, savedGame.position.z), Number(savedGame.position.y)||0), savedGame.position.z); }
  announceBiome(biomeAt(player.position.x, player.position.z));
};

// ---------- Entrées : sticks tactiles & clavier ----------
const move = {x:0, y:0}, look = {x:0, y:0};
const R = 50;
const drive = {gas:null, rev:null};
const sticks = {
  L: {el: document.getElementById('sL'), v: move, id: null, ox: 0, oy: 0}
};
let camId = null, lastX = 0, lastY = 0;
let camOrbitTimer = 0;
const act = {run:false, crouch:false, jump:false, dance:false, danceStyle:'techno'};
function place(s, x, y) { s.el.style.left = x + 'px'; s.el.style.top = y + 'px'; }
function resetPos() {
  place(sticks.L, 120, innerHeight - 100);
}
resetPos();
function knob(s, dx, dy) { s.el.firstElementChild.style.transform = `translate(${dx}px,${dy}px)`; }
addEventListener('pointerdown', e => {
  if (!gameStarted) return;
  if (typeof handleBuildPointerDown === 'function' && handleBuildPointerDown(e)) return;
  enterLandscape();
  document.getElementById('hint').style.opacity = 0;
  const s = sticks.L;
  if (e.clientX < innerWidth * .4 && s.id === null) {
    s.id = e.pointerId; s.ox = e.clientX; s.oy = e.clientY;
    place(s, s.ox, s.oy); s.el.classList.add('on');
  } else if (camId === null) {
    camId = e.pointerId; lastX = e.clientX; lastY = e.clientY;
    camOrbitTimer = 1.6;
  }
  e.preventDefault();
});
addEventListener('pointermove', e => {
  if (!gameStarted) return;
  if (typeof handleBuildPointerMove === 'function' && handleBuildPointerMove(e)) return;
  if (e.pointerId === camId) {
    const camSensitivity = (typeof extAudioSettings !== 'undefined' && Number.isFinite(extAudioSettings.camera)) ? extAudioSettings.camera : 1;
    yaw -= (e.clientX - lastX) * 0.007 * camSensitivity;
    pitch = Math.max(driving ? 0.12 : -0.1, Math.min(1.25, pitch + (e.clientY - lastY) * 0.005 * camSensitivity));
    lastX = e.clientX; lastY = e.clientY;
    camOrbitTimer = 1.6;
  }
  for (const s of Object.values(sticks)) {
    if (s.id !== e.pointerId) continue;
    let dx = e.clientX - s.ox, dy = e.clientY - s.oy;
    const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R/d; dy *= R/d; }
    s.v.x = dx/R; s.v.y = dy/R; knob(s, dx, dy);
  }
});
function release(e) {
  if (typeof handleBuildPointerUp === 'function' && handleBuildPointerUp(e)) return;
  if (e.pointerId === camId) camId = null;
  for (const s of Object.values(sticks)) {
    if (s.id !== e.pointerId) continue;
    s.id = null; s.v.x = s.v.y = 0; knob(s, 0, 0); s.el.classList.remove('on'); resetPos();
  }
}
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
addEventListener('contextmenu', e => e.preventDefault());

const keys = {};
addEventListener('keydown', e => {
  if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
  keys[String(e.key || '').toLowerCase()] = true;
});
addEventListener('keyup', e => {
  keys[String(e.key || '').toLowerCase()] = false;
});

function syncBtns() {
  document.getElementById('bRun').classList.toggle('on', act.run);
  const crouchBtn = document.getElementById('bCrouch');
  if (crouchBtn) crouchBtn.classList.toggle('on', act.crouch);
  const danceBtn = document.getElementById('bDance');
  if (danceBtn) {
    const avail = !driving && typeof rbInMusicZone === 'function' && player && rbInMusicZone(player.position);
    danceBtn.classList.toggle('available', !!avail);
    danceBtn.classList.toggle('on', act.dance && !!avail);
    danceBtn.textContent = !act.dance ? 'DANSE' : (act.danceStyle === 'disco' ? 'DISCO' : 'TECHNO');
  }
}
function rbCycleDance() {
  if (driving) { if (typeof toast === 'function') toast('Descends pour danser'); return; }
  // cycle : off → techno → disco → off
  if (!act.dance) {
    act.dance = true;
    act.danceStyle = 'techno';
    act.run = false;
  } else if (act.danceStyle === 'techno') {
    act.danceStyle = 'disco';
  } else {
    act.dance = false;
  }
  syncBtns();
  const ok = typeof rbInMusicZone === 'function' && rbInMusicZone(player.position);
  if (typeof toast === 'function') {
    if (!act.dance) toast('Danse arrêtée');
    else if (!ok) toast('Approche un deck / camion sono');
    else toast(act.danceStyle === 'disco' ? 'Danse disco ✨' : 'Danse techno 🕺');
  }
}
const $ = id => document.getElementById(id);
function bindBtn(id, fn) {
  document.getElementById(id).addEventListener('pointerdown', e => {
    e.stopPropagation(); e.preventDefault(); enterLandscape(); fn();
  });
}
bindBtn('bJump', () => { act.jump = true; });
bindBtn('bRun', () => {
  if (driving && driving.type === 'helicopter') act.run = true;
  else { act.run = !act.run; if (act.run) { act.crouch = false; act.dance = false; } }
  syncBtns();
});
if (document.getElementById('bDance')) bindBtn('bDance', rbCycleDance);
addEventListener('keydown', e => {
  if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
  if (String(e.key || '').toLowerCase() === 'c' && !e.repeat) rbCycleDance();
});
$('bRun').addEventListener('pointerup', () => {
  if (driving && driving.type === 'helicopter') { act.run = false; syncBtns(); }
});
$('bRun').addEventListener('pointercancel', () => {
  if (driving && driving.type === 'helicopter') { act.run = false; syncBtns(); }
});
// Bouton BAISSER retiré — crouch désactivé via UI

let fsTried = false;
function enterLandscape() {
  if (fsTried) return; fsTried = true;
  try {
    const p = document.documentElement.requestFullscreen && document.documentElement.requestFullscreen();
    Promise.resolve(p).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {});
  } catch (err) {}
}

// ---------- HUD & Inventaire ----------
const ITEMS = {
  pomme:  {name:'Pomme',      icon:'🍎', color:0xd33a2c, use:'heal',    val:20, desc:'Restaure 20 PV.'},
  champi: {name:'Champignon', icon:'🍄', color:0xe0873a, use:'stamina', val:50, desc:'Restaure 50 d’endurance.'},
  bois:   {name:'Bois',       icon:'🪵', color:0x8b5a2b, desc:'Matériau de base.'},
  pierre: {name:'Pierre',     icon:'🪨', color:0x8a8f98, desc:'Matériau de base.'},
  // Équipement
  chaussures_bottes: {name:'Bottes trek', icon:'👢', color:0x3a2a1a, use:'equip', slot:'chaussures', desc:'Bottes robustes pour les sentiers.'},
  chaussures_baskets: {name:'Baskets', icon:'👟', color:0x445566, use:'equip', slot:'chaussures', desc:'Légères et confortables.'},
  pantalon_jean: {name:'Jean', icon:'👖', color:0x2a4060, use:'equip', slot:'pantalon', desc:'Jean résistant.'},
  pantalon_cargo: {name:'Cargo', icon:'🪖', color:0x4a5a3a, use:'equip', slot:'pantalon', desc:'Pantalon cargo multi-poches.'},
  tee_basique: {name:'Tee-shirt', icon:'👕', color:0xcc4444, use:'equip', slot:'teeshirt', desc:'Tee-shirt simple.'},
  tee_rave: {name:'Tee rave', icon:'👚', color:0x7b2cbf, use:'equip', slot:'teeshirt', desc:'Tee fluorescent free party.'},
  lunettes_soleil: {name:'Lunettes soleil', icon:'🕶️', color:0x222222, use:'equip', slot:'lunettes', desc:'Protection solaire stylée.'},
  lunettes_goggles: {name:'Goggles', icon:'🥽', color:0xcfa14a, use:'equip', slot:'lunettes', desc:'Goggles steampunk.'},
  chapeau_bob: {name:'Bob', icon:'🧢', color:0x334455, use:'equip', slot:'chapeau', desc:'Bob de festival.'},
  chapeau_feutre: {name:'Feutre', icon:'🎩', color:0x2a1a10, use:'equip', slot:'chapeau', desc:'Chapeau de voyageur.'},
  animal_renard: {name:'Renard', icon:'🦊', color:0xd2691e, use:'equip', slot:'animal', desc:'Compagnon renard (épaule).'},
  animal_chat: {name:'Chat', icon:'🐱', color:0xc4a35a, use:'equip', slot:'animal', desc:'Compagnon chat (épaule).'},
  collier_perles: {name:'Collier perles', icon:'📿', color:0xc9a24a, use:'equip', slot:'collier', desc:'Collier de perles.'},
  collier_chaine: {name:'Chaîne', icon:'🔗', color:0xaaaaaa, use:'equip', slot:'collier', desc:'Chaîne métallique.'},
  bracelet_cuir: {name:'Bracelet cuir', icon:'🟠', color:0x8b4513, use:'equip', slot:'bracelet', desc:'Bracelet en cuir.'},
  bracelet_metal: {name:'Bracelet métal', icon:'⚪', color:0x888888, use:'equip', slot:'bracelet', desc:'Bracelet métallique.'},
  bague_or: {name:'Bague or', icon:'💍', color:0xffd700, use:'equip', slot:'bague', desc:'Bague dorée.'},
  bague_argent: {name:'Bague argent', icon:'🔘', color:0xc0c0c0, use:'equip', slot:'bague', desc:'Bague argentée.'},
  ceinture_cuir: {name:'Ceinture cuir', icon:'🟤', color:0x5c3a1e, use:'equip', slot:'ceinture', desc:'Ceinture en cuir.'},
  ceinture_tissu: {name:'Ceinture tissu', icon:'🎀', color:0x6a2a8a, use:'equip', slot:'ceinture', desc:'Ceinture en tissu coloré.'}
};
const EQUIP_DEFS = [
  {id:'chaussures', label:'Chaussures', icon:'👢'},
  {id:'pantalon', label:'Pantalon', icon:'👖'},
  {id:'teeshirt', label:'Tee-shirt', icon:'👕'},
  {id:'lunettes', label:'Lunettes', icon:'🕶️'},
  {id:'chapeau', label:'Chapeau', icon:'🧢'},
  {id:'animal', label:'Animal', icon:'🦊'},
  {id:'collier', label:'Collier', icon:'📿'},
  {id:'bracelet', label:'Bracelet', icon:'🟠'},
  {id:'bague', label:'Bague', icon:'💍'},
  {id:'ceinture', label:'Ceinture', icon:'🟤'}
];
const equipment = Object.fromEntries(EQUIP_DEFS.map(e => [e.id, null]));
const NSLOTS = 24, MAXSTACK = 20;
const slots = new Array(NSLOTS).fill(null);
let sel = 0, invOpen = false, hp = 60, stamina = 100, exhausted = false;
// Kit de départ équipement
['tee_basique','pantalon_jean','chaussures_bottes','ceinture_cuir','lunettes_goggles'].forEach(id => addItemSafe(id));
function addItemSafe(id) {
  const s = slots.find(s => s && s.id === id && s.n < MAXSTACK);
  if (s) { s.n++; return true; }
  const i = slots.indexOf(null);
  if (i < 0) return false;
  slots[i] = {id, n: 1}; return true;
}

function addItem(id) { return addItemSafe(id); }
function removeOne(i) { if (!slots[i]) return; if (--slots[i].n <= 0) slots[i] = null; }
function findItemSlot(id) { return slots.findIndex(s => s && s.id === id); }

let toastT;
function toast(t) {
  const el = $('toast'); el.textContent = t; el.classList.add('show');
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove('show'), 1600);
}
let _h = -1, _s = -1;
function refreshHud() {
  const h = Math.round(hp), s = Math.round(stamina);
  if (h !== _h) { _h = h; $('hpFill').style.width = h + '%'; $('hpTxt').textContent = '❤ ' + h + ' PV'; }
  if (s !== _s) { _s = s; $('stFill').style.width = s + '%'; }
}
function updateStamina(dt, draining, moving) {
  if (draining) stamina = Math.max(0, stamina - 22 * dt);
  else stamina = Math.min(100, stamina + (moving ? 8 : 20) * dt);
  if (stamina <= 0) { exhausted = true; if (act.run) { act.run = false; syncBtns(); } }
  else if (exhausted && stamina >= 25) exhausted = false;
  refreshHud();
}

function renderEquip() {
  const colL = $('eqColL'), colR = $('eqColR');
  if (!colL || !colR) return;
  colL.innerHTML = ''; colR.innerHTML = '';
  const half = Math.ceil(EQUIP_DEFS.length / 2);
  EQUIP_DEFS.forEach((def, i) => {
    const eq = equipment[def.id];
    const it = eq && ITEMS[eq];
    const d = document.createElement('div');
    d.className = 'eqSlot' + (eq ? ' filled' : '');
    d.innerHTML = it ? it.icon : def.icon;
    d.title = eq ? def.label + ' : ' + it.name + ' (toucher pour retirer)' : def.label + ' (vide)';
    d.onclick = () => {
      if (!eq) return;
      if (!addItem(eq)) return toast('Sac plein');
      equipment[def.id] = null;
      applyEquipmentVisuals();
      toast(it.name + ' retiré');
      renderInv();
    };
    (i < half ? colL : colR).appendChild(d);
  });
}
function equipSelected() {
  const s = slots[sel]; if (!s) return;
  const it = ITEMS[s.id];
  if (!it || it.use !== 'equip' || !it.slot) return;
  // Si déjà équipé dans ce slot, renvoyer dans le sac
  if (equipment[it.slot]) {
    if (!addItem(equipment[it.slot])) return toast('Sac plein pour déséquiper');
  }
  equipment[it.slot] = s.id;
  removeOne(sel);
  applyEquipmentVisuals();
  toast(it.name + ' équipé');
  renderInv();
}
const OUTFIT_DEFAULT = charConfig.outfitColor, PANTS_DEFAULT = 0x2a3548, BOOTS_DEFAULT = 0x1a1a1d;
function applyEquipmentVisuals() {
  try {
  const rigs = [playerRig, (typeof previewRig !== 'undefined' ? previewRig : null)].filter(Boolean);
  const tee = equipment.teeshirt && ITEMS[equipment.teeshirt];
  const pant = equipment.pantalon && ITEMS[equipment.pantalon];
  const shoes = equipment.chaussures && ITEMS[equipment.chaussures];
  const outfit = tee ? (tee.id === 'tee_rave' ? '#8b3df0' : tee.id === 'tee_basique' ? '#d94f4f' : OUTFIT_DEFAULT) : OUTFIT_DEFAULT;
  const eyeStyle = equipment.lunettes ? 'lunettes' : charConfig.eyeStyle;
  const pantsCol = pant ? (pant.id === 'pantalon_jean' ? 0x3f6bb5 : pant.id === 'pantalon_cargo' ? 0x6b7d4a : PANTS_DEFAULT) : PANTS_DEFAULT;
  const bootsCol = shoes ? (shoes.id === 'chaussures_bottes' ? 0x7a4a26 : shoes.id === 'chaussures_baskets' ? 0xb9c4d6 : BOOTS_DEFAULT) : BOOTS_DEFAULT;
  for (const rig of rigs) {
    if (!rig) continue;
    if (rig.applyEquipment) rig.applyEquipment(equipment);
    if (rig.applyConfig) rig.applyConfig({ ...charConfig, outfitColor: outfit, eyeStyle });
    if (rig.pantsMat) rig.pantsMat.color.set(pantsCol);
    if (rig.bootMat) rig.bootMat.color.set(bootsCol);
  }
  } catch (e) { /* équipement pas encore initialisé au chargement */ }
}
const INV_CATS = [
  { id: 'all', icon: '🎒', label: 'Tout' },
  { id: 'equip', icon: '👕', label: 'Équipement' },
  { id: 'conso', icon: '🍎', label: 'Consommables' },
  { id: 'other', icon: '📦', label: 'Ressources' }
];
let invCat = 'all', invSearch = '', invSort = 'none', invTab = 'equip';
function invCatOf(it) {
  if (!it) return 'other';
  if (it.use === 'equip') return 'equip';
  if (it.use === 'heal' || it.use === 'stamina') return 'conso';
  return 'other';
}
function renderCatRail() {
  const rail = $('catRail'); if (!rail) return;
  rail.innerHTML = '';
  for (const c of INV_CATS) {
    const b = document.createElement('button');
    b.textContent = c.icon;
    b.title = c.label;
    b.className = invCat === c.id ? 'on' : '';
    b.onclick = () => { invCat = c.id; renderInv(); };
    rail.appendChild(b);
  }
}
function renderInv() {
  renderCatRail();
  const grid = $('grid'); grid.innerHTML = '';
  let idx = slots.map((s, i) => i);
  if (invSearch.trim()) {
    const q = String(invSearch || '').trim().toLowerCase();
    idx = idx.filter(i => slots[i] && ITEMS[slots[i].id] && String(ITEMS[slots[i].id].name || '').toLowerCase().includes(q));
  }
  if (invCat !== 'all') idx = idx.filter(i => slots[i] && invCatOf(ITEMS[slots[i].id]) === invCat);
  if (invSort === 'name') idx.sort((a, b) => (slots[a] && slots[b]) ? ITEMS[slots[a].id].name.localeCompare(ITEMS[slots[b].id].name) : (slots[b] ? -1 : 1));
  else if (invSort === 'qty') idx.sort((a, b) => ((slots[b] ? slots[b].n : 0) - (slots[a] ? slots[a].n : 0)));
  if (!idx.length) {
    const e = document.createElement('div');
    e.style.cssText = 'grid-column:1/-1;opacity:.55;font-size:13px;padding:10px';
    e.textContent = 'Aucun objet' + (invSearch || invCat !== 'all' ? ' ne correspond au filtre.' : ' pour le moment.');
    grid.appendChild(e);
  }
  for (const i of idx) {
    const s = slots[i];
    const d = document.createElement('div');
    d.className = 'slot' + (i === sel ? ' sel' : '');
    if (s && ITEMS[s.id]) d.innerHTML = ITEMS[s.id].icon + (s.n > 1 ? '<em>' + s.n + '</em>' : '');
    d.title = s && ITEMS[s.id] ? ITEMS[s.id].name : '';
    d.onclick = () => { sel = i; renderInv(); };
    grid.appendChild(d);
  }
  const s = slots[sel], it = s && ITEMS[s.id];
  $('dIcon').textContent = s && it ? it.icon : '';
  $('dName').textContent = s && it ? it.name + ' ×' + s.n : 'Emplacement vide';
  $('dDesc').textContent = s && it ? it.desc : 'Sélectionne un objet dans la grille.';
  $('bUse').style.display = s && it && (it.use === 'heal' || it.use === 'stamina') ? '' : 'none';
  const bEq = $('bEquip');
  if (bEq) bEq.style.display = s && it && it.use === 'equip' ? '' : 'none';
  $('bDrop').style.display = s ? '' : 'none';
  const total = slots.reduce((a, x) => a + (x ? x.n : 0), 0);
  $('invCap').textContent = slots.filter(Boolean).length + ' / ' + NSLOTS + ' emplacements';
  $('bagCount').textContent = total; $('bagCount').style.display = total ? '' : 'none';
  $('bagFootTxt').textContent = total + ' objet' + (total > 1 ? 's' : '') + ' · ' + slots.filter(Boolean).length + ' / ' + NSLOTS + ' emplacements';
  renderEquip();
}
$('bUse').onclick = () => {
  const s = slots[sel]; if (!s) return; const it = ITEMS[s.id];
  if (it.use === 'heal') {
    if (hp >= 100) return toast('PV déjà au maximum');
    hp = Math.min(100, hp + it.val);
  } else if (it.use === 'stamina') {
    if (stamina >= 100) return toast('Endurance déjà pleine');
    stamina = Math.min(100, stamina + it.val);
  } else return;
  toast(it.name + ' utilisé(e)'); removeOne(sel); refreshHud(); renderInv();
};
if ($('bEquip')) $('bEquip').onclick = () => equipSelected();
applyEquipmentVisuals();
$('bDrop').onclick = () => { if (slots[sel]) { removeOne(sel); renderInv(); } };
function syncInvPreview() {
  if (typeof previewRig === 'undefined' || !previewRig) return;
  applyEquipmentVisuals();
}
function setInv(v) {
  invOpen = v; $('inv').classList.toggle('open', v);
  const pv = $('invPreview'), cust = document.getElementById('custPreviewBox');
  if (pv && cust) {
    const cv = prevRenderer && prevRenderer.domElement;
    if (v && cv) { pv.appendChild(cv); resizePreview(); syncInvPreview(); }
    else if (!v && cv && cv.parentElement !== cust) { cust.appendChild(cv); resizePreview(); }
  }
  if (v) renderInv();
}
$('invSearch').addEventListener('input', e => { invSearch = e.target.value; renderInv(); });
$('invSort').addEventListener('change', e => { invSort = e.target.value; renderInv(); });
document.querySelectorAll('#inv .tab').forEach(t => t.onclick = () => {
  document.querySelectorAll('#inv .tab').forEach(x => x.classList.toggle('on', x === t));
  invTab = t.dataset.tab;
  $('invBody').classList.toggle('tab-bag', invTab === 'bag');
  if (invTab === 'equip' && typeof resizePreview === 'function') setTimeout(resizePreview, 30);
});
$('bag').addEventListener('click', () => setInv(!invOpen));
$('invClose').addEventListener('click', () => setInv(false));
$('inv').addEventListener('click', e => { if (e.target === $('inv')) setInv(false); });
['bag', 'inv'].forEach(id => $(id).addEventListener('pointerdown', e => e.stopPropagation()));
addEventListener('keydown', e => {
  if (!gameStarted || document.activeElement.tagName === 'INPUT') return;
  if (e.key === 'i' || e.key === 'I') setInv(!invOpen);
  if (e.key === 'Escape') setInv(false);
});

const pickups = [];
const pkGeo = {
  pomme: new THREE.SphereGeometry(.28, 16, 12), champi: new THREE.ConeGeometry(.3, .4, 12),
  bois: new THREE.CylinderGeometry(.14, .14, .7, 14), pierre: new THREE.DodecahedronGeometry(.3)
};
function spawnPickup(id, x, z) {
  const col = ITEMS[id].color;
  const m = new THREE.Mesh(pkGeo[id], new THREE.MeshLambertMaterial({color: col, emissive: col, emissiveIntensity: .35}));
  m.position.set(x, .8, z); m.userData = {id, t: rnd() * 6};
  if (id === 'bois') m.rotation.z = Math.PI / 2;
  scene.add(m); pickups.push(m);
}
const itemIds = Object.keys(ITEMS);
for (let i = 0; i < 48; i++) {
  const a = rnd() * Math.PI * 2, r = i < 8 ? 4 + rnd() * 6 : 10 + Math.sqrt(rnd()) * (LIMIT - 16);
  const px = Math.cos(a) * r, pz = Math.sin(a) * r;
  if (!inHangarZone(px, pz)) spawnPickup(itemIds[i % itemIds.length], px, pz);
}
let pkTime = 0, fullCd = 0;
function updatePickups(dt) {
  pkTime += dt; fullCd -= dt;
  for (let i = pickups.length - 1; i >= 0; i--) {
    const m = pickups[i];
    m.rotation.y += dt * 2; m.position.y = groundY(m.position.x, m.position.z) + .8 + Math.sin(pkTime * 2 + m.userData.t) * .12;
    const dx = m.position.x - player.position.x, dz = m.position.z - player.position.z;
    if (dx * dx + dz * dz < 2 && player.position.y - groundY(m.position.x, m.position.z) < 1.6) {
      if (addItem(m.userData.id)) {
        toast('+1 ' + ITEMS[m.userData.id].name);
        scene.remove(m); m.material.dispose(); pickups.splice(i, 1); renderInv();
      } else if (fullCd <= 0) { toast('Sac à dos plein'); fullCd = 2; }
    }
  }
}
refreshHud(); renderInv();

// ---------- Collisions & Véhicules ----------
const vehicles = [];
let rbVehicleIndex = 0;
const rbBuiltVehicles = [];
const solids = [], boxes = [];
// Ferme dans le biome Champ (après init solids)
{
  const field = BIOMES.find(b => b.id === 'field');
  if (field) buildFarm(field.cx + 8, field.cz - 6);
}
let driving = null;

function pushOBB(p, rad, v) {
  const c = Math.cos(v.h), s = Math.sin(v.h), dx = p.x - v.pos.x, dz = p.z - v.pos.z;
  const lx = dx * c - dz * s, lz = dx * s + dz * c;
  const qx = Math.max(-v.hx, Math.min(v.hx, lx)), qz = Math.max(-v.hz, Math.min(v.hz, lz));
  const nx = lx - qx, nz = lz - qz, d = Math.hypot(nx, nz); let tx, tz;
  if (d >= rad) return false;
  if (d > 1e-5) { tx = qx + nx / d * rad; tz = qz + nz / d * rad; }
  else if (v.hx - Math.abs(lx) < v.hz - Math.abs(lz)) { tx = (lx < 0 ? -1 : 1) * (v.hx + rad); tz = lz; }
  else { tx = lx; tz = (lz < 0 ? -1 : 1) * (v.hz + rad); }
  p.x = v.pos.x + tx * c + tz * s; p.z = v.pos.z - tx * s + tz * c;
  return true;
}

function collidePlayer() {
  const p = player.position, gy = groundY(p.x, p.z), relY = p.y - gy, rad = 0.42 * charConfig.build;
  for (let pass = 0; pass < 2; pass++) {
    for (const o of nearbyObstacleList(p.x,p.z,rad+3)) {
      if (relY > o.h) continue;
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = rad + o.r;
      if (d < m) {
        if (d > 1e-4) {
          p.x = o.x + (dx / d) * m;
          p.z = o.z + (dz / d) * m;
        } else {
          p.x += m;
        }
      }
    }
    for (const v of vehicles) if (relY <= v.height) pushOBB(p, rad, v);
    for (const s of solids) {
      if (s === soundTruck && soundTruck.boarded) continue;
      if (relY <= s.height) pushOBB(p, rad, s);
    }
  }
}

function collideVehicle(v) {
  let hit = false;
  for (let it = 0; it < 2; it++) for (const z of v.cz) {
    const cx = v.pos.x + Math.sin(v.h) * z, cz = v.pos.z + Math.cos(v.h) * z;
    for (const o of nearbyObstacleList(v.pos.x,v.pos.z,Math.max(v.hx,v.hz)+3)) {
      const dx = cx - o.x, dz = cz - o.z, d = Math.hypot(dx, dz), m = v.rad + o.r;
      if (d < m && d > 1e-4) { v.pos.x += dx / d * (m - d); v.pos.z += dz / d * (m - d); hit = true; }
    }
    for (const w of boxes) if (w !== v && w !== v.tow && w.tow !== v) {
      const p = {x: cx, z: cz};
      if (pushOBB(p, v.rad, w)) { v.pos.x += p.x - cx; v.pos.z += p.z - cz; hit = true; }
    }
    for (const o of buildObjects || []) {
      if (o.vehicle === v) continue;
      const op=o.group.position;
      if (op.y + o.type.h < (v.y||0) || op.y > (v.y||0) + v.height) continue;
      const dx=cx-op.x,dz=cz-op.z,d=Math.hypot(dx,dz),min=v.rad+o.type.r;
      if(d<min && d>1e-4){v.pos.x+=dx/d*(min-d);v.pos.z+=dz/d*(min-d);hit=true;}
    }
  }
  const prevX = v.pos.x, prevZ = v.pos.z;
  clampWorldBounds(v.pos, 1);
  if (v.pos.x !== prevX || v.pos.z !== prevZ) hit = true;
  if (hit && Math.abs(v.speed) > 1) v.speed *= 0.82;
}

const VEH = {
  fourgon: {name:'Fourgon blanc', cam:8.8, camH:2.6, max:22, acc:8, drag:4, turn:1.35, len:5.4, wid:2.1, height:2.6},
  pickup:  {name:'Pick-up', cam:8.2, camH:2.3, max:27, acc:11, drag:4.5, turn:1.55, len:5.2, wid:2.0, height:1.9},
  camping: {name:'Camping-car', cam:9.5, camH:2.9, max:15, acc:6, drag:3, turn:1.2, len:6, wid:2.4, height:3.1, eye:2.5},
  caravan: {name:'Caravane', cam:8.5, camH:2.5, max:0, acc:0, drag:5, turn:0, len:4.6, wid:2.3, height:2.7},
  semi:    {name:'Poids lourd aménagé', cam:13.5, camH:3.8, max:12, acc:3.5, drag:3, turn:.8, len:10, wid:2.6, height:4, eye:3.3},
  bus:     {name:'Bus aménagé', cam:12.5, camH:3.4, max:13, acc:4, drag:3, turn:.85, len:9, wid:2.5, height:3.4, eye:2.7},
  helicopter: {name:'Hélicoptère', rider:false, seatY:1.4, cam:15, camH:6, max:24, acc:8, drag:1.8, turn:1.05, len:8.5, wid:5.2, height:4.8},
  bomber: {name:'Bombardier lourd', rider:false, seatY:2.2, cam:22, camH:8, max:32, acc:10, drag:1.4, turn:0.75, len:18, wid:13, height:6.5},
  boat:    {name:'Bateau en bois', rider:true, seatY:.67, cam:8.5, camH:2.2, max:10, acc:6, drag:2.6, turn:1.15, len:5.2, wid:2.4, height:1.7},
  surf:    {name:'Planche de surf', rider:true, seatY:.12, cam:6.5, camH:1.8, max:14, acc:9, drag:3.2, turn:2.0, len:2.0, wid:.55, height:.25},
  brigantine: {name:'Brigantin pirate', rider:false, seatY:2.4, cam:18, camH:6, max:14, acc:5, drag:2.2, turn:0.7, len:16, wid:5, height:8},
  sloop: {name:'Sloop pirate', rider:false, seatY:1.6, cam:12, camH:4.5, max:16, acc:6.5, drag:2.4, turn:0.95, len:10, wid:3.5, height:7},
  galleon: {name:'Galion pirate', rider:false, seatY:2.8, cam:24, camH:8, max:12, acc:4, drag:2.0, turn:0.55, len:22, wid:7, height:12},
  bike:    {name:'Mini-moto cross', rider:true, seatY:.3, cam:5.2, camH:1.5, max:22, acc:15, drag:6, turn:2.6, len:1.3, wid:.55, height:.9},
  car:   {name:'Voiture', rider:false, seatY:0, cam:7.5, camH:2.0, max:30, acc:12, drag:5, turn:1.7, len:4.2, wid:1.8, height:1.5},
  truck: {name:'Camtar aménagé', rider:false, seatY:0, cam:11.0, camH:3.2, max:16, acc:6, drag:4, turn:1.0, len:7.4, wid:2.5, height:3.7},
  boxtruck: {name:'Camion fourgon à hayon', rider:false, seatY:0, cam:11.0, camH:3.2, max:16, acc:6, drag:4, turn:1.0, len:8.02, wid:2.62, height:3.46},
  hatchback: {name:'Citadine compacte', rider:false, seatY:0.4, cam:8, camH:2.2, max:28, acc:11, drag:5, turn:1.8, len:4.0, wid:1.97, height:1.6},
  taxi: {name:'Taxi de ville', rider:false, seatY:0.45, cam:8.2, camH:2.3, max:26, acc:10, drag:5, turn:1.75, len:4.4, wid:1.82, height:1.7},
  telehandler: {name:'Chariot télescopique', rider:false, seatY:1.4, cam:14, camH:5, max:12, acc:5, drag:4.5, turn:0.9, len:6.5, wid:2.7, height:2.7},
  crashtender: {name:'Camion de pompiers d’aéroport', rider:false, seatY:1.6, cam:16, camH:4.5, max:22, acc:7, drag:5.5, turn:0.85, len:10.8, wid:3.1, height:3.7},
  campervan: {name:'Camping-car toit relevable', rider:false, seatY:0.9, cam:10, camH:3.2, max:18, acc:7, drag:4.5, turn:1.2, len:5.2, wid:2.1, height:2.6},
  quadbike: {name:'Quad location', rider:true, seatY:0.85, cam:6.5, camH:2.0, max:24, acc:14, drag:5, turn:2.2, len:2.1, wid:1.15, height:1.2},
  swimraft: {name:'Radeau baignade', rider:true, seatY:0.35, cam:7, camH:2.0, max:8, acc:4, drag:2.5, turn:1.0, len:3.2, wid:2.4, height:0.8}
};

function buildRegisterBoat(o) {
  if (!o || o.type.id !== 'm_boat' || o.vehicle) return;
  const k = VEH.boat, h = o.group.rotation.y, n = Math.max(2, Math.round(k.len / k.wid));
  const v = {
    type:'boat', g:o.group, body:o.group, buildObject:o,
    pos:{x:o.group.position.x,z:o.group.position.z}, h, md:h, speed:0, steer:0, prev:0,
    wheels:[], wr:.3, hx:k.wid/2, hz:k.len/2, height:k.height, rad:k.wid/2,
    cz:Array.from({length:n},(_,i)=>-k.len/2+k.len*i/(n-1))
  };
  o.vehicle=v;
  vehicles.push(v);
}
function buildUnregisterBoat(o) {
  if (!o || !o.vehicle) return;
  const i=vehicles.indexOf(o.vehicle);
  if(i>=0)vehicles.splice(i,1);
  o.vehicle=null;
}
function buildSyncBoat(o) {
  if(!o || !o.vehicle)return;
  o.vehicle.pos.x=o.group.position.x;
  o.vehicle.pos.z=o.group.position.z;
  o.vehicle.h=o.group.rotation.y;
  o.vehicle.md=o.vehicle.h;
}
const mat = c => new THREE.MeshPhongMaterial({color:c, shininess:22, specular:0x444444});
function vbox(g, w, h, d, c, x, y, z) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c));
  m.position.set(x, y, z); m.castShadow = true; g.add(m); return m;
}
function vwheel(v, g, r, w, x, z) {
  const p = new THREE.Group(); p.position.set(x, r, z);
  const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 18), mat(0x1c1c1c)); t.rotation.z = Math.PI / 2; t.castShadow = true;
  const h = new THREE.Mesh(new THREE.CylinderGeometry(r * .5, r * .5, w * 1.06, 14), mat(0xb9bec6)); h.rotation.z = Math.PI / 2;
  p.add(t, h); g.add(p); v.wheels.push(p); v.wr = r;
}
const PAINT = {
  bike:[0xff6a00,0x111111], car:[0xc0392b,0x9fd3f0], truck:[0xe8e0cc,0x4b5d3a], boat:[0x33383f,0x8a6a45],
  camping:[0xf2f0e8,0x2e86c1], fourgon:[0xf7f7f4,0x30343a], pickup:[0x1f5f8b,0x1e2126], caravan:[0xf2f0e8,0x27ae60], semi:[0x7a3b2e,0x1f4e79], bus:[0xf1c40f,0xf4f4f0]
};
function makeVehicle(type, x, z, h) {
  const k = VEH[type], g = new THREE.Group();
  const rbGodId='map_vehicle_'+rbVehicleIndex++;
  const rbGodOriginalPosition={x,z,ry:h};
  const saved=window.__rbVehiclePositions[rbGodId];
  if(saved&&Number.isFinite(saved.x)&&Number.isFinite(saved.z)){x=saved.x;z=saved.z;if(Number.isFinite(saved.ry))h=saved.ry;}
  const n = Math.max(2, Math.round(k.len / k.wid)), rad = k.wid / 2, span = k.len / 2 - rad;
  const v = {type, g, pos: {x, z}, h, speed: 0, wheels: [], wr: .3, hx: k.wid / 2, hz: k.len / 2, height: k.height, rad,
    cz: Array.from({length: n}, (_, i) => -span + 2 * span * i / (n - 1))};
  v.rbGodId=rbGodId;v.rbGodOriginalPosition=rbGodOriginalPosition;
  if(saved&&Number.isFinite(saved.y))v.y=saved.y;
  v.paint = PAINT[type];
  const vitres = (y, w, zs) => { for (const sx of [-w/2 - .03, w/2 + .03]) for (const z of zs) vbox(g, .05, .7, .9, 0x2d3b4a, sx, y, z); };
  const roues = (r, w, sx, zs) => { for (const x of [-sx, sx]) for (const z of zs) vwheel(v, g, r, w, x, z); };
  if (type === 'helicopter') {
    vbox(g, 3.2, 2.1, 5.6, 0xd9e0e6, 0, 2.25, 0);
    vbox(g, 1.8, 1.2, 2.2, 0x263746, 0, 2.75, 2.25);
    vbox(g, 1.5, .22, 5.8, 0x263746, 0, 3.25, -.3);
    vbox(g, .55, .55, 7.2, 0x59636d, 0, 2.15, -4.9);
    vbox(g, .22, 1.2, .22, 0x59636d, 0, 3.05, -8);
    vbox(g, 2.8, .12, .12, 0xd9e0e6, 0, 3.05, -8);
    vbox(g, 2.0, .12, .12, 0xd9e0e6, 0, 3.05, -8).rotation.z = Math.PI / 2;
    vbox(g, .18, .18, 3.5, 0x20252b, -1.45, .65, -.1);
    vbox(g, .18, .18, 3.5, 0x20252b, 1.45, .65, -.1);
    vbox(g, 3.4, .12, .12, 0x20252b, 0, .55, 1);
    vbox(g, 3.4, .12, .12, 0x20252b, 0, .55, -1.2);
    v.mainRotor = new THREE.Group();
    v.mainRotor.position.set(0, 3.85, -.15);
    for (const a of [0, Math.PI/2]) {
      const blade = vbox(v.mainRotor, 9.5, .08, .38, 0x20252b, 0, 0, 0);
      blade.rotation.y = a;
    }
    g.add(v.mainRotor);
    v.tailRotor = new THREE.Group();
    v.tailRotor.position.set(0, 3.05, -8);
    for (const a of [0, Math.PI/2]) {
      const blade = vbox(v.tailRotor, .12, 1.35, .12, 0x20252b, 0, 0, 0);
      blade.rotation.z = a;
    }
    g.add(v.tailRotor);
  } else if (type === 'fourgon') {
    vbox(g, 2.1, 1.9, 3.9, 0xf7f7f4, 0, 1.6, -.65); vbox(g, 2.1, 1.1, 1.4, 0xf7f7f4, 0, 1.2, 1.95);
    vbox(g, 1.9, .75, .9, 0x2d3b4a, 0, 2.1, 1.6); vbox(g, 2.14, .25, 5.3, 0x30343a, 0, .7, 0);
    vbox(g, .04, 1.5, .05, 0x30343a, 1.07, 1.6, -.1); roues(.42, .3, 1.02, [1.8, -1.7]);
  } else if (type === 'pickup') {
    vbox(g, 2, .55, 5.2, 0x1f5f8b, 0, .85, 0); vbox(g, 1.9, .75, 1.7, 0x1f5f8b, 0, 1.5, .45);
    vbox(g, 1.94, .45, 1.45, 0x2d3b4a, 0, 1.55, .45);
    for (const sx of [-.95, .95]) vbox(g, .1, .42, 2.1, 0x1f5f8b, sx, 1.33, -1.5);
    vbox(g, 2, .42, .1, 0x1f5f8b, 0, 1.33, -2.55); vbox(g, 2.04, .18, .2, 0x1e2126, 0, .75, 2.62);
    roues(.46, .34, 1, [1.65, -1.65]);
  } else if (type === 'camping') {
    vbox(g, 2.3, .3, 5.8, 0x2a2a2a, 0, .7, 0);
    vbox(g, 2.4, 2.1, 4.2, 0xf2f0e8, 0, 1.9, -.9); vbox(g, 2.4, .7, 1.5, 0xf2f0e8, 0, 2.7, 1.9);
    vbox(g, 2.3, 1.4, 1.7, 0xf2f0e8, 0, 1.45, 2.05); vbox(g, 2.1, .6, .05, 0x9fd3f0, 0, 1.8, 2.93);
    for (const sx of [-1.22, 1.22]) vbox(g, .04, .22, 4.2, 0x2e86c1, sx, 1.45, -.9);
    vitres(2.25, 2.4, [-2.1, -.2]); vbox(g, .05, 1.7, .7, 0x8a6a45, 1.22, 1.75, -1.15); roues(.45, .3, 1.15, [2, -2]);
  } else if (type === 'caravan') {
    vbox(g, 2.3, 2, 4.2, 0xf2f0e8, 0, 1.65, -.2);
    for (const sx of [-1.17, 1.17]) vbox(g, .04, .25, 4.2, 0x27ae60, sx, 1.2, -.2);
    vitres(2, 2.3, [-1.3, .9]); vbox(g, .05, 1.6, .65, 0x8a6a45, 1.18, 1.5, -.2);
    vbox(g, .12, .12, 1.2, 0x2a2a2a, 0, .65, 2.4); roues(.4, .26, 1.1, [-.4]);
  } else if (type === 'semi') {
    vbox(g, 2.3, .4, 9.8, 0x2a2a2a, 0, .95, 0);
    vbox(g, 2.5, 2.4, 2.2, 0x1f4e79, 0, 2.35, 3.8); vbox(g, 2.2, .8, .05, 0x9fd3f0, 0, 2.95, 4.93);
    vbox(g, 2.6, 2.7, 7.2, 0x7a3b2e, 0, 2.55, -1.3); vitres(2.8, 2.6, [.9, -1, -2.9]);
    vbox(g, .05, 1.8, .8, 0x8a6a45, 1.33, 2.1, 1.7); vbox(g, 2.1, .08, 4, 0x1f2a44, 0, 3.95, -1.8);
    for (const sx of [-1.05, 1.05]) vbox(g, .15, 1.6, .15, 0xb9bec6, sx, 3.1, 2.55);
    roues(.62, .45, 1.2, [3.9, -2.4, -3.8]);
  } else if (type === 'bus') {
    vbox(g, 2.5, 1.1, 9, 0xf1c40f, 0, 1.35, 0); vbox(g, 2.45, 1, 8.9, 0x9fd3f0, 0, 2.4, 0);
    vbox(g, 2.5, .35, 9, 0xf4f4f0, 0, 3.05, 0);
    for (let z = -4.4; z <= 4.5; z += 1.47) vbox(g, 2.52, 1.02, .16, 0xf1c40f, 0, 2.4, z);
    vbox(g, .05, 2, .9, 0x8a6a45, 1.27, 1.8, 3.2); vbox(g, 2, .15, 4.5, 0x6b4a2f, 0, 3.35, -1);
    for (const sx of [-1, 1]) vbox(g, .08, .35, 4.5, 0x2a2a2a, sx, 3.5, -1);
    roues(.55, .4, 1.15, [3.1, -3]);
  } else if (type === 'boat') {
    for (const sx of [-.9, .9]) vbox(g, .5, .5, 4, 0x33383f, sx, .35, -.2);
    vbox(g, 2.1, .5, .5, 0x33383f, 0, .35, 2); vbox(g, 1.4, .15, 3.6, 0x8a6a45, 0, .2, -.2);
    vbox(g, .4, .7, .4, 0x111111, 0, .6, -2.2); vbox(g, 1.3, .2, .4, 0xc0392b, 0, .55, -.8);
  } else if (type === 'surf') {
    // planche à plat (longueur Z), sans roues
    vbox(g, 0.52, 0.07, 1.95, 0x1abc9c, 0, 0.05, 0);
    vbox(g, 0.22, 0.04, 0.55, 0xf4d03f, 0, 0.09, 0.15);
    vbox(g, 0.12, 0.05, 0.18, 0xffffff, 0, 0.1, -0.7);
  } else if (type === 'bomber' || type === 'brigantine' || type === 'sloop' || type === 'galleon' || type === 'hatchback' || type === 'taxi' || type === 'telehandler' || type === 'crashtender' || type === 'campervan' || type === 'quadbike' || type === 'swimraft') {
    // modèle polyfork remplacé ensuite (pas de roues procédurales)
  } else if (type === 'bike') {
    vbox(g, .2, .28, .8, 0xff6a00, 0, .5, -.05); vbox(g, .16, .1, .5, 0x111111, 0, .7, -.2);
    vbox(g, .6, .05, .05, 0x222222, 0, .95, .35); vbox(g, .06, .55, .06, 0x888888, 0, .55, .42).rotation.x = .3;
    vbox(g, .14, .06, .3, 0xff6a00, 0, .62, .55);
    vwheel(v, g, .24, .12, 0, .5); vwheel(v, g, .24, .12, 0, -.5);
  } else if (type === 'car') {
    vbox(g, 1.8, .55, 4.2, 0xc0392b, 0, .65, 0); vbox(g, 1.55, .55, 2.1, 0x9fd3f0, 0, 1.2, -.2);
    vbox(g, 1.6, .06, 2.0, 0xc0392b, 0, 1.5, -.2); vbox(g, 1.4, .15, .1, 0xfff2b0, 0, .75, 2.12);
    for (const sx of [-.95, .95]) for (const sz of [-1.3, 1.3]) vwheel(v, g, .38, .26, sx, sz);
  } else {
    vbox(g, 2.3, .4, 7.2, 0x2a2a2a, 0, .95, 0);
    vbox(g, 2.4, 1.7, 2.0, 0x4b5d3a, 0, 2.0, 2.0); vbox(g, 2.3, .9, 1.0, 0x4b5d3a, 0, 1.55, 3.2);
    vbox(g, 2.0, .7, .05, 0x9fd3f0, 0, 2.3, 3.02);
    vbox(g, 2.5, 2.4, 4.6, 0xe8e0cc, 0, 2.4, -1.2);
    for (const sx of [-1.27, 1.27]) { vbox(g, .05, .6, 1.0, 0x2d3b4a, sx, 2.7, -.6); vbox(g, .05, .6, 1.0, 0x2d3b4a, sx, 2.7, -2.4); }
    vbox(g, .05, 1.5, .7, 0x8a6a45, 1.27, 2.0, .4);
    vbox(g, 2.0, .08, 2.4, 0x1f2a44, 0, 3.64, -1.2);
    for (const sx of [-1.2, 1.2]) for (const sz of [2.5, -1.3, -2.8]) vwheel(v, g, .62, .42, sx, sz);
  }
  v.body = new THREE.Group();
  for (const c of g.children.filter(c => c.isMesh)) v.body.add(c);
  g.add(v.body);
  Object.assign(v, {steer: 0, md: h, prev: 0});
  if(v.y===undefined){
    if(type==='helicopter')v.y=groundY(x,z)+1.25;
    else if(type==='bomber')v.y=groundY(x,z)+3.2;
    else if(['boat','surf','brigantine','sloop','galleon','swimraft'].includes(type)&&terrainY(x,z)<WL-.25)v.y=WL-(type==='surf'?0.06:type==='boat'?0.15:type==='swimraft'?0.2:0.35);
    else v.y=groundY(x,z);
  }
  g.position.set(x,v.y,z);g.rotation.y=h;
  scene.add(g); vehicles.push(v);
  const moved=saved&&(Math.hypot(x-rbGodOriginalPosition.x,z-rbGodOriginalPosition.z)>.02||Math.abs(h-rbGodOriginalPosition.ry)>.001);
  if(moved&&saved.godParked)v.rbGodParked=true;
  return v;
}
makeVehicle('bike', 9, -3, .6); makeVehicle('car', -10, -5, -.5); makeVehicle('truck', -3, 14, Math.PI);
makeVehicle('helicopter', 34, -10, 0);
makeVehicle('boat', 22, 195, 0);
makeVehicle('fourgon', 10, -13, 0); makeVehicle('pickup', -3, -15, 0);
makeVehicle('camping', 17, 9, Math.PI); makeVehicle('semi', -19, 8, Math.PI);
makeVehicle('bus', 20, -17, 0); makeVehicle('caravan', -16, -18, 0);

// Ligne de camions aménagés devant le hangar désaffecté (entrée sud)
{
  const lineZ = AHZ + AHD / 2 + 14;
  const types = ['truck', 'camping', 'fourgon', 'semi', 'bus', 'truck', 'camping', 'fourgon'];
  for (let i = 0; i < types.length; i++) {
    const x = AHX - 56 + i * 16;
    makeVehicle(types[i], x, lineZ, Math.PI); // face à l’entrée du hangar
  }
}

// ---------- PNJ : camion plateau sono (boucle dans la ville) ----------
const soundTruck = (() => {
  const g = new THREE.Group();
  const dark = 0x1a1c20, metal = 0x8a9098, body = 0x2f6b4f;
  vbox(g, 2.45, 0.45, 8.2, dark, 0, 0.85, 0);
  vbox(g, 2.35, 1.55, 2.1, body, 0, 1.95, 2.85);
  vbox(g, 2.15, 0.85, 0.08, 0x9fd3f0, 0, 2.25, 3.92);
  vbox(g, 2.0, 0.55, 0.9, body, 0, 1.55, 4.05);
  vbox(g, 2.5, 0.12, 5.4, 0x3a3f46, 0, 1.18, -1.2);
  for (const sx of [-1.22, 1.22]) vbox(g, 0.08, 0.55, 5.2, metal, sx, 1.5, -1.2);
  const speakers = [];
  for (let row = 0; row < 2; row++) for (let col = 0; col < 3; col++) {
    const sx = (col - 1) * 0.72;
    const sy = 1.55 + row * 0.95;
    const sz = -0.4 - row * 0.15;
    vbox(g, 0.68, 0.9, 0.55, 0x111111, sx, sy, sz);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.08, 18), new THREE.MeshLambertMaterial({ color: 0x222222 }));
    cone.rotation.x = Math.PI / 2;
    cone.position.set(sx, sy + 0.05, sz + 0.3);
    g.add(cone);
    speakers.push(cone);
  }
  for (const sx of [-0.55, 0.55]) vbox(g, 0.5, 0.55, 0.4, 0x1a1a1a, sx, 3.35, -0.55);
  vbox(g, 0.7, 0.45, 0.55, 0x333333, 0, 1.5, -3.2);
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.22, 16), new THREE.MeshLambertMaterial({ color: metal }));
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.set(0, 1.7, -3.55);
  g.add(nozzle);
  vbox(g, 2.2, 0.08, 0.12, metal, 0, 3.9, -0.2);
  const lights = [];
  for (let i = 0; i < 5; i++) {
    const col = [0x29c5f6, 0xff3d81, 0xffd93b, 0x8a5cff, 0x39ff88][i];
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 14, 12), new THREE.MeshBasicMaterial({ color: col, transparent: true }));
    bulb.position.set((i - 2) * 0.4, 3.95, -0.2);
    g.add(bulb);
    const pl = new THREE.PointLight(col, 0.55, 14);
    pl.position.set((i - 2) * 0.4, 3.7, -0.6);
    g.add(pl);
    lights.push({ bulb, pl, phase: i * 1.1 });
  }
  const wheels = [];
  for (const sx of [-1.15, 1.15]) for (const sz of [3.1, -0.4, -2.9]) {
    const p = new THREE.Group();
    p.position.set(sx, 0.55, sz);
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.38, 16), new THREE.MeshLambertMaterial({ color: 0x1c1c1c }));
    t.rotation.z = Math.PI / 2;
    p.add(t);
    g.add(p);
    wheels.push(p);
  }
  const dBody = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.7, 14), new THREE.MeshLambertMaterial({ color: 0x222833 }));
  dBody.position.set(0.35, 2.15, 2.7);
  const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.2, 16, 12), new THREE.MeshLambertMaterial({ color: 0xd9a37c }));
  dHead.position.set(0.35, 2.65, 2.7);
  g.add(dBody, dHead);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(g);

  // Même tracé que TRUCK_LOOP (sans le point de fermeture)
  const route = TRUCK_LOOP.slice(0, 4).map(p => ({ x: p[0], z: p[1] }));
  const st = {
    g, speakers, lights, wheels, nozzle,
    pos: { x: route[0].x, z: route[0].z },
    h: 0, speed: 7.5, idx: 0, y: 0, t: 0,
    route, rad: 2.2, height: 4.2, hx: 1.3, hz: 4.1,
    gain: null, bass: null, mid: null, noise: null, ctx: null, midFilter: null,
    cycleT: 0, stopped: false, boarded: false, yieldStop: false
  };
  const saved=window.__rbSoundTruckPosition;
  if(saved&&Number.isFinite(saved.x)&&Number.isFinite(saved.z)){st.pos.x=saved.x;st.pos.z=saved.z;if(Number.isFinite(saved.ry))st.h=saved.ry;st.godParked=true;}
  st.g.position.set(st.pos.x,groundY(st.pos.x,st.pos.z),st.pos.z);st.g.rotation.y=st.h;
  solids.push(st);
  window.__rbSoundTruck = st;
  return st;
})();