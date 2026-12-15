
{
  const panel=document.getElementById('buildPanel'), grid=document.getElementById('buildGrid'), bar=document.getElementById('objBar');
  const cats={'Ferme':['Grange','Grande grange','Petite grange','Abri ouvert','Silo','Moulin','Éolienne de ferme','Château d’eau','Puits','Poulailler','Clôture bois','Palissade'],
    'Structure':['Palette','Table','Bar','Barrière','Tente','Scène','Poteau','Mur tagué','Filet camouflage'],
    'Son':['SBH caisson de basse','Caisson bass-reflex basic','Enceinte / tête'],
    'Lumière':['Projecteur LED','Lyre','Laser','Machine à fumée','Canon CO₂','Lampadaire à gaz'],
    'Énergie':['Groupe électrogène','Générateur vapeur steampunk','Multiprise','Cuve cuivre'],
    'Biomes':['Parasol','Bois flotté','Planches de surf','Lampadaire','Banc de parc','Fontaine','Botte de foin','Épouvantail','Clôture champêtre','Souche','Tas de rondins','Champignon rouge','Manche à air','Transformateur','Bobine électrique','Sapin enneigé','Bonhomme de neige','Pics de glace','Roseaux','Groupe de galets','Pile de palettes','Barils'],
    'Nature':['Marguerite','Lavande','Fougère','Champignon','Rocher de rivière','Azalée','Genévrier','Chêne','Sakura','Épicéa'],
    'Bâtiments':['Bâtiment 1','Bâtiment 2','Bâtiment 3','Bâtiment 4','Bâtiment 5'],
    'Véhicules':['Bateau en bois',...Object.entries(VEH).filter(([id])=>id!=='boat').map(([,v])=>v.name)]};
  const items=[...grid.querySelectorAll('.buildItem')];
  items.forEach(b=>{const n=b.textContent.replace(b.querySelector('b').textContent,'').trim();b.dataset.cat=Object.keys(cats).find(c=>cats[c].includes(n))||'Divers';});
  const palette=items.find(b=>b.textContent.includes('Palette')); if(palette)grid.prepend(palette);
  const tabs=document.createElement('div'); tabs.id='buildTabs'; panel.insertBefore(tabs,grid);
  const godCategories=new Set(['Biomes','Nature','Bâtiments','Véhicules']);
  const catEmoji={Ferme:'🚜',Structure:'🧱',Son:'🔊',Lumière:'💡',Énergie:'⚡',Biomes:'🌍',Nature:'🌿',Bâtiments:'🏙️',Véhicules:'🚗',Divers:'✨'};
  let godMode=false, activeCategory='Divers';
  window.__rbGodMode=godMode;
  const show=c=>{if(godCategories.has(c)&&!godMode)return;activeCategory=c;items.forEach(b=>b.hidden=b.dataset.cat!==c);[...tabs.children].forEach(t=>t.classList.toggle('on',t.dataset.category===c));grid.scrollTop=0;};
  [...Object.keys(cats),'Divers'].forEach(c=>{const t=document.createElement('button');t.type='button';t.dataset.category=c;t.textContent=catEmoji[c];t.title=c;t.setAttribute('aria-label',c);t.disabled=godCategories.has(c);t.onclick=()=>show(c);tabs.appendChild(t);});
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
    [...tabs.children].forEach(t=>{t.disabled=godCategories.has(t.dataset.category)&&!godMode;});
    if(godMode)show('Biomes');
    else if(godCategories.has(activeCategory))show('Structure');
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
