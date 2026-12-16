
// Étoiles et lucioles : deux buffers Points fixes, aucune entité individuelle.
const extStarPos=new Float32Array(1800*3),extFirePos=new Float32Array(120*3);for(let i=0;i<1800;i++){const a=Math.random()*Math.PI*2,r=80+Math.random()*330;extStarPos[i*3]=Math.cos(a)*r;extStarPos[i*3+1]=35+Math.random()*100;extStarPos[i*3+2]=Math.sin(a)*r;}const extStarGeo=new THREE.BufferGeometry();extStarGeo.setAttribute('position',new THREE.BufferAttribute(extStarPos,3));const extStars=new THREE.Points(extStarGeo,new THREE.PointsMaterial({color:0xdce9ff,size:1.15,transparent:true,opacity:0,depthWrite:false}));scene.add(extStars);const extForest=BIOMES.find(b=>b.id==='forest');for(let i=0;i<120;i++){const a=Math.random()*Math.PI*2,r=Math.sqrt(Math.random())*(extForest?.r||50);extFirePos[i*3]=(extForest?.cx||0)+Math.cos(a)*r;extFirePos[i*3+1]=groundY(extFirePos[i*3],(extForest?.cz||0)+Math.sin(a)*r)+.5+Math.random()*2;extFirePos[i*3+2]=(extForest?.cz||0)+Math.sin(a)*r;}const extFireGeo=new THREE.BufferGeometry();extFireGeo.setAttribute('position',new THREE.BufferAttribute(extFirePos,3));const extFireflies=new THREE.Points(extFireGeo,new THREE.PointsMaterial({color:0xc9ff68,size:2.2,transparent:true,opacity:0,depthWrite:false}));scene.add(extFireflies);
const extParticles=[];function extSpawnParticle(pos,color=0xffffff){if(extParticles.length>120)return;const m=new THREE.Sprite(new THREE.SpriteMaterial({color,transparent:true,opacity:.55,depthWrite:false}));m.position.copy(pos);m.scale.set(.12,.12,1);scene.add(m);extParticles.push({m,t:0,life:1.5});}
const oldBuildCreate=buildCreate;buildCreate=function(id){oldBuildCreate(id);const o=buildObjects[buildObjects.length-1];if(o&&o.type.id===id){if(id==='campfire'||id==='flare')o.group.userData.particleAt=performance.now();if(id==='signboard'){const txt=prompt('Texte de l’enseigne (max. 24 caractères) :','FREE PARTY');if(txt){const c=o.group.userData.signCanvas,ctx=c.getContext('2d');ctx.clearRect(0,0,512,256);ctx.fillStyle='#18202a';ctx.fillRect(0,0,512,256);ctx.strokeStyle='#ffd93b';ctx.lineWidth=12;ctx.strokeRect(8,8,496,240);ctx.fillStyle='#fff';ctx.font='bold 46px sans-serif';ctx.textAlign='center';ctx.fillText(txt.slice(0,24),256,145);o.group.traverse(m=>{if(m.material?.map)m.material.map.needsUpdate=true;});}}unlockAchievement('firstBuild','Premier objet construit','');}};


// Salles privées PeerJS indépendantes du salon public historique.
let rbPrivatePeer=null,rbPrivateHost=false,rbPrivateLinks=new Set(),rbPrivateCode='',rbActionTimes=[],rbPlayerSyncTimer=0;
const rbLocalId='rb_'+Math.random().toString(36).slice(2,10),rbRemotePlayers=new Map();
function rbRemoteAvatar(id,name){let o=rbRemotePlayers.get(id);if(o)return o;const g=new THREE.Group();const body=new THREE.Mesh(new THREE.CylinderGeometry(.28, .34, 1.15, 14),M(0xffd43b));body.position.y=.62;const head=new THREE.Mesh(new THREE.SphereGeometry(.25, 16, 12),M(0xd9a37c));head.position.y=1.38;g.add(body,head);const c=document.createElement('canvas');c.width=384;c.height=72;const ctx=c.getContext('2d');ctx.font='bold 30px sans-serif';ctx.textAlign='center';ctx.fillStyle='#101522cc';ctx.fillRect(4,4,376,64);ctx.fillStyle='#fff';ctx.fillText(String(name||'Joueur').slice(0,18),192,48,360);const tag=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false}));tag.position.y=2;tag.scale.set(2.4,.45,1);g.add(tag);scene.add(g);o={g,last:Date.now(),target:new THREE.Vector3(),ry:0};rbRemotePlayers.set(id,o);return o;}
function rbRemoveRemote(id){const o=rbRemotePlayers.get(id);if(o){scene.remove(o.g);o.g.traverse(q=>{q.geometry?.dispose?.();if(q.material){if(Array.isArray(q.material))q.material.forEach(m=>m.dispose());else q.material.dispose();}});rbRemotePlayers.delete(id);}}
function rbPrivateSend(msg){if(!rbPrivatePeer||rbPrivatePeer.id===null||!rbPrivatePeer.open)return;if(msg.t==='b'){const now=performance.now();rbActionTimes=rbActionTimes.filter(t=>now-t<1000);if(rbActionTimes.length>=3)return;rbActionTimes.push(now);}for(const c of rbPrivateLinks)if(c.open)c.send(msg);}
function rbWorldSnapshot(){
  saveGameState();
  const raw=safeStorage.get(SAVE_KEY);if(!raw)return null;
  const d=JSON.parse(raw);
  return {t:'w',from:rbLocalId,objects:d.objects||[],decorPositions:d.decorPositions||{},rockPositions:d.rockPositions||{},vehiclePositions:d.vehiclePositions||{},builtVehicles:d.builtVehicles||[],npcPositions:d.npcPositions||{}};
}
function rbSendWorld(c){try{const w=rbWorldSnapshot();if(!w)return;if(c)c.open&&c.send(w);else for(const l of rbPrivateLinks)if(l.open)l.send(w);}catch(e){console.warn('Envoi de la map impossible',e);}}
function rbApplyWorld(m){
  window.__rbGuestSynced=true;
  const fin=Number.isFinite;
  for(const g of decor){const id=g.userData.rbGodDecorId;if(!id)continue;const r=m.decorPositions&&m.decorPositions[id],o=g.userData.rbGodOriginalPosition;if(r)applyGodDecorPosition(g,r);else if(o&&!g.userData.rbGodWorldRock)applyGodDecorPosition(g,{x:o.x,z:o.z,ry:o.ry});}
  for(const r of godMovableRocks){const p=m.rockPositions&&m.rockPositions[r.id];if(p&&fin(p.x)&&fin(p.z)){r.group.position.set(p.x,groundY(p.x,p.z),p.z);if(fin(p.ry))r.group.rotation.y=p.ry;if(r.obstacle){r.obstacle.x=p.x;r.obstacle.z=p.z;}}}
  for(const v of vehicles){if(v===driving||v.rbGodBuilt)continue;const p=m.vehiclePositions&&m.vehiclePositions[v.rbGodId];if(p&&fin(p.x)&&fin(p.z)){v.pos.x=p.x;v.pos.z=p.z;if(fin(p.y))v.y=p.y;if(fin(p.ry))v.h=p.ry;v.g.position.set(v.pos.x,v.y,v.pos.z);v.g.rotation.y=v.h;}}
  for(const n of rbNpcs){const p=m.npcPositions&&m.npcPositions[n.id];if(p&&fin(p.x)&&fin(p.z)){n.g.position.x=p.x;n.g.position.z=p.z;if(fin(p.ry))n.g.rotation.y=p.ry;n.rbGodMoved=true;}}
  for(const item of (m.builtVehicles||[]).slice(0,100)){
    if(!VEH[item.type]||!fin(item.x)||!fin(item.z)||vehicles.some(v=>v.rbGodId===item.id))continue;
    try{const v=makeVehicle(item.type,item.x,item.z,Number(item.ry)||0);v.rbGodId=typeof item.id==='string'?item.id:'built_vehicle_sync_'+rbBuiltVehicles.length;v.rbGodBuilt=true;v.rbGodOriginalPosition={x:item.x,z:item.z,ry:Number(item.ry)||0};if(fin(item.y))v.y=item.y;v.g.position.set(v.pos.x,v.y,v.pos.z);v.g.rotation.y=v.h;rbBuiltVehicles.push(v);}catch(e){}
  }
  for(const item of (m.objects||[]).slice(0,250)){
    const t=buildType(item.type);if(!t||!fin(item.x)||!fin(item.z))continue;
    let o=buildObjects.find(x=>x.id===item.id);
    if(!o){try{const g=makeBuildModel(t);scene.add(g);o={id:item.id||('sync_'+Math.random()),type:t,group:g,y:item.y};buildObjects.push(o);buildRegisterBoat(o);}catch(e){continue;}}
    o.group.position.set(item.x,fin(item.y)?item.y:groundY(item.x,item.z),item.z);o.group.rotation.y=Number(item.ry)||0;o.y=o.group.position.y;
    if(item.color)o.group.traverse(q=>{if(q.material&&q.material.color)q.material.color.set(item.color);});
  }
  buildUpdateCables();
  extToast('Map de l\'hôte synchronisée');
}
function rbPrivateWire(c){rbPrivateLinks.add(c);if(rbPrivateHost){if(c.open)rbSendWorld(c);else c.on('open',()=>rbSendWorld(c));}c.on('data',m=>{if(!m||m.from===rbLocalId)return;if(m.t==='w'){if(!rbPrivateHost)rbApplyWorld(m);return;}if(rbPrivateHost)for(const other of rbPrivateLinks)if(other!==c&&other.open)other.send(m);if(m.t==='p'){const o=rbRemoteAvatar(m.from,m.name);o.target.set(Number(m.x)||0,Number(m.y)||0,Number(m.z)||0);o.ry=Number(m.ry)||0;o.last=Date.now();return;}if(m.t!=='b')return;const now=performance.now();rbActionTimes=rbActionTimes.filter(t=>now-t<1000);if(rbActionTimes.length>=3)return;rbActionTimes.push(now);let o=buildObjects.find(x=>x.id===m.id);if(m.action==='delete'){if(o)buildRemove(o);return;}if(!o){const t=buildType(m.type);if(!t)return;const g=makeBuildModel(t);o={id:m.id,type:t,group:g,y:m.y};scene.add(g);buildObjects.push(o);}if(['create','move','place','throw','carry'].includes(m.action)){o.group.position.set(Number(m.x)||0,Number(m.y)||0,Number(m.z)||0);o.group.rotation.y=Number(m.ry)||0;o.y=o.group.position.y;if(m.color){o.group.traverse(q=>{if(q.material?.color)q.material.color.set(m.color);});}buildUpdateCables();}}
);c.on('close',()=>{rbPrivateLinks.delete(c);if(!rbPrivateHost)for(const id of [...rbRemotePlayers.keys()])rbRemoveRemote(id);});}
function rbCreateRoom(){if(!window.Peer)return extToast('PeerJS indisponible');const code=Math.random().toString(36).slice(2,6).toUpperCase().replace(/[0-9]/g,'A');rbPrivateCode=code;safeStorage.set('raveRoomCode',code);if(rbPrivatePeer)rbPrivatePeer.destroy();rbPrivateLinks.clear();window.__rbGuestSynced=false;rbPrivateHost=true;rbPrivatePeer=new Peer('rave-'+code,RB_PEER_OPTS);rbPrivatePeer.on('connection',rbPrivateWire);rbPrivatePeer.on('open',()=>extToast('Partie : '+code+' — partage ce code'));rbPrivatePeer.on('error',()=>extToast('Impossible de créer la salle'));}
function rbJoinRoom(code){code=String(code||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,4);if(code.length!==4)return extToast('Entre un code de 4 lettres');if(!window.Peer)return extToast('PeerJS indisponible');rbPrivateCode=code;safeStorage.set('raveRoomCode',code);if(rbPrivatePeer)rbPrivatePeer.destroy();rbPrivateLinks.clear();rbPrivateHost=false;rbPrivatePeer=new Peer(undefined,RB_PEER_OPTS);rbPrivatePeer.on('open',()=>{const c=rbPrivatePeer.connect('rave-'+code);rbPrivateWire(c);c.on('open',()=>extToast('Connecté à la partie '+code));c.on('error',()=>extToast('Connexion à la salle impossible'));});rbPrivatePeer.on('error',()=>extToast('PeerJS hors ligne'));}
$x('roomCreate').onclick=rbCreateRoom;$x('roomJoin').onclick=()=>rbJoinRoom($x('roomCode').value);{const rc=safeStorage.get('raveRoomCode');if(rc)$x('roomCode').value=rc;}
function rbBroadcastBuild(action,o){if(!o)return;rbPrivateSend({t:'b',from:rbLocalId,action,type:o.type.id,x:o.group.position.x,y:o.group.position.y,z:o.group.position.z,ry:o.group.rotation.y,color:o.group.userData.customColor||null,id:o.id});}
function rbUpdatePrivatePlayers(dt,pl){rbPlayerSyncTimer-=dt;if(rbPlayerSyncTimer<=0){rbPlayerSyncTimer=.12;if(rbPrivatePeer&&rbPrivatePeer.id!==null&&rbPrivatePeer.open)rbPrivateSend({t:'p',from:rbLocalId,name:charConfig.pseudo,x:pl.position.x,y:pl.position.y,z:pl.position.z,ry:pl.rotation.y});}const now=Date.now();for(const [id,o] of rbRemotePlayers){if(now-o.last>6500){rbRemoveRemote(id);continue;}o.g.position.lerp(o.target,Math.min(1,dt*12));o.g.rotation.y+=Math.atan2(Math.sin(o.ry-o.g.rotation.y),Math.cos(o.ry-o.g.rotation.y))*Math.min(1,dt*10);}}
const rbBuildCreateOriginal=buildCreate;buildCreate=function(id){rbBuildCreateOriginal(id);const o=buildObjects[buildObjects.length-1];if(o&&o.type.id===id)rbBroadcastBuild('create',o);};
const rbBuildPlaceOriginal=buildPlace;buildPlace=function(){const o=carriedBuild;rbBuildPlaceOriginal();if(o&&!carriedBuild)rbBroadcastBuild('place',o);};
const rbBuildCarryOriginal=buildCarry;buildCarry=function(){const o=nearbyCarryBuild;rbBuildCarryOriginal();if(o&&carriedBuild===o)rbBroadcastBuild('carry',o);};
const rbBuildThrowOriginal=buildThrow;buildThrow=function(){const o=carriedBuild;rbBuildThrowOriginal();if(o)rbBroadcastBuild('throw',o);};
const rbBuildRemoveOriginal=buildRemove;buildRemove=function(o){if(o)rbPrivateSend({t:'b',from:rbLocalId,action:'delete',id:o.id});rbBuildRemoveOriginal(o);};

// ---------- Boucle principale ----------
let yaw = 0, pitch = 0.35, walkT = 0, vy = 0, grounded = true, crouchK = 1;
let DIST = 9.5; const SPEED = 6;
const clock = new THREE.Clock();
const angDiff = (a, b) => Math.atan2(Math.sin(a-b), Math.cos(a-b));

function loop() {
  if (fatal) return;
  requestAnimationFrame(loop);
  const dt = Math.min(clock.getDelta(), 0.05);
  if (typeof rbAfterVehicleUpdate === 'function') try { rbAfterVehicleUpdate(dt); } catch (_) {}

  if (document.getElementById('customScreen').classList.contains('open')) {
    if (!prevDragging) prevYaw += dt * 0.55;
    previewRig.root.rotation.y = prevYaw;
    rbAvatarUpdate(previewRig, dt, "Idle");
    prevRenderer.render(prevScene, prevCam);
    return;
  }
  if (extPaused) { render(); return; }
  if (invOpen && previewRig && previewRig.root.parent === prevScene && prevRenderer.domElement.parentElement === document.getElementById('invPreview')) {
    if (!prevDragging) prevYaw += dt * 0.4;
    previewRig.root.rotation.y = prevYaw;
    rbAvatarUpdate(previewRig, dt, "Idle");
    prevRenderer.render(prevScene, prevCam);
  }

  let mx = move.x, my = move.y, lx = look.x, ly = look.y;
  const jumpPressed = !plugged && (act.jump || keys[' ']);
  if (jumpPressed && grounded && !invOpen && !driving && gameStarted) { vy = 8.5; grounded = false; act.crouch = false; syncBtns(); }
  act.jump = false;
  const crouching = false; // action se baisser retirée
  const running = (act.run || keys['shift']) && !exhausted && !crouching && !driving;
  if (keys['d']) mx += 1; if (keys['a'] || keys['q']) mx -= 1;
  if (keys['s']) my += 1; if (keys['w'] || keys['z']) my -= 1;
  if (keys['arrowright']) lx += 1; if (keys['arrowleft']) lx -= 1;
  if (keys['arrowdown']) ly += 1; if (keys['arrowup']) ly -= 1;

  if (invOpen || !gameStarted) { mx = my = lx = ly = 0; }
  if (plugged) mx = my = 0;
  djUpdate(dt, player.position, !!driving);
  netUpdate(dt, player);
  rbUpdatePrivatePlayers(dt, player);
  mapUpdate(dt, player);

  if (lx !== 0 || ly !== 0) camOrbitTimer = 1.6;
  if (camId === null && camOrbitTimer > 0) camOrbitTimer = Math.max(0, camOrbitTimer - dt);

  yaw -= lx * 2.8 * dt;
  if (!driving && camId === null && lx === 0 && gameStarted) {
    const f = Math.max(0, Math.min(1, .4 - my));
    yaw -= mx * f * Math.min(1, Math.hypot(mx, my)) * 1.3 * dt;
  }
  pitch = Math.max(driving ? 0.12 : -0.1, Math.min(1.25, pitch + ly * 1.6 * dt));

  const mag = driving ? 0 : Math.min(1, Math.hypot(mx, my));
  if (mag > 0.08) {
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    let dx = fx * -my + rx * mx, dz = fz * -my + rz * mx;
    const l = Math.hypot(dx, dz); dx /= l; dz /= l;
    const bio = biomeAt(player.position.x, player.position.z);
    if (gameStarted) announceBiome(bio);
    const sp = SPEED * (crouching ? .45 : running ? 1.8 : 1) * bio.speed * (window.__rbGodSpeed ? 3 : 1);
    const px0 = player.position.x, pz0 = player.position.z;
    player.position.x += dx * sp * mag * dt;
    player.position.z += dz * sp * mag * dt;

    const playerY = player.position.y;
    if (!window.__rbGodFlight) for (const obj of nearbyBuilds(player.position.x,player.position.z,4)) {
      if(obj===carriedBuild) continue;
      const op = obj.group.position;
      const verticalHit = playerY < op.y + obj.type.h && playerY + 1.8 * charConfig.height > op.y;
      if (verticalHit && Math.hypot(player.position.x - op.x, player.position.z - op.z) < obj.type.r + .42) {
        player.position.x = px0; player.position.z = pz0; break;
      }
    }
    if (grounded && !window.__rbGodFlight) {
      const stp = Math.hypot(player.position.x - px0, player.position.z - pz0);
      if (stp > 1e-5 && (groundY(player.position.x, player.position.z) - groundY(px0, pz0)) / stp > 1.3) { player.position.x = px0; player.position.z = pz0; }
    }
    clampWorldBounds(player.position, 0);
    const target = Math.atan2(dx, dz);
    player.rotation.y += angDiff(target, player.rotation.y) * Math.min(1, 12 * dt);
    walkT += dt * (running ? 15 : 10) * mag;
  } else {
    walkT *= 0.9;
  }

  const gyP = groundY(player.position.x, player.position.z);
  if (!driving && window.__rbGodMode && window.__rbGodFlight) {
    const vertical = (keys[' '] || window.__rbGodRise ? 1 : 0) - (keys['shift'] || window.__rbGodDescend ? 1 : 0);
    player.position.y += vertical * 10 * dt;
    player.position.y = Math.max(groundY(player.position.x, player.position.z) + .4, Math.min(120, player.position.y));
    vy = 0; grounded = false;
  } else if (!driving) {
    if (grounded && player.position.y - gyP < .4) { player.position.y = gyP; vy = 0; }
    else {
      grounded = false; vy -= 22 * dt; player.position.y += vy * dt;
      if (player.position.y <= gyP) { player.position.y = gyP; vy = 0; grounded = true; }
    }
  }
  crouchK += ((crouching ? .65 : 1) - crouchK) * Math.min(1, 14 * dt);
  if (!driving) player.scale.set(1, crouchK, 1);

  const moving = Math.hypot(mx, my) > 0.08;
  updateStamina(dt, running && moving, moving);
  updatePickups(dt);
  updateVehicles(dt, mx, drive.gas !== null ? -1 : drive.rev !== null ? 1 : (keys['w'] || keys['z'] ? -1 : keys['s'] ? 1 : 0), (jumpPressed || drive.hb != null) && !invOpen);
  updateDig(dt);
  updateBuildPhysics(dt);
  for(const o of buildObjects){if((o.type.id==='campfire'||o.type.id==='flare')&&Math.random()<.12&&Math.hypot(o.group.position.x-player.position.x,o.group.position.z-player.position.z)<45)extSpawnParticle(new THREE.Vector3(o.group.position.x,o.group.position.y+.45,o.group.position.z),o.type.id==='campfire'?0xff8a32:0xff44cc);}
  updateWater(dt);
  updateAnimals(dt);
  if (typeof rbUpdateAnimals3d === 'function') rbUpdateAnimals3d(dt);
  rbNpcUpdate(dt);
  rbFishUpdate(dt);
  updatePalette();
  updateSoundTruck(dt);
  if (typeof rbUpdateBomberLasers === 'function') rbUpdateBomberLasers(dt);
  if (window.__rbVolcano) {
    const v = window.__rbVolcano;
    v.t += dt;
    if (v.glow) v.glow.intensity = 1.2 + Math.sin(v.t * 1.7) * 0.55 + Math.sin(v.t * 4.3) * 0.25;
    if (v.lava && v.lava.material) v.lava.material.opacity = 0.72 + Math.sin(v.t * 2.1) * 0.12;
  }

  if ((decorCd -= dt) <= 0) { decorCd = .4; for (const g of decor) g.visible = Math.hypot(g.position.x - player.position.x, g.position.z - player.position.z) < (window.__rbDrawDist || 220); }
  updateAmbience(dt);

  const inMusic = typeof rbInMusicZone === 'function' && rbInMusicZone(player.position);
  const dancing = !driving && act.dance && inMusic && mag <= 0.12 && grounded && !swimming;
  if (act._wasInMusic !== inMusic || act._wasDrivingDance !== !!driving) {
    act._wasInMusic = inMusic;
    act._wasDrivingDance = !!driving;
    if (typeof syncBtns === 'function') syncBtns();
  }
  if (act.dance && (mag > 0.35 || driving || swimming)) {
    act.dance = false;
    if (typeof syncBtns === 'function') syncBtns();
  } else if (act.dance && !inMusic && !driving && !swimming) {
    if (!act._danceWarnT || performance.now() - act._danceWarnT > 2500) {
      act._danceWarnT = performance.now();
      if (typeof toast === 'function') toast('Danse dispo près d’un deck / camion sono');
    }
  }

  if (dancing) {
    const rms = (typeof extRms === 'number' ? extRms : 0);
    const beatClock = window.__rbBeat || {bpm: 128, phase: 0, conf: 0};
    const beat = beatClock.phase;
    const pulse = 0.5 + rms * 1.5 + (beatClock.conf || 0) * 0.25;
    const style = act.danceStyle === 'disco' ? 'disco' : 'techno';
    if (style === 'disco') {
      const hip = Math.sin(beat) * 0.22 * pulse;
      const bounce = (Math.abs(Math.sin(beat)) * 0.07 + Math.abs(Math.sin(beat * 0.5)) * 0.03) * pulse;
      player.position.y += bounce * 0.38;
      playerRig.bodyPivot.rotation.x = 0.06 + Math.sin(beat * 2) * 0.04 * pulse;
      playerRig.bodyPivot.rotation.y = Math.sin(beat * 0.5) * 0.35 * pulse;
      playerRig.bodyPivot.rotation.z = hip;
      const flip = Math.sin(beat * 0.5) >= 0 ? 1 : -1;
      playerRig.armL.rotation.x = flip > 0 ? -2.4 + Math.sin(beat * 2) * 0.15 : -0.9;
      playerRig.armR.rotation.x = flip > 0 ? -0.9 : -2.4 + Math.sin(beat * 2) * 0.15;
      playerRig.armL.rotation.z = flip > 0 ? -0.25 : -1.15 + Math.sin(beat) * 0.2;
      playerRig.armR.rotation.z = flip > 0 ? 1.15 - Math.sin(beat) * 0.2 : 0.25;
      playerRig.legL.rotation.x = -0.12 + Math.sin(beat) * 0.22 * pulse;
      playerRig.legR.rotation.x = -0.12 + Math.sin(beat + Math.PI) * 0.22 * pulse;
      playerRig.legL.rotation.z = 0.08 + Math.sin(beat) * 0.18 * pulse;
      playerRig.legR.rotation.z = -0.08 - Math.sin(beat) * 0.18 * pulse;
    } else {
      const bounce = (Math.abs(Math.sin(beat)) * 0.1 + Math.abs(Math.sin(beat * 2)) * 0.04) * pulse;
      player.position.y += bounce * 0.42;
      playerRig.bodyPivot.rotation.x = 0.1 + Math.sin(beat) * 0.07 * pulse;
      playerRig.bodyPivot.rotation.y = Math.sin(beat * 0.5) * 0.28 * pulse;
      playerRig.bodyPivot.rotation.z = Math.sin(beat * 0.5) * 0.14 * pulse;
      const armPump = Math.sin(beat * 2) * 0.65 * pulse;
      playerRig.armL.rotation.x = -2.25 + armPump;
      playerRig.armR.rotation.x = -2.25 - armPump * 0.85;
      playerRig.armL.rotation.z = -0.6 + Math.sin(beat) * 0.28;
      playerRig.armR.rotation.z = 0.6 - Math.sin(beat) * 0.28;
      playerRig.legL.rotation.x = -0.18 + Math.sin(beat) * 0.4 * pulse;
      playerRig.legR.rotation.x = -0.18 + Math.sin(beat + Math.PI) * 0.4 * pulse;
      playerRig.legL.rotation.z = Math.sin(beat * 0.5) * 0.14;
      playerRig.legR.rotation.z = -Math.sin(beat * 0.5) * 0.14;
    }
  } else {
    const sw = Math.sin(walkT) * (running ? 1.1 : 0.8) * Math.min(1, mag * 1.5) * (grounded ? 1 : 0.3);
    playerRig.legL.rotation.x = sw;
    playerRig.legR.rotation.x = -sw;
    playerRig.legL.rotation.z = 0;
    playerRig.legR.rotation.z = 0;
    playerRig.armL.rotation.x = -sw;
    playerRig.armR.rotation.x = sw;
  }
  rbAvatarUpdate(playerRig, dt, dancing ? "Idle" : (driving || mag <= .08 ? "Idle" : running ? "Run" : "Walk"));

  player.rotation.order = 'YXZ';
  const crawl = swimming && mag > .08, ease = Math.min(1, 6 * dt);
  player.rotation.x += ((crawl ? 1.25 : swimming ? .25 : 0) - player.rotation.x) * ease;
  if (swimming) {
    player.position.y += (WL - (crawl ? .55 : 1.45) + Math.sin(wT * 3) * .06 - player.position.y) * ease; vy = 0; grounded = true;
    if (crawl) { playerRig.armL.rotation.x = -wT * 6; playerRig.armR.rotation.x = -wT * 6 + Math.PI; }
    else playerRig.armL.rotation.x = playerRig.armR.rotation.x = -1.2 + Math.sin(wT * 3) * .4;
    playerRig.legL.rotation.x = Math.sin(wT * 9) * .45; playerRig.legR.rotation.x = -playerRig.legL.rotation.x;
    if (Math.sin(wT * 6) > .95) waterDrop(player.position.x, player.position.z, .025);
  }
  if (driving && driving.type === 'boat') {
    const stroke = Math.sin(wT * 5.4) * Math.min(1, Math.abs(driving.speed));
    playerRig.bodyPivot.rotation.x = .04;
    playerRig.legL.rotation.x = playerRig.legR.rotation.x = -1.28;
    playerRig.armL.rotation.x = playerRig.armR.rotation.x = -.42 - stroke * .3;
    playerRig.armL.rotation.z = -.12;
    playerRig.armR.rotation.z = .12;
  } else if (driving && (driving.type === 'velo' || driving.type === 'bike')) {
    const phase = driving.pedalPhase || 0;
    const amp = 0.55 + Math.min(0.35, Math.abs(driving.speed) * 0.04);
    playerRig.legL.rotation.x = -0.55 + Math.sin(phase) * amp;
    playerRig.legR.rotation.x = -0.55 + Math.sin(phase + Math.PI) * amp;
    playerRig.armL.rotation.x = -0.95;
    playerRig.armR.rotation.x = -0.95;
    playerRig.armL.rotation.z = -0.18;
    playerRig.armR.rotation.z = 0.18;
    playerRig.bodyPivot.rotation.x = 0.12;
    playerRig.bodyPivot.rotation.z = (driving.steer || 0) * 0.12;
  } else if (!dancing) {
    playerRig.bodyPivot.rotation.set(0,0,0);
    playerRig.armL.rotation.z = 0;
    playerRig.armR.rotation.z = 0;
  }

  const targetVec = new THREE.Vector3();
  if (driving) {
    const k = VEH[driving.type];
    targetVec.set(driving.pos.x, driving.y + (k.camH || 2.0), driving.pos.z);
  } else {
    targetVec.set(player.position.x, player.position.y + 1.3 * charConfig.height, player.position.z);
  }

  if (!camInitialized) {
    smoothCamTarget.copy(targetVec);
    camInitialized = true;
  } else {
    smoothCamTarget.lerp(targetVec, Math.min(1, 14 * dt));
  }

  const desiredCamPos = new THREE.Vector3(
    smoothCamTarget.x + Math.sin(yaw) * Math.cos(pitch) * DIST,
    smoothCamTarget.y + Math.sin(pitch) * DIST,
    smoothCamTarget.z + Math.cos(yaw) * Math.cos(pitch) * DIST
  );
  desiredCamPos.y = Math.max(groundY(desiredCamPos.x, desiredCamPos.z) + 0.65, desiredCamPos.y);

  _cd.subVectors(desiredCamPos, smoothCamTarget);
  const full = _cd.length();
  if (full > 0.01) {
    camRay.set(smoothCamTarget, _cd.normalize());
    camRay.far = full;
    const hit = camRay.intersectObjects(camBlockers, false)[0];
    if (hit) desiredCamPos.copy(smoothCamTarget).addScaledVector(_cd, Math.max(0.8, hit.distance - 0.5));
  }

  smoothCamPos.lerp(desiredCamPos, Math.min(1, 16 * dt));
  driveFx(dt);
  camera.position.copy(smoothCamPos);
  camera.lookAt(smoothCamTarget);

  sky.position.copy(camera.position);
  cloudGroup.position.copy(camera.position);
  const focusPos = driving ? driving.g.position : player.position;
  sun.position.set(focusPos.x + 12, focusPos.y + 24, focusPos.z + 10);
  sun.target.position.copy(focusPos);

  extUpdate(dt);
  if (typeof updateNatureWind === 'function') updateNatureWind(performance.now() * 0.001);
  render();
}

function render() {
  renderer.render(scene, camera);
}
// ---------- Modèles 3D GLB (bâtiments, véhicules, PNJ, mobilier) ----------
const RB_M = {}, RB_WAIT = {}, rbNpcs = [];
let rbNpcIndex=0;
function rbWhen(n, fn) { if (RB_M[n]) return fn(RB_M[n]); (RB_WAIT[n] = RB_WAIT[n] || []).push(fn); rbLoad(n); }
// Les fichiers ne sont décodés qu'au premier besoin
const RB_BUSY = {};
let rbLoader = null;
const RB_CHAR_REQ = {};
function rbLoad(n) {
  const data = (window.RB_GLB || {})[n];
  if (!data && (/^[mw]_/.test(n) || (window.RB_EXTERNAL || []).includes(n))) {
    // Personnage : fichier chargé seulement quand il est nécessaire
    if (!(window.__rbModelReq = window.__rbModelReq || {})[n] && (/^[mw]_/.test(n) || (window.RB_EXTERNAL || []).includes(n))) {
      window.__rbModelReq[n] = true;
      const sc = document.createElement('script');
      sc.src = (/^[mw]_/.test(n) ? 'assets/chars/' : 'assets/models/') + n + '.js';
      sc.onload = () => rbLoad(n);
      sc.onerror = () => { console.warn('Personnage introuvable : ' + n); if (!document.getElementById('rbCharWarn')) { const w = document.createElement('div'); w.id = 'rbCharWarn'; w.style.cssText = 'position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:9998;background:#7a1f1f;color:#fff;padding:8px 14px;border-radius:10px;font:600 13px system-ui;max-width:90vw;text-align:center'; w.textContent = 'Personnage introuvable (' + n + ') : vérifie que le dossier assets/chars est bien en ligne.'; document.body.appendChild(w); setTimeout(() => w.remove(), 9000); } };
      document.head.appendChild(sc);
    }
    return;
  }
  if (RB_BUSY[n] || !data || !THREE.GLTFLoader || !THREE.SkeletonUtils) return;
  RB_BUSY[n] = true; rbLoader = rbLoader || new THREE.GLTFLoader();
  const u = rbB64(data);
  new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer().then(buf => rbLoader.parse(buf, '', gltf => {
    try { RB_M[n] = rbPrepare(n, gltf); for (const fn of RB_WAIT[n] || []) fn(RB_M[n]); delete RB_WAIT[n]; }
    catch (e) { console.warn('Modèle ignoré : ' + n, e); }
  }, e => console.warn('Modèle illisible : ' + n, e))).catch(e => console.warn('Décompression impossible : ' + n, e));
}
function rbBounds(root) {
  root.updateMatrixWorld(true);
  const b = new THREE.Box3(), p = new THREE.Vector3();
  root.traverse(m => {
    if (!m.isMesh) return;
    if (m.isSkinnedMesh) m.skeleton.update();
    const a = m.geometry.attributes.position;
    for (let i = 0; i < a.count; i++) { p.fromBufferAttribute(a, i); if (m.isSkinnedMesh) m.boneTransform(i, p); b.expandByPoint(p.applyMatrix4(m.matrixWorld)); }
  });
  return b;
}
function rbPrepare(n, gltf) {
  const cache = new Map();
  const conv = s => { let m = cache.get(s); if (!m) { m = new THREE.MeshPhongMaterial({color: s.color, map: s.map, vertexColors: s.vertexColors, shininess: 18, specular: 0x222222, skinning: false, transparent: s.transparent, opacity: s.opacity, side: s.side}); m.skinning = !!s.userData.rbSkin; m.name = s.name; cache.set(s, m); } return m; };
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
    const sourceMaterials = Array.isArray(o.material) ? o.material : [o.material];
    sourceMaterials.forEach(m => { if (m) m.userData.rbSkin = o.isSkinnedMesh; });
    o.material = Array.isArray(o.material) ? sourceMaterials.map(conv) : conv(o.material);
    o.castShadow = true; o.receiveShadow = !o.isSkinnedMesh;
    if (o.isSkinnedMesh) o.frustumCulled = false;
  });
  const box = rbBounds(gltf.scene);
  return {scene: gltf.scene, anims: gltf.animations, box, size: box.getSize(new THREE.Vector3())};
}
let RB_BOAT_WOOD = null;
function rbBoatWoodTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#79502d'; ctx.fillRect(0, 0, 256, 256);
  let seed = 74631;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 140; i++) {
    const y = rand() * 256, shade = rand() > .52 ? '#b17b45' : '#3f2818';
    ctx.strokeStyle = shade; ctx.globalAlpha = .12 + rand() * .24; ctx.lineWidth = .4 + rand() * 1.8;
    ctx.beginPath(); ctx.moveTo(0, y);
    ctx.bezierCurveTo(64, y + rand() * 9 - 4.5, 192, y + rand() * 9 - 4.5, 256, y + rand() * 6 - 3);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 1);
  texture.encoding = THREE.sRGBEncoding;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return texture;
}
function rbAddBoatDetails(parent) {
  if (parent.userData.rbBoatOars) return parent.userData.rbBoatOars;
  const wood = new THREE.MeshPhongMaterial({color:0xffffff, map:RB_BOAT_WOOD, shininess:12});
  const floor = new THREE.Mesh(new THREE.BoxGeometry(1.28,.08,3.55), wood);
  floor.position.set(0,.34,0);
  floor.receiveShadow = true;
  parent.add(floor);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.3,.12,.28), wood);
  seat.position.set(0,.67,-.08);
  seat.castShadow = true;
  seat.receiveShadow = true;
  parent.add(seat);
  for (const x of [-.42,.42]) {
    const support = new THREE.Mesh(new THREE.BoxGeometry(.09,.22,.11), wood);
    support.position.set(x,.52,-.08);
    parent.add(support);
  }
  const oars = [];
  for (const side of [-1,1]) {
    const oar = new THREE.Group();
    oar.position.set(side*.62,.62,.18);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.3,.055,.055), wood);
    shaft.position.x = side*.67;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(.23,.38,.075), wood);
    blade.position.set(side*1.28,-.29,0);
    oar.add(shaft,blade);
    oar.traverse(mesh => { if (mesh.isMesh) { mesh.castShadow = true; mesh.receiveShadow = true; } });
    parent.add(oar);
    oars.push(oar);
  }
  parent.userData.rbBoatOars = oars;
  return oars;
}
// Barque en bois de secours, construite en code si boat-fbx-data.js est absent
function rbBuildWoodBoat() {
  RB_BOAT_WOOD = rbBoatWoodTexture();
  const mat = new THREE.MeshPhongMaterial({color:0xffffff, map:RB_BOAT_WOOD, side:THREE.DoubleSide});
  const scene = new THREE.Group(), N = 24, L = 5.2, pos = [], uv = [], idx = [], rims = [[], []];
  for (let i = 0; i <= N; i++) {
    const t = i / N * 2 - 1, x = t * L / 2;
    const w = Math.max(.04, .86 * (1 - Math.pow(Math.abs(t), 4)));
    const top = .68 + .22 * Math.pow(Math.abs(t), 3), low = .2 * Math.pow(Math.abs(t), 4);
    // section : plat-bord, flanc, fond, flanc, plat-bord
    [[-w, top], [-w * .95, low + .3], [-w * .78, low], [w * .78, low], [w * .95, low + .3], [w, top]].forEach((p, j) => {
      pos.push(x, p[1], p[0]); uv.push(i / N, j / 5);
    });
    rims[0].push(new THREE.Vector3(x, top, -w)); rims[1].push(new THREE.Vector3(x, top, w));
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < 5; j++) {
    const a = i * 6 + j, b = a + 6;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const hull = new THREE.BufferGeometry();
  hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  hull.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  hull.setIndex(idx); hull.computeVertexNormals();
  scene.add(new THREE.Mesh(hull, mat));
  const dark = new THREE.MeshPhongMaterial({color:0x8a6a45, map:RB_BOAT_WOOD});
  for (const r of rims) scene.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(r), 40, .055, 6, false), dark));
  RB_M.boat = rbPrepare('boat', {scene, animations: []});
}
function rbLoadBoat() {
  if (!window.boatFbxBase64 || !THREE.FBXLoader) {
    console.warn('boat-fbx-data.js absent : barque en bois de secours.');
    rbBuildWoodBoat();
    return;
  }
  try {
    const binary = atob(window.boatFbxBase64), bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const scene = new THREE.FBXLoader().parse(bytes.buffer, '');
    const wood = RB_BOAT_WOOD = rbBoatWoodTexture();
    scene.traverse(o => {
      if (!o.isMesh) return;
      if (!o.geometry.attributes.uv) {
        const p = o.geometry.attributes.position, box = new THREE.Box3().setFromBufferAttribute(p);
        const size = box.getSize(new THREE.Vector3()), axes = [0, 1, 2].sort((a, b) => [size.x, size.y, size.z][b] - [size.x, size.y, size.z][a]);
        const uv = new Float32Array(p.count * 2), min = [box.min.x, box.min.y, box.min.z], span = [size.x, size.y, size.z];
        for (let i = 0; i < p.count; i++) {
          const v = [p.getX(i), p.getY(i), p.getZ(i)];
          uv[i * 2] = (v[axes[0]] - min[axes[0]]) / (span[axes[0]] || 1);
          uv[i * 2 + 1] = (v[axes[1]] - min[axes[1]]) / (span[axes[1]] || 1);
        }
        o.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      }
      const materials = Array.isArray(o.material) ? o.material : [o.material];
      materials.forEach(m => { if (m) { m.color.setHex(0xffffff); m.map = wood; m.side = THREE.DoubleSide; m.roughness = .9; m.needsUpdate = true; } });
    });
    RB_M.boat = rbPrepare('boat', {scene, animations: []});
  } catch (e) {
    console.error('Chargement du bateau FBX impossible.', e);
    rbBuildWoodBoat();
  }
}
rbLoadBoat();
// Copie centrée, posée au sol, mise à l'échelle selon un axe ('x', 'y' ou 'z')
function rbClone(M, axis, value, turn = 0) {
  const inner = M.anims.length ? THREE.SkeletonUtils.clone(M.scene) : M.scene.clone(true);
  const c = M.box.getCenter(new THREE.Vector3()), shift = new THREE.Group(), out = new THREE.Group();
  shift.position.set(-c.x, -M.box.min.y, -c.z); shift.add(inner);
  const rot = new THREE.Group(); rot.rotation.y = turn; rot.add(shift); out.add(rot);
  out.scale.setScalar(value / M.size[axis]); out.userData.inner = inner;
  return out;
}

const RB_NATURE_MODELS = ['daisy','lavender','fern','mushroom','river_rock','azalea','juniper','oak','sakura','spruce'];
const RB_NATURE = {}, RB_NATURE_WAIT = {};
let rbNatureBusy = false, rbNatureFailed = false;
function rbNatureFallback(id) {
  const scene = new THREE.Group();
  const material = color => new THREE.MeshLambertMaterial({color});
  const add = (geometry, color, x, y, z, sx=1, sy=1, sz=1) => {
    const mesh = new THREE.Mesh(geometry, material(color));
    mesh.position.set(x,y,z); mesh.scale.set(sx,sy,sz); mesh.castShadow = true; mesh.receiveShadow = true; scene.add(mesh);
    return mesh;
  };
  const trunk = (x,y,z,h,r=.07,color=0x725033) => add(new THREE.CylinderGeometry(r*.7,r,h,7),color,x,y+h/2,z);
  if (id === 'mushroom') {
    trunk(0,0,0,.42,.09,0xf2e5cf);
    add(new THREE.SphereGeometry(.34,8,6),0xc9362b,0,.48,0,1.15,.62,1.15);
  } else if (id === 'river_rock') {
    add(new THREE.DodecahedronGeometry(.5,0),0x8a9294,0,.24,0,1.15,.55,.8);
    add(new THREE.DodecahedronGeometry(.3,0),0xa6abad,.48,.16,.18,.9,.55,.7);
  } else if (id === 'daisy' || id === 'lavender') {
    const bloom = id === 'daisy' ? 0xf3d34a : 0x9672bd;
    for (let i=0;i<5;i++) {
      const x=(i-2)*.12, h=.48+(i%2)*.12;
      trunk(x,0,0,.38,.018,0x498447);
      if (id === 'daisy') {
        add(new THREE.SphereGeometry(.09,7,5),0xf7f1df,x,h,0,1.4,.65,1.4);
        add(new THREE.SphereGeometry(.045,7,5),bloom,x,h+.02,0);
      } else {
        for (let j=0;j<3;j++) add(new THREE.SphereGeometry(.055,6,5),bloom,x,h-.1+j*.07,0);
      }
    }
  } else if (id === 'fern') {
    for(let i=0;i<7;i++){
      const a=i/7*Math.PI*2, leaf=add(new THREE.ConeGeometry(.12,.75,5),0x41824a,Math.cos(a)*.25,.4,Math.sin(a)*.25,.65,1,.65);
      leaf.rotation.z=Math.cos(a)*.8; leaf.rotation.x=Math.sin(a)*.8;
    }
  } else if (id === 'azalea' || id === 'sakura') {
    if (id === 'sakura') trunk(0,0,0,1.05,.11);
    const points=id==='sakura'?[[0,1.25,0],[-.35,1.15,0],[.35,1.2,0],[0,1.55,.18]]:[[0,.55,0],[-.3,.42,0],[.3,.45,.1]];
    for(const [x,y,z] of points) add(new THREE.IcosahedronGeometry(id==='sakura'?.36:.32,1),id==='sakura'?0xf2a8bc:0x5c9b57,x,y,z,1.15,.9,1);
    if(id==='azalea') for(let i=0;i<5;i++){const a=i/5*Math.PI*2;add(new THREE.SphereGeometry(.06,6,5),0xf090bb,Math.cos(a)*.3,.58,Math.sin(a)*.3);}
  } else if (id === 'juniper' || id === 'spruce') {
    trunk(0,0,0,1,.1);
    for(let i=0;i<4;i++) add(new THREE.ConeGeometry(.48-i*.085,.62,7),id==='spruce'?0x315e4b:0x557246,0,.58+i*.32,0,1,1,.9);
  } else {
    trunk(0,0,0,1.15,.12);
    for(const [x,y,z,s] of [[0,1.35,0,.48],[-.32,1.2,0,.38],[.3,1.27,.1,.4],[0,1.65,.18,.38]])
      add(new THREE.IcosahedronGeometry(s,1),0x477b43,x,y,z,1.15,.9,1);
  }
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene);
  return {scene, anims:[], box, size:box.getSize(new THREE.Vector3())};
}
function rbNatureWhen(name, fn) {
  if (RB_NATURE[name]) return fn(RB_NATURE[name]);
  (RB_NATURE_WAIT[name] = RB_NATURE_WAIT[name] || []).push(fn);
  if (rbNatureBusy || rbNatureFailed) return;
  rbNatureBusy = true;
  fetch(new URL('assets/nature-biomes.glb', document.baseURI))
    .then(response => {
      if (!response.ok) throw new Error('HTTP ' + response.status);
      return response.arrayBuffer();
    })
    .then(data => new Promise((resolve, reject) => {
      const loader = rbLoader || (rbLoader = new THREE.GLTFLoader());
      loader.parse(data, '', resolve, reject);
    }))
    .then(gltf => {
      for (const id of RB_NATURE_MODELS) {
        const model = gltf.scene.getObjectByName('nature_' + id);
        if (!model) throw new Error('Modèle nature absent : ' + id);
        RB_NATURE[id] = rbPrepare(id, {scene: model, animations: []});
      }
      for (const [id, callbacks] of Object.entries(RB_NATURE_WAIT)) {
        for (const callback of callbacks) callback(RB_NATURE[id]);
        delete RB_NATURE_WAIT[id];
      }
    })
    .catch(error => {
      rbNatureBusy = false;
      rbNatureFailed = true;
      console.warn('Modèles de nature indisponibles, modèles low-poly de secours utilisés.', error);
      for (const id of RB_NATURE_MODELS) RB_NATURE[id] = rbNatureFallback(id);
      for (const [id, callbacks] of Object.entries(RB_NATURE_WAIT)) {
        for (const callback of callbacks) callback(RB_NATURE[id]);
        delete RB_NATURE_WAIT[id];
      }
    });
}
const rbNaturePlaced = [];
const NATURE_INSTANCED = new Set(['daisy','lavender','fern','mushroom']);
const naturePacks = {};
const _natM = new THREE.Matrix4(), _natPos = new THREE.Vector3(), _natQuat = new THREE.Quaternion(), _natScl = new THREE.Vector3();
const _natDummy = new THREE.Object3D();

function ensureNaturePack(id, maxCount) {
  if (naturePacks[id]) return naturePacks[id];
  // placeholder until model ready; rebuilt on first real model
  naturePacks[id] = {mesh: null, count: 0, max: maxCount, windPhase: new Float32Array(maxCount), pending: []};
  return naturePacks[id];
}

function buildNaturePackFromModel(id, model) {
  const pack = naturePacks[id] || ensureNaturePack(id, 128);
  let geo = null, mat = null;
  model.scene.traverse(o => {
    if (o.isMesh && !geo) {
      geo = o.geometry.clone();
      mat = (o.material.clone ? o.material.clone() : o.material);
    }
  });
  if (!geo) return null;
  if (pack.mesh) { scene.remove(pack.mesh); pack.mesh.dispose && pack.mesh.dispose(); }
  const mesh = new THREE.InstancedMesh(geo, mat, pack.max);
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  mesh.frustumCulled = true;
  mesh.count = 0;
  scene.add(mesh);
  pack.mesh = mesh;
  // flush pending
  for (const p of pack.pending) {
    if (pack.count >= pack.max) break;
    _natDummy.position.set(p.x, p.y, p.z);
    _natDummy.rotation.set(0, p.rot, 0);
    _natDummy.scale.setScalar(p.s);
    _natDummy.updateMatrix();
    mesh.setMatrixAt(pack.count, _natDummy.matrix);
    pack.windPhase[pack.count] = p.phase;
    pack.count++;
  }
  pack.pending.length = 0;
  mesh.count = pack.count;
  mesh.instanceMatrix.needsUpdate = true;
  return pack;
}

function rbNatureProp(id, x, z, height, collisionRadius = 0) {
  if (NATURE_INSTANCED.has(id)) {
    const pack = ensureNaturePack(id, id === 'daisy' || id === 'fern' ? 160 : 96);
    const y = groundY(x, z);
    const rot = rnd() * Math.PI * 2;
    const s = height * (0.85 + rnd() * 0.3);
    const phase = rnd() * Math.PI * 2;
    if (pack.mesh) {
      if (pack.count < pack.max) {
        _natDummy.position.set(x, y, z);
        _natDummy.rotation.set(0, rot, 0);
        _natDummy.scale.setScalar(s);
        _natDummy.updateMatrix();
        pack.mesh.setMatrixAt(pack.count, _natDummy.matrix);
        pack.windPhase[pack.count] = phase;
        pack.count++;
        pack.mesh.count = pack.count;
        pack.mesh.instanceMatrix.needsUpdate = true;
      }
    } else {
      pack.pending.push({x, y, z, rot, s, phase});
      rbNatureWhen(id, model => buildNaturePackFromModel(id, model));
    }
    if (collisionRadius) obstacles.push({x, z, r: collisionRadius, h: height});
    rbNaturePlaced.push({x, z});
    return;
  }
  const group = new THREE.Group();
  group.rotation.y = rnd() * Math.PI * 2;
  addDecor(group, x, z, collisionRadius ? {x, z, r: collisionRadius, h: height} : null);
  rbNatureWhen(id, model => group.add(rbClone(model, 'y', height)));
  rbNaturePlaced.push({x, z});
}
function rbScatterNature(biomeId, id, count, height, spacing, radius, collisionRadius = 0) {
  const biome = BIOMES.find(b => b.id === biomeId && b.r);
  if (!biome) return;
  for (let placed = 0, tries = 0; placed < count && tries < count * 100; tries++) {
    const angle = rnd() * Math.PI * 2, distance = Math.sqrt(rnd()) * radius;
    const x = biome.cx + Math.cos(angle) * distance, z = biome.cz + Math.sin(angle) * distance;
    if (biomeAt(x, z).id !== biomeId || groundY(x, z) < WL + .5) continue;
    if (pathDist(x, z) < 5 || lineDist(x, z, ROAD) < 6 || cityRoadDist(x, z) < 6 || truckRouteDist(x, z) < 7) continue;
    if (inHangarZone(x, z) || inAbHangarZone(x, z) || obstaclesNear(x, z, collisionRadius + 1.5)) continue;
    if (rbNaturePlaced.some(p => Math.hypot(p.x - x, p.z - z) < spacing)) continue;
    rbNatureProp(id, x, z, height, collisionRadius);
    placed++;
  }
}

function updateNatureWind(t) {
  for (const id in naturePacks) {
    const p = naturePacks[id];
    if (!p.mesh || !p.count) continue;
    for (let i = 0; i < p.count; i++) {
      p.mesh.getMatrixAt(i, _natM);
      _natM.decompose(_natPos, _natQuat, _natScl);
      const phase = p.windPhase[i] + t * 1.65;
      const sway = Math.sin(phase) * 0.032 * _natScl.y;
      _natDummy.position.copy(_natPos);
      _natDummy.quaternion.copy(_natQuat);
      _natDummy.scale.copy(_natScl);
      _natDummy.rotation.z = sway;
      _natDummy.rotation.x = Math.cos(phase * 0.71) * 0.018;
      _natDummy.updateMatrix();
      p.mesh.setMatrixAt(i, _natDummy.matrix);
    }
    p.mesh.instanceMatrix.needsUpdate = true;
  }
}
function rbAddLandmark(path, label, biomeId, originX, originZ, width, turn = 0) {
  let spot = null;
  const why = {};
  const bump = k => { why[k] = (why[k] || 0) + 1; };
  // Passe 1 : strict. Passe 2 : assouplie (routes plus proches, espacement réduit). Rayon jusqu'à 70.
  for (const strict of [true, false]) {
    const roadMin = strict ? 11 : 7, pathMin = strict ? 9 : 6, obsR = strict ? width * .52 + 2.5 : width * .35 + 1;
    const natMin = strict ? width * .8 : width * .4;
    for (let radius = 0; radius <= 70 && !spot; radius += 4) {
      const steps = radius === 0 ? 1 : Math.max(16, Math.round(radius * 1.2));
      for (let i = 0; i < steps; i++) {
        const angle = 2 * Math.PI * (i + (radius % 8 ? .5 : 0)) / steps;
        const x = originX + Math.cos(angle) * radius, z = originZ + Math.sin(angle) * radius;
        if (biomeAt(x, z).id !== biomeId) { if (strict) bump('biome'); continue; }
        if (groundY(x, z) < -.3) { if (strict) bump('sol/eau'); continue; }
        if (Math.hypot(x, z) > LIMIT - width * .55) { if (strict) bump('limite carte'); continue; }
        if (pathDist(x, z) < pathMin || lineDist(x, z, ROAD) < roadMin || cityRoadDist(x, z) < roadMin || truckRouteDist(x, z) < roadMin + 1) { if (strict) bump('route/chemin'); continue; }
        if (inHangarZone(x, z) || inAbHangarZone(x, z)) { if (strict) bump('hangar'); continue; }
        if (obstaclesNear(x, z, obsR)) { if (strict) bump('obstacle'); continue; }
        if (rbNaturePlaced.some(p => Math.hypot(p.x - x, p.z - z) < natMin)) { if (strict) bump('nature'); continue; }
        spot = {x, z};
        break;
      }
    }
    if (spot) { if (!strict) console.info('Landmark "' + label + '" placé en mode assoupli', spot); break; }
  }
  if (!spot) {
    console.warn('Emplacement dégagé introuvable pour le modèle : ' + label, 'refus (passe stricte) :', why);
    return;
  }
  const loader = rbLoader || (rbLoader = new THREE.GLTFLoader());
  const omitCampgroundCards = path === 'assets/rb-camping/scene.gltf';
  loader.load(new URL(path, document.baseURI).href, gltf => {
    const root = gltf.scene;
    const bounds = new THREE.Box3().setFromObject(root);
    const size = bounds.getSize(new THREE.Vector3());
    const largestSide = Math.max(size.x, size.z);
    if (!largestSide || !Number.isFinite(largestSide)) {
      console.error('Dimensions invalides pour le modèle : ' + label);
      return;
    }
    const center = bounds.getCenter(new THREE.Vector3());
    const scale = width / largestSide;
    root.position.add(new THREE.Vector3(-center.x, -bounds.min.y, -center.z));
    const model = new THREE.Group();
    model.scale.setScalar(scale);
    model.add(root);
    model.traverse(o => {
      if (!o.isMesh) return;
      // The campsite asset's pPlane cards render as visible squares in this scene.
      if (omitCampgroundCards && o.name.startsWith('pPlane')) {
        o.visible = false;
        return;
      }
      o.castShadow = true; o.receiveShadow = true;
    });
    const group = new THREE.Group();
    group.rotation.y = turn;
    group.add(model);
    const obstacle={x:spot.x,z:spot.z,r:width*.52,h:Math.max(12,size.y*scale)};
    registerGodDecor(group,spot.x,spot.z,obstacle,'landmark_'+String(label || '').toLowerCase().replace(/[^a-z0-9]+/g,'_')+'_'+spot.x.toFixed(2)+'_'+spot.z.toFixed(2));
    scene.add(group);
    decor.push(group);
    obstacles.push(obstacle);
  }, undefined, error => console.error('Chargement du modèle impossible : ' + label, error));
}
rbScatterNature('forest','spruce',8,7.5,9,47,.65);
rbScatterNature('forest','fern',18,1.8,3.2,50);
rbScatterNature('forest','mushroom',12,.8,2.4,48);
rbScatterNature('field','oak',6,7.5,10,37,.7);
rbScatterNature('field','daisy',26,1.2,2.5,34);
rbScatterNature('field','lavender',16,1.8,3,36);
rbScatterNature('jungle','sakura',8,7,10,34,.7);
rbScatterNature('jungle','azalea',12,1.4,3.2,35);
rbScatterNature('wind','juniper',14,1.6,4,36);
for (let placed = 0, tries = 0; placed < 16 && tries < 300; tries++) {
  const i = 1 + (rnd() * (RIVER.length - 1) | 0), t = rnd();
  const [ax, az] = RIVER[i - 1], [bx, bz] = RIVER[i];
  const len = Math.hypot(bx - ax, bz - az), offset = (rnd() < .5 ? -1 : 1) * (7 + rnd() * 5);
  const x = ax + (bx - ax) * t - (bz - az) / len * offset;
  const z = az + (bz - az) * t + (bx - ax) / len * offset;
  if (groundY(x, z) < WL + .5 || pathDist(x, z) < 5 || obstaclesNear(x, z, 2)) continue;
  if (rbNaturePlaced.some(p => Math.hypot(p.x - x, p.z - z) < 4)) continue;
  rbNatureProp('river_rock', x, z, 1.35);
  placed++;
}
rbAddLandmark('assets/rb-camping/scene.gltf', 'campement en forêt', 'forest', -61, -93, 19, .45);

// 1) Bâtiments : deux maisons sur trois de la ville prennent un modèle
const RB_BUILDINGS = ['Big_Building', 'Brown_Building', 'Building_Green', 'Building_Red', 'Building_Red_Corner'];
RB_HOUSES.forEach((H, i) => {
  if (i % 3 === 2) return;
  const name = RB_BUILDINGS[(i - Math.floor(i / 3)) % RB_BUILDINGS.length];
  rbWhen(name, M => {
    const m = rbClone(M, 'x', H.w), sx = H.w / M.size.x, sz = H.d / M.size.z, sy = Math.min((sx + sz) / 2, (H.h + 3) / M.size.y);
    m.scale.set(sx, sy, sz);
    while (H.g.children.length) H.g.remove(H.g.children[0]);
    H.g.add(m);
  });
});