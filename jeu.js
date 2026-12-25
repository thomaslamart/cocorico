/* Moteur commun aux jeux « objet → lieu sur la carte → trait ». Le contenu vient de window.JEU (voir data/vins.js). */
{
const J=window.JEU,M=J.mots,$=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const cap=s=>s[0].toUpperCase()+s.slice(1);
const O=J.objets.map(([n,l,k,t,x,g,q])=>({n,l,k,t,x,g,q:q!==0,ask:q===1})),L=J.lieux,LK=Object.keys(L);
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
/* ---------- Progression (dans ce navigateur) : maîtrisé après deux bonnes réponses de suite ---------- */
let S={st:{}};try{const v=JSON.parse(localStorage.getItem(J.cle));if(v&&v.st)S=v}catch(e){}
const save=()=>{try{localStorage.setItem(J.cle,JSON.stringify(S))}catch(e){}};
const isOk=n=>(S.st[n]?.s||0)>=2;
function prog(){const n=O.filter(o=>isOk(o.n)).length;$("#gN").textContent=n;$("#gT").textContent=O.length;$("#gB").style.transform=`scaleX(${n/O.length})`}
function record(n,ok){const s=S.st[n]||{c:0,w:0,s:0};if(ok){s.c++;s.s++}else{s.w++;s.s=0}S.st[n]=s;save();prog()}

/* ---------- Carte : départements en repère, vraies zones par-dessus (JEU.zones, en longitude / latitude) ---------- */
const W=1000,H=940;let F=null,BACK="",mapN=0;const POS=J.pos||{},XY={},PH=LK.flatMap(k=>(L[k].g||[]).flatMap(g=>g[1])),rang=n=>(PH.indexOf(n)+1)||999; /* les vins connus sont nommés en premier */
/* villes repères, affichées seulement quand la carte est zoomée et s'il reste de la place */
const VILLES={"Strasbourg":[7.752,48.573],"Colmar":[7.358,48.079],"Mulhouse":[7.335,47.75],"Reims":[4.03,49.258],"Épernay":[3.955,49.043],"Troyes":[4.074,48.297],"Auxerre":[3.573,47.798],"Dijon":[5.041,47.322],"Chalon-sur-Saône":[4.853,46.781],"Villefranche":[4.72,45.99],"Lyon":[4.835,45.764],"Lons-le-Saunier":[5.554,46.675],"Dole":[5.49,47.095],"Annecy":[6.129,45.899],"Chambéry":[5.918,45.566],"Grenoble":[5.724,45.188],"Valence":[4.892,44.933],"Montélimar":[4.75,44.556],"Avignon":[4.806,43.949],"Nîmes":[4.36,43.837],"Marseille":[5.37,43.296],"Aix":[5.447,43.53],"Toulon":[5.928,43.124],"Nice":[7.262,43.71],"Bastia":[9.45,42.7],"Corte":[9.15,42.306],"Bonifacio":[9.159,41.387],"Montpellier":[3.877,43.611],"Béziers":[3.215,43.344],"Narbonne":[3,43.184],"Carcassonne":[2.354,43.213],"Perpignan":[2.895,42.699],"Toulouse":[1.444,43.604],"Albi":[2.148,43.929],"Périgueux":[0.721,45.184],"Agen":[0.617,44.203],"Pau":[-0.37,43.295],"Bayonne":[-1.475,43.493],"Bordeaux":[-0.579,44.838],"Libourne":[-0.24,44.915],"Arcachon":[-1.17,44.66],"Nantes":[-1.554,47.218],"Angers":[-0.563,47.478],"Saumur":[-0.077,47.26],"Tours":[0.689,47.394],"Blois":[1.334,47.586],"Orléans":[1.909,47.903],"Bourges":[2.397,47.081],"Nevers":[3.159,46.99]},VXY={};
const STILL=matchMedia("(prefers-reduced-motion:reduce)").matches;
const flip=f=>{if(d3.geoArea(f)>2*Math.PI){const g=f.geometry||f,rv=p=>p.map(r=>r.slice().reverse());g.coordinates=g.type==="Polygon"?rv(g.coordinates):g.coordinates.map(rv)}return f};
function geo(topo){const ob=topo.objects[Object.keys(topo.objects)[0]];
  F=topojson.feature(topo,ob).features.map(f=>{f.code=String(f.id||f.properties.code);return flip(f)}).filter(f=>f.code.length<3);
  const pr=d3.geoConicConformal().parallels([44,49]).rotate([-3,0]).fitExtent([[14,14],[W-14,H-14]],{type:"FeatureCollection",features:F}),path=d3.geoPath(pr).digits(1);
  BACK=F.map(f=>path(f)).join("");
  LK.forEach(k=>{const ps=J.zones[k].map(c=>flip({type:"Polygon",coordinates:c})),all={type:"GeometryCollection",geometries:ps};
    L[k].d=ps.map(p=>path(p)).join("");L[k].at=pr(L[k].p);L[k].b=path.bounds(all);L[k].v=J.zones[k].flat(2).map(pr)});
  for(const n in POS)XY[n]=pr(POS[n]);for(const n in VILLES)if(!XY[n])VXY[n]=pr(VILLES[n])}
function makeMap(host,o){
  if(!F){host.innerHTML=`<div class="wait">${esc(mapErr||"Chargement de la carte…")}</div>`;return null}
  host.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Carte de France des ${esc(M.lieux.toLowerCase())}"><path class="fond" d="${BACK}"/>
  <g class="zones">${LK.map(k=>`<path class="zone" data-k="${k}" d="${L[k].d}" fill="${L[k].c}" tabindex="0" role="button" aria-label="${esc(L[k].n)}"/>`).join("")}</g><path class="hov"/><path class="bad"/><path class="good"/><g class="names">${o.labels?LK.map(k=>`<text class="lbl" x="${L[k].at[0]}" y="${L[k].at[1]}" style="text-anchor:${L[k].p[2]}">${esc(L[k].k||L[k].n)}</text>`).join(""):""}</g><g class="villes">${Object.entries(VXY).map(([n,[x,y]])=>`<g><circle cx="${x}" cy="${y}"/><text class="lbl" data-x="${x}" data-y="${y}" data-dx="0" data-dy="0">${esc(n)}</text></g>`).join("")}</g><g class="pts"></g></svg>`;
  const svg=host.firstElementChild,q=s=>svg.querySelector(s),zones=[...svg.querySelectorAll(".zone")];
  let vb=[0,0,W,H],tv=vb,raf=0,pts=[];
  /* textes et traits gardent la même taille à l'écran, quel que soit le zoom */
  const size=()=>{const u=Math.min(svg.clientWidth/vb[2],svg.clientHeight/vb[3])||1,s=(svg.clientWidth<500?11:14)/u;svg.setAttribute("viewBox",vb.join(" "));
    svg.style.setProperty("--u",1/u);svg.querySelectorAll(".lbl").forEach(t=>t.setAttribute("font-size",s));
    svg.querySelectorAll(".pts circle").forEach(c=>c.setAttribute("r",(c.classList.contains("on")?7:4.5)/u));svg.querySelectorAll(".villes circle").forEach(c=>c.setAttribute("r",2.5/u));
    svg.querySelectorAll(".villes .lbl").forEach(t=>t.setAttribute("font-size",s*.86));svg.querySelectorAll("[data-dx]").forEach(t=>{t.setAttribute("x",+t.dataset.x+t.dataset.dx/u);t.setAttribute("y",+t.dataset.y+t.dataset.dy/u)})};
  /* place les noms autour de leur point sans chevauchement, à l'échelle d'arrivée ; ceux qui ne tiennent pas sont masqués, leur point reste */
  const place=()=>{const w=svg.clientWidth,h=svg.clientHeight,u=Math.min(w/tv[2],h/tv[3])||1,fs=w<500?11:14,ox=(w-tv[2]*u)/2-tv[0]*u,oy=(h-tv[3]*u)/2-tv[1]*u,px=([x,y])=>[x*u+ox,y*u+oy];
    const P=pts.map(n=>px(XY[n])),box=P.map(([x,y])=>[x-5,y-5,x+5,y+5]);
    const put=(t,[x,y],own,force,fs,loin)=>{const l=t.textContent.length*fs*.62,hh=fs*.65;for(const [a,dx,dy] of [["start",10,0],["end",-10,0],["start",7,-fs],["end",-7,-fs],["start",7,fs],["end",-7,fs],["middle",0,-fs*1.2],["middle",0,fs*1.2],...(loin?[["middle",0,-fs*2.3],["middle",0,fs*2.3],["start",-10,-fs*2.3],["end",10,fs*2.3]]:[])]){
        const x0=x+dx-(a==="end"?l:a==="middle"?l/2:0),b=[x0,y+dy-hh,x0+l,y+dy+hh];
        if(b[0]<4||b[2]>w-4||b[1]<4||b[3]>h-4||!force&&box.some((c,k)=>k!==own&&b[0]<c[2]&&b[2]>c[0]&&b[1]<c[3]&&b[3]>c[1]))continue;
        box.push(b);t.style.textAnchor=a;t.dataset.dx=dx;t.dataset.dy=dy;return true}return false};
    svg.querySelectorAll(".pts text").forEach((t,i)=>t.style.display=put(t,P[i],i,t.classList.contains("on"),fs,rang(pts[i])<999)?"":"none");
    svg.querySelectorAll(".villes g").forEach(g=>{const t=g.lastChild,p=px([+t.dataset.x,+t.dataset.y]);g.style.display=tv[2]<W&&!box.some(c=>p[0]>c[0]-3&&p[0]<c[2]+3&&p[1]>c[1]-3&&p[1]<c[3]+3)&&put(t,p,-1,false,fs*.86)?"":"none"})};
  new ResizeObserver(()=>{place();size()}).observe(svg);
  const go=to=>{cancelAnimationFrame(raf);tv=to;place();if(STILL||document.hidden){vb=to;size();return}const a=vb,t0=performance.now(),f=t=>{const p=Math.min(1,(t-t0)/500),e=d3.easeCubicInOut(p);vb=a.map((v,i)=>v+(to[i]-v)*e);size();if(p<1)raf=requestAnimationFrame(f)};raf=requestAnimationFrame(f)};
  const api={
    /* only : lieux mis en avant (null = tous) */
    paint(only){zones.forEach(p=>p.classList.toggle("dim",!!only&&!only.includes(p.dataset.k)));svg.querySelectorAll(".names .lbl").forEach((t,i)=>t.style.display=!only||only.includes(LK[i])?"":"none")},
    names(on){q(".names").style.display=on?"":"none"},
    /* cadre la carte sur un lieu, ou sur toute la France */
    zoom(k,n){if(!k)return go([0,0,W,H]);const [[x0,y0],[x1,y1]]=XY[n]?[XY[n].map(v=>v-45),XY[n].map(v=>v+45)]:L[k].b,r=(svg.clientWidth/svg.clientHeight)||1;const m=XY[n]?90:60;let w=Math.max(x1-x0,m)*1.35,h=Math.max(y1-y0,m)*1.25;if(w/h<r)w=h*r;else h=w/r;go([(x0+x1-w)/2,(y0+y1-h)/2,w,h])},
    /* points : emplacement des objets ; on = celui qui est choisi, nommé en premier, puis les plus connus (champ g du lieu) */
    points(ns,on){pts=ns.filter(n=>XY[n]).sort((a,b)=>(b===on)-(a===on)||rang(a)-rang(b)||XY[a][1]-XY[b][1]);q(".pts").innerHTML=pts.map(n=>`<circle cx="${XY[n][0]}" cy="${XY[n][1]}"${n===on?' class="on"':""}/>`).join("")+pts.map(n=>`<text class="lbl${n===on?" on":""}" data-x="${XY[n][0]}" data-y="${XY[n][1]}" data-dx="10" data-dy="0">${esc(n)}</text>`).join("");place();size()},
    mark(good,bad){q(".good").setAttribute("d",good?L[good].d:"");q(".bad").setAttribute("d",bad?L[bad].d:"")}};
  const at=e=>e.target.closest("[data-k]")?.dataset.k;
  /* à côté d'une zone : la plus proche, à moins de 24 px. Les petits vignobles se touchent ainsi facilement au doigt */
  const near=e=>{const m=svg.getScreenCTM(),p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());let best=null,d=24/m.a;LK.forEach(k=>L[k].v.forEach(([x,y])=>{const h=Math.hypot(x-p.x,y-p.y);if(h<d){d=h;best=k}}));return best};
  const nearPt=e=>{const m=svg.getScreenCTM();let best=null,d=22;pts.forEach(n=>{const h=Math.hypot(XY[n][0]*m.a+m.e-e.clientX,XY[n][1]*m.d+m.f-e.clientY);if(h<d){d=h;best=n}});return best};
  svg.addEventListener("click",e=>{const n=o.onPoint&&nearPt(e);if(n)return o.onPoint(n);const k=at(e)||near(e);if(k)o.onPick(k)});
  svg.addEventListener("keydown",e=>{const k=at(e);if(k&&(e.key==="Enter"||e.key===" ")){e.preventDefault();o.onPick(k)}});
  svg.addEventListener("pointerover",e=>{const k=e.pointerType!=="touch"&&at(e);q(".hov").setAttribute("d",k?L[k].d:"")});
  svg.addEventListener("pointerleave",()=>q(".hov").setAttribute("d",""));
  size();api.paint(null);return api}

/* ---------- Apprendre ---------- */
const E={tab:"lieu",lieu:null,trait:null,objet:null,mem:false};let exMap=null;
const chip=t=>`<button class="chip" data-trait="${esc(t)}">${cap(esc(t))}</button>`;
const row=(k,extra="")=>`<button class="row" data-lieu="${k}"><i class="sw" style="background:${L[k].c}"></i><b>${esc(L[k].n)}</b><small>${extra}</small></button>`;
const etat=o=>isOk(o.n)?`<span class="ok">Maîtrisé</span>, `:"";
/* la bouteille habituelle (forme) remplie de la couleur du vin */
const FORMES={bd:["bordelaise","M17 4h6v24c0 6 9 8 9 18v68q0 3-3 3H11q-3 0-3-3V46c0-10 9-12 9-18z"],
  bg:["bourguignonne","M17.5 4h5v26c0 16 11 22 11 38v46q0 3-3 3H9.5q-3 0-3-3V68c0-16 11-22 11-38z"],
  al:["flûte d'Alsace","M18 2h4v38c0 20 7 24 7 40v34q0 3-3 3H14q-3 0-3-3V80c0-16 7-20 7-40z"],
  ch:["à bulles, en verre épais","M16 4h8v8h-1v18c0 16 12 20 12 36v48q0 3-3 3H8q-3 0-3-3V66c0-16 12-20 12-36V12h-1z"],
  cl:["clavelin, 62 cl","M16 26h8v16c0 7 10 8 10 17v55q0 3-3 3H9q-3 0-3-3V59c0-9 10-10 10-17z"],
  pr:["de Provence, à taille cintrée","M17 4h6v26c0 12 9 16 9 26s-5 14-5 22 6 16 6 28v8q0 3-3 3H10q-3 0-3-3v-8c0-12 6-20 6-28s-5-12-5-22 9-14 9-26z"]};
const forme=o=>o.k==="bulles"?"ch":/^(Vin jaune|Château-chalon)$/.test(o.n)?"cl":o.l==="ALS"?"al":o.l==="PRO"&&o.k==="rosé"?"pr":["BOR","SUD","LAN","COR","PRO"].includes(o.l)?"bd":"bg";
const G=o=>J.gout[o.n],sucre=o=>G(o)[0].split("-").map(Number);
const teinte=o=>o.k==="rouge"?"rouge":o.k==="rosé"?"rose":forme(o)==="cl"?"jaune":sucre(o)[0]>=2?"or":"blanc";
const bouteille=o=>`<svg class="bt ${teinte(o)}" viewBox="0 0 40 120" aria-hidden="true"><path d="${FORMES[forme(o)][1]}"/><rect x="11" y="82" width="18" height="18" rx="1"/></svg>`;
/* sucre en mots : « Sec », « Liquoreux », « Sec à moelleux » */
const mots=o=>{const [a,b]=sucre(o);return b===undefined?J.sucres[a]:J.sucres[a]+" à "+J.sucres[b].toLowerCase()};
const echelle=(titre,noms,a,b=a)=>`<div class="ech" role="img" aria-label="${esc(titre)} : ${esc(a===b?noms[a]:noms[a]+" à "+noms[b])}"><h3>${esc(titre)}</h3><ol>${noms.map((n,i)=>`<li${i>=a&&i<=b?' class="on"':""}>${esc(n)}</li>`).join("")}</ol></div>`;
const reperes=o=>{const [a,b]=sucre(o),c=G(o)[1]-1;return echelle("Sucre",J.sucres,a,b)+(b===undefined?"":`<p class="rare">Selon la bouteille : regardez l'étiquette.</p>`)+echelle("En bouche",J.corps,c)};
const items=(a,withLieu)=>`<ul class="items">${a.map(o=>`<li><button class="it" data-objet="${esc(o.n)}">${bouteille(o)}<span><span class="t"><b>${esc(o.n)}</b><small>${etat(o)}${esc(withLieu?L[o.l].n+", "+o.k:o.k)}</small></span><span class="tags"><i class="${sucre(o)[sucre(o).length-1]?"suc":""}">${esc(mots(o))}</i><i>${esc(J.corps[G(o)[1]-1])}</i></span></span></button></li>`).join("")}</ul>`;
/* astuce : les mots entre *étoiles* sont mis en valeur */
const astuce=r=>`<p class="at">${esc(r.t)}</p><ul>${r.l.map(x=>`<li>${esc(x).replace(/\*(.+?)\*/g,"<b>$1</b>")}</li>`).join("")}</ul>`;
/* exercice de mémoire : retrouver la liste parmi des intrus ; un vin trouvé apparaît sur la carte */
let D=null;
function devine(b){const r=L[E.lieu].r,n=b.dataset.pick,ok=r.ok.includes(n),res=$("#dres");b.disabled=true;b.classList.add(ok?"ok":"ko");
  if(ok){D.ok.add(n);const v=[...D.ok].filter(x=>XY[x]&&!J.traits[x.toLowerCase()]);if(v.length)exMap?.points(v,n)}else D.ko++;
  const left=r.ok.length-D.ok.size;
  if(left){res.innerHTML=ok?`<span class="okT">Oui !</span> Encore ${left}.`:`<span class="koT">Non,</span> ${esc(n)} ne va pas ici.`;return}
  document.querySelectorAll("[data-pick]").forEach(x=>x.disabled=true);$("[data-aide]").hidden=true;$(".aide").hidden=false;
  res.innerHTML=`<b>${D.ko?`Vous les avez tous, avec ${D.ko} erreur${D.ko>1?"s":""}.`:"Sans faute !"}</b> <button class="btn pri" data-mem>Recommencer</button>`;$("[data-mem]").focus({preventScroll:true})}
function renderEx(){if(!E.mem||D&&D.k!==E.lieu)D=null;
  document.querySelectorAll("[data-tab]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.tab===E.tab));
  const el=$("#fiche"),back=t=>`<button class="back" data-back>← ${esc(t)}</button>`;
  if(E.tab==="lieu"&&!E.lieu)el.innerHTML=`<h1>${esc(M.choix)}</h1><p class="intro">${esc(M.intro)}</p><div class="rows">${LK.map(k=>row(k,O.filter(o=>o.l===k).length+" "+(O.filter(o=>o.l===k).length>1?M.objets:M.objet))).join("")}</div>`;
  else if(E.tab==="lieu"&&E.objet){const o=O.find(o=>o.n===E.objet);el.innerHTML=`${back(L[o.l].n)}<div class="tete">${bouteille(o)}<div><h1>${esc(o.n)}</h1><p class="intro">${etat(o)}${cap(esc(o.k))}</p><p class="rare">Bouteille ${esc(FORMES[forme(o)][0])}</p></div></div>${reperes(o)}<p class="txt">${esc(o.x)}</p><h3>${esc(M.gout)}</h3><p>${esc(o.g)}</p><h3>${esc(o.t.length>1?M.traits:M.trait[0].toUpperCase()+M.trait.slice(1))}</h3><div class="chips">${o.t.map(chip).join("")}</div>${o.q&&o.t.length>1?`<p class="intro">${cap(esc(M.surtout))} ${esc(o.t[0])}.</p>`:""}${F&&!XY[o.n]?`<p class="intro">${esc(M.partout)}</p>`:""}`}
  else if(E.tab==="lieu"&&E.mem){const l=L[E.lieu],r=l.r;D??={k:E.lieu,ok:new Set(),ko:0,c:shuffle(r.ok.concat(r.ko))};
    el.innerHTML=`${back(l.n)}<h1>${esc(r.q)}</h1><p class="intro">Touchez les bons noms. Il y a ${r.ko.length} intrus.</p><div class="chips devine">${D.c.map(n=>`<button class="chip" data-pick="${esc(n)}">${esc(n)}</button>`).join("")}</div><p class="dres" id="dres" role="status"></p><button class="btn" data-aide>Un coup de pouce</button><section class="ess ast aide" hidden>${astuce(r)}</section>`}
  else if(E.tab==="lieu"){const l=L[E.lieu],plus=O.filter(o=>o.l===E.lieu&&!l.g.some(g=>g[1].includes(o.n)));el.innerHTML=`${back("Tous les "+M.lieux.toLowerCase())}<h1>${esc(l.n)}</h1><p class="txt">${esc(l.x)}</p><section class="ess"><h2>${esc(M.essentiel)}</h2><ol>${l.e.map(([a,b])=>`<li><b>${esc(a)}</b>${esc(b)}</li>`).join("")}</ol></section><h3>${esc(M.listeObjets)}</h3><p class="rare">La forme montre la bouteille habituelle, la couleur montre le vin.</p>${l.g.map(([t,a])=>`<h4>${esc(t)}</h4>${items(a.map(n=>O.find(o=>o.n===n)))}`).join("")}${l.et?`<p class="etq"><b>${esc(M.etiquette)}</b>${esc(l.et)}</p>`:""}<section class="ess ast"><h2>${esc(M.astuce)}</h2>${astuce(l.r)}<button class="btn pri" data-mem>${esc(M.memoire)}</button></section><h3>${esc(l.m>1?M.traitsP:cap(M.trait)+" principal")}</h3><div class="chips">${l.t.slice(0,l.m).map(chip).join("")}</div>${l.t.length>l.m?`<p class="rare">${esc(M.traitsS)} : ${l.t.slice(l.m).map(t=>`<button class="lk" data-trait="${esc(t)}">${esc(t)}</button>`).join(", ")}</p>`:""}${plus.length?`<h3>${esc(M.listeAutres)}</h3>${items(plus)}`:""}`}
  else if(!E.trait)el.innerHTML=`<h1>${esc(M.choixT)}</h1><p class="intro">${esc(M.introT)}</p>${Object.entries(J.types).map(([t,n])=>`<h3>${esc(n)}</h3><div class="chips">${Object.keys(J.traits).filter(k=>J.traits[k][0]===t).map(chip).join("")}</div>`).join("")}`;
  else{const t=E.trait,own=O.filter(o=>o.q&&o.t[0]===t);el.innerHTML=`${back("Tous les "+M.traits.toLowerCase())}<h1>${cap(esc(t))}</h1><p class="txt">${esc(J.traits[t][1])}</p><h3>${esc(M.traitLieu)}</h3><div class="rows">${LK.filter(k=>L[k].t.includes(t)).map(k=>row(k)).join("")}</div>${own.length?`<h3>${esc(M.listeTrait)}</h3>${items(own,true)}`:""}`}
  el.scrollTop=0;
  exMap?.paint(E.tab==="lieu"?(E.lieu?[E.lieu]:null):E.trait?LK.filter(k=>L[k].t.includes(E.trait)):null);
  const z=E.tab==="lieu"?E.lieu:null;if(exMap){exMap.names(!z);exMap.points(z&&!E.mem?O.filter(o=>o.l===z).map(o=>o.n):[],E.objet);exMap.zoom(z,E.objet)}}
/* chaque choix entre dans l'historique : le retour du navigateur revient à la fiche précédente */
const push=()=>history.pushState({E:{...E}},"","#apprendre");
const restore=()=>{const e=history.state?.E;Object.assign(E,{tab:"lieu",lieu:null,trait:null,objet:null,mem:false},e&&(!e.lieu||L[e.lieu])&&(!e.trait||J.traits[e.trait])&&(!e.objet||O.some(o=>o.n===e.objet))?e:{})};
function openLieu(k){E.tab="lieu";E.lieu=k;E.objet=null;E.mem=false;push();renderEx()}
function openObjet(n){E.tab="lieu";E.mem=false;E.objet=n;E.lieu=O.find(o=>o.n===n).l;push();renderEx()}
$("#v-apprendre").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if(d.tab){E.tab=d.tab;E.lieu=E.trait=E.objet=null;E.mem=false}else if(d.objet)return openObjet(d.objet),haut();else if(d.lieu){E.tab="lieu";E.lieu=d.lieu;E.objet=null;E.mem=false}else if(d.trait){E.tab="trait";E.trait=d.trait;E.objet=null;E.mem=false}else if("mem" in d){E.mem=true;D=null}else if(d.pick)return devine(b);else if("aide" in d){$(".aide").hidden=false;b.hidden=true;return}else if("back" in d){if(E.mem)E.mem=false;else if(E.tab==="lieu"&&E.objet)E.objet=null;else E[E.tab]=null}else return;
  push();renderEx();if(!d.tab)haut()});
/* après un choix : le titre reçoit le focus, et sur téléphone la carte revient à l'écran */
function haut(){$("#fiche h1").tabIndex=-1;$("#fiche h1").focus({preventScroll:true});if(innerWidth<=900&&E.mem)$("#fiche").scrollIntoView();else if(innerWidth<=900&&$("#fiche").getBoundingClientRect().top<innerHeight*.25)$("#v-apprendre").scrollIntoView()}

/* ---------- Jouer ---------- */
const Q={mode:"mix",n:10,list:null,i:0,ok:0,bad:[],done:false};let qMap=null;
const COARSE=matchMedia("(pointer:coarse)").matches;
/* le nom contient déjà la réponse (« Champagne de… ») : on demande plutôt le trait */
const donne=o=>o.n.toLowerCase().includes(L[o.l].n.toLowerCase());
function build(){const pool=shuffle(O.flatMap(o=>[Q.mode!=="trait"&&!(o.ask&&donne(o))&&{o,k:"lieu"},Q.mode!=="lieu"&&o.ask&&{o,k:"trait"}].filter(Boolean)));
  /* d'abord ce qui n'est pas encore su, et une seule question par objet tant que c'est possible */
  pool.sort((a,b)=>isOk(a.o.n)-isOk(b.o.n));const seen=new Set(),one=[],rest=[];
  pool.forEach(q=>(seen.has(q.o.n)?rest:one).push(q)&&seen.add(q.o.n));
  let out=one.concat(rest).slice(0,Q.n||O.length);
  if(Q.mode==="mix"){const a=shuffle(out.filter(q=>q.k==="lieu")),b=shuffle(out.filter(q=>q.k==="trait"));out=[];while(a.length||b.length){if(a.length)out.push(a.pop());if(b.length)out.push(b.pop())}return out}
  return shuffle(out)}
function setup(){Q.list=null;$("#quiz").innerHTML=`<h1>Jouer</h1><p class="sub">Un ${esc(M.objet)} est maîtrisé après deux bonnes réponses de suite.</p>
  <div class="card step"><h2>Mode de jeu</h2><div class="modes">${Object.entries(J.modes).map(([k,m])=>`<button class="mode" data-mode="${k}" aria-pressed="${Q.mode===k}"><b>${esc(m[0])}</b><small>${esc(m[1])}</small></button>`).join("")}</div></div>
  <div class="card step"><h2>Nombre de questions</h2><div class="seg nb">${[10,20,30].map(n=>`<button data-n="${n}" aria-pressed="${Q.n===n}">${n}</button>`).join("")}</div></div>
  <div class="go">${Object.keys(S.st).length?`<button class="link" data-reset>Effacer ma progression</button>`:""}<button class="btn pri" data-start>Commencer</button></div>`}
function start(list){Q.list=list||build();Q.i=Q.ok=0;Q.bad=[];ask()}
function ask(){const q=Q.list[Q.i],o=q.o;Q.done=false;qMap=null;
  if(q.k==="trait"&&!q.c){const ty=J.traits[o.t[0]][0];q.c=shuffle([o.t[0],...shuffle(Object.keys(J.traits).filter(t=>J.traits[t][0]===ty&&!o.t.includes(t))).slice(0,3)])}
  $("#quiz").innerHTML=`<div class="play"><div class="pbar"><button class="btn" data-quit>Quitter</button><div class="bar"><i style="transform:scaleX(${Q.i/Q.list.length})"></i></div><b>${Q.i+1} / ${Q.list.length}</b></div>
  <div class="card prompt"><h1 class="val" tabindex="-1">${esc(o.n)}</h1><p class="ask">${esc(q.k==="lieu"?(COARSE?M.aLieuT:M.aLieu):M.qTrait)}</p></div>
  ${q.k==="lieu"?`<div class="map" id="qMap"></div>`:`<div class="choices">${q.c.map(t=>`<button class="choice" data-c="${esc(t)}">${cap(esc(t))}</button>`).join("")}</div>`}<div class="fb" id="fb" role="status"></div></div>`;
  if(q.k==="lieu")qMap=makeMap($("#qMap"),{onPick:answer});
  $(".prompt .val").focus({preventScroll:true});scrollTo({top:0})}
function answer(v){if(Q.done||!Q.list)return;Q.done=true;const q=Q.list[Q.i],o=q.o,right=q.k==="lieu"?o.l:o.t[0],ok=v===right;
  record(o.n,ok);if(ok)Q.ok++;else Q.bad.push(q);
  if(q.k==="lieu"){qMap.paint(ok?[right]:[right,v]);qMap.mark(right,ok?null:v);qMap.points([o.n])}
  else document.querySelectorAll(".choice").forEach(b=>{b.disabled=true;if(b.dataset.c===right)b.classList.add("ok");else if(b.dataset.c===v)b.classList.add("ko")});
  const what=q.k==="lieu"?L[right].n:cap(right),why=q.k==="lieu"?o.x:J.traits[right][1];
  $("#fb").innerHTML=`<p>${ok?`<span class="okT">Bonne réponse !</span> ${esc(what)}.`:`<span class="koT">Raté.</span> C'était ${esc(what)}${q.k==="lieu"?`, vous avez choisi ${esc(L[v].n)}`:""}.`} ${esc(why)}</p><button class="btn pri" data-next>${Q.i+1<Q.list.length?"Suivant":"Voir le résultat"}</button>`;
  $("[data-next]").focus({preventScroll:true});$("#fb").scrollIntoView({block:"nearest"})}
function end(){const n=Q.list.length,bad=Q.bad;$("#quiz").innerHTML=`<div class="card summary"><h1 tabindex="-1">${Q.ok===n?"Sans faute !":Q.ok>=n*.7?"Bien joué !":"Ça vient, continuez !"}</h1><div class="big">${Q.ok} / ${n}</div>
  ${bad.length?`<p>À revoir :</p><ul>${bad.map(q=>`<li><b>${esc(q.o.n)}</b> : ${esc(q.k==="lieu"?L[q.o.l].n:M.trait+" "+q.o.t[0])}</li>`).join("")}</ul>`:""}
  <div class="actions">${bad.length?`<button class="btn" data-again>Rejouer mes erreurs</button>`:""}<button class="btn" data-setup>Changer de mode</button><button class="btn pri" data-start>Rejouer</button></div></div>`;Q.list=null;$(".summary h1").focus({preventScroll:true});scrollTo({top:0})}
$("#quiz").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if(d.mode){Q.mode=d.mode;setup();$(`[data-mode=${d.mode}]`).focus()}else if(d.n){Q.n=+d.n;setup();$(`[data-n="${d.n}"]`).focus()}
  else if("start" in d)start();else if("again" in d)start(shuffle(Q.bad));else if("quit" in d||"setup" in d)setup();
  else if(d.c)answer(d.c);else if("next" in d){if(++Q.i<Q.list.length)ask();else end()}
  else if("reset" in d&&confirm(`Effacer votre progression dans « ${J.nom} » ?`)){S={st:{}};save();prog();setup();renderEx()}});

/* ---------- Écrans ---------- */
let mapErr="";
function show(){const t=location.hash==="#jouer"?"jouer":"apprendre";document.querySelectorAll("[data-view]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.view===t));$("#v-apprendre").hidden=t!=="apprendre";$("#v-jouer").hidden=t!=="jouer";if(t==="apprendre")renderEx()}
$(".tabs").addEventListener("click",e=>{const v=e.target.closest("[data-view]")?.dataset.view;if(v){if(v!==(location.hash==="#jouer"?"jouer":"apprendre"))history.pushState({E:{...E}},"","#"+v);show();scrollTo({top:0})}});
addEventListener("popstate",()=>{restore();show()});
function maps(){exMap=makeMap($("#exMap"),{labels:true,onPick:openLieu,onPoint:openObjet});renderEx();
  if(Q.list&&Q.list[Q.i].k==="lieu"&&!Q.done&&!qMap)ask()}
restore();prog();setup();show();maps();
fetch("data/departements.topo.json").then(r=>{if(!r.ok)throw 0;return r.json()}).then(geo).catch(()=>{F=null;mapErr="La carte n'a pas pu se charger. Rechargez la page."}).then(maps);
}
