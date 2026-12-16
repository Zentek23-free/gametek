
{
  const panel=document.getElementById('buildPanel'), grid=document.getElementById('buildGrid'), bar=document.getElementById('objBar');

  // Catégories du menu. SOURCE UNIQUE : le champ `cat` de chaque entrée de BUILD_TYPES
  // (05-terrainBlocked.js, 06-gridOn.js, 08-rbVehicle.js). `godOnly:true` réserve l'objet au GOD MODE.
  // Aucune règle par nom, par préfixe d'id ou par expression régulière.
  const CAT_ORDER=['Son','Lumière','Énergie','Structure','Ferme','Urbain','Nature','Animaux','Personnages','Bâtiments','Véhicules','Import','Divers'];
  const catMeta={
    Son:{emoji:'🔊'}, Lumière:{emoji:'💡'}, Énergie:{emoji:'⚡'}, Structure:{emoji:'🧱'}, Ferme:{emoji:'🚜'},
    Urbain:{emoji:'🏙️'}, Nature:{emoji:'🌿'}, Animaux:{emoji:'🐄'}, Personnages:{emoji:'🧑'}, Bâtiments:{emoji:'🏢'},
    Véhicules:{emoji:'🚗'}, Import:{emoji:'➕'}, Divers:{emoji:'✨'}
  };
  const typeOf=id=>BUILD_TYPES.find(t=>t.id===id);

  // Contrôle de cohérence du catalogue (appelable à la main : RB_CATALOG_CHECK() dans la console)
  function checkCatalog(){
    const issues=[], ids=new Set(), names=new Map();
    for(const t of BUILD_TYPES){
      if(ids.has(t.id))issues.push('id en double : '+t.id);
      ids.add(t.id);
      if(!CAT_ORDER.includes(t.cat)||(t.cat==='Import'&&!t.custom))issues.push('catégorie absente ou inconnue : '+t.id+' → '+t.cat);
      const k=String(t.name||'').trim().toLowerCase();
      if(!k)issues.push('nom vide : '+t.id);
      else if(t.custom){/* les imports utilisateur peuvent porter n'importe quel nom */}
      else if(names.has(k))issues.push('nom en double : « '+t.name+' » ('+names.get(k)+' et '+t.id+')');
      else names.set(k,t.id);
    }
    return issues;
  }
  window.RB_CATALOG_CHECK=checkCatalog;
  {const issues=checkCatalog();if(issues.length)console.warn('Catalogue de construction : '+issues.length+' incohérence(s)',issues);}

  const items=[...grid.querySelectorAll('.buildItem')];
  items.forEach(b=>{
    const t=typeOf(b.dataset.buildId||'');
    b.dataset.cat=t&&CAT_ORDER.includes(t.cat)?t.cat:'Divers';
    if(t&&t.godOnly)b.dataset.godOnly='true';
  });
  const palette=items.find(b=>b.dataset.buildId==='europal');
  if(palette)grid.prepend(palette);

  const tabs=document.createElement('div'); tabs.id='buildTabs'; panel.insertBefore(tabs,grid);
  let godMode=false, activeCategory='Structure';
  window.__rbGodMode=godMode;

  // L'accès GOD se décide objet par objet (godOnly), jamais par catégorie.
  const isLocked=b=>b.dataset.godOnly==='true'&&!godMode;
  const tabEnabled=c=>c==='Import'||items.some(b=>b.dataset.cat===c&&!isLocked(b));
  const godOnlyCat=c=>{const l=items.filter(b=>b.dataset.cat===c);return l.length>0&&l.every(b=>b.dataset.godOnly==='true');};
  function refreshTabs(){
    [...tabs.children].forEach(t=>{const c=t.dataset.category;t.disabled=!tabEnabled(c);t.title=c+(godOnlyCat(c)?' (GOD)':'');});
  }

  let show=c=>{
    if(!tabEnabled(c))return;
    activeCategory=c;
    items.forEach(b=>{b.hidden=b.dataset.cat!==c||isLocked(b);});
    if(typeof addCard!=='undefined'&&addCard)addCard.hidden=c!=='Import';
    [...tabs.children].forEach(t=>t.classList.toggle('on',t.dataset.category===c));
    grid.scrollTop=0;
  };

  // Onglets : emoji + label court, masqués si la catégorie est vide (Import toujours visible)
  CAT_ORDER.forEach(c=>{
    const count=items.filter(b=>b.dataset.cat===c).length;
    if(!count&&c!=='Import')return;
    const t=document.createElement('button');
    t.type='button';
    t.dataset.category=c;
    t.innerHTML=`<span class="tabEmoji">${catMeta[c].emoji}</span><span class="tabLabel">${c}</span>`;
    t.setAttribute('aria-label',c);
    t.onclick=()=>show(c);
    tabs.appendChild(t);
  });
  refreshTabs();

  // --- Import modèles 3D utilisateur (GLB/GLTF/OBJ/STL/FBX) ---
  window.RB_CUSTOM_MODELS = window.RB_CUSTOM_MODELS || {};
  const fileInput=document.createElement('input');
  fileInput.type='file';
  fileInput.accept='.glb,.gltf,.obj,.stl,.fbx,model/gltf-binary,model/gltf+json,model/obj,model/stl,model/fbx';
  fileInput.multiple=true;
  fileInput.hidden=true;
  panel.appendChild(fileInput);

  const addCard=document.createElement('button');
  addCard.type='button';
  addCard.className='buildItem buildImportPlus';
  addCard.dataset.cat='Import';
  addCard.innerHTML='<b>+</b>Importer 3D';
  addCard.title='Ajouter un fichier 3D (GLB, GLTF, OBJ, STL, FBX)';
  addCard.onclick=e=>{e.preventDefault();e.stopPropagation();fileInput.click();};
  grid.appendChild(addCard);
  items.push(addCard);

  function rbNormalizeModel(root,targetH=2.2){
    root.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(root);
    if(box.isEmpty())return {w:1,d:1,h:targetH,r:1};
    const size=box.getSize(new THREE.Vector3());
    const maxDim=Math.max(size.x,size.y,size.z)||1;
    const scale=targetH/maxDim;
    root.scale.multiplyScalar(scale);
    root.updateMatrixWorld(true);
    const box2=new THREE.Box3().setFromObject(root);
    const size2=box2.getSize(new THREE.Vector3());
    const center=box2.getCenter(new THREE.Vector3());
    root.position.x-=center.x;
    root.position.z-=center.z;
    root.position.y-=box2.min.y;
    return {w:Math.max(0.3,size2.x),d:Math.max(0.3,size2.z),h:Math.max(0.3,size2.y),r:Math.max(size2.x,size2.z)*0.55};
  }

  function rbLoadScript(src){
    return new Promise((resolve,reject)=>{
      if([...document.scripts].some(s=>s.src.includes(src.split('/').pop())))return resolve();
      const s=document.createElement('script');s.src=src;s.onload=()=>resolve();s.onerror=reject;document.head.appendChild(s);
    });
  }

  async function rbEnsureLoaders(ext){
    const base='https://cdn.jsdelivr.net/npm/three@0.128.0/examples/js/loaders/';
    if(ext==='obj'&&typeof THREE.OBJLoader!=='function')await rbLoadScript(base+'OBJLoader.js');
    if(ext==='stl'&&typeof THREE.STLLoader!=='function')await rbLoadScript(base+'STLLoader.js');
    if(ext==='fbx'&&typeof THREE.FBXLoader!=='function')await rbLoadScript(base+'FBXLoader.js');
    if((ext==='glb'||ext==='gltf')&&typeof THREE.GLTFLoader!=='function')await rbLoadScript(base+'GLTFLoader.js');
  }

  function rbRegisterCustomBuild(name,template,dims){
    const id='custom_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2,6);
    window.RB_CUSTOM_MODELS[id]={template,name};
    const t={
      id,name:name.slice(0,28),icon:'📦',
      w:dims.w,d:dims.d,h:dims.h,r:dims.r,
      kind:'custom',cat:'Import',custom:true
    };
    BUILD_TYPES.push(t);
    const b=document.createElement('button');
    b.type='button';b.className='buildItem';
    b.dataset.buildId=id;b.dataset.cat='Import';
    b.innerHTML=`<b>📦</b>${t.name}`;
    b.onclick=e=>{e.preventDefault();e.stopPropagation();buildCreate(id);};
    grid.appendChild(b);
    items.push(b);
    // assurer l'onglet Import
    if(![...tabs.children].some(t=>t.dataset.category==='Import')){
      const tab=document.createElement('button');
      tab.type='button';tab.dataset.category='Import';
      tab.innerHTML=`<span class="tabEmoji">➕</span><span class="tabLabel">Import</span>`;
      tab.onclick=()=>show('Import');
      tabs.appendChild(tab);
    }
    refreshTabs();
    show('Import');
    toast('Modèle ajouté : '+t.name);
    return id;
  }

  // Patch makeBuildModel pour les customs
  const _prevMake=makeBuildModel;
  makeBuildModel=function(t){
    if(t&&t.custom&&window.RB_CUSTOM_MODELS[t.id]){
      const src=window.RB_CUSTOM_MODELS[t.id].template;
      const g=new THREE.Group();
      const clone=src.clone(true);
      g.add(clone);
      g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;if(o.material){const mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(m=>{if(m&&m.clone){/* keep */}});}}});
      return g;
    }
    return _prevMake(t);
  };

  fileInput.addEventListener('change',async()=>{
    const files=[...fileInput.files||[]];
    fileInput.value='';
    for(const file of files){
      const ext=(file.name.split('.').pop()||'').toLowerCase();
      if(!['glb','gltf','obj','stl','fbx'].includes(ext)){
        toast('Format non supporté : '+ext);continue;
      }
      try{
        await rbEnsureLoaders(ext);
        const url=URL.createObjectURL(file);
        const baseName=file.name.replace(/\.[^.]+$/,'').replace(/[_-]+/g,' ');
        let root=null;
        if(ext==='glb'||ext==='gltf'){
          root=await new Promise((res,rej)=>new THREE.GLTFLoader().load(url,g=>res(g.scene||g.scenes[0]),undefined,rej));
        }else if(ext==='obj'){
          root=await new Promise((res,rej)=>new THREE.OBJLoader().load(url,res,undefined,rej));
        }else if(ext==='stl'){
          const geo=await new Promise((res,rej)=>new THREE.STLLoader().load(url,res,undefined,rej));
          geo.computeVertexNormals();
          root=new THREE.Mesh(geo,new THREE.MeshStandardMaterial({color:0xb0b8c0,metalness:0.25,roughness:0.55}));
        }else if(ext==='fbx'){
          root=await new Promise((res,rej)=>new THREE.FBXLoader().load(url,res,undefined,rej));
        }
        URL.revokeObjectURL(url);
        if(!root){toast('Échec chargement '+file.name);continue;}
        // mat défaut si besoin
        root.traverse(o=>{
          if(o.isMesh){
            if(!o.material)o.material=new THREE.MeshStandardMaterial({color:0xcccccc});
            else if(Array.isArray(o.material))o.material=o.material.map(m=>m.clone?m.clone():m);
            else if(o.material.clone)o.material=o.material.clone();
          }
        });
        const holder=new THREE.Group();holder.add(root);
        const dims=rbNormalizeModel(holder,2.4);
        rbRegisterCustomBuild(baseName,holder,dims);
      }catch(err){
        console.warn('Import 3D',err);
        toast('Erreur import : '+file.name);
      }
    }
  });

  addCard.hidden=true;

  const godButton=document.getElementById('buildGod');
  document.body.appendChild(godButton);
  const godTools=document.getElementById('godTools');
  const godFlyButton=document.getElementById('godFly');
  const godSpeedButton=document.getElementById('godSpeed');
  godButton.addEventListener('click',()=>{
    godMode=!godMode;
    window.__rbGodMode=godMode;
    if(!godMode&&selectedBuild&&(selectedBuild.worldRock||selectedBuild.worldDecor||selectedBuild.worldVehicle||selectedBuild.worldNpc)){selectedBuild=null;buildUpdateSelection();}
    godButton.classList.toggle('on',godMode);
    godButton.setAttribute('aria-pressed',String(godMode));
    refreshTabs();
    if(godMode)show('Nature');
    else show(tabEnabled(activeCategory)?activeCategory:'Structure');
    if(!godMode){
      if(window.__rbGodFlight){grounded=false;vy=0;}
      window.__rbGodFlight=false;window.__rbGodSpeed=false;window.__rbGodRise=false;window.__rbGodDescend=false;
      godFlyButton.classList.remove('on');godSpeedButton.classList.remove('on');
      godFlyButton.setAttribute('aria-pressed','false');godSpeedButton.setAttribute('aria-pressed','false');
      godTools.classList.remove('flying');
    }
    toast(godMode?'GOD MODE activé : décors et pouvoirs créatifs déverrouillés.':'GOD MODE désactivé.');
  });

  godFlyButton.addEventListener('click',()=>{
    if(!godMode)return;
    if(driving)return toast('Descends du véhicule pour voler.');
    window.__rbGodFlight=!window.__rbGodFlight;
    grounded=false;vy=0;
    godFlyButton.classList.toggle('on',window.__rbGodFlight);
    godFlyButton.setAttribute('aria-pressed',String(window.__rbGodFlight));
    godTools.classList.toggle('flying',window.__rbGodFlight);
    toast(window.__rbGodFlight?'Vol créatif : Espace monter, Maj descendre.':'Vol créatif désactivé.');
  });
  godSpeedButton.addEventListener('click',()=>{
    if(!godMode)return;
    window.__rbGodSpeed=!window.__rbGodSpeed;
    godSpeedButton.classList.toggle('on',window.__rbGodSpeed);
    godSpeedButton.setAttribute('aria-pressed',String(window.__rbGodSpeed));
    toast(window.__rbGodSpeed?'Vitesse GOD x3 activée.':'Vitesse GOD désactivée.');
  });
  for(const [id,key] of [['godRise','__rbGodRise'],['godDescend','__rbGodDescend']]){
    const b=document.getElementById(id);
    b.addEventListener('pointerdown',e=>{
      if(!godMode||!window.__rbGodFlight)return;
      e.preventDefault();e.stopPropagation();window[key]=true;
      try{b.setPointerCapture(e.pointerId);}catch(_){}
    });
    for(const event of ['pointerup','pointercancel','lostpointercapture'])
      b.addEventListener(event,()=>{window[key]=false;});
  }
  addEventListener('blur',()=>{window.__rbGodRise=false;window.__rbGodDescend=false;});
  show('Structure');
  const top=panel.querySelector('.buildTop'), close=document.getElementById('buildClose');
  for(const [id,txt] of [['buildGridBtn','▦'],['buildMagnet','🧲']]){const b=document.getElementById(id);b.textContent=txt;b.title=id==='buildGridBtn'?'Grille':'Aimant';top.insertBefore(b,close);}
  document.getElementById('buildMagnet').classList.add('on');
  const ids=['buildCarry','buildPlace','buildRotate','buildRotateFine','buildThrow','buildDelete'];
  ids.forEach(id=>bar.appendChild(document.getElementById(id)));
  bar.addEventListener('pointerdown',e=>e.stopPropagation());
  setInterval(()=>{
    const c=!!carriedBuild, worldObject=!!(selectedBuild&&(selectedBuild.worldRock||selectedBuild.worldDecor||selectedBuild.worldVehicle||selectedBuild.worldNpc)), visible=c||(buildOpen&&!!selectedBuild);
    bar.style.display=visible?'flex':'none';
    document.getElementById('buildCarry').hidden=c||worldObject;
    document.getElementById('buildPlace').hidden=!c;
    document.getElementById('buildThrow').hidden=!c;
    document.getElementById('buildDelete').hidden=c||worldObject;
  },200);
}
