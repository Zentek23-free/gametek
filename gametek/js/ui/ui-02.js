
{ // défilement au doigt géré par le jeu, fiable même si le navigateur bloque les gestes
  const g=document.getElementById('buildGrid'); let y=null, top=0, moved=false;
  g.addEventListener('pointerdown',e=>{y=e.clientY;top=g.scrollTop;moved=false;});
  g.addEventListener('pointermove',e=>{if(y===null)return;const d=e.clientY-y;if(Math.abs(d)>6)moved=true;if(moved)g.scrollTop=top-d;});
  for(const n of ['pointerup','pointercancel'])addEventListener(n,()=>y=null,true);
  g.addEventListener('click',e=>{if(moved){e.stopPropagation();e.preventDefault();moved=false;}},true);
}
