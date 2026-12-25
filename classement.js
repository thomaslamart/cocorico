/* Comptes (Google ou e-mail), pseudo, classement et progression, via Supabase.
   Tant que SB est vide, ou sans connexion, le jeu marche exactement comme avant.
   La clé ci-dessous est la clé PUBLIQUE (publishable / anon). Ne jamais mettre ici une clé secret / service_role. */
(()=>{
const SB={url:"https://khoccyfnxjpwyvkdkanb.supabase.co",key:"sb_publishable_GCI1TsTCsq014mCwZ_jn_g_x0ixnNEL"};
if(!SB.url||!SB.key)return;

const $=s=>document.querySelector(s),esc=s=>String(s).replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const nf=n=>Number(n).toLocaleString("fr-FR"),ord=n=>n===1?"1er":n+"e";
const AK="cocorico-auth",VK="cocorico-pkce",ACC=!!$("#v-accueil"), /* page d'accueil : seule à montrer le classement et le bouton de compte */
  HERE=location.origin+(ACC?location.pathname:location.pathname.replace(/[^/]*$/,"")),RK="cocorico-retour"; /* les autres jeux passent par l'accueil pour se connecter, puis on y revient */
/* noms des jeux renvoyés par la base (voir est_un_jeu dans supabase/schema.sql) */
const JEUX={DEPARTEMENTS:"les départements",VINS:"les vins",VACHES:"les vaches",FROMAGES:"les fromages",PLATS:"les plats"};
const PER={day:"Aujourd'hui",week:"Semaine",all:"Toujours"};
const ls={get:k=>{try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set:(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
let sess=ls.get(AK),pseudo=sess?.pseudo||null,avatar=sess?.avatar||null;
/* photo du joueur, ou l'initiale de son pseudo sur une couleur */
const face=(name,img)=>img&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(img)?`<img class="av" src="${img}" alt="">`:`<span class="av" style="background:hsl(${[...String(name)].reduce((h,c)=>(h*31+c.codePointAt(0))%360,7)} 60% 78%)" aria-hidden="true">${esc([...String(name)][0]||"?").toUpperCase()}</span>`;

/* ---------- Appels à Supabase ---------- */
const MSG={invalid_credentials:"E-mail ou mot de passe incorrect.",email_not_confirmed:"Confirmez d'abord votre adresse avec le lien reçu par e-mail.",user_already_exists:"Un compte existe déjà avec cet e-mail. Connectez-vous.",email_exists:"Un compte existe déjà avec cet e-mail. Connectez-vous.",weak_password:"Mot de passe trop simple. Choisissez-en un plus long.",same_password:"Choisissez un mot de passe différent de l'ancien.",over_email_send_rate_limit:"Trop d'e-mails envoyés pour le moment. Réessayez dans une heure.",over_request_rate_limit:"Trop d'essais. Patientez quelques minutes.",email_address_invalid:"Cette adresse e-mail n'est pas valide.",signup_disabled:"Les inscriptions sont fermées pour le moment.",
  pseudo_pris:"Ce pseudo est déjà pris.",pseudo_invalide:"3 à 20 caractères : lettres, chiffres, espaces, points ou tirets.",photo:"Cette image n'a pas pu être lue. Essayez une autre photo.",photo_invalide:"Cette image n'a pas pu être enregistrée. Essayez une autre photo.",reseau:"Connexion impossible. Vérifiez votre accès à Internet.",partie_invalide:"Cette partie n'a pas pu être validée.",partie_inconnue:"Cette partie n'a pas pu être validée."};
const say=e=>MSG[e.code]||"Une erreur est survenue. Réessayez.";
async function req(path,{method="POST",body,token,keepalive}={}){
  let r;try{r=await fetch(SB.url.replace(/\/$/,"")+path,{method,keepalive,headers:{apikey:SB.key,"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:body===undefined?undefined:JSON.stringify(body)})}
  catch(e){throw {code:"reseau"}}
  const t=await r.text();let j=null;try{j=t?JSON.parse(t):null}catch(e){}
  if(!r.ok)throw {status:r.status,code:MSG[j?.message]?j.message:j?.error_code||j?.code||""};
  return j}
function keep(j){sess={access_token:j.access_token,refresh_token:j.refresh_token,expires_at:j.expires_at||Math.floor(Date.now()/1000)+(+j.expires_in||3600),uid:j.user?.id,pseudo,avatar};ls.set(AK,sess)}
function forget(){sess=null;syncOk=false;pseudo=null;avatar=null;ls.set(AK,null);paint()}
let refreshing=null;
async function token(){
  const s=ls.get(AK);if(!s){if(sess)forget();return null}sess=s; /* un autre onglet a pu se déconnecter ou renouveler */
  if(sess.expires_at*1000-Date.now()>60000)return sess.access_token;
  refreshing=refreshing||(async()=>{try{keep(await req("/auth/v1/token?grant_type=refresh_token",{body:{refresh_token:sess.refresh_token}}));return sess.access_token}
    catch(e){if(e.status>=400&&e.status<500&&e.status!==429){forget();return null}throw e}finally{refreshing=null}})();
  return refreshing}
const rpc=async(fn,body={},anon)=>{let t=null;try{t=await token()}catch(e){if(!anon)throw e}if(!t&&!anon)throw {code:"non_connecte"};return req("/rest/v1/rpc/"+fn,{body,token:t})};
async function loadPseudo(){const t=await token();if(!t)return;const r=await req("/rest/v1/profiles?select=*",{method:"GET",token:t});pseudo=r?.[0]?.pseudo||null;avatar=r?.[0]?.avatar||null;sess.pseudo=pseudo;sess.avatar=avatar;ls.set(AK,sess)}
async function signedIn(j){keep(j);await loadPseudo();paint();loadBoard();loadDay();sync();if(pseudo){dlg.close();retour()}else show("pseudo")}
/* connexion lancée depuis un autre jeu : on y retourne */
function retour(){const p=ls.get(RK);ls.set(RK,null);if(ACC&&/^[a-z]+\.html$/.test(p||""))location.replace(p+"#jouer")}

/* ---------- Progression du compte ---------- */
/* La base fusionne les appareils (voir sync_progress). Ici : envoi peu après chaque réponse, au départ et au retour sur la page. */
let syncT=0,dirty=false,syncOk=false,syncAt=0;
const NONE=()=>({r:0,st:{}}),uid=()=>{if(sess?.uid)return sess.uid;try{return JSON.parse(atob(sess.access_token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/"))).sub}catch(e){return null}};
/* même règle que la base : la réponse la plus récente gagne */
function merge(a,b){const r=Math.max(a.r||0,b.r||0),st={};for(const p of [a,b])for(const [k,v] of Object.entries(p.st)){const o=st[k],t=v.t||0;if(t<r)continue;if(!o||t>(o.t||0)||(t===(o.t||0)&&v.c+v.w>o.c+o.w))st[k]=v}return {r,st}}
async function sync(){const P=window.Progression,u=sess&&uid();if(!P||!u)return false;clearTimeout(syncT);
  /* progression d'un autre compte resté sur cet appareil : on ne la mélange pas. Jouée sans compte : on la reprend, sans sa remise à zéro. */
  if(P.own()&&P.own()!==u)P.set(NONE(),u);
  const mine=()=>P.own()===u?P.get():{r:0,st:P.get().st};
  dirty=false;
  try{const t=await token();if(!t)return false;const got=await req("/rest/v1/rpc/sync_progress",{body:{p_data:mine()},token:t,keepalive:true});
    if(!sess||uid()!==u)return false;P.set(merge(mine(),got),u);syncAt=Date.now();if(!syncOk){syncOk=true;paint()}return true}
  catch(e){dirty=true;return false}}
document.addEventListener("visibilitychange",()=>{if(!sess)return;if(document.hidden?dirty:Date.now()-syncAt>15000)sync()});
window.addEventListener("online",()=>{if(sess)sync()});

/* ---------- Connexion Google (PKCE) ---------- */
const b64=u=>btoa(String.fromCharCode(...u)).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
async function google(){
  const v=b64(crypto.getRandomValues(new Uint8Array(48)));ls.set(VK,v);ls.set(RK,ACC?null:location.pathname.split("/").pop());
  /* crypto.subtle n'existe qu'en https ou localhost : en test sur le Wi-Fi local, on envoie le code tel quel */
  const [c,m]=crypto.subtle?[b64(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(v)))),"s256"]:[v,"plain"];
  location.href=SB.url.replace(/\/$/,"")+"/auth/v1/authorize?"+new URLSearchParams({provider:"google",redirect_to:HERE,code_challenge:c,code_challenge_method:m})}
/* Retour de Google ou d'un lien reçu par e-mail. Lu tout de suite : le routeur de la page remplace ensuite l'adresse. */
const back={q:new URLSearchParams(location.search),h:new URLSearchParams(location.hash.slice(1))};
if(back.q.has("code")||back.q.has("error")||back.h.has("access_token")||back.h.has("error"))history.replaceState(null,"",location.pathname+"#accueil");
async function comeBack(){const {q,h}=back,v=ls.get(VK);
  if(q.has("error")||h.has("error")){ls.set(VK,null);return show("msg","Connexion interrompue",(q.get("error_code")||h.get("error_code"))==="otp_expired"?"Ce lien a expiré ou a déjà servi. Demandez-en un nouveau.":"La connexion n'a pas abouti. Réessayez.")}
  try{
    if(q.has("code")&&v){ls.set(VK,null);await signedIn(await req("/auth/v1/token?grant_type=pkce",{body:{auth_code:q.get("code"),code_verifier:v}}));return true}
    if(h.has("access_token")){const j=Object.fromEntries(h);j.expires_at=+j.expires_at||0;
      if(j.type==="recovery"){keep(j);await loadPseudo();paint();show("newpass")}else await signedIn(j);return true}
  }catch(e){show("msg","Connexion interrompue",say(e))}}

/* ---------- Fenêtre de compte ---------- */
document.body.insertAdjacentHTML("beforeend",`<dialog id="acc" aria-labelledby="accT"></dialog>`);
const dlg=$("#acc");dlg.addEventListener("click",e=>{if(e.target===dlg)dlg.close()});
const G='<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.7 1.2 9.2 3.6l6.9-6.9C35.9 2.4 30.5 0 24 0 14.6 0 6.5 5.4 2.6 13.2l8 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M47 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.9c-.6 3-2.2 5.5-4.8 7.2l7.7 6C44.4 38 47 31.9 47 24.6z"/><path fill="#FBBC05" d="M10.5 28.6A14.5 14.5 0 0 1 9.8 24c0-1.6.3-3.1.8-4.6l-8-6.2A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.2 1.5-4.9 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-8 6.2C6.5 42.6 14.6 48 24 48z"/></svg>';
/* Connexion par e-mail masquée au lancement : l'envoi de mails inclus dans Supabase ne suffit pas pour de vrais joueurs.
   Pour la remettre : brancher un service d'envoi (Resend, Brevo…) dans Supabase → SMTP, puis passer MAIL à true. */
const MAIL=false;
let ext=null; /* moyens de connexion activés dans Supabase */
const field=(id,label,attr)=>`<label for="${id}">${label}</label><input id="${id}" ${attr} required>`;
const PASS='type="password" minlength="8" maxlength="72"';
const pseudoField=v=>field("aPseudo","Pseudo",`minlength="3" maxlength="20" autocomplete="nickname" autocapitalize="off" spellcheck="false" value="${esc(v||"")}"`);
const VIEWS={
  login:()=>!MAIL?["Se connecter","Pour garder vos scores et entrer au classement. Vous pouvez aussi jouer sans compte.",(googleBtn()||`<p>La connexion n'est pas disponible ici.</p>`)+`<div class="alinks"><a href="confidentialite.html" target="_blank" rel="noopener">Confidentialité</a></div>`]:["Se connecter","Pour garder vos scores et entrer au classement. Vous pouvez aussi jouer sans compte.",`${googleBtn()}<form>${field("aMail","E-mail",'type="email" autocomplete="email"')}${field("aPass","Mot de passe",'type="password" autocomplete="current-password"')}<button class="btn pri">Se connecter</button></form><div class="alinks"><button data-v="signup">Créer un compte</button><button data-v="forgot">Mot de passe oublié</button></div>`],
  signup:()=>["Créer un compte","Votre e-mail reste privé. Vous choisirez votre pseudo ensuite.",`${googleBtn()}<form>${field("aMail","E-mail",'type="email" autocomplete="email"')}${field("aPass","Mot de passe (8 caractères minimum)",PASS+' autocomplete="new-password"')}<button class="btn pri">Créer mon compte</button></form><div class="alinks"><button data-v="login">J'ai déjà un compte</button><a href="confidentialite.html" target="_blank" rel="noopener">Confidentialité</a></div>`],
  forgot:()=>["Mot de passe oublié","Vous recevrez un lien pour en choisir un nouveau.",`<form>${field("aMail","E-mail",'type="email" autocomplete="email"')}<button class="btn pri">Envoyer le lien</button></form><div class="alinks"><button data-v="login">Retour</button></div>`],
  newpass:()=>["Nouveau mot de passe","",`<form>${field("aPass","Mot de passe (8 caractères minimum)",PASS+' autocomplete="new-password"')}<button class="btn pri">Enregistrer</button></form>`],
  pseudo:()=>["Choisissez votre pseudo","C'est le seul nom affiché dans le classement.",`<form>${pseudoField("")}<button class="btn pri">Valider</button></form><div class="alinks"><button data-a="out">Se déconnecter</button></div>`],
  account:()=>["Mon compte","",`<div class="aphoto">${face(pseudo,avatar)}<div><button class="btn" data-a="photo">${avatar?"Changer la photo":"Ajouter une photo"}</button>${avatar?`<button class="alink" data-a="nophoto">Retirer</button>`:""}</div><input type="file" id="aFile" accept="image/*" aria-label="Photo de profil"></div><p class="anote">Facultative. Elle sera visible par tous dans le classement.</p><form>${pseudoField(pseudo)}<button class="btn pri">Changer de pseudo</button></form><div class="alinks"><button data-a="out">Se déconnecter</button><button class="danger" data-a="del">Supprimer mon compte</button></div>`],
  points:()=>["Comment marquer des points ?","",`<table><thead><tr><th></th><th>Un jeu entier</th><th>Une région des départements</th></tr></thead><tbody><tr><th>Bonne réponse</th><td>100 points</td><td>50 points</td></tr><tr><th>Bonus de rapidité</th><td>jusqu'à +50</td><td>jusqu'à +25</td></tr></tbody></table>
    <p>Un jeu entier, c'est « Toute la France » pour les départements, ou une partie de vins, de vaches, de fromages ou de plats. Le bonus diminue avec le temps : après 10 secondes, il est nul.</p>
    <ul class="regles"><li><b>Tous vos jeux s'additionnent.</b> Chaque jeu et chaque région joués dans la journée ajoutent leurs points.</li><li><b>Rejouer peut améliorer son score.</b> Chaque jour, seule votre meilleure partie est gardée, pour chaque jeu et chaque région.</li><li><b>Mélanger les questions rapporte le double.</b> Avec un seul type de question, ou sur une seule région de vins, les points et le bonus sont divisés par deux.</li><li><b>Une partie de 20 questions peut rapporter plus qu'une partie de 10.</b></li><li><b>Il faut finir la partie.</b> Rejouer ses erreurs ne rapporte rien.</li></ul>
    <p class="exemple"><b>Exemple.</b> Vins 1 800, puis Bretagne 240 : 2 040 points aujourd'hui. Vous refaites la Bretagne à 280 : 2 080 points.</p>
    <p><b>Le meilleur jeu</b> affiché sous un pseudo est celui où le joueur a le plus de bonnes réponses en pourcentage. Il faut au moins 10 questions.</p>
    <p>Chaque jour repart de zéro. « Semaine » additionne vos journées depuis lundi, « Toujours » les additionne toutes.</p><button class="btn pri" data-a="close">J'ai compris</button>`],
  msg:(t,p)=>[t,p,`<button class="btn pri" data-a="close">OK</button>`]};
const googleBtn=()=>(ext?ext.google:!MAIL)&&location.protocol!=="file:"?`<button class="btn gbtn" data-a="google">${G} Continuer avec Google</button>${MAIL?`<div class="aor"><span>ou avec un e-mail</span></div>`:""}`:"";
let view="",mail="";
function show(v,a,b){view=v;const [t,p,h]=VIEWS[v](a,b);
  dlg.innerHTML=`<button class="lsx" data-a="close" aria-label="Fermer">×</button><h2 id="accT">${esc(t)}</h2>${p?`<p>${esc(p)}</p>`:""}${h}<p class="aerr" role="alert"></p>`;
  if($("#aMail"))$("#aMail").value=mail;if(!dlg.open)dlg.showModal();
  if(!ext&&(v==="login"||v==="signup"))req("/auth/v1/settings",{method:"GET"}).then(j=>{ext=j?.external||{};if(view===v&&dlg.open&&!$("#aPass")?.value&&(MAIL?ext.google:!ext.google)){if($("#aMail"))mail=$("#aMail").value;show(v)}}).catch(()=>{})}
const SUBMIT={
  login:async()=>signedIn(await req("/auth/v1/token?grant_type=password",{body:{email:mail,password:$("#aPass").value}})),
  signup:async()=>{const j=await req("/auth/v1/signup?redirect_to="+encodeURIComponent(HERE),{body:{email:mail,password:$("#aPass").value}});
    if(j?.access_token)await signedIn(j);else show("msg","Vérifiez vos e-mails","Ouvrez le lien envoyé à "+mail+" pour activer votre compte. Si vous aviez déjà un compte, connectez-vous.")},
  forgot:async()=>{await req("/auth/v1/recover?redirect_to="+encodeURIComponent(HERE),{body:{email:mail}});show("msg","Vérifiez vos e-mails","Si un compte existe pour "+mail+", un lien vient d'être envoyé.")},
  newpass:async()=>{await req("/auth/v1/user",{method:"PUT",body:{password:$("#aPass").value},token:await token()});loadBoard();if(pseudo)show("msg","C'est fait","Votre mot de passe est changé et vous êtes connecté.");else show("pseudo")},
  pseudo:async()=>{pseudo=await rpc("set_pseudo",{p_pseudo:$("#aPseudo").value});sess.pseudo=pseudo;ls.set(AK,sess);paint();loadBoard();dlg.close();retour()}};
SUBMIT.account=SUBMIT.pseudo;
dlg.addEventListener("submit",async e=>{e.preventDefault();const b=e.target.querySelector(".btn.pri"),er=dlg.querySelector(".aerr");if(b.disabled)return;
  if($("#aMail"))mail=$("#aMail").value.trim();b.disabled=true;er.textContent="";
  try{await SUBMIT[view]()}catch(x){er.textContent=say(x)}b.disabled=false});
dlg.addEventListener("click",async e=>{const b=e.target.closest("[data-a],[data-v]");if(!b)return;if($("#aMail"))mail=$("#aMail").value.trim();
  if(b.dataset.v)return show(b.dataset.v);const a=b.dataset.a;
  if(a==="close")dlg.close();
  if(a==="photo")$("#aFile").click();
  if(a==="nophoto")setPhoto(null);
  if(a==="google"){b.disabled=true;google()}
  if(a==="out"){b.disabled=true;const saved=await sync(),t=sess?.access_token;forget();if(saved)Progression.set(NONE(),null); /* elle est dans le compte ; l'appareil est libre pour un autre joueur */dlg.close();loadBoard();if(t)req("/auth/v1/logout?scope=local",{token:t}).catch(()=>{})}
  if(a==="del"){if(!b.dataset.sure){b.dataset.sure=1;b.textContent="Confirmer : effacer mon compte et mes scores";return}
    b.disabled=true;try{await rpc("delete_me");forget();Progression.set(Progression.get(),null);loadBoard();show("msg","Compte supprimé","Votre compte, votre pseudo, votre photo et vos scores ont été effacés.")}catch(x){b.disabled=false;dlg.querySelector(".aerr").textContent=say(x)}}});
/* La photo est recadrée en carré et réduite à 128 px dans le navigateur : l'original (et sa position GPS) n'est jamais envoyé. */
async function shrink(file){const u=URL.createObjectURL(file);try{const im=new Image();im.src=u;await im.decode();const w=im.naturalWidth,h=im.naturalHeight,m=Math.min(w,h),c=document.createElement("canvas");c.width=c.height=128;
    const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,128,128);x.imageSmoothingQuality="high";x.drawImage(im,(w-m)/2,(h-m)/2,m,m,0,0,128,128);return c.toDataURL("image/jpeg",.8)}catch(e){throw {code:"photo"}}finally{URL.revokeObjectURL(u)}}
async function setPhoto(file){const er=dlg.querySelector(".aerr"),bs=dlg.querySelectorAll(".aphoto button");er.textContent="";bs.forEach(b=>b.disabled=true);
  try{const v=file?await shrink(file):null;await rpc("set_avatar",{p_avatar:v});avatar=v;sess.avatar=v;ls.set(AK,sess);paint();loadBoard();if(view==="account")show("account")}
  catch(e){er.textContent=say(e);bs.forEach(b=>b.disabled=false)}}
dlg.addEventListener("change",e=>{if(e.target.id==="aFile"&&e.target.files[0])setPhoto(e.target.files[0])});
const HELP='<button class="alink" data-regles="1">Comment marquer des points ?</button>';
document.addEventListener("click",e=>{if(e.target.closest("[data-regles]"))show("points");if(e.target.closest("[data-compte]"))openAcc()});
const openAcc=()=>show(!sess?"login":pseudo?"account":"pseudo");

/* ---------- Classement sur l'accueil ---------- */
const B={per:"day",n:0,open:false,rows:[]},seg=(k,o,l)=>`<div class="seg" role="group" aria-label="${l}">${Object.entries(o).map(([v,t])=>`<button data-${k}="${v}" aria-pressed="${B[k]===v}">${t}</button>`).join("")}</div>`;
if(ACC){$(".topin").insertAdjacentHTML("beforeend",`<button class="btn" id="accBtn"></button>`);$("#accBtn").onclick=openAcc;
$("#v-accueil .htop").insertAdjacentHTML("beforeend",`<div class="card board"><div class="bopts"><h2>Classement</h2>${seg("per",PER,"Période")}</div><div id="bList" aria-live="polite"></div><p class="bfoot" id="bFoot"></p></div>`);
$(".board").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;if(b.dataset.acc)return openAcc();if(b.dataset.regles)return;if(b.id==="bMore"){B.open=!B.open;drawBoard();return $("#bMore")?.focus()}if(b.dataset.per)setPer(b.dataset.per)})}
function setPer(p){B.per=p;document.querySelectorAll(".board [data-per]").forEach(x=>x.setAttribute("aria-pressed",x.dataset.per===p));loadBoard()}
function paint(){window.dispatchEvent(new Event("cocorico-compte"));if(!ACC)return;$("#accBtn").innerHTML=pseudo?face(pseudo,avatar)+esc(pseudo):sess?"Choisir un pseudo":"Se connecter";
  $("#bFoot").innerHTML=(pseudo?"":`Jouez sans compte, ou <button class="alink" data-acc="1">${sess?"choisissez un pseudo":"connectez-vous"}</button> pour entrer au classement.<br>`)+HELP}
async function loadBoard(){if(!ACC)return;const n=++B.n,l=$("#bList");
  try{const r=await rpc("leaderboard",{p_mode:null,p_period:B.per},true);if(n!==B.n)return;
    B.rows=r;drawBoard()}
  catch(e){if(n===B.n)l.innerHTML=`<p class="bempty">Classement indisponible sans connexion Internet.</p>`}}
/* points du jour, zone par zone, affichés sur les cartes de l'écran Jouer */
let day={};
async function loadDay(){if(!pseudo){day={};return}try{day=await rpc("my_day")||{};window.dispatchEvent(new Event("cocorico-compte"))}catch(e){}}
/* replié : le podium et la ligne du joueur ; déplié : les 10 premiers */
function drawBoard(){const all=B.rows,r=B.open?all:all.filter(x=>x.place<=3||x.me),top=Math.min(10,all.length);
  $("#bList").innerHTML=all.length?`<ol class="blist">${r.map((x,i)=>`${i&&x.place>r[i-1].place+1?'<li class="bgap" aria-hidden="true">…</li>':""}<li class="${x.me?"me":""}"><b class="bp p${x.place}">${x.place}</b>${face(x.pseudo,x.avatar)}<span class="bn">${esc(x.pseudo)}${x.me?" <small>(vous)</small>":""}</span><b class="bs">${nf(x.points)} <small>pts</small></b>${JEUX[x.jeu]?`<small class="bj">Meilleur jeu : ${JEUX[x.jeu]}, ${x.reussite} %</small>`:""}</li>`).join("")}</ol>${all.length>3?`<button class="alink" id="bMore" aria-expanded="${B.open}">${B.open?"Réduire":`Voir les ${top} premiers`}</button>`:""}`:`<p class="bempty">Personne n'a encore joué ${{day:"aujourd'hui",week:"cette semaine",all:"pour le moment"}[B.per]}. La première place est libre !</p>`}
window.addEventListener("hashchange",()=>{if(location.hash==="#accueil")loadBoard();if(location.hash==="#quiz")loadDay()});

/* ---------- Lien avec le quiz ---------- */
window.Classement={
  changed(){if(!sess)return;dirty=true;clearTimeout(syncT);syncT=setTimeout(sync,2500)},
  synced:()=>!!sess&&syncOk,
  day:z=>pseudo?day[z]:0,
  /* tout : nom du choix qui mélange les questions */
  note:(zone,n,mix,tout="Mixte")=>`${pseudo?`Cette partie compte au classement : jusqu'à ${nf(n*(zone==="ALL"||JEUX[zone]?150:75)/(mix?1:2))} points.${mix?"":` En « ${tout} », ce serait le double.`}`:`<button class="alink" data-compte="1">${sess?"Choisissez un pseudo":"Connectez-vous"}</button> pour que vos parties comptent au classement.`} ${HELP}`,
  start:(mode,zone,mix)=>pseudo?rpc("start_game",{p_mode:mode,p_zone:zone,p_mixte:mix}).then(id=>({id}),err=>({err})):null,
  async finish(game,answers,el){
    if(!game){el.innerHTML=`<button class="btn">${sess?"Choisir un pseudo":"Se connecter"}</button><span>pour que vos prochaines parties comptent au classement.</span>`;el.firstChild.onclick=openAcc;return}
    el.textContent="Enregistrement du score…";
    const g=await game;
    try{if(g.err)throw g.err;const r=await rpc("submit_game",{p_id:g.id,p_answers:answers});
      day=r.day;const best=day[r.zone],total=Object.values(day).reduce((a,b)=>a+b,0);
      el.innerHTML=`<b class="qpts">${nf(r.points)} points</b><p>${best>r.points?`Votre meilleure partie du jour ici reste à ${nf(best)} points : c'est elle qui compte.<br>`:""}Total du jour : <b>${nf(total)} points</b>${Object.keys(day).length>1?", tous jeux réunis":""}. Vous êtes ${ord(r.place)}.</p><a href="${ACC?"":"./"}#accueil">Voir le classement</a>${HELP}`;if(ACC)setPer("day")}
    catch(e){el.innerHTML=`<span>Score non enregistré. ${say(e)}</span>`;
      if(g.id&&e.code==="reseau"){el.insertAdjacentHTML("beforeend",`<button class="btn">Réessayer</button>`);el.lastChild.onclick=()=>Classement.finish(game,answers,el)}}}};

paint();
comeBack().then(async done=>{if(done)return;if(sess)try{await loadPseudo();paint();loadDay();sync()}catch(e){}loadBoard()});
})();
