
(function(){
  const AK='rbAccounts',SK='rbSession',LEG='raveBuilderSaveV2';
  const ls={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
  const accounts=()=>{try{return JSON.parse(ls.get(AK)||'{}')||{}}catch(e){return{}}};
  let ses=ls.get(SK);if(ses&&!accounts()[ses])ses=null;
  window.RB_SESSION=ses;window.RB_SAVE_SUFFIX=ses?':'+ses:':anon';
  const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
  async function hash(pw,salt){
    try{
      if(crypto&&crypto.subtle){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveBits']);
      return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(salt),iterations:120000},k,256));}
    }catch(e){}
    let h=5381;const t=salt+pw;for(let i=0;i<t.length;i++)h=((h<<5)+h+t.charCodeAt(i))>>>0;return 'f'+h.toString(16);
  }
  function rnd(){const a=new Uint8Array(16);(crypto.getRandomValues?crypto.getRandomValues(a):a.forEach((_,i)=>a[i]=Math.random()*256));return hex(a)}
  let mode='login';
  const $=id=>document.getElementById(id);
  function setMode(m){mode=m;$('tabLogin').classList.toggle('on',m==='login');$('tabSignup').classList.toggle('on',m==='signup');$('authPass2').hidden=m!=='signup';$('authGo').textContent=m==='login'?'Se connecter':'Créer mon compte';$('authPass').autocomplete=m==='login'?'current-password':'new-password';$('authErr').textContent='';}
  function enter(key,name,isNew){
    const uk=LEG+':'+key;
    let reload=false;
    if(!ls.get(uk)){const legacy=ls.get(LEG);if(legacy&&!ls.get('rbLegacyClaimed')){ls.set(uk,legacy);ls.set('rbLegacyClaimed',key);reload=true;}}
    else reload=true;
    ls.set(SK,key);window.RB_SESSION=key;
    if(reload){window.__rbGuestSynced=true;location.reload();return;}
    if(window.rbSetSaveKey)rbSetSaveKey(uk);
    window.RB_SAVE_SUFFIX=':'+key;
    $('authScreen').classList.remove('open');
    window.rbShowAccount&&rbShowAccount();
  }
  document.addEventListener('DOMContentLoaded',()=>{
    if(!ses)$('authScreen').classList.add('open');
    $('tabLogin').onclick=()=>setMode('login');$('tabSignup').onclick=()=>setMode('signup');
    $('authForm').onsubmit=async e=>{
      e.preventDefault();const err=$('authErr'),go=$('authGo');err.textContent='';
      const name=$('authUser').value.trim(),pw=$('authPass').value,key=name.toLowerCase();
      if(!/^[A-Za-z0-9_-]{3,16}$/.test(name))return err.textContent='Nom : 3 à 16 caractères (lettres, chiffres, _ ou -).';
      if(pw.length<6)return err.textContent='Mot de passe : 6 caractères minimum.';
      go.disabled=true;
      try{
        const acc=accounts();
        if(mode==='signup'){
          if(pw!==$('authPass2').value)return err.textContent='Les mots de passe ne correspondent pas.';
          if(acc[key])return err.textContent='Ce nom est déjà pris sur cet appareil.';
          const salt=rnd();acc[key]={name,salt,hash:await hash(pw,salt),created:Date.now()};ls.set(AK,JSON.stringify(acc));
          enter(key,name,true);
        }else{
          const a=acc[key];
          if(!a||a.hash!==await hash(pw,a.salt)){await new Promise(r=>setTimeout(r,600));return err.textContent='Nom ou mot de passe incorrect.';}
          enter(key,a.name,false);
        }
      }finally{go.disabled=false;}
    };
    window.rbShowAccount=()=>{const a=accounts()[window.RB_SESSION];const n=$('acctName');if(n&&a)n.textContent='👤 '+a.name;const p=document.getElementById('inpPseudo');if(p&&a&&(!window.savedGame||!window.savedGame.charConfig||!window.savedGame.charConfig.pseudo)&&p.value==='TeknoNomad'){p.value=a.name;try{charConfig.pseudo=a.name}catch(e){}}};
    window.rbShowAccount();
    $('acctLogout').onclick=e=>{e.preventDefault();window.__rbGuestSynced=true;ls.del(SK);location.reload();};
    // sélection du serveur
    const saved=ls.get('rbServer');let sel='public1',code='';
    try{const o=JSON.parse(saved);if(o&&o.mode){sel=o.mode;code=o.code||'';}}catch(e){}
    const radios=document.querySelectorAll('input[name=srv]');
    const upd=()=>{radios.forEach(r=>{if(r.checked)sel=r.value;});$('srvPrivate').hidden=sel!=='private';window.RB_SERVER={mode:sel,code:($('srvCode').value||'').toUpperCase().replace(/[^A-Z]/g,'').slice(0,4)};ls.set('rbServer',JSON.stringify(window.RB_SERVER));};
    radios.forEach(r=>{r.checked=r.value===sel;r.onchange=upd;});$('srvCode').value=code;$('srvCode').oninput=upd;upd();
    $('menuPlay').addEventListener('click',()=>{upd();if(typeof gameStarted!=='undefined'&&gameStarted&&applied&&applied!==JSON.stringify(window.RB_SERVER)){try{saveGameState();}catch(e){}window.__rbGuestSynced=true;location.reload();}},true);
  });
  let applied=null;
  window.rbApplyServerChoice=()=>{
    const S=window.RB_SERVER||{mode:'public1'};const k=JSON.stringify(S);if(applied===k)return;applied=k;
    if(S.mode==='private'){
      if(S.code&&S.code.length===4&&window.rbJoinRoom)rbJoinRoom(S.code);else if(window.rbCreateRoom){rbCreateRoom();setTimeout(()=>{try{document.getElementById('srvCode').value=rbPrivateCode||'';}catch(e){}},800);}
    }
  };
})();
