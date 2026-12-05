const game=window.jarvisGame;
const $=id=>document.getElementById(id);
const info=t=>{$('accountStatus').textContent=t;};
$('backupBtn').onclick=()=>{if(game.isBusy()){info('Önce hamleyi veya testi bitir.');return;}const a=document.createElement('a'),url=URL.createObjectURL(new Blob([JSON.stringify(game.getState(),null,2)],{type:'application/json'}));a.href=url;a.download='jarvis-drive2048-kayit.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
const config=window.JARVIS_FIREBASE_CONFIG;
if(!config?.apiKey||!config?.projectId||!config?.authDomain){info('Misafir kayıt açık · Google hesabı henüz yapılandırılmadı.');}else{
try{
 const base='https://www.gstatic.com/firebasejs/10.14.1/';
 const [appSDK,authSDK,dbSDK]=await Promise.all([import(base+'firebase-app.js'),import(base+'firebase-auth.js'),import(base+'firebase-firestore.js')]);
 const app=appSDK.initializeApp(config),auth=authSDK.getAuth(app),db=dbSDK.getFirestore(app);
 await authSDK.setPersistence(auth,authSDK.browserLocalPersistence);
 let user=null,ref=null,rev=0,queue=Promise.resolve(),dirty=false,stopped=false,working=false,latest=null,epoch=0;
 const key=uid=>'jarvis-drive2048-v6-user-'+uid;
 const guestKey='jarvis-drive2048-v6';
 const setLock=v=>{working=v;document.querySelector('.layout').inert=v;$('loginBtn').disabled=v;$('logoutBtn').disabled=v;$('syncBtn').disabled=v;};
 const syncButton=()=>{$('syncBtn').hidden=!user||!stopped;};
 function saveCloud(s){if(!user||!ref)return;latest=JSON.stringify(s);dirty=true;const uid=user.uid,stamp=epoch;try{localStorage.setItem(key(uid)+'-pending',latest);}catch(e){}if(stopped){syncButton();return;}const payload=latest;queue=queue.then(async()=>{if(stopped||epoch!==stamp||user?.uid!==uid)return;info('Buluta kaydediliyor…');try{const expected=rev;const next=await dbSDK.runTransaction(db,async tx=>{const doc=await tx.get(ref),old=doc.exists()?doc.data().rev:0;if(old!==expected)throw Error('CONFLICT');tx.set(ref,{rev:old+1,save:payload,updatedAt:dbSDK.serverTimestamp()});return old+1;});rev=next;if(latest===payload){dirty=false;try{localStorage.removeItem(key(uid)+'-pending');}catch(e){}info('Bulut kaydı güncel.');}}catch(e){stopped=true;info(e.message==='CONFLICT'?'Başka cihazda değişiklik var. Yerel kayıt korundu; tekrar eşitle.':'Buluta yazılamadı; yerel kayıt korundu.');syncButton();}});}
 async function loadAccount(u){epoch++;setLock(true);try{for(let i=0;game.isBusy()&&i<100;i++)await new Promise(r=>setTimeout(r,100));if(game.isBusy())throw Error('Önce hamleyi veya testi bitir.');const nextRef=dbSDK.doc(db,'players',u.uid);const snap=await dbSDK.getDocFromServer(nextRef);const doc=snap.exists()?snap.data():null;let remote=null;if(doc){remote=JSON.parse(doc.save);if(!game.valid(remote)||!Number.isSafeInteger(doc.rev)||doc.rev<1)throw Error('Bulut kaydı geçersiz.');}let pending=null;try{pending=JSON.parse(localStorage.getItem(key(u.uid)+'-pending'));}catch(e){}const guest=game.getState();let initial=remote;
 if(game.valid(pending)&&JSON.stringify(pending)!==JSON.stringify(remote)){if(confirm('Bu cihazda buluta gönderilememiş bir kayıt var. Tamam: yerel kaydı kullan ve bulutla eşitle. İptal: bulut kaydını aç.'))initial=pending;else{try{localStorage.setItem(key(u.uid)+'-recovery',JSON.stringify(pending));localStorage.removeItem(key(u.uid)+'-pending');}catch(e){}}}
 else if(!doc){initial=confirm('Bu misafir oyununu yeni Google hesabına aktarmak ister misin?')?guest:null;}
 user=u;ref=nextRef;rev=doc?.rev||0;stopped=false;dirty=false;latest=null;queue=Promise.resolve();game.switchProfile(key(u.uid),initial,saveCloud);$('accountName').textContent=u.displayName||'Google oyuncusu';$('loginBtn').hidden=true;$('logoutBtn').hidden=false;info('Google hesabı bağlı.');syncButton();if(!doc||JSON.stringify(initial)!==JSON.stringify(remote))saveCloud(game.getState());else info('Bulut kaydı güncel.');
 }finally{setLock(false);}}
 $('loginBtn').onclick=async()=>{if(working||game.isBusy()){info('Önce hamleyi veya testi bitir.');return;}setLock(true);try{await authSDK.signInWithPopup(auth,new authSDK.GoogleAuthProvider());}catch(e){info('Giriş tamamlanmadı: '+(e.code||'bağlantı hatası'));setLock(false);}};
 $('logoutBtn').onclick=async()=>{if(working||game.isBusy())return;setLock(true);try{await queue;if(dirty&&!confirm('Buluta gönderilememiş ilerleme var. Yerel olarak saklanacak. Yine de çık?'))return;await authSDK.signOut(auth);}catch(e){info('Çıkış başarısız.');}finally{setLock(false);}};
 $('syncBtn').onclick=async()=>{if(working||game.isBusy()||!user)return;setLock(true);try{await queue;await loadAccount(user);}catch(e){info('Eşitleme başarısız. Yerel kayıt korunuyor.');}finally{setLock(false);}};
 authSDK.onAuthStateChanged(auth,async u=>{try{if(u){await loadAccount(u);}else{if(!user){setLock(false);return;}epoch++;await queue;user=null;ref=null;dirty=false;stopped=false;game.switchProfile(guestKey,null,null);$('accountName').textContent='Misafir oyuncu';$('loginBtn').hidden=false;$('logoutBtn').hidden=true;syncButton();info('Misafir · Bu tarayıcıda kayıt.');setLock(false);}}catch(e){info('Hesap açılamadı; oyun kaydı değiştirilmedi. '+e.message);setLock(false);if(u){$('loginBtn').hidden=false;$('loginBtn').textContent='Hesabı tekrar aç';$('loginBtn').onclick=async()=>{try{await loadAccount(u);}catch(err){info('Hesap açılamadı: '+err.message);}};}}});
 $('loginBtn').disabled=false;
}catch(e){info('Hesap servisi yüklenemedi. Misafir olarak oynayabilirsin.');}}
