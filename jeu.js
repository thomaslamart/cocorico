/* Moteur commun aux jeux « objet → lieu sur la carte → trait ». Le contenu vient de window.JEU (voir data/vins.js). */
{
const J=window.JEU,M=J.mots,$=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[m]));
const cap=s=>s[0].toUpperCase()+s.slice(1);
const O=J.objets.map(([n,l,k,t,x,g,q])=>({n,l,k,t,x,g,q:q!==0,ask:q===1})),L=J.lieux,LK=Object.keys(L),LZ=LK.filter(k=>!L[k].hors),PHO=J.photos; /* LZ : lieux présents sur la carte ; PHO : photos des objets, si le jeu en a */
const shuffle=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const plat=s=>s.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim(); /* sans accents ni tirets */
/* ---------- Progression (dans ce navigateur) : maîtrisé après deux bonnes réponses de suite ---------- */
let S={st:{}};try{const v=JSON.parse(localStorage.getItem(J.cle));if(v&&v.st)S=v}catch(e){}
const save=()=>{try{localStorage.setItem(J.cle,JSON.stringify(S))}catch(e){}};
const isOk=n=>(S.st[n]?.s||0)>=2;
function prog(){const n=O.filter(o=>isOk(o.n)).length;$("#gN").textContent=n;$("#gT").textContent=O.length;$("#gB").style.transform=`scaleX(${n/O.length})`}
function record(n,ok){const s=S.st[n]||{c:0,w:0,s:0};if(ok){s.c++;s.s++}else{s.w++;s.s=0}S.st[n]=s;save();prog()}

/* ---------- Carte : départements en repère, vraies zones par-dessus (JEU.zones, en longitude / latitude) ---------- */
const W=1000,H=940;let F=null,BACK="",mapN=0;const POS=J.pos||{},XY={},VUE={},PH=LK.flatMap(k=>(L[k].g||[]).flatMap(g=>g[1])),rang=n=>(PH.indexOf(n)+1)||999; /* les vins connus sont nommés en premier */
/* villes repères, affichées seulement quand la carte est zoomée et s'il reste de la place */
const VILLES={"Strasbourg":[7.752,48.573],"Colmar":[7.358,48.079],"Mulhouse":[7.335,47.75],"Reims":[4.03,49.258],"Épernay":[3.955,49.043],"Troyes":[4.074,48.297],"Auxerre":[3.573,47.798],"Dijon":[5.041,47.322],"Chalon-sur-Saône":[4.853,46.781],"Villefranche":[4.72,45.99],"Lyon":[4.835,45.764],"Lons-le-Saunier":[5.554,46.675],"Dole":[5.49,47.095],"Annecy":[6.129,45.899],"Chambéry":[5.918,45.566],"Grenoble":[5.724,45.188],"Valence":[4.892,44.933],"Montélimar":[4.75,44.556],"Avignon":[4.806,43.949],"Nîmes":[4.36,43.837],"Marseille":[5.37,43.296],"Aix":[5.447,43.53],"Toulon":[5.928,43.124],"Nice":[7.262,43.71],"Bastia":[9.45,42.7],"Corte":[9.15,42.306],"Bonifacio":[9.159,41.387],"Montpellier":[3.877,43.611],"Béziers":[3.215,43.344],"Narbonne":[3,43.184],"Carcassonne":[2.354,43.213],"Perpignan":[2.895,42.699],"Toulouse":[1.444,43.604],"Albi":[2.148,43.929],"Périgueux":[0.721,45.184],"Agen":[0.617,44.203],"Pau":[-0.37,43.295],"Bayonne":[-1.475,43.493],"Bordeaux":[-0.579,44.838],"Libourne":[-0.24,44.915],"Arcachon":[-1.17,44.66],"Nantes":[-1.554,47.218],"Angers":[-0.563,47.478],"Saumur":[-0.077,47.26],"Tours":[0.689,47.394],"Blois":[1.334,47.586],"Orléans":[1.909,47.903],"Bourges":[2.397,47.081],"Nevers":[3.159,46.99]},VXY={};
const STILL=matchMedia("(prefers-reduced-motion:reduce)").matches;
const flip=f=>{if(d3.geoArea(f)>2*Math.PI){const g=f.geometry||f,rv=p=>p.map(r=>r.slice().reverse());g.coordinates=g.type==="Polygon"?rv(g.coordinates):g.coordinates.map(rv)}return f};
function geo(topo){const ob=topo.objects[Object.keys(topo.objects)[0]];
  F=topojson.feature(topo,ob).features.map(f=>{f.code=String(f.id||f.properties.code);return flip(f)}).filter(f=>f.code.length<3);
  const pr=d3.geoConicConformal().parallels([44,49]).rotate([-3,0]).fitExtent([[14,14],[W-14,H-14]],{type:"FeatureCollection",features:F}),path=d3.geoPath(pr).digits(1);
  BACK=F.map(f=>path(f)).join("");
  /* sans contour fourni, la zone est la réunion de départements (deps) */
  const Z=J.zones||{};LZ.forEach(k=>{if(L[k].deps)Z[k]=topojson.merge(topo,ob.geometries.filter(g=>L[k].deps.includes(String(g.id||g.properties.code)))).coordinates;
    const ps=Z[k].map(c=>flip({type:"Polygon",coordinates:c})),all={type:"GeometryCollection",geometries:ps};
    L[k].d=ps.map(p=>path(p)).join("");L[k].at=pr(L[k].p);L[k].b=path.bounds(all);L[k].v=Z[k].flat(2).map(pr)});
  for(const n in POS)XY[n]=pr(POS[n]);for(const k in J.vues||{}){VUE[k]={};for(const n in J.vues[k])VUE[k][n]=pr(J.vues[k][n])}for(const n in VILLES)if(!XY[n])VXY[n]=pr(VILLES[n])}
const cadre=ps=>{const x=ps.map(n=>XY[n][0]),y=ps.map(n=>XY[n][1]),m=Math.max(Math.max(...x)-Math.min(...x),Math.max(...y)-Math.min(...y))*.12;return [[Math.min(...x)-m,Math.min(...y)-m],[Math.max(...x)+m,Math.max(...y)+m]]}; /* rectangle autour de quelques points */
function makeMap(host,o){
  if(!F){host.innerHTML=`<div class="wait">${esc(mapErr||"Chargement de la carte…")}</div>`;return null}
  host.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Carte de France des ${esc(M.lieux.toLowerCase())}"><path class="fond" d="${BACK}"/>
  <g class="zones">${LZ.map(k=>`<path class="zone" data-k="${k}" d="${L[k].d}" fill="${L[k].c}"${o.quiz?"":` tabindex="0" role="button" aria-label="${esc(L[k].n)}"`}/>`).join("")}</g><path class="hov"/><path class="bad"/><path class="good"/><g class="names">${o.labels?LZ.map(k=>`<text class="lbl" x="${L[k].at[0]}" y="${L[k].at[1]}" style="text-anchor:${L[k].p[2]}">${esc(L[k].k||L[k].n)}</text>`).join(""):""}</g><g class="villes">${Object.entries(VXY).filter(([n])=>!o.quiz||!plat(o.quiz).includes(plat(n))).map(([n,[x,y]])=>`<g><circle cx="${x}" cy="${y}"/><text class="lbl" data-x="${x}" data-y="${y}" data-dx="0" data-dy="0">${esc(n)}</text></g>`).join("")}</g>${PHO?`<clipPath id="rond"><circle r="23"/></clipPath>`:""}<g class="pts"></g></svg>${o.labels?`<button class="btn tout" data-france hidden><span aria-hidden="true">⤢</span> Toute la France</button>`:""}`;
  /* quiz : nom du vin à trouver parmi quelques points sans nom */
  const svg=host.firstElementChild,q=s=>svg.querySelector(s),zones=[...svg.querySelectorAll(".zone")];
  let vb=[0,0,W,H],tv=vb,raf=0,pts=[],pxy=XY,dec=[];/* dec : décalage de chaque photo, en pixels */const ronds=o.labels&&PHO; /* ronds : photos rondes à la place des points */
  /* textes et traits gardent la même taille à l'écran, quel que soit le zoom */
  const size=()=>{const u=Math.min(svg.clientWidth/vb[2],svg.clientHeight/vb[3])||1,s=(svg.clientWidth<500?11:14)/u;svg.setAttribute("viewBox",vb.join(" "));
    svg.style.setProperty("--u",1/u);svg.querySelectorAll(".lbl").forEach(t=>t.setAttribute("font-size",s));
    svg.querySelectorAll(".pts>circle").forEach(c=>c.setAttribute("r",(o.quiz?10:c.classList.contains("on")?7:4.5)/u));svg.querySelectorAll(".villes circle").forEach(c=>c.setAttribute("r",2.5/u));
    svg.querySelectorAll(".rond").forEach((g,i)=>{const d=dec[i]||[0,0],x=+g.dataset.x,y=+g.dataset.y;g.setAttribute("transform",`translate(${x+d[0]/u} ${y+d[1]/u}) scale(${(svg.clientWidth<500?.8:1.15)/u})`)});
    svg.querySelectorAll(".tige").forEach(g=>{const d=dec[g.dataset.i]||[0,0],x=+g.dataset.x,y=+g.dataset.y,l=g.firstChild,c=g.lastChild;g.style.display=Math.hypot(...d)>12?"":"none";l.setAttribute("x1",x);l.setAttribute("y1",y);l.setAttribute("x2",x+d[0]/u);l.setAttribute("y2",y+d[1]/u);c.setAttribute("cx",x);c.setAttribute("cy",y);c.setAttribute("r",3.5/u)});
    svg.querySelectorAll(".villes .lbl").forEach(t=>t.setAttribute("font-size",s*.86));svg.querySelectorAll("[data-dx]").forEach(t=>{t.setAttribute("x",+t.dataset.x+t.dataset.dx/u);t.setAttribute("y",+t.dataset.y+t.dataset.dy/u)})};
  /* photos trop proches : on les écarte juste assez pour que photos et noms restent lisibles ; un trait relie chaque photo à sa vraie place */
  const ecarte=(P,R,fs,w,h)=>{const B=pts.map(n=>[Math.max(2*R,n.length*fs*.62)+6,2*R+fs*1.5+6]),bas=fs*.75,Q0=P.map(p=>p.slice()),S=pts.map((n,i)=>i).sort((a,b)=>pts[a]<pts[b]?-1:1); /* ordre fixe : les photos ne bougent pas quand on change de fiche */
    for(let t=0;t<400;t++){let ok=true; /* t > 120 : colonne trop haute pour la carte, on écarte sur les côtés */S.forEach((i,a)=>{const p=P[i];S.forEach((k,b)=>{if(b<=a)return;const r=P[k],dx=r[0]-p[0],dy=r[1]-p[1],ex=(B[i][0]+B[k][0])/2-Math.abs(dx),ey=(B[i][1]+B[k][1])/2-Math.abs(dy);if(ex<=.5||ey<=.5)return;ok=false;
        if(ex<ey||t>120){const s=(dx<0?-1:1)*ex*.3;p[0]-=s;r[0]+=s}else{const s=(dy<0?-1:1)*ey*.3;p[1]-=s;r[1]+=s}});
        /* rester dans le cadre, et hors du bouton « Toute la France » */
        p[0]=Math.min(w-B[i][0]/2-2,Math.max(B[i][0]/2+2,p[0]));p[1]=Math.min(h-B[i][1]/2-bas-2,Math.max(R+4,p[1]));
        if(p[0]+B[i][0]/2>w-185&&p[1]-R<62){p[1]=62+R;}});if(ok)break}
    P.forEach((p,i)=>dec[i]=[p[0]-Q0[i][0],p[1]-Q0[i][1]])};
  /* place les noms autour de leur point sans chevauchement, à l'échelle d'arrivée ; ceux qui ne tiennent pas sont masqués, leur point reste */
  const place=()=>{const w=svg.clientWidth,h=svg.clientHeight,u=Math.min(w/tv[2],h/tv[3])||1,fs=w<500?11:14,ox=(w-tv[2]*u)/2-tv[0]*u,oy=(h-tv[3]*u)/2-tv[1]*u,px=([x,y])=>[x*u+ox,y*u+oy];
    const R=ronds?(w<500?.8:1.15)*28:5,P=pts.map(n=>px(pxy[n]));dec=P.map(()=>[0,0]);if(ronds&&tv[2]<W)ecarte(P,R,fs,w,h);const box=P.map(([x,y])=>[x-R,y-R,x+R,y+R]);
    const put=(t,[x,y],own,force,fs,loin)=>{const l=t.textContent.length*fs*.62,hh=fs*.65;for(const [a,dx,dy] of own>=0&&ronds?[["middle",0,R+fs*.8],["middle",0,-R-fs*.8],["start",R+5,0],["end",-R-5,0]]:[["start",10,0],["end",-10,0],["start",7,-fs],["end",-7,-fs],["start",7,fs],["end",-7,fs],["middle",0,-fs*1.2],["middle",0,fs*1.2],...(loin?[["middle",0,-fs*2.3],["middle",0,fs*2.3],["start",-10,-fs*2.3],["end",10,fs*2.3]]:[])]){
        const x0=x+dx-(a==="end"?l:a==="middle"?l/2:0),b=[x0,y+dy-hh,x0+l,y+dy+hh];
        if(b[0]<4||b[2]>w-4||b[1]<4||b[3]>h-4||!force&&box.some((c,k)=>k!==own&&b[0]<c[2]&&b[2]>c[0]&&b[1]<c[3]&&b[3]>c[1]))continue;
        box.push(b);t.style.textAnchor=a;t.dataset.dx=dx+(own>=0?dec[own][0]:0);t.dataset.dy=dy+(own>=0?dec[own][1]:0);return true}return false};
    svg.querySelectorAll(".pts text").forEach((t,i)=>t.style.display=put(t,P[i],i,t.classList.contains("on"),fs,rang(pts[i])<999)||(ronds||o.quiz)&&put(t,P[i],i,true,fs)?"":"none");
    svg.querySelectorAll(".villes g").forEach(g=>{const t=g.lastChild,p=px([+t.dataset.x,+t.dataset.y]);g.style.display=tv[2]<W&&!box.some(c=>p[0]>c[0]-3&&p[0]<c[2]+3&&p[1]>c[1]-3&&p[1]<c[3]+3)&&put(t,p,-1,false,fs*.86)?"":"none"})};
  new ResizeObserver(()=>{place();size()}).observe(svg);
  const go=to=>{cancelAnimationFrame(raf);tv=to;place();if(STILL||document.hidden||o.quiz){vb=to;size();return}const a=vb,t0=performance.now(),f=t=>{const p=Math.min(1,(t-t0)/500),e=d3.easeCubicInOut(p);vb=a.map((v,i)=>v+(to[i]-v)*e);size();if(p<1)raf=requestAnimationFrame(f)};raf=requestAnimationFrame(f)};
  const api={
    /* only : lieux mis en avant (null = tous) */
    paint(only){zones.forEach(p=>p.classList.toggle("dim",!!only&&!only.includes(p.dataset.k)));svg.querySelectorAll(".names .lbl").forEach((t,i)=>t.style.display=!only||only.includes(LZ[i])?"":"none")},
    names(on){q(".names").style.display=on?"":"none"},
    /* cadre la carte sur un lieu, ou sur toute la France */
    zoom(k,n,ps){const b=host.querySelector(".tout");if(b)b.hidden=!k||!!L[k].hors; /* raccourci vers la carte entière, visible seulement quand on est zoomé */
      if(!k||L[k].hors)return go([0,0,W,H]);if(PHO)n=null; /* avec photos, on montre toute la région */
      const [[x0,y0],[x1,y1]]=ps?cadre(ps):XY[n]?[XY[n].map(v=>v-45),XY[n].map(v=>v+45)]:L[k].b,r=(svg.clientWidth/svg.clientHeight)||1;const m=ps?12:XY[n]?90:60;let w=Math.max(x1-x0,m)*1.35,h=Math.max(y1-y0,m)*1.25;if(w/h<r)w=h*r;else h=w/r;
      /* avec photos : on laisse 60 px en haut pour le bouton « Toute la France » */
      const t=PHO?60/svg.clientHeight:0,f=1/(1-t);w*=f;h*=f;go([(x0+x1-w)/2,(y0+y1-h)/2-h*t/2,w,h])},
    /* points : emplacement des objets ; on = celui qui est choisi, nommé en premier, puis les plus connus (champ g du lieu) */
    points(ns,on,k){pxy=ronds&&VUE[k]?{...XY,...VUE[k]}:XY;pts=ns.filter(n=>pxy[n]).sort((a,b)=>(b===on)-(a===on)||rang(a)-rang(b)||pxy[a][1]-pxy[b][1]);q(".pts").innerHTML=(ronds?pts.map((n,i)=>XY[n]&&pxy[n]===XY[n]?`<g class="tige" data-i="${i}" data-x="${pxy[n][0]}" data-y="${pxy[n][1]}"><line/><circle/></g>`:"").join(""):"")+pts.map(n=>ronds?`<g class="rond${n===on?" on":""}${AU[k]?.[0]===n?" venue":""}" data-x="${pxy[n][0]}" data-y="${pxy[n][1]}"><circle r="26"/><image href="${esc(PHO[n].v)}" x="-31" y="-23.5" width="62" height="47" preserveAspectRatio="xMidYMid slice" clip-path="url(#rond)"/></g>`:`<circle cx="${pxy[n][0]}" cy="${pxy[n][1]}"${n===on?' class="on"':""}${o.quiz?` data-p="${esc(n)}" tabindex="0" role="button" aria-label="Point ${pts.indexOf(n)+1}"`:""}/>`).join("")+pts.map(n=>`<text class="lbl${n===on?" on":""}" data-x="${pxy[n][0]}" data-y="${pxy[n][1]}" data-dx="10" data-dy="0">${esc(n)}</text>`).join("");place();size()},
    /* quiz sur une région : bon point, point choisi, et les noms apparaissent */
    juge(good,v){svg.classList.remove("muet");svg.querySelectorAll(".pts>circle").forEach(c=>{const n=c.dataset.p;c.classList.toggle("ok",n===good);c.classList.toggle("ko",n===v&&v!==good);c.removeAttribute("tabindex");c.setAttribute("aria-label",n)});place();size()},
    mark(good,bad){q(".good").setAttribute("d",good?L[good].d:"");q(".bad").setAttribute("d",bad?L[bad].d:"")}};
  const at=e=>e.target.closest("[data-k]")?.dataset.k;
  /* à côté d'une zone : la plus proche, à moins de 24 px. Les petits vignobles se touchent ainsi facilement au doigt */
  const near=e=>{const m=svg.getScreenCTM(),p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());let best=null,d=24/m.a;LZ.forEach(k=>L[k].v.forEach(([x,y])=>{const h=Math.hypot(x-p.x,y-p.y);if(h<d){d=h;best=k}}));return best};
  const nearPt=e=>{const m=svg.getScreenCTM();let best=null,d=ronds?32:o.quiz?44:22;pts.forEach((n,i)=>{const c=dec[i]||[0,0],h=Math.hypot(pxy[n][0]*m.a+m.e+c[0]-e.clientX,pxy[n][1]*m.d+m.f+c[1]-e.clientY);if(h<d){d=h;best=n}});return best};
  svg.addEventListener("click",e=>{const n=o.onPoint&&nearPt(e);if(n)return o.onPoint(n);const k=at(e)||near(e);if(k)o.onPick(k)});
  if(o.quiz)svg.classList.add("muet");
  svg.addEventListener("keydown",e=>{const n=e.target.dataset.p;if(n&&(e.key==="Enter"||e.key===" ")){e.preventDefault();return o.onPoint(n)}const k=at(e);if(k&&(e.key==="Enter"||e.key===" ")){e.preventDefault();o.onPick(k)}});
  svg.addEventListener("pointerover",e=>{const k=e.pointerType!=="touch"&&!o.quiz&&at(e);q(".hov").setAttribute("d",k?L[k].d:"")});
  svg.addEventListener("pointerleave",()=>q(".hov").setAttribute("d",""));
  size();api.paint(null);return api}

/* ---------- Apprendre ---------- */
const E={tab:"lieu",lieu:null,trait:null,objet:null,mem:false};let exMap=null;
const past=t=>J.traits[t][2]?`<i class="sw" style="background:${J.traits[t][2]}"></i>`:"";
const chip=t=>`<button class="chip" data-trait="${esc(t)}">${past(t)}${cap(esc(t))}</button>`;
const tous=(M.tous||"Toutes les")+" ";
const row=(k,extra="")=>`<button class="row" data-lieu="${k}"><i class="sw" style="background:${L[k].c}"></i><b>${esc(L[k].n)}</b><small>${extra}</small></button>`;
const etat=o=>isOk(o.n)?`<span class="ok">Maîtrisé</span>, `:"";
/* photo d'un objet, avec son crédit (licences Creative Commons : auteur, lien, licence) */
const vignette=o=>`<img class="vi" src="${esc(PHO[o.n].v||PHO[o.n].u)}" alt="" width="72" height="54" loading="lazy">`;
const credit=o=>{const p=PHO[o.n];return `Photo : <a class="in" href="${esc(p.src)}" target="_blank" rel="noopener">${esc(p.a)}</a>, ${p.licu?`<a class="in" href="${esc(p.licu)}" target="_blank" rel="noopener">${esc(p.lic)}</a>`:esc(p.lic)}`};
const photo=(o,alt)=>`<img class="ph" src="${esc(PHO[o.n].u)}" alt="${esc(alt)}"${PHO[o.n].y?` style="object-position:50% ${PHO[o.n].y}%"`:""}>`;
const gras=s=>esc(s).replace(/\*(.+?)\*/g,"<b>$1</b>");
/* la bouteille habituelle (forme) remplie de la couleur du vin */
const FORMES={bd:["bordelaise","M17 4h6v24c0 6 9 8 9 18v68q0 3-3 3H11q-3 0-3-3V46c0-10 9-12 9-18z"],
  bg:["bourguignonne","M17.5 4h5v26c0 16 11 22 11 38v46q0 3-3 3H9.5q-3 0-3-3V68c0-16 11-22 11-38z"],
  al:["flûte d'Alsace","M18 2h4v38c0 20 7 24 7 40v34q0 3-3 3H14q-3 0-3-3V80c0-16 7-20 7-40z"],
  ch:["à bulles, en verre épais","M16 4h8v8h-1v18c0 16 12 20 12 36v48q0 3-3 3H8q-3 0-3-3V66c0-16 12-20 12-36V12h-1z"],
  cl:["clavelin, 62 cl","M16 26h8v16c0 7 10 8 10 17v55q0 3-3 3H9q-3 0-3-3V59c0-9 10-10 10-17z"],
  pr:["de Provence, à taille cintrée","M17 4h6v26c0 12 9 16 9 26s-5 14-5 22 6 16 6 28v8q0 3-3 3H10q-3 0-3-3v-8c0-12 6-20 6-28s-5-12-5-22 9-14 9-26z"]};
const forme=o=>o.k==="bulles"?"ch":/^(Vin jaune|Château-chalon)$/.test(o.n)?"cl":o.l==="ALS"?"al":o.l==="PRO"&&o.k==="rosé"?"pr":["BOR","SUD","LAN","COR","PRO"].includes(o.l)?"bd":"bg";
/* label officiel d'origine (AOP, IGP), si le jeu en donne */
const lab=o=>Object.keys(J.label||{}).find(k=>J.label[k].includes(o.n))||"";
const G=o=>J.gout[o.n],sucre=o=>G(o)[0].split("-").map(Number);
const teinte=o=>o.k==="rouge"?"rouge":o.k==="rosé"?"rose":forme(o)==="cl"?"jaune":sucre(o)[0]>=2?"or":"blanc";
const bouteille=o=>`<svg class="bt ${teinte(o)}" viewBox="0 0 40 120" aria-hidden="true"><path d="${FORMES[forme(o)][1]}"/><rect x="11" y="82" width="18" height="18" rx="1"/></svg>`;
/* sucre en mots : « Sec », « Liquoreux », « Sec à moelleux » */
const mots=o=>{const [a,b]=sucre(o);return b===undefined?J.sucres[a]:J.sucres[a]+" à "+J.sucres[b].toLowerCase()};
const echelle=(titre,noms,a,b=a)=>`<div class="ech" role="img" aria-label="${esc(titre)} : ${esc(a===b?noms[a]:noms[a]+" à "+noms[b])}"><h3>${esc(titre)}</h3><ol>${noms.map((n,i)=>`<li${i>=a&&i<=b?' class="on"':""}>${esc(n)}</li>`).join("")}</ol></div>`;
const reperes=o=>{const [a,b]=sucre(o),c=G(o)[1]-1;return echelle("Sucre",J.sucres,a,b)+(b===undefined?"":`<p class="rare">Selon la bouteille : regardez l'étiquette.</p>`)+echelle("En bouche",J.corps,c)};
const items=(a,withLieu)=>`<ul class="items">${a.map(o=>`<li><button class="it" data-objet="${esc(o.n)}">${PHO?vignette(o):bouteille(o)}<span><span class="t"><b>${esc(o.n)}</b><small>${PHO?etat(o).replace(", ",""):etat(o)}${esc(PHO?"":withLieu?L[o.l].n+", "+o.k:o.k)}</small></span><span class="tags">${PHO?`<i>${esc(J.pays?.[o.n]||L[o.l].n)}</i><i>${esc(o.k)}</i>${lab(o)?`<i>${lab(o)}</i>`:""}`:`<i class="${sucre(o)[sucre(o).length-1]?"suc":""}">${esc(mots(o))}</i><i>${esc(J.corps[G(o)[1]-1])}</i>`}</span></span></button></li>`).join("")}</ul>`;
/* astuce : les mots entre *étoiles* sont mis en valeur */
const astuce=r=>`<p class="at">${esc(r.t)}</p><ul>${r.l.map(x=>`<li>${esc(x).replace(/\*(.+?)\*/g,"<b>$1</b>")}</li>`).join("")}</ul>`;
/* objets nés ailleurs mais très présents dans un lieu (JEU.aussi) */
const AU=J.aussi||{},aussi=k=>AU[k]?`<h3>${esc(M.aussi)}</h3>${items([O.find(o=>o.n===AU[k][0])])}<p class="rare">${esc(AU[k][1])} ${esc(M.aussiT)}</p>`:"";
/* fiche d'un objet avec photo */
const ficheP=o=>`<figure class="fig">${photo(o,o.n)}<figcaption>${credit(o)}</figcaption></figure><h1>${esc(o.n)}</h1><p class="intro">${etat(o)}${esc(J.pays?.[o.n]||L[o.l].n)}, ${esc(o.k.toLowerCase())}${lab(o)?`, ${lab(o)}`:""}</p>
  <h3>${esc(M.signes)}</h3><ul class="sig">${J.signes[o.n][0].map(x=>`<li>${esc(x)}</li>`).join("")}</ul><section class="ess ast"><h2>${esc(M.astuce)}</h2><p>${gras(J.signes[o.n][1])}</p></section>
  <div class="etq"><b>${esc(M.fait)}</b>${esc(J.faits[o.n])}</div>
  <h3>Son histoire</h3><p>${esc(o.x)}</p><h3>${esc(M.gout)}</h3><p>${esc(o.g)}</p><h3>${esc(M.ressemble||"Celles qui lui ressemblent")}</h3><div class="chips">${o.t.map(chip).join("")}</div>${F&&!XY[o.n]&&!(L[o.l].hors&&LK.some(k=>AU[k]?.[0]===o.n))?`<p class="intro">${esc(L[o.l].hors?M.ailleurs:M.partout)}</p>`:""}${LK.some(k=>AU[k]?.[0]===o.n)?`<h3>${esc(M.ailleursAussi)}</h3><div class="chips">${LK.filter(k=>AU[k]?.[0]===o.n).map(k=>`<button class="chip" data-lieu="${k}"><i class="sw" style="background:${L[k].c}"></i>${esc(L[k].n)}</button>`).join("")}</div>`:""}${seul(o.l)?aussi(o.l):""}`;
/* une région de vins ouverte : l'essentiel à déplier, ses vins par famille, puis de quoi retenir */
const vins=k=>{const l=L[k],plus=O.filter(o=>o.l===k&&!l.g.some(g=>g[1].includes(o.n)));return `<details class="ess"><summary>${esc(M.essentiel)}</summary><ol>${l.e.map(([a,b])=>`<li><b>${esc(a)}</b>${esc(b)}</li>`).join("")}</ol></details>${l.g.map(([t,a])=>`<h4>${esc(t)}</h4>${items(a.map(n=>O.find(o=>o.n===n)))}`).join("")}${plus.length?`<h4>${esc(M.listeAutres)}</h4>${items(plus)}`:""}
  ${l.et?`<p class="etq"><b>${esc(M.etiquette)}</b>${esc(l.et)}</p>`:""}<section class="ess ast"><h2>${esc(M.astuce)}</h2>${astuce(l.r)}<div class="duob"><button class="btn" data-mem>${esc(M.memoire)}</button><button class="btn pri" data-jreg="${k}">Jouer sur cette région</button></div></section><h3>${esc(l.m>1?M.traitsP:cap(M.trait)+" principal")}</h3><div class="chips">${l.t.slice(0,l.m).map(chip).join("")}</div>${l.t.length>l.m?`<p class="rare">${esc(M.traitsS)} : ${l.t.slice(l.m).map(t=>`<button class="lk" data-trait="${esc(t)}">${esc(t)}</button>`).join(", ")}</p>`:""}`};
/* liste déroulante (jeux sans « top ») : une région s'ouvre à la fois et la carte la suit ; la recherche ignore accents et tirets */
const LISTE=!J.top;let CH="";
const regs=()=>LK.map(k=>{const a=O.filter(o=>o.l===k),m=a.filter(o=>isOk(o.n)).length,on=E.lieu===k;return `<div class="reg"><button data-reg="${k}" aria-expanded="${on}"><i class="sw" style="background:${L[k].c}"></i><span><b>${esc(L[k].n)}</b><small>${a.length} ${esc(a.length>1?M.objets:M.objet)}</small></span><span class="rp">${m}/${a.length}<span class="bar"><i style="transform:scaleX(${m/a.length})"></i></span></span></button>${on?`<div class="rbody"><p class="rare">${esc(L[k].x)}</p>${PHO?items(a)+aussi(k):vins(k)}</div>`:""}</div>`}).join("");
const trouve=()=>{const w=plat(CH).split(" "),a=O.filter(o=>{const t=plat([o.n,L[o.l].n,o.k,o.t.join(" "),lab(o),J.pays?.[o.n]||""].join(" "));return w.every(x=>(" "+t).includes(" "+x))});return a.length?items(a,true):`<p class="rare">${esc(M.rien)}</p>`};
const liste=()=>`<h1>${esc(M.choix)}</h1><p class="intro">${esc(M.intro)}</p><input class="search" id="cherche" type="search" placeholder="${esc(M.cherche)}" aria-label="${esc(M.chercheL)}" autocomplete="off" value="${esc(CH)}"><div id="liste">${CH.trim()?trouve():regs()}</div>`;
$("#fiche").addEventListener("input",e=>{if(e.target.id!=="cherche")return;CH=e.target.value;if(E.lieu){E.lieu=null;carte()}$("#liste").innerHTML=CH.trim()?trouve():regs()});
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
  if(LISTE&&E.tab==="lieu"&&!E.objet&&!E.mem)el.innerHTML=liste();
  else if(PHO&&E.tab==="lieu"&&!E.lieu)el.innerHTML=`<h1>${esc(M.choix)}</h1><p class="intro">${esc(M.intro)}</p><h3>${esc(M.top)}</h3>${items(J.top.map(n=>O.find(o=>o.n===n)))}<h3>${esc(M.regions)}</h3><div class="rows">${LK.map(k=>row(k,O.filter(o=>o.l===k).map(o=>o.n).slice(0,2).join(", ")+(O.filter(o=>o.l===k).length>2?"…":""))).join("")}</div>`;
  else if(E.tab==="lieu"&&E.objet){const o=O.find(o=>o.n===E.objet);el.innerHTML=PHO?back(seul(o.l)?tous+M.objets:L[o.l].n)+ficheP(o):`${back(L[o.l].n)}<div class="tete">${bouteille(o)}<div><h1>${esc(o.n)}</h1><p class="intro">${etat(o)}${cap(esc(o.k))}</p><p class="rare">Bouteille ${esc(FORMES[forme(o)][0])}</p></div></div>${reperes(o)}<p class="txt">${esc(o.x)}</p><h3>${esc(M.gout)}</h3><p>${esc(o.g)}</p><h3>${esc(o.t.length>1?M.traits:M.trait[0].toUpperCase()+M.trait.slice(1))}</h3><div class="chips">${o.t.map(chip).join("")}</div>${o.q&&o.t.length>1?`<p class="intro">${cap(esc(M.surtout))} ${esc(o.t[0])}.</p>`:""}${F&&!XY[o.n]?`<p class="intro">${esc(M.partout)}</p>`:""}`}
  else if(E.tab==="lieu"&&E.mem){const l=L[E.lieu],r=l.r;D??={k:E.lieu,ok:new Set(),ko:0,c:shuffle(r.ok.concat(r.ko))};
    el.innerHTML=`${back(l.n)}<h1>${esc(r.q)}</h1><p class="intro">Touchez les bons noms. Il y a ${r.ko.length} intrus.</p><div class="chips devine">${D.c.map(n=>`<button class="chip" data-pick="${esc(n)}">${esc(n)}</button>`).join("")}</div><p class="dres" id="dres" role="status"></p><button class="btn" data-aide>Un coup de pouce</button><section class="ess ast aide" hidden>${astuce(r)}</section>`}
  else if(E.tab==="lieu"&&PHO){const l=L[E.lieu];el.innerHTML=`${back(tous+M.objets)}<h1>${esc(l.n)}</h1><p class="txt">${esc(l.x)}</p><h3>${esc(M.listeObjets)}</h3>${items(O.filter(o=>o.l===E.lieu))}${aussi(E.lieu)}`}
  else if(!E.trait)el.innerHTML=`<h1>${esc(M.choixT)}</h1><p class="intro">${esc(M.introT)}</p>${Object.entries(J.types).map(([t,n])=>`<h3>${esc(n)}</h3><div class="chips">${Object.keys(J.traits).filter(k=>J.traits[k][0]===t).map(chip).join("")}</div>`).join("")}`;
  else if(PHO){const t=E.trait;el.innerHTML=`${back("Toutes les "+M.traits.toLowerCase())}<h1>${cap(esc(t))}</h1><section class="ess"><h2>${esc(M.trancher)}</h2><p>${esc(J.traits[t][1])}</p></section><h3>${esc(M.listeTrait)}</h3>${items(O.filter(o=>o.t.includes(t)))}`}
  else{const t=E.trait,own=O.filter(o=>o.q&&o.t[0]===t);el.innerHTML=`${back("Tous les "+M.traits.toLowerCase())}<h1>${cap(esc(t))}</h1><p class="txt">${esc(J.traits[t][1])}</p><h3>${esc(M.traitLieu)}</h3><div class="rows">${LK.filter(k=>L[k].t.includes(t)).map(k=>row(k)).join("")}</div>${own.length?`<h3>${esc(M.listeTrait)}</h3>${items(own,true)}`:""}`}
  el.scrollTop=0;const ouv=LISTE&&!E.objet&&el.querySelector("[aria-expanded=true]");if(ouv)el.scrollTop=ouv.getBoundingClientRect().top-el.getBoundingClientRect().top-12;
  carte()}
function carte(){const vue=LK.filter(k=>AU[k]?.[0]===E.objet);
  exMap?.paint(E.tab==="lieu"?(E.lieu?(L[E.lieu].hors?(E.objet&&vue.length?vue:null):[E.lieu]):null):E.trait?LK.filter(k=>PHO?O.some(o=>o.l===k&&o.t.includes(E.trait)):L[k].t.includes(E.trait)):null);
  const z=E.tab==="lieu"?E.lieu:null;if(exMap){exMap.names(!z||L[z].hors);exMap.points(z&&!E.mem?O.filter(o=>o.l===z).map(o=>o.n).concat(AU[z]?[AU[z][0]]:[]):[],E.objet,z);exMap.zoom(z,E.objet)}}
/* chaque choix entre dans l'historique : le retour du navigateur revient à la fiche précédente */
const push=()=>history.pushState({E:{...E}},"","#apprendre");
const restore=()=>{const e=history.state?.E;Object.assign(E,{tab:"lieu",lieu:null,trait:null,objet:null,mem:false},e&&(!e.lieu||L[e.lieu])&&(!e.trait||J.traits[e.trait])&&(!e.objet||O.some(o=>o.n===e.objet))?e:{})};
/* un lieu qui n'a qu'un objet : on ouvre directement sa fiche */
function seul(k){const a=PHO&&J.top?O.filter(o=>o.l===k):[];return a.length===1?a[0].n:null}
function openLieu(k){E.tab="lieu";E.lieu=k;E.objet=seul(k);E.mem=false;push();renderEx()}
function openObjet(n){E.tab="lieu";E.mem=false;E.objet=n;E.lieu=O.find(o=>o.n===n).l;push();renderEx()}
$("#v-apprendre").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if(d.reg){const y=b.getBoundingClientRect().top;CH="";E.lieu=E.lieu===d.reg?null:d.reg;E.objet=null;push();renderEx();const n=$(`[data-reg=${d.reg}]`);n.focus({preventScroll:true});
    /* téléphone : la région touchée reste sous le doigt même si une autre se referme au-dessus */
    if(innerWidth<=900)scrollBy(0,n.getBoundingClientRect().top-y);return}
  if(d.jreg){Q.reg=S.reg=d.jreg;save();setup();$("[data-view=jouer]").click();return}
  if(d.tab||"france" in d||d.trait)CH="";
  if(d.tab){E.tab=d.tab;E.lieu=E.trait=E.objet=null;E.mem=false}else if(d.objet)return openObjet(d.objet),haut();else if(d.lieu){E.tab="lieu";E.lieu=d.lieu;E.objet=seul(d.lieu);E.mem=false}else if(d.trait){E.tab="trait";E.trait=d.trait;E.objet=null;E.mem=false}else if("france" in d){E.tab="lieu";E.lieu=E.trait=E.objet=null;E.mem=false}else if("mem" in d){E.mem=true;D=null}else if(d.pick)return devine(b);else if("aide" in d){$(".aide").hidden=false;b.hidden=true;return}else if("back" in d){if(E.mem)E.mem=false;else if(E.tab==="lieu"&&E.objet&&!seul(E.lieu))E.objet=null;else if(E.objet)E.objet=E.lieu=null;else E[E.tab]=null}else return;
  push();renderEx();if(!d.tab)haut()});
/* après un choix : le titre reçoit le focus, et sur téléphone la carte revient à l'écran */
function haut(){$("#fiche h1").tabIndex=-1;$("#fiche h1").focus({preventScroll:true});if(innerWidth<=900&&E.mem)$("#fiche").scrollIntoView();else if(innerWidth<=900&&$("#fiche").getBoundingClientRect().top<innerHeight*.25)$("#v-apprendre").scrollIntoView()}

/* ---------- Jouer ---------- */
/* types de questions du jeu : lieu (carte), trait, photo (une photo, quatre noms), choix (un nom, quatre photos côte à côte) */
const KS=Object.keys(J.modes).filter(k=>k!=="mix"),surPhoto=q=>q.k==="photo"||q.k==="choix";
const Q={reg:J.parRegion&&L[S.reg]?S.reg:null,mode:"mix",n:10,list:null,i:0,ok:0,bad:[],done:false,ans:[],t0:0,game:null,ranked:false};
const CODE=J.cle.split("-")[1].toUpperCase(); /* nom du jeu dans la base : « cocorico-vins-v1 » → VINS */let qMap=null;
const COARSE=matchMedia("(pointer:coarse)").matches;
/* le nom contient déjà la réponse (« Champagne de… ») : on demande plutôt le trait */
const donne=o=>o.n.toLowerCase().includes(L[o.l].n.toLowerCase());
/* questions possibles pour un objet. Sur une seule région (JEU.parRegion), « lieu » devient « point » : retrouver le vin parmi quelques points */
const pts4=k=>O.filter(o=>o.l===k&&POS[o.n]).length>=3,divers=k=>new Set(O.filter(o=>o.l===k&&o.ask).map(o=>o.t[0])).size>1;
const peut=(o,k)=>k==="fiche"?true:k!=="lieu"?o.ask&&(!Q.reg||divers(o.l)):Q.reg?!!POS[o.n]&&pts4(o.l):!(o.ask&&donne(o))&&!L[o.l].hors;
const dispo=k=>O.some(o=>(!Q.reg||o.l===Q.reg)&&(k==="mix"||peut(o,k)));
function build(){const pool=shuffle(O.filter(o=>!Q.reg||o.l===Q.reg).flatMap(o=>KS.filter(k=>(Q.mode==="mix"||Q.mode===k)&&peut(o,k)).map(k=>({o,k:Q.reg&&k==="lieu"?"point":k}))));
  /* d'abord ce qui n'est pas encore su, et une seule question par objet tant que c'est possible */
  pool.sort((a,b)=>isOk(a.o.n)-isOk(b.o.n));const seen=new Set(),one=[],rest=[];
  pool.forEach(q=>(seen.has(q.o.n)?rest:one).push(q)&&seen.add(q.o.n));
  let out=(Q.reg?one:one.concat(rest)).slice(0,Q.n||O.length);
  /* mélange : autant de questions de chaque type que possible, en prenant pour chaque objet le type le moins servi */
  if(Q.mode==="mix"){const nb={};out=out.map(q=>{const k=shuffle(pool.filter(p=>p.o===q.o)).sort((a,b)=>(nb[a.k]||0)-(nb[b.k]||0))[0];nb[k.k]=(nb[k.k]||0)+1;return k})}
  if(Q.mode==="mix"){const g=[...new Set(out.map(q=>q.k))].map(k=>shuffle(out.filter(q=>q.k===k)));out=[];while(g.some(a=>a.length))g.forEach(a=>a.length&&out.push(a.pop()));return out}
  return shuffle(out)}
/* sur l'écran de réglages, « Jouer » devient « Commencer » et lance la partie */
let vu=0;const reglages=()=>!$("#v-jouer").hidden&&!!$("#quiz .modes"),bouton=()=>{const b=$("[data-view=jouer]"),t=reglages()?"Commencer":"Jouer";if(b.textContent!==t){b.textContent=t;vu=performance.now()}};
/* choix de la région, avec la progression dans chacune */
const regions=()=>`<div class="card step"><h2>Région</h2><div class="zones2">${[null,...LK].map(k=>{const a=O.filter(o=>!k||o.l===k),m=a.filter(o=>isOk(o.n)).length;return `<button class="mode" data-zone="${k||""}" aria-pressed="${Q.reg===k}"><b>${k?`<i class="sw" style="background:${L[k].c}"></i>`:""}${k?esc(L[k].n):"Toute la France"}</b><small>${m} / ${a.length} ${esc(M.maitrises||"maîtrisés")}</small></button>`}).join("")}</div></div>`;
function setup(){Q.list=null;if(!dispo(Q.mode))Q.mode="mix";const n0=Q.n;Q.n=20;const max=build().length;Q.n=n0;const nb=Math.min(max,Q.n);
  $("#quiz").innerHTML=`<h1>Jouer</h1><p class="sub">${esc(M.maitrise||`Un ${M.objet} est maîtrisé après deux bonnes réponses de suite.`)}</p>${J.parRegion?regions():""}
  <div class="card step"><h2>Mode de jeu</h2><div class="modes">${Object.entries(J.modes).map(([k,m])=>`<button class="mode" data-mode="${k}" aria-pressed="${Q.mode===k}"${dispo(k)?"":" disabled"}><b>${esc(m[0])}</b><small>${esc(dispo(k)?m[1]:"Pas assez de réponses différentes ici.")}</small></button>`).join("")}</div></div>
  <div class="card step"><h2>Nombre de questions</h2>${max>10?`<div class="seg nb">${[10,20].map(n=>`<button data-n="${n}" aria-pressed="${Q.n===n}">${Math.min(n,max)}</button>`).join("")}</div>`:`<p class="rare">${max} questions, une par ${esc(M.objet)}.</p>`}</div>
  ${window.Classement?`<p class="sub note">${Classement.day(CODE)?`Votre meilleure partie du jour : ${Classement.day(CODE).toLocaleString("fr-FR")} points. `:""}${nb<5?"Partie trop courte pour compter au classement : il faut au moins 5 questions.":Classement.note(CODE,nb,Q.mode==="mix"&&!Q.reg,Q.reg?`Toute la France » et « ${J.modes.mix[0]}`:J.modes.mix[0])}</p>`:""}
  <div class="go">${Object.keys(S.st).length?`<button class="link" data-reset>Effacer ma progression</button>`:""}<button class="btn pri" data-start>Commencer</button></div>`;bouton()}
/* indices d'un vin, sans les mots de son nom */
const cache=(o,s)=>[o.n,...o.n.split(/[\s'’-]+/).filter(w=>w.length>3&&!plat(L[o.l].n).includes(plat(w))&&!/^(vins?|côtes?|grand|villages)$/i.test(w))].reduce((t,w)=>t.replace(new RegExp(`(?<![\\p{L}])${w}(s|e|es)?(?![\\p{L}])`,"giu"),"…"),s);
/* quatre points assez éloignés pour être touchés sans erreur */
function points4(o){const [[x0,y0],[x1,y1]]=cadre(O.filter(x=>x.l===o.l&&XY[x.n]).map(x=>x.n)),t=Math.max(x1-x0,y1-y0),a=shuffle(O.filter(x=>x.l===o.l&&x!==o&&XY[x.n])).map(x=>x.n);let c=[];for(const e of [.22,.18,.14,.1,.06,0]){c=[o.n];a.forEach(n=>c.length<4&&c.every(m=>Math.hypot(XY[n][0]-XY[m][0],XY[n][1]-XY[m][1])>=e*t)&&c.push(n));if(c.length===4)break}return c}
/* toutes les parties finies d'au moins 5 questions comptent au classement, sauf « Rejouer mes erreurs ». Sur une seule région : moitié des points */
function start(list){Q.list=list||build();Q.ranked=!list&&Q.list.length>=5;Q.i=Q.ok=0;Q.bad=[];Q.ans=[];Q.game=Q.ranked&&window.Classement?Classement.start("quiz",CODE,Q.mode==="mix"&&!Q.reg):null;ask()}
function ask(){const q=Q.list[Q.i],o=q.o;Q.done=false;qMap=null;
  if(q.k==="trait"&&!q.c){const ty=J.traits[o.t[0]][0];q.c=shuffle([o.t[0],...shuffle(Object.keys(J.traits).filter(t=>J.traits[t][0]===ty&&!o.t.includes(t))).slice(0,3)])}
  /* photo : les mauvaises réponses viennent d'abord des vaches de la même couleur */
  if(surPhoto(q)&&!q.c){const f=a=>shuffle(a.map(x=>x.n)),p=O.filter(x=>x!==o&&x.ask&&x.t[0]===o.t[0]),a=O.filter(x=>x!==o&&x.ask&&x.t[0]!==o.t[0]);q.c=shuffle([o.n,...f(p).slice(0,2).concat(f(a)).slice(0,3)])}
  /* fiche : les autres noms viennent de la même région, d'abord de la même couleur */
  if(q.k==="fiche"&&!q.c){const a=O.filter(x=>x!==o&&x.l===o.l),f=s=>shuffle(a.filter(x=>(x.k===o.k)===s)).map(x=>x.n);q.c=shuffle([o.n,...f(true).concat(f(false)).slice(0,3)])}
  if(q.k==="point"&&!q.c&&F)q.c=points4(o);
  $("#quiz").innerHTML=`<div class="play"><div class="pbar"><button class="btn" data-quit>Quitter</button><div class="bar"><i style="transform:scaleX(${Q.i/Q.list.length})"></i></div><b>${Q.i+1} / ${Q.list.length}</b></div>
  <div class="duo ${q.k==="fiche"?"indice":q.k}">${q.k==="photo"?`<div class="qph">${photo(o,M.altPhoto||"Vache à reconnaître")}</div><h1 class="val qp" tabindex="-1">${esc(M.qPhoto)}</h1>`:`<div class="card prompt">${PHO&&q.k==="lieu"?photo(o,""):""}<div><h1 class="val${q.k==="fiche"?" qp":""}" tabindex="-1">${esc(q.k==="fiche"?M.qFiche:o.n)}</h1><p class="ask">${q.k==="fiche"?`${esc(cap(o.k))}. ${esc(cache(o,o.x))}<br><b>${esc(M.gout)} :</b> ${esc(cache(o,o.g))}`:esc(q.k==="point"?(COARSE?M.aPointT:M.aPoint):q.k==="lieu"?(COARSE?M.aLieuT:M.aLieu):q.k==="choix"?(COARSE?M.qChoixT:M.qChoix):M.qTrait)}</p></div></div>`}
  ${q.k==="lieu"||q.k==="point"?`<div class="map" id="qMap"></div>`:q.k==="choix"?`<div class="cotes">${q.c.map((n,i)=>`<button class="choice" data-c="${esc(n)}" aria-label="Photo ${i+1}">${photo({n},"")}<span hidden>${esc(n)}</span></button>`).join("")}</div>`:`<div class="choices">${q.c.map(t=>`<button class="choice" data-c="${esc(t)}">${cap(esc(t))}</button>`).join("")}</div>`}</div><div class="fb" id="fb" role="status"></div></div>`;
  if(q.k==="lieu")qMap=makeMap($("#qMap"),{onPick:answer});
  if(q.k==="point"&&(qMap=makeMap($("#qMap"),{quiz:o.n,onPick(){},onPoint:answer}))){qMap.paint([o.l]);qMap.zoom(o.l,null,q.c);qMap.points(shuffle(q.c),null,o.l)}
  Q.t0=performance.now();document.querySelectorAll(".duo .ph").forEach(im=>{if(!im.complete)im.onload=()=>{if(!Q.done)Q.t0=performance.now()}}); /* le temps part quand les photos sont visibles */
  bouton();$(".play .val").focus({preventScroll:true});scrollTo({top:0})}
function answer(v){if(Q.done||!Q.list)return;Q.done=true;const q=Q.list[Q.i],o=q.o,right=q.k==="lieu"?o.l:q.k==="trait"?o.t[0]:o.n,ok=v===right;
  Q.ans.push({c:o.n,ok,ms:Math.max(200,Math.round(performance.now()-Q.t0))});record(o.n,ok);if(ok)Q.ok++;else Q.bad.push(q);
  if(q.k==="lieu"){qMap.paint(ok?[right]:[right,v]);qMap.mark(right,ok?null:v);qMap.points([o.n])}
  else if(q.k==="point")qMap.juge(o.n,v);
  else document.querySelectorAll(".choice").forEach(b=>{b.disabled=true;if(q.k==="choix"){b.querySelector("span").hidden=false;b.removeAttribute("aria-label")}if(b.dataset.c===right)b.classList.add("ok");else if(b.dataset.c===v)b.classList.add("ko")});
  const what=q.k==="lieu"?L[right].n:cap(right),why=q.k==="lieu"||q.k==="point"?o.x:surPhoto(q)?"":q.k==="fiche"?(o.q?`${cap(M.trait)} principal : ${o.t[0]}.`:""):J.traits[right][1];
  $("#fb").innerHTML=`<p>${ok?`<span class="okT">Bonne réponse !</span> ${esc(what)}.`:q.k==="point"?`<span class="koT">Raté.</span> Vous avez choisi ${esc(v)}.`:`<span class="koT">Raté.</span> C'était ${esc(what)}${q.k==="lieu"?`, vous avez choisi ${esc(L[v].n)}`:""}.`} ${q.k==="lieu"&&AU[v]?.[0]===o.n?esc(M.aussiQ||"On en voit beaucoup là aussi, mais elle n'y est pas née.")+" ":""}${surPhoto(q)?gras(J.signes[o.n][1])+` <small class="cr">${credit(o)}</small>`:esc(why)}</p><button class="btn pri" data-next>${Q.i+1<Q.list.length?"Suivant":"Voir le résultat"}</button>`;
  $("[data-next]").focus({preventScroll:true});$("#fb").scrollIntoView({block:"nearest"})}
function end(){const n=Q.list.length,bad=Q.bad;$("#quiz").innerHTML=`<div class="card summary"><h1 tabindex="-1">${Q.ok===n?"Sans faute !":Q.ok>=n*.7?"Bien joué !":"Ça vient, continuez !"}</h1><div class="big">${Q.ok} / ${n}</div>${Q.ranked&&window.Classement?`<div id="qRank" role="status"></div>`:""}
  ${bad.length?`<p>À revoir :</p><ul>${bad.map(q=>`<li><b>${esc(q.o.n)}</b> : ${surPhoto(q)?gras(J.signes[q.o.n][1]):esc(q.k==="lieu"?L[q.o.l].n:q.k==="point"||q.k==="fiche"?q.o.x:M.trait+" "+q.o.t[0])}</li>`).join("")}</ul>`:""}
  <div class="actions">${bad.length?`<button class="btn" data-again>Rejouer mes erreurs</button>`:""}<button class="btn" data-setup>Changer de mode</button><button class="btn pri" data-start>Rejouer</button></div></div>`;Q.list=null;$(".summary h1").focus({preventScroll:true});scrollTo({top:0});
  if($("#qRank"))Classement.finish(Q.game,Q.ans,$("#qRank"))}
/* connexion, pseudo ou points du jour : l'écran de départ se met à jour */
addEventListener("cocorico-compte",()=>{if(!Q.list&&$("#quiz .modes"))setup()});
$("#quiz").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const d=b.dataset;
  if("zone" in d){Q.reg=d.zone||null;S.reg=Q.reg||undefined;save();setup();$(`[data-zone="${d.zone}"]`).focus({preventScroll:true})}
  else if(d.mode){Q.mode=d.mode;setup();$(`[data-mode=${d.mode}]`).focus()}else if(d.n){Q.n=+d.n;setup();$(`[data-n="${d.n}"]`).focus()}
  else if("start" in d)start();else if("again" in d)start(shuffle(Q.bad));else if("quit" in d||"setup" in d)setup();
  else if(d.c)answer(d.c);else if("next" in d){if(++Q.i<Q.list.length)ask();else end()}
  else if("reset" in d&&confirm(`Effacer votre progression dans « ${J.nom} » ?`)){S={st:{},reg:S.reg};save();prog();setup();renderEx()}});

/* ---------- Écrans ---------- */
let mapErr="";
function show(){const t=location.hash==="#jouer"?"jouer":"apprendre";document.querySelectorAll("[data-view]").forEach(b=>b.setAttribute("aria-pressed",b.dataset.view===t));$("#v-apprendre").hidden=t!=="apprendre";$("#v-jouer").hidden=t!=="jouer";bouton();if(t==="apprendre")renderEx()}
$(".tabs").addEventListener("click",e=>{const v=e.target.closest("[data-view]")?.dataset.view;if(v==="jouer"&&reglages()){if(performance.now()-vu>500)start();return} /* 500 ms : un double-clic sur « Jouer » ne lance pas la partie */
  if(v){if(v!==(location.hash==="#jouer"?"jouer":"apprendre"))history.pushState({E:{...E}},"","#"+v);show();scrollTo({top:0})}});
addEventListener("popstate",()=>{restore();show()});
function maps(){exMap=makeMap($("#exMap"),{labels:true,onPick:openLieu,onPoint:openObjet});renderEx();
  if(Q.list&&["lieu","point"].includes(Q.list[Q.i].k)&&!Q.done&&!qMap)ask()}
restore();prog();setup();show();maps();
fetch("data/departements.topo.json").then(r=>{if(!r.ok)throw 0;return r.json()}).then(geo).catch(()=>{F=null;mapErr="La carte n'a pas pu se charger. Rechargez la page."}).then(maps);
}
