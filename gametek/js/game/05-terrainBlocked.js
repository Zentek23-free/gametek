

// ---------- Pelle ----------
ITEMS.terre = {name: 'Terre', icon: '🟫', color: 0x7a5a3a, desc: 'Sert à faire des tas avec la pelle.'};
ITEMS.pelle = {name: 'Pelle', icon: '⛏️', color: 0xaaaaaa, desc: 'Creuse un trou ou fait un tas devant toi.'};
slots[0] = {id: 'pelle', n: 1}; renderInv();

function terrainBlocked(x, z) {
  if (inHangarZone(x, z) || inAbHangarZone(x, z) || Math.hypot(x, z) > LIMIT - 4) return true;
  if (obstaclesNear(x,z,1)) return true;
  return false;
}
function shapeTerrain(mode) {
  const bx = player.position.x + Math.sin(player.rotation.y) * 1.9, bz = player.position.z + Math.cos(player.rotation.y) * 1.9, R = 2.6;
  const i0 = Math.floor((bx - R - TOX) / TC), i1 = Math.ceil((bx + R - TOX) / TC), j0 = Math.floor((bz - R - TOZ) / TC), j1 = Math.ceil((bz + R - TOZ) / TC);
  let n = 0;
  for (let j = Math.max(0, j0); j <= Math.min(TNZ - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(TNX - 1, i1); i++) {
    const x = TOX + i * TC, z = TOZ + j * TC, d = Math.hypot(x - bx, z - bz);
    if (d > R || terrainBlocked(x, z)) continue;
    const k = j * TNX + i, w = .5 * (1 + Math.cos(Math.PI * d / R));
    H[k] = Math.max(-1.6, Math.min(2.2, H[k] + (mode === 'dig' ? -.25 : .25) * w)); n++;
  }
  refreshTerrain(i0 - 1, i1 + 1, j0 - 1, j1 + 1);
  return n;
}
function doTerrain(mode) {
  if (invOpen || driving || !gameStarted) return;
  if (mode === 'pile') {
    const s = slots.findIndex(s => s && s.id === 'terre');
    if (s < 0) return toast('Pas de terre : creuse d’abord');
    if (!shapeTerrain('pile')) return toast('Impossible de faire un tas ici');
    removeOne(s);
  } else {
    if (!shapeTerrain('dig')) return toast('Impossible de creuser ici');
    if (!addItem('terre')) toast('Sac plein : terre perdue');
  }
  renderInv();
}
let digHold = null, digCd = 0, _db = null;
for (const [id, mode] of [['bDig', 'dig'], ['bPile', 'pile']]) {
  $(id).addEventListener('pointerdown', e => { e.stopPropagation(); e.preventDefault(); digHold = mode; digCd = 0; });
}
addEventListener('pointerup', () => { digHold = null; });
addEventListener('pointercancel', () => { digHold = null; });
addEventListener('keydown', e => {
  if (!gameStarted || document.activeElement.tagName === 'INPUT') return;
  // F / G (creuser / tas) désactivés
});
function updateDig(dt) {
  // Boutons CREUSER / TAS désactivés (toujours masqués)
  if (_db !== false) {
    _db = false;
    for (const id of ['bDig', 'bPile']) $(id).style.display = 'none';
  }
  digHold = null;
}

// ---------- Construction libre : matériel de festival ----------
const BUILD_TYPES = [
  {id:'sbh',name:'SBH caisson de basse',icon:'🔈',cat:'Son',w:.655,d:1.14,h:1.44,r:.55,kind:'speaker'},
  {id:'sub',name:'Caisson bass-reflex',icon:'🔊',cat:'Son',w:1.05,d:.82,h:1.05,r:.72,kind:'speaker'},
  {id:'top',name:'Enceinte (tête)',icon:'📢',cat:'Son',w:.72,d:.65,h:1.05,r:.52,kind:'speaker'},
  {id:'light',name:'Projecteur LED',icon:'💡',cat:'Lumière',w:.55,d:.45,h:.5,r:.42},
  {id:'moving',name:'Lyre',icon:'🎇',cat:'Lumière',w:.65,d:.55,h:1.45,r:.48},
  {id:'laser',name:'Laser',icon:'🔦',cat:'Lumière',w:.55,d:.45,h:.55,r:.4},
  {id:'smoke',name:'Machine à fumée',icon:'🌫️',cat:'Lumière',w:.75,d:.55,h:.55,r:.5},
  {id:'co2',name:'Canon CO₂',icon:'❄️',cat:'Lumière',w:.65,d:.55,h:1.1,r:.48},
  {id:'gen',name:'Groupe électrogène',icon:'⚡',cat:'Énergie',w:1.5,d:.9,h:1.15,r:.95},
  {id:'europal',name:'Palette EUR',icon:'🪵',cat:'Structure',w:1.2,d:.8,h:.144,r:.6},
  {id:'table',name:'Table DJ',icon:'🎛️',cat:'Son',w:1.7,d:.75,h:.9,r:1.0},
  {id:'bar',name:'Bar',icon:'🍺',cat:'Structure',w:2,d:.8,h:1.15,r:1.15},
  {id:'barrier',name:'Barrière de foule',icon:'🚧',cat:'Structure',w:2,d:.22,h:1.05,r:1.08},
  {id:'tent',name:'Tente de festival',icon:'⛺',cat:'Structure',w:3,d:2.5,h:2.2,r:2.0},
  {id:'stage',name:'Scène',icon:'🎪',cat:'Structure',w:4,d:2.8,h:1.4,r:2.5},
  {id:'tentpole',name:'Mât à fanion',icon:'🚩',cat:'Structure',w:.25,d:.25,h:2.5,r:.22},
  {id:'cablebox',name:'Multiprise',icon:'🔌',cat:'Énergie',w:.5,d:.35,h:.25,r:.35},
  {id:'bin',name:'Poubelle',icon:'🗑️',cat:'Urbain',w:.55,d:.55,h:.85,r:.42},
  {id:'steamgen',name:'Générateur vapeur steampunk',icon:'⚙️',cat:'Énergie',w:1.6,d:1.1,h:1.7,r:1.0},
  {id:'pavement',name:'Dalle de trottoir',icon:'🧱',cat:'Urbain',w:4,d:4,h:0.05,r:2.1,poly:'PavementTile',polyOpts:{colorway:'neutral-concrete',flagLayout:'grid',kerbEdge:'none'}},
  {id:'pavement_kerb',name:'Trottoir avec bordure',icon:'🧱',cat:'Urbain',w:4,d:4,h:0.12,r:2.1,poly:'PavementTile',polyOpts:{colorway:'pale-city',flagLayout:'grid',kerbEdge:'one-side'}},
  {id:'pavement_corner',name:'Trottoir d’angle',icon:'🧱',cat:'Urbain',w:4,d:4,h:0.12,r:2.1,poly:'PavementTile',polyOpts:{colorway:'slate-granite',flagLayout:'staggered',kerbEdge:'outside-corner'}},
  {id:'stonewall',name:'Mur de pierre',icon:'🪨',cat:'Structure',w:4,d:0.72,h:1.1,r:2.1,poly:'FieldStoneWall',polyOpts:{piece:'straight',height:1.1,coping:'upright'}},
  {id:'stonewall_corner',name:'Mur de pierre (angle)',icon:'🪨',cat:'Structure',w:4,d:4,h:1.1,r:2.2,poly:'FieldStoneWall',polyOpts:{piece:'corner',height:1.1}},
  {id:'stonewall_end',name:'Mur de pierre (extrémité)',icon:'🪨',cat:'Structure',w:4,d:0.8,h:1.25,r:2.1,poly:'FieldStoneWall',polyOpts:{piece:'end',height:1.15}},
  {id:'stonewall_open',name:'Mur de pierre (ouverture)',icon:'🪨',cat:'Structure',w:4,d:0.8,h:1.15,r:2.1,poly:'FieldStoneWall',polyOpts:{piece:'opening',height:1.1}},
  {id:'stonewall_tee',name:'Mur de pierre (T)',icon:'🪨',cat:'Structure',w:4,d:4,h:1.1,r:2.2,poly:'FieldStoneWall',polyOpts:{piece:'tee',height:1.1}},
  {id:'dome_tent',name:'Tente dôme 2 places',icon:'⛺',cat:'Structure',w:3,d:3,h:1.35,r:1.7,poly:'DomeTent',polyOpts:{colorway:'turquoise',size:'two-berth',fly:true,lit:true,season:'summer'}},
  {id:'dome_tent_4',name:'Tente dôme 4 places',icon:'⛺',cat:'Structure',w:3.5,d:3.5,h:1.65,r:2.0,poly:'DomeTent',polyOpts:{colorway:'forest',size:'four-berth',fly:true,lit:true,season:'summer'}},
  {id:'parrilla',name:'Parrilla à charbon',icon:'🔥',cat:'Structure',w:1.3,d:0.7,h:1.0,r:0.85,poly:'CharcoalParrilla',polyOpts:{colorway:'fonda',fire:'lit',load:'both'}},
  {id:'picnic_table',name:'Table pique-nique',icon:'🪑',cat:'Structure',w:1.8,d:1.5,h:0.76,r:1.15,poly:'HeavyTimberPicnicTable',polyOpts:{colorway:'park-brown',length:1.8,planks:5,season:'summer'}},
  {id:'hammock_posts',name:'Hamac sur poteaux',icon:'🛏️',cat:'Structure',w:3.8,d:1.0,h:1.5,r:2.0,poly:'HammockOnPosts',polyOpts:{colorway:'faded-orange',sag:0.5,size:'single',season:'summer'}},
  {id:'camp_chair',name:'Chaise de camping',icon:'💺',cat:'Structure',w:0.65,d:0.6,h:0.9,r:0.45,poly:'FoldingCampChair',polyOpts:{colorway:'forest',width:0.49,sag:0.5,cupHolders:1}},
  {id:'acanthus',name:'Acanthe',icon:'🌿',cat:'Nature',godOnly:true,w:1.2,d:1.0,h:0.7,r:0.7,poly:'AcanthusClump',polyOpts:{colorway:'glossy-green',flowering:false,leafCount:12,spread:0.5}},
  {id:'acanthus_flower',name:'Acanthe fleurie',icon:'🌸',cat:'Nature',godOnly:true,w:1.2,d:1.0,h:1.3,r:0.7,poly:'AcanthusClump',polyOpts:{colorway:'glossy-green',flowering:true,leafCount:12,spread:0.5}},
  {id:'brazier',name:'Brasero fer',icon:'🔥',cat:'Structure',w:0.6,d:0.6,h:1.1,r:0.4,poly:'IronStandingBrazier',polyOpts:{colorway:'forged-iron',lit:true}},
  {id:'livery_stable',name:'Écurie',icon:'🐴',cat:'Ferme',w:8,d:5,h:4,r:4.5,poly:'LiveryStable',polyOpts:{colorway:'rust-pine'}},
  {id:'site_gen',name:'Groupe électrogène de chantier',icon:'⚡',cat:'Énergie',w:2.2,d:1.2,h:1.8,r:1.3,poly:'SiteGenerator',polyOpts:{colorway:'plant-yellow'}},
  {id:'tent_stall',name:'Stand d’accueil',icon:'🎪',cat:'Structure',w:3,d:2,h:2.4,r:1.8,poly:'WelcomeWeekTentStall',polyOpts:{colorway:'campus-crimson'}},
  {id:'eur_pallet',name:'Palette EUR détaillée',icon:'🪵',cat:'Structure',w:1.2,d:0.8,h:0.15,r:0.7,poly:'TimberEurPallet',polyOpts:{}},
  {id:'boardwalk',name:'Ponton de marais',icon:'🪵',cat:'Structure',w:4,d:1.2,h:0.5,r:2.1,poly:'WetlandBoardwalk',polyOpts:{piece:'straight'}},
  {id:'boardwalk_end',name:'Ponton de marais (extrémité)',icon:'🪵',cat:'Structure',w:4,d:1.2,h:0.5,r:2.1,poly:'WetlandBoardwalk',polyOpts:{piece:'end'}},
  {id:'hippie',name:'Hippie',icon:'☮️',cat:'Personnages',w:0.6,d:0.5,h:1.75,r:0.45,poly:'HippieExtra',polyOpts:{}},
  {id:'ghoul',name:'Goule',icon:'🧟',cat:'Personnages',w:0.7,d:0.6,h:1.8,r:0.5,poly:'ShamblingGhoul',polyOpts:{}},



  {id:'gearlamp',name:'Lampadaire à gaz',icon:'🏮',cat:'Lumière',w:.5,d:.5,h:2.6,r:.4},
  {id:'coppertank',name:'Cuve cuivre',icon:'🛢️',cat:'Énergie',w:1.1,d:1.1,h:1.5,r:.8},
  {id:'camonet',name:'Filet camouflage',icon:'🪖',cat:'Structure',w:3,d:3,h:.18,r:1.9},
  {id:'tagwall',name:'Mur tagué',icon:'🎨',cat:'Structure',w:2.2,d:.3,h:2,r:1.2}
];
const RB_VEHICLE_ICONS={bike:'🏍️',car:'🚗',truck:'🚚',boxtruck:'🚚',helicopter:'🚁',bomber:'✈️',boat:'🛶',surf:'🏄',brigantine:'🏴‍☠️',sloop:'⛵',galleon:'🚢',fourgon:'🚐',pickup:'🛻',camping:'🚐',caravan:'🚙',semi:'🚛',bus:'🚌',hatchback:'🚗',taxi:'🚕',telehandler:'🏗️',crashtender:'🚒',campervan:'🚐',quadbike:'🏎️',swimraft:'🛟'};
for(const [vehicleType,config] of Object.entries(VEH)){
  if(['boat','surf','brigantine','sloop','galleon','swimraft'].includes(vehicleType))continue;
  BUILD_TYPES.push({id:'vehicle_'+vehicleType,name:config.name,icon:RB_VEHICLE_ICONS[vehicleType]||'🚗',cat:'Véhicules',w:config.wid,d:config.len,h:config.height,r:Math.max(config.wid,config.len)*.52,kind:'vehicle',vehicleType});
}
const buildRay=new THREE.Raycaster(), buildMouse=new THREE.Vector2(), buildGroundPlane=new THREE.Plane(new THREE.Vector3(0,1,0),0), buildHit=new THREE.Vector3();
const buildGrid=$('buildGrid');
function buildType(id){return BUILD_TYPES.find(t=>t.id===id)}
function buildSetStatus(t){$('buildStatus').textContent=t}
function buildMat(c,rough=.8,metal=0){return new THREE.MeshStandardMaterial({color:c,roughness:rough,metalness:metal})}
function addBox(g,x,y,z,w,h,d,m){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;g.add(o);return o}

const DM = {};
function detailModel(t, g) {
  const {w, d, h, id} = t, f = d/2;
  const mat = c => DM[c] || (DM[c] = buildMat(c, .55, .45));
  const noir = 0x14171c, acier = 0x8a939c, cuivre = 0xb87333, laiton = 0xcfa14a, bois = 0x7a5638, rouge = 0xc0392b, vert = 0x2ecc71;
  const B = (c,x,y,z,a,b,e,rz) => { const m = addBox(g,x,y,z,a,b,e,mat(c)); m.rotation.z = rz||0; return m; };
  const put = (geo,c,x,y,z) => { const m = new THREE.Mesh(geo, mat(c)); m.position.set(x,y,z); g.add(m); return m; };
  const C = (c,x,y,z,r,l,ax) => { const m = put(new THREE.CylinderGeometry(r, r, l, 16), c, x,y,z); if (ax==='x') m.rotation.z = Math.PI/2; if (ax==='z') m.rotation.x = Math.PI/2; return m; };
  const T = (c,x,y,z,r,e,flat) => { const m = put(new THREE.TorusGeometry(r, e, 10, 24), c, x,y,z); if (flat) m.rotation.x = Math.PI/2; return m; };
  const two = fn => { fn(-1); fn(1); };
  const vis = (z, pts) => pts.forEach(([x,y]) => C(acier, x, y, z, .018, .02, 'z'));
  if (id==='sub' || id==='top') {
    two(s => { B(noir, s*(w/2+.005), h*.7, 0, .03, .12, .28); C(acier, s*(w/2+.03), h*.7, 0, .018, .22, 'z'); });
    B(laiton, 0, h*.94, f+.06, w*.28, .05, .012);
    for (let i=0;i<8;i++) { const a = i*Math.PI/4, r = id==='sub' ? .39 : .25, cy = h*(id==='sub' ? .66 : .48); vis(f+.085, [[Math.cos(a)*r, cy+Math.sin(a)*r]]); }
    if (id==='top') { B(noir,0,h*.82,f+.02,.34,.16,.04); C(acier,0,h*.82,f+.05,.05,.03,'z'); C(noir,0,.02,0,.07,.04); }
  } else if (id==='light' || id==='laser') {
    two(s => { B(noir, s*(w/2+.03), h*.5, 0, .04, h*.6, .07); C(acier, s*(w/2+.06), h*.72, 0, .045, .05, 'x'); });
    T(acier,0,h*.72,f+.03,.15,.022); for (let i=0;i<5;i++) B(noir,0,h*.95,-d*.3+i*d*.14,w*.8,.04,.025);
    B(vert,w*.2,h*.3,d*.36,.05,.03,.02); C(noir,0,.04,-f,.025,.3,'z');
  } else if (id==='moving') {
    two(s => { B(acier,s*.36,.9,0,.09,.8,.16); C(noir,s*.36,1.22,0,.09,.12,'x'); });
    T(acier,0,1.22,.35,.19,.03); C(noir,0,.39,0,.24,.07); B(0x2980b9,0,.2,.2,.2,.11,.012); two(s => C(laiton,s*.1,.07,.2,.022,.02,'z'));
    for (let i=0;i<4;i++) B(noir,0,1.43,-.15+i*.1,.4,.03,.03);
  } else if (id==='smoke' || id==='co2') {
    two(s => B(acier,s*w*.3,h*.82,0,.04,.18,.04)); C(noir,0,h*.91,0,.03,w*.66,'x');
    T(laiton,0,h*.72,f+.24,.13,.025); B(rouge,-w*.25,h*.55,f+.01,.09,.06,.02); B(vert,-w*.1,h*.55,f+.01,.05,.05,.02);
    if (id==='co2') { C(acier,w*.28,h*.55,-f-.1,.12,h*.8); C(rouge,w*.28,h*.98,-f-.1,.05,.1); T(noir,w*.14,h*.8,-f-.05,.14,.02); }
    else C(0x3b7dd8,w*.3,h*.3,-f-.08,.1,h*.45);
  } else if (id==='gen' || id==='steamgen') {
    two(s => { C(acier,s*w*.52,h*.5,f*.7,.035,h); C(acier,s*w*.52,h*.5,-f*.7,.035,h); C(acier,s*w*.52,h,0,.035,d*.7,'z'); });
    T(rouge,w*.12,h*.72,f+.08,.11,.02); C(laiton,w*.12,h*.72,f+.04,.025,.1,'z');
    two(s => { C(0xfff2cc,s*.14-w*.2,h*.78,f+.02,.065,.03,'z'); T(laiton,s*.14-w*.2,h*.78,f+.04,.07,.012); });
    C(cuivre,-w*.54,h*.3,0,.06,d*.9,'z'); for (let i=0;i<3;i++) T(noir,w*.4,h*1.25+i*.16,-d*.2,.07+i*.03,.03,true);
  } else if (id==='table') {
    two(s => { B(noir,s*w*.3,.92,0,.45,.08,.45); C(acier,s*w*.3,.975,0,.17,.025); C(noir,s*w*.3,.992,0,.15,.01); C(rouge,s*w*.3,1,0,.04,.01); B(acier,s*w*.3+.17,1.01,-.05,.02,.02,.24); });
    B(noir,0,.93,0,.42,.1,.46); for (let i=0;i<9;i++) C(i%2 ? laiton : acier,-.12+(i%3)*.12,.995,-.14+Math.floor(i/3)*.1,.026,.03);
    B(vert,0,.985,.17,.2,.012,.03);
  } else if (id==='bar') {
    for (let i=0;i<9;i++) B(i%2 ? bois : 0x5f432c, -w*.4+i*w*.1, .48, d*.42, w*.092, .84, .03);
    for (let i=0;i<6;i++) { const x=-w*.4+i*.14, c=[0x2e8b57,0x8a5a20,0x3b7dd8][i%3]; C(c,x,1.23,-d*.2,.045,.22); C(c,x,1.39,-d*.2,.018,.1); }
    two(s => { C(laiton,w*.25+s*.1,1.27,0,.03,.3); B(noir,w*.25+s*.1,1.46,0,.05,.1,.05); });
    C(laiton,0,.18,d*.55,.025,w*.95,'x');
  } else if (id==='barrier') {
    two(s => { B(acier,0,h*.55+s*.34,0,w*.94,.05,.06); C(acier,s*w*.47,h*.55,0,.035,.8); });
    for (let i=0;i<6;i++) B(i%2 ? rouge : 0xf4f4f0,-w*.4+i*w*.16,h*.55,.07,w*.14,.11,.015);
  } else if (id==='tent') {
    two(s => { B(bois,s*w*.44,h*.45,0,.05,.05,d*.9); B(acier,s*w*.55,h*.33,f*.9,.02,h*.75,.02,s*.4); });
    for (let i=0;i<9;i++) { const c=[rouge,laiton,0x2980b9][i%3], m=put(new THREE.ConeGeometry(.1, .22, 10),c,-w*.4+i*w*.1,h*.66,d*.47); m.rotation.x=Math.PI; }
    C(bois,0,h*1.05,0,.025,.4); B(rouge,.14,h*1.1,0,.28,.16,.02); B(0x6e2c2c,0,.02,0,w*.75,.03,d*.75);
  } else if (id==='stage') {
    for (let i=0;i<12;i++) B(i%2 ? bois : 0x5f432c, -w*.46+i*w/12, 1.115, 0, w/12-.03, .03, d*.98);
    for (let i=0;i<3;i++) B(bois,w*.25,.18+i*.33,f+.5-i*.2,.8,.09,.28);
    two(s => { B(acier,s*w*.42,2.95,-d*.25,.1,.4,.1); }); B(acier,0,3.1,-d*.25,w*.9,.08,.08); B(acier,0,2.85,-d*.25,w*.9,.05,.05);
    for (let i=0;i<11;i++) B(acier,-w*.4+i*w*.08,2.975,-d*.25,.025,.32,.025,i%2 ? .7 : -.7);
    for (let i=0;i<5;i++) { C(noir,-w*.3+i*w*.15,2.68,-d*.25,.1,.22); C([rouge,vert,0x3b7dd8][i%3],-w*.3+i*w*.15,2.56,-d*.25,.08,.03); }
  } else if (id==='tentpole') {
    C(noir,0,.05,0,.22,.1); for (let i=1;i<4;i++) T(laiton,0,h*i/4,0,.08,.02,true); B(rouge,.22,h-.15,0,.36,.22,.015); put(new THREE.SphereGeometry(.08, 14, 12),laiton,0,h+.05,0);
  } else if (id==='cablebox') {
    B(rouge,w*.4,h*.6,f+.02,.05,.08,.03); B(vert,-w*.4,h*.7,f+.02,.03,.03,.02); T(noir,-w*.6,.03,0,.16,.025,true);
  } else if (id==='bin') {
    for (let i=1;i<4;i++) T(acier,0,h*i/4,0,w*(.5-i*.02),.016,true); C(noir,0,h+.08,0,.07,.07); two(s => B(noir,s*w*.52,h*.75,0,.04,.05,.18));
  } else if (id==='gearlamp') {
    for (let i=1;i<4;i++) T(laiton,0,h*i*.18,0,.1,.022,true); two(s => { T(0x3a3f47,s*.17,h*.64,0,.11,.018); B(0x3a3f47,s*.2,h*.78,0,.02,.42,.02); });
    T(laiton,0,h*.64,.09,.09,.025); for (let i=0;i<8;i++) B(laiton,Math.cos(i*.785)*.11,h*.64+Math.sin(i*.785)*.11,.09,.04,.04,.025);
  } else if (id==='coppertank') {
    for (let i=0;i<3;i++) { const a=i*2.09; C(noir,Math.cos(a)*w*.34,.08,Math.sin(a)*d*.34,.07,.18); }
    C(laiton,0,h*.2,w*.47,.04,.14,'z'); T(rouge,0,h*.28,w*.52,.06,.015); C(cuivre,w*.5,h*.6,0,.035,h*.8); C(cuivre,w*.25,h+w*.42,0,.04,w*.4,'x');
  } else if (id==='camonet') {
    two(s => { C(bois,s*w*.47,.05,d*.47,.05,.2); C(bois,s*w*.47,.05,-d*.47,.05,.2); B(noir,s*w*.25,h+.02,0,.03,.02,d); B(noir,0,h+.02,s*d*.25,w,.02,.03); });
  } else if (id==='tagwall') {
    for (let j=1;j<6;j++) two(s => B(0x55554f,0,h*j/6,s*(f+.004),w,.015,.006));
    for (let j=0;j<6;j++) for (let i=0;i<4;i++) B(0x55554f,-w*.4+i*w*.25+(j%2)*w*.12,h*(j+.5)/6,f+.004,.015,h/6,.006);
    for (let i=0;i<6;i++) B(0x6f6f68,-w*.42+i*w*.168,h+.05,0,w*.16,.1,d*1.25);
  }
}
function sbhModel(g) {
  const noir = buildMat(0x17181b, .85), orange = buildMat(0xd35400, .7);
  const Z = p => .475 - p/1000;
  const planche = (u1, p1, u2, p2) => {
    const du = (u2-u1)/1000, dz = Z(p2) - Z(p1);
    const m = addBox(g, 0, (u1+u2)/2000, (Z(p1)+Z(p2))/2, .51, .018, Math.hypot(du, dz), orange);
    m.rotation.x = -Math.atan2(du, dz);
  };
  for (const s of [-1, 1]) addBox(g, s*.264, .6, 0, .018, 1.2, .95, noir);
  addBox(g, 0, .009, 0, .51, .018, .95, noir); addBox(g, 0, 1.191, 0, .51, .018, .95, noir);
  addBox(g, 0, .6, Z(941), .51, 1.164, .018, noir);
  addBox(g, 0, 1.071, Z(9), .51, .222, .018, noir);
  planche(967, 18, 582, 340); planche(560, 355, 345, 645); planche(18, 770, 260, 932);
  planche(225, 30, 215, 183); planche(453, 35, 401, 184);
  const f = new THREE.Shape();
  [[218,18], [640,18], [640,338], [340,560]].forEach(([p,u], i) => f[i ? 'lineTo' : 'moveTo'](-Z(p), u/1000));
  const c = new THREE.Mesh(new THREE.ExtrudeGeometry(f, {depth:.018, bevelEnabled:false}), orange);
  c.rotation.y = Math.PI/2; c.position.x = -.009; g.add(c);
}
function europalModel(g){
  const m=[0xe9bd7e,0xdfae6c,0xf0c88c,0xd4a262].map(c=>buildMat(c,.85,0));
  const b=(w,h,d,x,y,z,i)=>addBox(g,x,y+h/2,z,w,h,d,m[i]);
  [[-.35,.1],[0,.145],[.35,.1]].forEach(([z,d],i)=>{
    b(1.2,.022,d,0,0,z,i%2);
    [-.5275,0,.5275].forEach((x,j)=>b(.145,.078,d,x,.022,z,(i+j)%2?3:1));
  });
  [-.5275,0,.5275].forEach((x,i)=>b(.145,.022,.8,x,.1,0,i%2?1:3));
  [[-.3275,.145],[-.16375,.1],[0,.145],[.16375,.1],[.3275,.145]].forEach(([z,d],i)=>b(1.2,.022,d,0,.122,z,i%2?2:0));
}
function makeBuildModel(t){
  if(t.poly){
    const g=new THREE.Group();
    try{
      const Lib=window[t.poly];
      if(Lib&&Lib.createAsset){
        const m=Lib.createAsset(t.polyOpts||{});
        g.add(m);
        // collect tick callbacks
        const ticks=[];
        m.traverse(o=>{ if(o.userData && typeof o.userData.tick==='function') ticks.push(o); });
        if(typeof m.userData?.tick==='function') ticks.push(m);
        if(ticks.length){ g.userData.polyTicks=ticks; window.rbPolyTicks.push(g); }
      }else{
        const ph=new THREE.Mesh(new THREE.BoxGeometry(t.w,Math.max(0.05,t.h),t.d),buildMat(0x888888));
        ph.position.y=t.h/2;g.add(ph);
      }
    }catch(e){console.error('poly build',t.id,e)}
    g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
    return g;
  }
  const g=new THREE.Group(), dark=buildMat(0x252a32), black=buildMat(0x11151b), metal=buildMat(0x737d87,.55,.65), yellow=buildMat(0xffc928), wood=buildMat(0x8b6842), glow=new THREE.MeshStandardMaterial({color:0xffffff,emissive:0xffdd66,emissiveIntensity:1.3});
  const w=t.w,d=t.d,h=t.h;
  if(t.id==='europal'){
    europalModel(g);
  } else if(t.id==='sub'){
    addBox(g,0,h/2,0,w,h,d,dark);
    addBox(g,0,h*.5,d/2+.012,w*.94,h*.94,.025,black);
    const rad=.365, front=d/2+.045;
    const rim=new THREE.Mesh(new THREE.CylinderGeometry(rad+.045, rad+.045, .055, 32),metal);rim.rotation.x=Math.PI/2;rim.position.set(0,h*.66,front);g.add(rim);
    const surround=new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, .065, 32),black);surround.rotation.x=Math.PI/2;surround.position.set(0,h*.66,front+.035);g.add(surround);
    const cone=new THREE.Mesh(new THREE.CylinderGeometry(rad*.82, rad*.82, .045, 32),buildMat(0x343a43,.55,.25));cone.rotation.x=Math.PI/2;cone.position.set(0,h*.66,front+.075);g.add(cone);
    const dust=new THREE.Mesh(new THREE.SphereGeometry(.105, 26, 16),black);dust.scale.z=.28;dust.position.set(0,h*.66,front+.105);g.add(dust);
    addBox(g,0,h*.19,front+.012,w*.62,.115,.035,metal);
    addBox(g,0,h*.19,front+.035,w*.55,.072,.018,black);
    for(const x of [-w*.49,w*.49]){
      addBox(g,x,h*.52,0,.025,.22,.28,metal);
      addBox(g,x,h*.52,d*.18,.035,.12,.18,black);
    }
    for(const x of [-w*.36,w*.36])for(const z of [-d*.34,d*.34])addBox(g,x,.025,z,.16,.05,.14,black);
    for(const sx of [-1,1])for(const sz of [-1,1])for(const yy of [.07,h-.07])addBox(g,sx*(w/2-.04),yy,sz*(d/2-.04),.1,.1,.1,metal);
    for(const yy of [.3,.55,.8])for(const sx of [-1,1]){const bolt=new THREE.Mesh(new THREE.SphereGeometry(.022, 14, 12),metal);bolt.position.set(sx*(w/2+.01),yy,d*.1);g.add(bolt);}
  } else if(t.id==='sbh'){
    const s = new THREE.Group(); sbhModel(s); s.scale.setScalar(1.2); g.add(s);
  } else if(t.id==='top'){
    addBox(g,0,h/2,0,w,h,d,dark);
    const rad=.22;
    const woofer=new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, .07, 24),black);woofer.rotation.x=Math.PI/2;woofer.position.set(0,h*.48,d/2+.035);g.add(woofer);
    const cone=new THREE.Mesh(new THREE.CylinderGeometry(rad*.7, rad*.7, .075, 24),metal);cone.rotation.x=Math.PI/2;cone.position.set(0,h*.48,d/2+.075);g.add(cone);
    addBox(g,0,h*.12,d/2+.015,w*.7,.05,.035,metal);
    for(let i=0;i<4;i++)addBox(g,0,h*(.25+i*.14),d/2+.012,w*.72,.02,.012,metal);
  } else if(t.id==='light'||t.id==='laser'){
    addBox(g,0,h*.25,0,w*.7,h*.5,d*.7,dark);const head=addBox(g,0,h*.72,0,w,h*.4,d, t.id==='laser'?yellow:metal);head.rotation.x=-.25;
    const lens=new THREE.Mesh(new THREE.CircleGeometry(.13, 24),glow);lens.position.set(0,h*.72,d/2+.012);g.add(lens);
  } else if(t.id==='moving'){
    addBox(g,0,.18,0,.38,.36,.38,black);const yoke=addBox(g,0,.78,0,.65,.85,.2,metal);yoke.rotation.z=.15;const head=addBox(g,0,1.22,.05,.58,.4,.55,dark);const lens=new THREE.Mesh(new THREE.CircleGeometry(.16, 24),glow);lens.position.set(0,1.22,.34);g.add(lens);
  } else if(t.id==='smoke'||t.id==='co2'){
    addBox(g,0,h*.38,0,w,h*.7,d,dark);const nozzle=new THREE.Mesh(new THREE.CylinderGeometry(.13, .18, .28, 16),metal);nozzle.rotation.x=Math.PI/2;nozzle.position.set(0,h*.72,d/2+.1);g.add(nozzle);addBox(g,0,.05,0,w*.8,.1,d*.8,metal);
  } else if(t.id==='gen'){
    const copper=buildMat(0xb87333,.45,.85), brass=buildMat(0xcfa14a,.4,.9);
    addBox(g,0,h*.48,0,w,h*.85,d,dark);
    const boiler=new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, w*.8, 18),copper);boiler.rotation.z=Math.PI/2;boiler.position.set(0,h*.62,0);g.add(boiler);
    const chim=new THREE.Mesh(new THREE.CylinderGeometry(.09, .12, .5, 16),brass);chim.position.set(-w*.28,h*1.05,-d*.2);g.add(chim);
    const gear=new THREE.Mesh(new THREE.TorusGeometry(.16, .05, 12, 18),brass);gear.position.set(w*.3,h*.55,d*.52);g.add(gear);
    for(const x of [-w*.38,w*.38]){const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .12, 16),black);wheel.rotation.z=Math.PI/2;wheel.position.set(x,.2,d*.35);g.add(wheel)}
  } else if(t.id==='steamgen'){
    const copper=buildMat(0xb87333,.45,.85), brass=buildMat(0xcfa14a,.4,.9), rust=buildMat(0x7a4630,.85,.3);
    const boiler=new THREE.Mesh(new THREE.CylinderGeometry(w*.32, w*.36, h*.72, 18),rust);boiler.position.y=h*.4;g.add(boiler);
    addBox(g,0,h*.85,0,w*.5,.22,d*.5,brass);
    const chim=new THREE.Mesh(new THREE.CylinderGeometry(.09, .13, h*.55, 16),copper);chim.position.set(w*.2,h*1.05,-d*.25);g.add(chim);
    for(const s of [-1,1]){const pipe=new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, h*.8, 14),copper);pipe.position.set(s*w*.34,h*.45,d*.3);g.add(pipe);
      const elbow=new THREE.Mesh(new THREE.TorusGeometry(.09, .045, 12, 16, Math.PI),copper);elbow.position.set(s*w*.34,h*.85,d*.3);g.add(elbow);}
    const gauge=new THREE.Mesh(new THREE.CircleGeometry(.09, 24),new THREE.MeshStandardMaterial({color:0xfff2cc,emissive:0xffcc66,emissiveIntensity:.6}));gauge.position.set(0,h*.6,d*.37);g.add(gauge);
    const gear=new THREE.Mesh(new THREE.TorusGeometry(.2, .05, 12, 20),brass);gear.position.set(-w*.3,h*.35,d*.42);g.add(gear);
    for(let r=0;r<2;r++)for(let i=0;i<8;i++){const a=i/8*Math.PI*2+r*.2;const rv=new THREE.Mesh(new THREE.SphereGeometry(.024, 14, 12),brass);rv.position.set(Math.cos(a)*w*.33,h*(.28+r*.24),d*.375);g.add(rv);}
  } else if(t.id==='gearlamp'){
    const iron=buildMat(0x3a3f47,.6,.7), brass=buildMat(0xcfa14a,.4,.9);
    addBox(g,0,h*.35,0,.14,h*.7,.14,iron);
    const globe=new THREE.Mesh(new THREE.SphereGeometry(.26, 22, 16),new THREE.MeshStandardMaterial({color:0xffe9b0,emissive:0xffb347,emissiveIntensity:1.4}));globe.position.y=h*.78;g.add(globe);
    const cap=new THREE.Mesh(new THREE.ConeGeometry(.3, .2, 14),iron);cap.position.y=h*.93;g.add(cap);
    addBox(g,0,.06,0,.5,.12,.5,iron);
    const valve=new THREE.Mesh(new THREE.TorusGeometry(.07, .02, 10, 16),brass);valve.position.set(.1,h*.55,.12);valve.rotation.x=Math.PI/2;g.add(valve);
  } else if(t.id==='coppertank'){
    const copper=buildMat(0xb87333,.45,.85);
    const tank=new THREE.Mesh(new THREE.CylinderGeometry(w*.42, w*.42, h, 18),copper);tank.position.y=h/2;g.add(tank);
    for(let i=1;i<4;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(w*.43, .03, 10, 22),buildMat(0x8a5426,.6,.7));ring.rotation.x=Math.PI/2;ring.position.y=i*h/4;g.add(ring);}
    const top=new THREE.Mesh(new THREE.SphereGeometry(w*.42, 20, 12, 0, Math.PI*2, 0, Math.PI/2),buildMat(0xcfa14a,.4,.9));top.position.y=h;g.add(top);
    for(let i=0;i<6;i++){const a=i/6*Math.PI*2;const rv=new THREE.Mesh(new THREE.SphereGeometry(.03, 14, 12),buildMat(0x8a5426,.6,.7));rv.position.set(Math.cos(a)*w*.43,h*.5,Math.sin(a)*d*.43);g.add(rv);}
  } else if(t.id==='camonet'){
    const net=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color:0x4a5d3a,transparent:true,opacity:.9}));net.position.y=h/2;g.add(net);
    for(let i=0;i<14;i++){const leaf=new THREE.Mesh(new THREE.DodecahedronGeometry(.14+rnd()*.12),new THREE.MeshLambertMaterial({color:[0x3e5a2e,0x5a6b3a,0x2e4a26][i%3]}));leaf.position.set((rnd()-.5)*w*.9,h*.6,(rnd()-.5)*d*.9);g.add(leaf);}
  } else if(t.id==='tagwall'){
    addBox(g,0,h/2,0,w,h,d,buildMat(0x8d8d86,.95,0));
    const tagColors=[0xff3d81,0x29c5f6,0xffd93b,0x8a5cff];
    for(let i=0;i<5;i++){const stroke=addBox(g,(rnd()-.5)*w*.7,h*.25+rnd()*h*.5,d/2+.012,.08+rnd()*.3,.05+rnd()*.35,.01,new THREE.MeshLambertMaterial({color:tagColors[i%4]}));stroke.rotation.z=(rnd()-.5)*.8;}
  } else if(t.id==='table'||t.id==='bar'){
    const topH=t.id==='bar'?1.05:.82;addBox(g,0,topH,0,w,.12,d, t.id==='bar'?wood:metal);for(const x of [-w*.42,w*.42])for(const z of [-d*.35,d*.35])addBox(g,x,topH/2,z,.09,topH,.09,metal);
    if(t.id==='bar')addBox(g,0,.48,0,w*.9,.8,d*.82,wood);
  } else if(t.id==='barrier'){
    addBox(g,0,h*.55,0,w*.92,.12,.12,yellow);for(let x=-w*.42;x<=w*.43;x+=.28)addBox(g,x,h*.55,0,.07,.68,.1,metal);for(const x of [-w*.42,w*.42])addBox(g,x,.08,0,.13,.16,.42,black);
  } else if(t.id==='tent'||t.id==='stage'){
    if(t.id==='tent'){
      const roof=new THREE.Mesh(new THREE.ConeGeometry(Math.max(w, d)*.68,h*.55,4),yellow);roof.position.y=h*.72;roof.rotation.y=Math.PI/4;g.add(roof);for(const x of [-w*.42,w*.42])for(const z of [-d*.42,d*.42])addBox(g,x,h*.35,z,.08,h*.7,.08,metal);
    } else {addBox(g,0,.55,0,w,1.1,d,wood);addBox(g,0,1.2,-d*.25,w*1.05,.18,.18,dark);for(const x of [-w*.42,w*.42])addBox(g,x,2, -d*.25,.12,1.6,.12,metal)}
  } else if(t.id==='tentpole') {addBox(g,0,h/2,0,.12,h,.12,metal)}
  else if(t.id==='cablebox'){addBox(g,0,h/2,0,w,h,d,dark);for(let i=-1;i<=1;i++){const c=new THREE.Mesh(new THREE.CircleGeometry(.055, 20),black);c.position.set(i*.13,h*.55,d/2+.012);g.add(c)}}
  else {const bin=new THREE.Mesh(new THREE.CylinderGeometry(w*.42, w*.5, h, 16),dark);bin.position.y=h/2;g.add(bin);addBox(g,0,h,0,w,.08,d,metal)}
  detailModel(t,g);
  g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});return g;
}
function buildGroundPoint(e){buildMouse.set((e.clientX/innerWidth)*2-1,-(e.clientY/innerHeight)*2+1);buildRay.setFromCamera(buildMouse,camera);const hit=buildRay.intersectObject(terrain,false)[0];if(hit)return {x:hit.point.x,z:hit.point.z};if(!buildRay.ray.intersectPlane(buildGroundPlane,buildHit))return null;return {x:buildHit.x,z:buildHit.z}}
function buildVerticalOverlap(a,b){return Math.abs(a.y-b.y)<(a.type.h+b.type.h)*.48}
function buildCanPlace(obj,x,z,y=obj.y,ignore=obj){
  const t=obj.type;
  for(const other of buildObjects){if(other===ignore)continue;const dx=x-other.group.position.x,dz=z-other.group.position.z;const dist=Math.hypot(dx,dz);if(buildVerticalOverlap({y,type:t},{y:other.group.position.y,type:other.type}) && dist < t.r+other.type.r-.08)return false;}
  for(const v of vehicles){
    if(v===obj.vehicle)continue;
    const base=v.y||0, top=base+v.height;
    const verticalOverlap=(y+t.h*.08 < top-.08) && (y+t.h > base+.12);
    if(!verticalOverlap)continue;
    const test={x,z};
    if(pushOBB(test,t.r,v))return false;
  }
  return true;
}
function buildVehicleTopSnap(x,z,y,obj){
  let best=null,bd=Infinity;
  for(const v of vehicles){
    if(v.type==='bike')continue;
    const top=(v.y||0)+v.height;
    const test={x,z};
    if(pushOBB(test,obj.type.r*.72,v)){
      const d=Math.hypot(x-v.pos.x,z-v.pos.z);
      if(d<Math.max(v.hx,v.hz)+obj.type.r && Math.abs(y-top)<1.45 && d<bd){best={x,z,y:top};bd=d;}
    }
  }
  return best;
}
function buildTrySnap(obj,x,z,y){
  if(magnetOn && obj.type.id==='europal'){
    let best=null;
    for(const o of buildObjects){const p=o.group.position;if(o===obj||o.type.id!=='europal'||Math.hypot(x-p.x,z-p.z)>.6)continue;if(!best||p.y>best.y)best=p;}
    if(best)return {x:best.x,z:best.z,y:best.y+obj.type.h};
  }
  if(!magnetOn || obj.type.kind!=='speaker')return {x,z,y};
  let best=null,bd=1.05;
  for(const o of buildObjects){if(o===obj||o.type.kind!=='speaker')continue;
    const ox=o.group.position.x,oz=o.group.position.z,oy=o.group.position.y;
    const sameLevel=Math.abs(y-oy)<.45;
    if(sameLevel){const dx=x-ox,dz=z-oz,dist=Math.hypot(dx,dz);if(dist<bd){let nx=dx, nz=dz;if(dist<.01){nx=1;nz=0}const l=Math.hypot(nx,nz);best={x:ox+nx/l*(obj.type.r+o.type.r-.015),z:oz+nz/l*(obj.type.r+o.type.r-.015),y:oy};bd=dist;}}
    const topY=oy+o.type.h;if(Math.hypot(x-ox,z-oz)<Math.max(.45,o.type.r*.7)&&Math.abs(y-topY)<1.1){best={x:ox,z:oz,y:topY};bd=.01;}
  }
  return best||{x,z,y};
}
function buildCreate(id){
  const t=buildType(id);if(!t)return;
  if((t.vehicleType||t.id==='m_boat')&&!window.__rbGodMode)return toast('Les véhicules se construisent en GOD MODE.');
  const fx=-Math.sin(yaw), fz=-Math.cos(yaw);
  let x=player.position.x+fx*2.6, z=player.position.z+fz*2.6, y=groundY(x,z);
  libre:for(const dist of [2.6,3.6,4.6,5.6,7])for(const ang of [0,.6,-.6,1.2,-1.2,2,-2,Math.PI]){
    const tx=player.position.x-Math.sin(yaw+ang)*dist,tz=player.position.z-Math.cos(yaw+ang)*dist,ty=groundY(tx,tz);
    if(buildCanPlace({type:t},tx,tz,ty,null)){x=tx;z=tz;y=ty;break libre;}
  }
  if(t.vehicleType){
    const vt=t.vehicleType;
    let v;
    if(vt==='crashtender' && typeof rbPolyCar==='function'){
      v=rbPolyCar('crashtender','AirportCrashTender',x,z,yaw,{colorway:'fire-red',turret:'stowed',bumperTurret:true,wear:0.2},0.55);
    } else if(vt==='campervan' && typeof rbPolyCar==='function'){
      v=rbPolyCar('campervan','PopTopCamperVan',x,z,yaw,{colorway:'turquoise'},0.9);
    } else if(vt==='quadbike' && typeof rbPolyCar==='function'){
      v=rbPolyCar('quadbike','RentalQuadBike',x,z,yaw,{colorway:'rental-terracotta'},1);
    } else if(vt==='swimraft' && typeof rbPolyCar==='function'){
      v=rbPolyCar('swimraft','SwimRaft',x,z,yaw,{},1);
    } else if(vt==='hatchback' && typeof rbPolyCar==='function'){
      v=rbPolyCar('hatchback','CompactHatchback',x,z,yaw,{colorway:'civic-red'},1);
    } else if(vt==='taxi' && typeof rbPolyCar==='function'){
      v=rbPolyCar('taxi','CityTaxi',x,z,yaw,{colorway:'taxi-yellow'},1);
    } else if(vt==='telehandler' && typeof rbTelehandler==='function'){
      v=rbTelehandler(x,z,yaw);
    } else {
      v=makeVehicle(vt,x,z,yaw);
    }
    v.rbGodId='built_vehicle_'+Date.now()+'_'+Math.random().toString(36).slice(2,8);
    v.rbGodBuilt=true;v.rbGodOriginalPosition={x,z,ry:yaw};rbBuiltVehicles.push(v);
    const o=buildGodVehicleObject(v);
    selectedBuild=o;carriedBuild=null;buildUpdateSelection();
    saveGameState();buildSetStatus(t.name+' construit en GOD MODE.');
    return;
  }
  const g=makeBuildModel(t);g.position.set(x,y,z);scene.add(g);
  if(t.id==='gearlamp'){const pl=new THREE.PointLight(0xffb347,.9,14);pl.position.y=t.h*.78;g.add(pl);}
  else if(t.id==='steamgen'){const fl=new THREE.PointLight(0xff7a2a,.7,10);fl.position.y=t.h*.5;g.add(fl);}
  const o={id:'build_'+Date.now()+'_'+Math.random(),type:t,group:g,y};
  buildObjects.push(o);buildRegisterBoat(o);selectedBuild=o;carriedBuild=null;buildUpdateSelection();buildUpdateCables();buildUpdateAvailability(0);if(typeof saveGameState==='function')saveGameState();
  if(typeof rbRegisterAnimal==='function')rbRegisterAnimal(o);
  buildSetStatus(t.name+' créé à distance devant toi.');
}
function buildCarry(){
  const target=nearbyCarryBuild;
  if(!target)return toast('Aucun objet à portée');
  buildUnregisterBoat(target);
  selectedBuild=target;carriedBuild=target;buildVelocities.delete(carriedBuild);
  document.body.classList.add('carrying');
  buildCreatePreview(carriedBuild);
  buildUpdateSelection();buildSetStatus(target.type.name+' porté. L’aperçu blanc indique où il sera posé.');
  buildUpdateCarryButton();
}
function buildCreatePreview(obj){
  buildRemovePreview();
  if(!obj)return;
  buildPreview=obj.group.clone(true);
  buildPreview.traverse(m=>{
    if(!m.isMesh)return;
    const makeGhost=mat=>new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.30,depthWrite:false,wireframe:false,side:THREE.DoubleSide});
    m.material=Array.isArray(m.material)?m.material.map(makeGhost):makeGhost(m.material);
    m.castShadow=false;m.receiveShadow=false;
  });
  buildPreview.renderOrder=5;scene.add(buildPreview);
}
function buildRemovePreview(){if(buildPreview){scene.remove(buildPreview);buildPreview=null;}}
function buildPlacementPoint(o){
  const fx=-Math.sin(yaw),fz=-Math.cos(yaw);
  let x=player.position.x+fx*1.65,z=player.position.z+fz*1.65;
  const floor=groundY(x,z),jumpHeight=Math.max(0,player.position.y-groundY(player.position.x,player.position.z));
  let y=floor+(jumpHeight>.28?jumpHeight:0);
  const vehicleSnap=buildVehicleTopSnap(x,z,y,o);
  if(vehicleSnap){x=vehicleSnap.x;z=vehicleSnap.z;y=vehicleSnap.y;}
  else {const snap=buildTrySnap(o,x,z,y);x=snap.x;z=snap.z;y=snap.y;if(gridOn){x=Math.round(x*2)/2;z=Math.round(z*2)/2;y=groundY(x,z);}if(jumpHeight>.28&&Math.abs(y-(floor+jumpHeight))<.02)y=floor;}
  if(!buildCanPlace(o,x,z,y,o)&&!vehicleSnap){x+=fx*.9;z+=fz*.9;y=groundY(x,z);}
  return {x,z,y,valid:buildCanPlace(o,x,z,y,o)};
}
function buildUpdateCarryButton(){
  const btn=$('bCarry');
  const available=!carriedBuild&&!document.body.classList.contains('driving')&&!!nearbyCarryBuild;
  btn.classList.toggle('available',available);
  if(nearbyCarryBuild&&available){btn.title='Porter : '+nearbyCarryBuild.type.name;}
}
function buildUpdateAvailability(dt=0){
  buildHighlightPulse+=dt;
  for(const o of buildObjects)if(o!==carriedBuild&&!buildVelocities.has(o))buildRegisterBoat(o);
  let nearest=null,best=3.15;
  if(!carriedBuild&&!document.body.classList.contains('driving')){
    for(const o of buildObjects){
      const p=o.group.position,d=Math.hypot(p.x-player.position.x,p.z-player.position.z);
      if(d<best){best=d;nearest=o;}
    }
  }
  if(nearest!==nearbyCarryBuild){nearbyCarryBuild=nearest;buildUpdateSelection();}
  if(nearbyCarryBuild && nearbyCarryBuild!==carriedBuild){
    const pulse=.05+(.05*(.5+.5*Math.sin(buildHighlightPulse*4)));
    nearbyCarryBuild.group.traverse(m=>{if(m.isMesh&&m.material&&!Array.isArray(m.material)&&m.material.emissive){m.material.emissive.setHex(0xffc45a);m.material.emissiveIntensity=pulse;}});
  }
  buildUpdateCarryButton();
}
function buildPlace(){
  if(!carriedBuild)return toast('Tu ne portes aucun objet');
  const o=carriedBuild,point=buildPlacementPoint(o);
  if(!point.valid){buildSetStatus('Emplacement occupé : déplace-toi pour trouver une place libre.');return;}
  o.group.position.set(point.x,point.y,point.z);o.y=point.y;
  if (typeof addFlattenZone === 'function') {
    const r = (o.type && o.type.r ? o.type.r : 1.2) * 2.1 + 1.8;
    addFlattenZone(point.x, point.z, r, point.y);
  }
  buildRegisterBoat(o);
  if(typeof rbRegisterAnimal==='function')rbRegisterAnimal(o);
  carriedBuild=null;buildRemovePreview();document.body.classList.remove('carrying');
  buildUpdateCables();buildUpdateSelection();buildSetStatus('Objet posé à l’emplacement indiqué.');
  nearbyCarryBuild=null;buildUpdateCarryButton();if(typeof saveGameState==='function')saveGameState();
}
function buildThrow(){
  if(!carriedBuild)return toast('Tu ne portes aucun objet');
  const o=carriedBuild,fx=-Math.sin(yaw),fz=-Math.cos(yaw);
  o.group.position.set(player.position.x+fx*1.45,player.position.y+1.15,player.position.z+fz*1.45);
  buildVelocities.set(o,new THREE.Vector3(fx*7,4.2,fz*7));carriedBuild=null;buildRemovePreview();document.body.classList.remove('carrying');buildSetStatus('Objet jeté !');buildUpdateCarryButton();
}
function updateBuildPhysics(dt){
  if(carriedBuild){
    const fx=-Math.sin(yaw),fz=-Math.cos(yaw);
    const x=player.position.x+fx*1.55,z=player.position.z+fz*1.55;
    carriedBuild.group.position.set(x,player.position.y+1.05,z);
    if(buildPreview){const pt=buildPlacementPoint(carriedBuild);buildPreview.position.set(pt.x,pt.y,pt.z);buildPreview.rotation.copy(carriedBuild.group.rotation);buildPreview.traverse(m=>{if(m.isMesh&&m.material){const mats=Array.isArray(m.material)?m.material:[m.material];mats.forEach(mat=>mat.color.setHex(pt.valid?0xffffff:0xff7777));}});}
    buildUpdateCables();
  }
  for(const [o,v] of buildVelocities){const p=o.group.position;p.x+=v.x*dt;p.y+=v.y*dt;p.z+=v.z*dt;v.y-=12*dt;
    const floor=groundY(p.x,p.z);if(p.y<=floor){p.y=floor;v.y=0;v.x*=.35;v.z*=.35;if(Math.hypot(v.x,v.z)<.25){buildVelocities.delete(o);buildRegisterBoat(o);}}
    for(const other of buildObjects){if(other===o||other===carriedBuild)continue;const dx=p.x-other.group.position.x,dz=p.z-other.group.position.z,dist=Math.hypot(dx,dz),min=o.type.r+other.type.r;if(Math.abs(p.y-other.group.position.y)<(o.type.h+other.type.h)*.45&&dist<min&&dist>.001){p.x=other.group.position.x+dx/dist*min;p.z=other.group.position.z+dz/dist*min;v.x*=.25;v.z*=.25;}}
    for(const vehicle of vehicles){
      const vertical=p.y+o.type.h*.5>(vehicle.y||0)+.08 && p.y<(vehicle.y||0)+vehicle.height;
      if(vertical){if(pushOBB(p,o.type.r,vehicle)){v.x*=.2;v.z*=.2;}}
    }
  }
  if(buildVelocities.size)buildUpdateCables();
  buildUpdateAvailability(dt);
}
function buildGodDecorObjects(){
  return decor.filter(g=>g.visible&&g.userData.rbGodDecorId&&!g.userData.rbGodWorldRock).map(g=>{
    if(!g.userData.rbGodBuildObject){
      const obstacle=g.userData.rbGodObstacle;
      g.userData.rbGodBuildObject={id:g.userData.rbGodDecorId,type:{id:'world_decor',name:'Décor du monde',h:obstacle?.h||1,r:obstacle?.r||.6},group:g,y:g.position.y,worldDecor:true,obstacle};
    }
    return g.userData.rbGodBuildObject;
  });
}
function buildGodVehicleObject(v){
  if(!v.rbGodBuildObject){
    const type=buildType('vehicle_'+v.type);
    if(!type)return null;
    v.rbGodBuildObject={id:v.rbGodId,type,group:v.g,y:v.y||groundY(v.pos.x,v.pos.z),vehicle:v,worldVehicle:true,builtVehicle:!!v.rbGodBuilt};
  }
  return v.rbGodBuildObject;
}
function buildGodVehicleObjects(){
  const targets=vehicles.filter(v=>v!==driving&&v.g.visible).map(buildGodVehicleObject).filter(Boolean);
  const st=window.__rbSoundTruck;
  if(st&&!st.boarded&&st.g.visible){
    if(!st.rbGodBuildObject)st.rbGodBuildObject={id:'world_sound_truck',type:buildType('vehicle_truck'),group:st.g,y:st.y,vehicle:st,worldVehicle:true,soundTruck:true};
    targets.push(st.rbGodBuildObject);
  }
  return targets;
}
function buildGodNpcObjects(){
  return rbNpcs.filter(n=>n.g.visible).map(n=>{
    if(!n.rbGodBuildObject)n.rbGodBuildObject={id:n.id,type:{id:'world_npc',name:'PNJ',h:2,r:.45},group:n.g,y:n.g.position.y,npc:n,worldNpc:true};
    return n.rbGodBuildObject;
  });
}
function buildUpdateSelection(){const targets=buildObjects.concat(godMovableRocks,window.__rbGodMode?[...buildGodDecorObjects(),...buildGodVehicleObjects(),...buildGodNpcObjects()]:[]);for(const o of targets){const hi=o!==carriedBuild&&o===nearbyCarryBuild, sel=o!==carriedBuild&&o===selectedBuild;o.group.traverse(m=>{if(m.isMesh&&m.material&&!Array.isArray(m.material)&&m.material.emissive){if(m.material.userData.glow===undefined)m.material.userData.glow={c:m.material.emissive.getHex(),i:m.material.emissiveIntensity};const g0=m.material.userData.glow;m.material.emissive.setHex(hi?0xffc45a:(sel?0x332200:g0.c));m.material.emissiveIntensity=hi ? .06 : (sel ? .12 : g0.i);}})} }
function buildRemove(o){if(!o)return;if(o.worldRock||o.worldDecor||o.worldVehicle||o.worldNpc)return toast('Les éléments du monde ne peuvent pas être supprimés.');if(o.vehicle===driving)return toast('Descends du bateau avant de le supprimer.');buildUnregisterBoat(o);if(carriedBuild===o){carriedBuild=null;buildRemovePreview();document.body.classList.remove('carrying');buildUpdateCarryButton();}buildVelocities.delete(o);scene.remove(o.group);const i=buildObjects.indexOf(o);if(i>=0)buildObjects.splice(i,1);selectedBuild=null;buildUpdateCables();buildUpdateSelection();buildSetStatus('Objet supprimé.');if(typeof saveGameState==='function')saveGameState();}
function buildUpdateCables(){for(const c of buildCables){scene.remove(c)}buildCables.length=0;const speakers=buildObjects.filter(o=>o.type.kind==='speaker');
  for(let i=0;i<speakers.length;i++)for(let j=i+1;j<speakers.length;j++){const a=speakers[i],b=speakers[j],pa=a.group.position,pb=b.group.position;const dx=pa.x-pb.x,dz=pa.z-pb.z,dy=(pa.y+a.type.h*.55)-(pb.y+b.type.h*.55);if(Math.hypot(dx,dz)<a.type.r+b.type.r+.22&&Math.abs(dy)<Math.max(a.type.h,b.type.h)*.85){const start=new THREE.Vector3(pa.x,pa.y+a.type.h*.55,pa.z),end=new THREE.Vector3(pb.x,pb.y+b.type.h*.55,pb.z);const mid=start.clone().lerp(end,.5);mid.y+=.16;const curve=new THREE.QuadraticBezierCurve3(start,mid,end);const cable=new THREE.Mesh(new THREE.TubeGeometry(curve,12,.025,6,false),new THREE.MeshStandardMaterial({color:0xb87333,roughness:.5,metalness:.7}));cable.castShadow=true;scene.add(cable);buildCables.push(cable);}}
}
function buildMoveObject(o,x,z){
  let y=groundY(x,z);
  if(!o.worldDecor&&!o.worldVehicle&&!o.worldNpc){const snap=buildTrySnap(o,x,z,y);x=snap.x;z=snap.z;y=snap.y;}
  if(gridOn){x=Math.round(x*2)/2;z=Math.round(z*2)/2;y=groundY(x,z);}
  if(!o.worldDecor&&!o.worldVehicle&&!o.worldNpc&&!buildCanPlace(o,x,z,y,o)){buildSetStatus('Collision : espace déjà occupé.');return false;}
  if(o.worldVehicle){
    const v=o.vehicle;
    v.pos.x=x;v.pos.z=z;v.speed=0;v.steer=0;v.h=o.group.rotation.y;v.md=v.h;
    if(o.soundTruck){v.godParked=true;v.y=y;window.__rbSoundTruckPosition={x,z,ry:v.h};}
    else {y=v.type==='helicopter'?y+1.25:v.type==='boat'&&terrainY(x,z)<WL-.25?WL-.15:y;v.y=y;}
    o.group.position.set(x,y,z);o.y=y;
  }else if(o.worldNpc){
    o.npc.path=null;o.npc.speed=0;o.npc.rbGodMoved=true;
    if(o.npc.part)rbAnim(o.npc.part,'Idle');
    o.group.position.set(x,y,z);o.npc.g.rotation.y=o.group.rotation.y;o.y=y;
    window.__rbNpcPositions[o.id]={x,z,ry:o.group.rotation.y};
  }else{o.group.position.set(x,y,z);o.y=y;buildSyncBoat(o);}
  if((o.worldRock||o.worldDecor)&&o.obstacle){o.obstacle.x=x;o.obstacle.z=z;_obsHashCount=-1;}
  if(o.worldRock)window.__rbRockPositions[o.id]={x,z,ry:o.group.rotation.y};
  if(o.worldDecor)window.__rbDecorPositions[o.id]={x,z,ry:o.group.rotation.y};
  if(o.worldVehicle&&!o.builtVehicle&&!o.soundTruck)window.__rbVehiclePositions[o.id]={x,z,y,ry:o.group.rotation.y};
  buildUpdateCables();return true;
}
function buildCommitTransform(o){if(o.soundTruck)window.__rbSoundTruckPosition={x:o.vehicle.pos.x,z:o.vehicle.pos.z,ry:o.group.rotation.y};if(o.worldRock||o.worldDecor||o.worldVehicle||o.worldNpc)saveGameState();else rbBroadcastBuild('move',o);}
function buildPointerDown(e){if(!buildOpen||(e.clientX<innerWidth*.4&&!selectedBuild&&!window.__rbGodMode))return false;if(e.target.closest('#buildPanel')||e.target.closest('#buildBtn')||e.target.closest('#bag'))return false;const p=buildGroundPoint(e);if(!p)return true;
  const targets=window.__rbGodMode?buildObjects.concat(godMovableRocks,buildGodDecorObjects(),buildGodVehicleObjects(),buildGodNpcObjects()):buildObjects;
  buildRay.setFromCamera(buildMouse,camera);const hits=buildRay.intersectObjects(targets.map(o=>o.group),true);
  if(hits.length){let root=hits[0].object;while(root.parent&&root.parent!==scene)root=root.parent;const o=targets.find(v=>v.group===root);if(o){selectedBuild=o;buildUpdateSelection();buildDragId=e.pointerId;buildPointer=e.pointerId;buildMoveObject(o,p.x,p.z);if(o.worldRock)buildSetStatus('Rocher sélectionné : fais-le glisser pour le déplacer.');else if(o.worldDecor)buildSetStatus('Décor sélectionné : fais-le glisser pour le déplacer.');else if(o.worldVehicle)buildSetStatus('Véhicule sélectionné : fais-le glisser pour le déplacer.');else if(o.worldNpc)buildSetStatus('PNJ sélectionné : fais-le glisser pour le déplacer.');e.preventDefault();return true;}}
  if(buildMode){buildCreate(buildMode);e.preventDefault();return true;}selectedBuild=null;buildUpdateSelection();return true;
}
function handleBuildPointerDown(e){return buildPointerDown(e)}
let rbLastDragSync=0;
function handleBuildPointerMove(e){if(buildPointer!==e.pointerId||!selectedBuild)return false;const p=buildGroundPoint(e);if(p&&buildMoveObject(selectedBuild,p.x,p.z)){const now=performance.now();if(now-rbLastDragSync>360){rbLastDragSync=now;if(!selectedBuild.worldRock&&!selectedBuild.worldDecor&&!selectedBuild.worldVehicle&&!selectedBuild.worldNpc)rbBroadcastBuild('move',selectedBuild);}}e.preventDefault();return true}
function handleBuildPointerUp(e){if(buildPointer!==e.pointerId)return false;if(selectedBuild){if(selectedBuild.worldRock||selectedBuild.worldDecor||selectedBuild.worldVehicle||selectedBuild.worldNpc)saveGameState();else rbBroadcastBuild('move',selectedBuild);}buildPointer=null;buildDragId=null;return true}
function buildToggle(v){buildOpen=v;$('buildPanel').classList.toggle('open',v);$('buildBtn').style.background=v?'rgba(255,211,107,.35)':'var(--panel)';document.body.classList.toggle('building',v);if(!v)buildMode=null;}