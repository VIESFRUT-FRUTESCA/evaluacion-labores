'use strict';
{
/* En el teléfono, las tablas se apilan y cada celda muestra el título de su columna. */
new MutationObserver(()=>{for(const c of document.querySelectorAll('.stack td:not([data-l])')){let i=0,p=c;while(p=p.previousElementSibling)i+=p.colSpan;const t=c.closest('table');const h=t&&t.querySelector('thead tr');c.dataset.l=h&&h.cells[i]?h.cells[i].textContent:''}}).observe(document.documentElement,{childList:true,subtree:true});
/* ================= utilidades ================= */
const $=s=>document.querySelector(s);
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const pad=n=>String(n).padStart(2,'0');
const dstr=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>dstr(new Date());
const hhmm=t=>{const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes())};
const isoWeek=s=>{const [y,m,d]=s.split('-').map(Number);const t=new Date(Date.UTC(y,m-1,d));const dn=t.getUTCDay()||7;t.setUTCDate(t.getUTCDate()+4-dn);const y0=new Date(Date.UTC(t.getUTCFullYear(),0,1));return t.getUTCFullYear()+'-S'+pad(Math.ceil(((t-y0)/864e5+1)/7))};
const wkn=s=>s.split('-S')[1];
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const hav=(a,b)=>{const R=6371000,r=Math.PI/180,dl=(b[0]-a[0])*r,dg=(b[1]-a[1])*r;const h=Math.sin(dl/2)**2+Math.cos(a[0]*r)*Math.cos(b[0]*r)*Math.sin(dg/2)**2;return 2*R*Math.asin(Math.sqrt(h))};
const trackLen=t=>{let s=0;for(let i=1;i<(t||[]).length;i++)s+=hav(t[i-1],t[i]);return s};
const fmtM=m=>m>=1000?(m/1000).toFixed(2)+' km':Math.round(m)+' m';
const fmtDur=ms=>{const m=Math.round(ms/60000);return m>=60?Math.floor(m/60)+' h '+pad(m%60)+' min':m+' min'};
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('on'),2800)};
const rng=(p,a,b)=>Array.from({length:b-a+1},(_,i)=>p+(a+i));
const deep=o=>JSON.parse(JSON.stringify(o));
const download=(name,data,type)=>{const b=data instanceof Blob?data:new Blob([data],{type});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)};

/* ================= base de datos local (IndexedDB) ================= */
const DB=(()=>{let p;const open=()=>p||(p=new Promise((res,rej)=>{const r=indexedDB.open('evaluaciones-campo',1);r.onupgradeneeded=()=>{const d=r.result;d.createObjectStore('kv');d.createObjectStore('evals',{keyPath:'id'});const f=d.createObjectStore('fotos',{keyPath:'id'});f.createIndex('ev','ev')};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
 const tx=async(st,mode,fn)=>{const d=await open();return new Promise((res,rej)=>{const t=d.transaction(st,mode);const s=t.objectStore(st);let out;Promise.resolve(fn(s)).then(v=>out=v);t.oncomplete=()=>res(out);t.onerror=()=>rej(t.error)})};
 const req=r=>new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
 return{get:(st,k)=>tx(st,'readonly',s=>req(s.get(k))),put:(st,v,k)=>tx(st,'readwrite',s=>{k===undefined?s.put(v):s.put(v,k)}),del:(st,k)=>tx(st,'readwrite',s=>{s.delete(k)}),all:st=>tx(st,'readonly',s=>req(s.getAll())),byEv:ev=>tx('fotos','readonly',s=>req(s.index('ev').getAll(ev)))}})();

/* ================= datos base ================= */
const FINCAS0={
 'Finca Paulita':['Paulita A Produccion','Paulita Cacao','Paulita Cacao 1','Paulita Empacadora'],
 'Fruta De Pan':rng('Fruta De Pan L',1,17),
 'Frutesca':rng('Lote ',1,11),
 'Hacienda Porvenir':rng('Porvenir L',1,23),
 'Hda San Juan 2':rng('Lote ',1,5),
 'Hda San Juan 3':['San Juan L1','San Juan L2'].concat(rng('San Juan L',8,17)),
 'Maria Auxiliadora':rng('Auxiliadora L',1,15).concat(['Auxiliadora L16','Auxiliadora L16V','Auxiliadora L17','Auxiliadora L17V','Auxiliadora L18','Auxiliadora L18V','Auxiliadora L19','Auxiliadora L19V'],rng('Auxiliadora L',20,25)),
 'Previsora 1-2':rng('Previsora 1 L',1,6).concat(rng('Previsora 2 L',1,16)),
 'Previsora 3':rng('Previsora 3 L',1,14)
};
const BANDS0=[{k:'c1',n:'Cumple',min:90,ic:'✓'},{k:'c2',n:'Aceptable',min:80,ic:'✓'},{k:'c3',n:'No cumple',min:75,ic:'◑'},{k:'c4',n:'Cero',min:0,ic:'✕',zero:true}];
let cseq=0;const C=(n,t,p,x={})=>Object.assign({id:'c'+(++cseq),n,t,p,ob:true,cr:false},x);
const TPL0=[
 {id:'t-emb',nombre:'Embolse / Enfunde',hex:'#2f7d4f',crits:[C('Funda bien amarrada al raquis','pct',25),C('Cinta del color de la semana','si',20,{cr:true}),C('Funda sin roturas','pct',15),C('Racimo correcto enfundado','pct',15),C('Sin daño a hojas o racimo','pct',10),C('Calidad general de la labor','pct',15),C('Racimos revisados en la muestra','num',0,{ob:false})]},
 {id:'t-desh',nombre:'Deshoje',hex:'#4c8c2b',crits:[C('Hojas agobiadas eliminadas','pct',25),C('Hojas que rozan el racimo retiradas','pct',25),C('Corte a ras sin herir el pseudotallo','pct',20),C('Hojas con más de 50% de necrosis retiradas','pct',15),C('Material picado y en el suelo','pct',15)]},
 {id:'t-dsj',nombre:'Deshije',hex:'#7a9a1f',crits:[C('Hijo de sucesión correcto','pct',30),C('Unidad madre-hijo-nieto conservada','pct',20),C('Hijos de agua eliminados','pct',15),C('Sin heridas a la planta madre','pct',20),C('Secuencia y dirección de la unidad','pct',15)]},
 {id:'t-cos',nombre:'Cosecha / Corte',hex:'#b8860b',crits:[C('Cinta (edad) correcta al cortar','si',25,{cr:true}),C('Calibre de la segunda mano (grados)','num',20,{min:39,max:46}),C('Racimos sin golpes ni cicatrices','pct',20),C('Uso de cuna o espaldera','pct',15),C('Pseudotallo cortado a la altura indicada','pct',10),C('Tiempo a la empacadora','opc',10,{op:['Menos de 1 hora','1 a 2 horas','Más de 2 horas']})]},
 {id:'t-emp',nombre:'Calidad en empacadora',hex:'#c8371e',crits:[C('Cajas con peso correcto','pct',25),C('Clusters por caja dentro del estándar','pct',15),C('Fruta sin daño mecánico','pct',20),C('Fruta sin látex ni manchas','pct',15),C('Sellos y etiqueta correctos','pct',15),C('Cajas revisadas','num',10,{min:20,max:null})]},
 {id:'t-fum',nombre:'Fumigación / Control de malezas',hex:'#2e6f8e',crits:[C('Equipo de protección completo','si',25,{cr:true}),C('Dosis y mezcla correctas','pct',25),C('Cobertura uniforme del área','pct',25),C('Sin deriva hacia fruta o canales','pct',15),C('Registro de producto y hora','si',10)]},
 {id:'t-fer',nombre:'Fertilización',hex:'#6b4f9a',crits:[C('Dosis por planta correcta','pct',35),C('Aplicado en media luna frente al hijo','pct',30),C('Sin producto pegado al pseudotallo','pct',15),C('Área limpia antes de aplicar','pct',20)]}
];
let cfg={fincas:FINCAS0,tpls:TPL0,ops:[],users:[],bands:BANDS0,zeroCrit:false,geo:{}};
let evals=[];let draft=null;let me=null;

/* ================= usuarios y permisos ================= */
const PERMS=[['evaluar','Hacer evaluaciones'],['mapa','Ver mapa de recorridos'],['historial','Ver historial'],['tablero','Ver tablero'],['labores','Crear y editar labores'],['operarios','Crear y editar operarios'],['fincas','Editar fincas y mapas'],['respaldo','Exportar e importar datos']];
const VIEW_PERM={evaluar:'evaluar',mapa:'mapa',historial:'historial',tablero:'tablero',plantillas:'labores',operarios:'operarios',fincas:'fincas',usuarios:'__super',datos:'respaldo'};
const can=p=>!!me&&me.act!==false&&(me.super||(p!=='__super'&&me.perms&&me.perms[p]));
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
async function hashPass(pass,salt){salt=salt||hex(crypto.getRandomValues(new Uint8Array(16)));const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveBits']);const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(salt),iterations:120000},k,256);return{salt,hash:hex(bits)}}
const findUser=u=>cfg.users.find(x=>x.usuario.trim().toLowerCase()===String(u).trim().toLowerCase());
const opName=o=>(o.nom+' '+(o.ape||'')).trim();
const opLabel=o=>(o.cod?o.cod+' - ':'')+opName(o);

/* ================= calificación ================= */
const bandOf=n=>n==null?null:(cfg.bands.find(b=>n>=b.min)||cfg.bands[cfg.bands.length-1]);
const chipHtml=b=>b?`<span class="chip ${b.k}">${esc(b.ic||'')} ${esc(b.n)}</span>`:'<span class="chip none">– Sin calificar</span>';
const minPass=()=>{const z=cfg.bands.find(b=>b.zero);const i=cfg.bands.indexOf(z);return i>0?cfg.bands[i-1].min:0};
const critScore=(c,v)=>{if(v===undefined||v===''||v===null)return null;
 if(c.t==='pct'){let x=Math.max(0,Math.min(100,Number(v)));if(cfg.zeroCrit&&x<minPass())x=0;return x}
 if(c.t==='si')return v==='Sí'?100:0;if(c.t==='no')return v==='No'?100:0;
 if(c.t==='opc'){const o=c.op||[],i=o.indexOf(v);return i<0?null:o.length<2?100:(o.length-1-i)/(o.length-1)*100}
 if(c.t==='num'){const x=Number(v);if(c.min==null&&c.max==null)return null;return (c.min!=null&&x<c.min)||(c.max!=null&&x>c.max)?0:100}
 return null};
const grade=(t,a)=>{let w=0,s=0;const fails=[],crit=[],missing=[];for(const c of t.crits){const v=a[c.id];const sc=critScore(c,v);
  if((v===undefined||v==='')&&c.ob&&c.t!=='txt')missing.push(c.n);
  if(sc!==null&&c.p>0){w+=c.p;s+=c.p*sc}
  if(sc!==null&&sc<minPass()){fails.push(c.n);if(c.cr)crit.push(c.n)}}
 const raw=w?Math.round(s/w*10)/10:null;let band=bandOf(raw);
 if(raw!=null&&crit.length)band=cfg.bands.find(b=>b.zero)||band;
 const nota=raw==null?null:band&&band.zero?0:raw;
 return{raw,nota,band,fails,crit,missing}};

/* ================= red y GPS ================= */
const netUp=()=>{const on=navigator.onLine;$('#net').classList.toggle('on',on);$('#netTxt').textContent=on?'Con internet · los datos están en este equipo':'Sin internet: todo se guarda en este equipo'};
addEventListener('online',netUp);addEventListener('offline',netUp);
const gps={fix:null,watch:null,subs:new Set()};
function gpsOn(){if(gps.watch!=null||!navigator.geolocation){if(!navigator.geolocation)$('#gpsHint').textContent='Este navegador no da ubicación GPS.';return}
 gps.watch=navigator.geolocation.watchPosition(p=>{gps.fix={lat:p.coords.latitude,lng:p.coords.longitude,acc:p.coords.accuracy,t:p.timestamp};gps.subs.forEach(f=>f(gps.fix))},e=>{$('#gpsHint').textContent=e.code===1?'Permiso de ubicación negado: actívelo para registrar el recorrido.':'Sin señal GPS todavía…'},{enableHighAccuracy:true,maximumAge:5000,timeout:30000})}
gps.subs.add(f=>{const lot=lotAt(f,$('#fFinca').value);$('#gpsHint').textContent=`GPS listo · precisión ${Math.round(f.acc)} m`+(lot?` · usted está en ${lot}`:'');
 if(lot&&!draft&&$('#fLote').dataset.auto!=='no'&&[...$('#fLote').options].some(o=>o.value===lot))$('#fLote').value=lot});
let wake=null;const keepAwake=async on=>{try{if(on&&'wakeLock' in navigator){wake=await navigator.wakeLock.request('screen')}else if(wake){await wake.release();wake=null}}catch(e){}};
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&draft)keepAwake(true)});

/* ================= geometría de lotes ================= */
const ringsOf=g=>!g?[]:g.type==='Polygon'?[g.coordinates]:g.type==='MultiPolygon'?g.coordinates:[];
const inRing=(x,y,r)=>{let ins=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const [xi,yi]=r[i],[xj,yj]=r[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)ins=!ins}return ins};
function lotAt(f,finca){const fc=cfg.geo[finca];if(!fc||!f)return null;for(const ft of fc.features)for(const poly of ringsOf(ft.geometry))if(inRing(f.lng,f.lat,poly[0])&&!poly.slice(1).some(h=>inRing(f.lng,f.lat,h)))return ft.properties.name;return null}
const fincaAt=f=>Object.keys(cfg.geo).find(k=>lotAt(f,k));
function parseGeo(txt,name){let fc;
 if(/^\s*</.test(txt)){const x=new DOMParser().parseFromString(txt,'application/xml');fc={type:'FeatureCollection',features:[]};
  x.querySelectorAll('Placemark').forEach(pm=>{const nm=(pm.querySelector('name')||{}).textContent||'Lote';const polys=[...pm.querySelectorAll('Polygon')].map(pg=>{const ring=s=>s.trim().split(/\s+/).map(p=>p.split(',').map(Number)).filter(p=>p.length>=2&&!isNaN(p[0]));const o=pg.querySelector('outerBoundaryIs coordinates');const ins=[...pg.querySelectorAll('innerBoundaryIs coordinates')];return o?[ring(o.textContent)].concat(ins.map(i=>ring(i.textContent))):null}).filter(Boolean);
   if(polys.length)fc.features.push({type:'Feature',properties:{name:nm.trim()},geometry:{type:'MultiPolygon',coordinates:polys}})})}
 else{const j=JSON.parse(txt);const feats=j.type==='FeatureCollection'?j.features:j.type==='Feature'?[j]:[];
  fc={type:'FeatureCollection',features:feats.filter(f=>f.geometry&&/Polygon/.test(f.geometry.type)).map((f,i)=>{const p=f.properties||{};const nm=p.name||p.nombre||p.Name||p.NOMBRE||p.lote||p.Lote||p.LOTE||p.label||('Lote '+(i+1));return{type:'Feature',properties:{name:String(nm).trim()},geometry:f.geometry}})}}
 if(!fc.features.length)throw new Error('El archivo '+name+' no trae polígonos.');return fc}

/* ================= mapa vectorial (funciona sin internet) ================= */
function MapView(el){const NS='http://www.w3.org/2000/svg';const svg=document.createElementNS(NS,'svg');el.innerHTML='';el.appendChild(svg);
 const z=document.createElement('div');z.className='zoom';z.innerHTML='<button aria-label="Acercar">+</button><button aria-label="Alejar">−</button><button aria-label="Ver todo">⤢</button>';el.appendChild(z);
 const emp=document.createElement('div');emp.className='empty';el.appendChild(emp);
 let data={fc:null,tracks:[],me:null,fill:{},pins:[]},lat0=0,v={x:0,y:0,k:1},fitB=null;
 const P=(lng,lat)=>[lng*Math.cos(lat0*Math.PI/180)*111320,-lat*110540];
 const bounds=()=>{let a=[Infinity,Infinity,-Infinity,-Infinity];const add=(lng,lat)=>{const [x,y]=P(lng,lat);a=[Math.min(a[0],x),Math.min(a[1],y),Math.max(a[2],x),Math.max(a[3],y)]};
  if(data.fc)data.fc.features.forEach(f=>ringsOf(f.geometry).forEach(p=>p[0].forEach(c=>add(c[0],c[1]))));data.tracks.forEach(t=>t.pts.forEach(p=>add(p[1],p[0])));if(!isFinite(a[0])&&data.me)add(data.me.lng,data.me.lat);return isFinite(a[0])?a:null};
 const fit=()=>{const W=el.clientWidth,H=el.clientHeight,b=fitB=bounds();if(!b||!W)return;const w=Math.max(b[2]-b[0],60),h=Math.max(b[3]-b[1],60);v.k=Math.min(W/w,H/h)*.9;v.x=(b[0]+b[2])/2;v.y=(b[1]+b[3])/2;draw()};
 const S=(lng,lat)=>{const [x,y]=P(lng,lat);return[(x-v.x)*v.k+el.clientWidth/2,(y-v.y)*v.k+el.clientHeight/2]};
 function draw(){const W=el.clientWidth,H=el.clientHeight;if(!W)return;let g='';
  emp.textContent=data.fc||data.tracks.length?'':'Aún no hay mapa de lotes para esta finca. Cárguelo en Fincas › Mapa de lotes (GeoJSON o KML). El recorrido GPS se dibuja igual.';emp.style.display=emp.textContent?'grid':'none';
  if(data.fc){for(const f of data.fc.features){const nm=f.properties.name;let cx=0,cy=0,n=0,x0=Infinity,x1=-Infinity;let d='';for(const poly of ringsOf(f.geometry))for(const ring of poly){d+='M'+ring.map(c=>{const p=S(c[0],c[1]);cx+=p[0];cy+=p[1];n++;x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);return p[0].toFixed(1)+','+p[1].toFixed(1)}).join('L')+'Z'}
   const fill=data.fill[nm]||'light-dark(#cfe0cc,#1d3326)';g+=`<path class="lot" d="${d}" fill="${fill}" fill-rule="evenodd" fill-opacity=".75"><title>${esc(nm)}</title></path>`;
   if(n&&x1-x0>22)g+=`<text x="${(cx/n).toFixed(1)}" y="${(cy/n).toFixed(1)}" text-anchor="middle">${esc(f.properties.sioma_label||nm.replace(/^.*?\b(L\d+V?)$/,'$1'))}</text>`}}
  data.tracks.forEach(t=>{if(!t.pts.length)return;const pts=t.pts.map(p=>S(p[1],p[0]));g+=`<polyline points="${pts.map(p=>p[0].toFixed(1)+','+p[1].toFixed(1)).join(' ')}" fill="none" stroke="${t.color||'#2563eb'}" stroke-width="${t.sel?4:2.5}" stroke-linejoin="round" stroke-linecap="round" opacity="${t.sel===false?.35:1}"/>`;
   const a=pts[0],b=pts[pts.length-1];g+=`<circle cx="${a[0]}" cy="${a[1]}" r="8" fill="#16a34a" stroke="#fff" stroke-width="2.5"><title>Inicio</title></circle>`;if(t.done!==false)g+=`<circle cx="${b[0]}" cy="${b[1]}" r="8" fill="#dc2626" stroke="#fff" stroke-width="2.5"><title>Fin</title></circle>`});
  data.pins.forEach(p=>{const q=S(p.lng,p.lat);g+=`<rect x="${q[0]-6}" y="${q[1]-6}" width="12" height="12" rx="3" fill="#f2c12e" stroke="#1f2937" stroke-width="1.5"><title>Foto</title></rect>`});
  if(data.me){const q=S(data.me.lng,data.me.lat);g+=`<circle cx="${q[0]}" cy="${q[1]}" r="${Math.max(9,data.me.acc*v.k)}" fill="#2563eb" opacity=".15"/><circle cx="${q[0]}" cy="${q[1]}" r="7" fill="#2563eb" stroke="#fff" stroke-width="3"/>`}
  svg.innerHTML=g}
 const zoomAt=(f,px,py)=>{const W=el.clientWidth,H=el.clientHeight;const wx=(px-W/2)/v.k+v.x,wy=(py-H/2)/v.k+v.y;v.k*=f;v.x=wx-(px-W/2)/v.k;v.y=wy-(py-H/2)/v.k;draw()};
 const [zi,zo,zf]=z.querySelectorAll('button');zi.onclick=()=>zoomAt(1.5,el.clientWidth/2,el.clientHeight/2);zo.onclick=()=>zoomAt(1/1.5,el.clientWidth/2,el.clientHeight/2);zf.onclick=fit;
 el.addEventListener('wheel',e=>{e.preventDefault();const r=el.getBoundingClientRect();zoomAt(e.deltaY<0?1.2:1/1.2,e.clientX-r.left,e.clientY-r.top)},{passive:false});
 const ptr=new Map();let last=null;
 svg.addEventListener('pointerdown',e=>{svg.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);last=null});
 svg.addEventListener('pointermove',e=>{if(!ptr.has(e.pointerId))return;const prev=ptr.get(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);
  if(ptr.size===1){v.x-=(e.clientX-prev[0])/v.k;v.y-=(e.clientY-prev[1])/v.k;draw()}
  else if(ptr.size===2){const [a,b]=[...ptr.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(last){const r=el.getBoundingClientRect();zoomAt(d/last,(a[0]+b[0])/2-r.left,(a[1]+b[1])/2-r.top)}last=d}});
 const up=e=>{ptr.delete(e.pointerId);last=null};svg.addEventListener('pointerup',up);svg.addEventListener('pointercancel',up);
 const ro=new ResizeObserver(()=>{if(!fitB)fit();else draw()});ro.observe(el);
 return{set(d,refit){Object.assign(data,d);const b=bounds();if(b){const c=data.fc?data.fc.features[0]:null;const r=c?ringsOf(c.geometry)[0]:null;lat0=r?r[0][0][1]:data.tracks[0]&&data.tracks[0].pts[0]?data.tracks[0].pts[0][0]:data.me?data.me.lat:0}if(refit||!fitB)fit();else draw()},center(f){const [x,y]=P(f.lng,f.lat);v.x=x;v.y=y;if(v.k<0.5)v.k=1.5;draw()},fit,draw}}

/* ================= arranque de datos ================= */
async function load(){const c=await DB.get('kv','cfg');if(c)cfg=Object.assign(cfg,c);if(!cfg.bands||!cfg.bands.length)cfg.bands=deep(BANDS0);if(!cfg.users)cfg.users=[];
 cfg.ops=(cfg.ops||[]).map(o=>o.id?o:{id:uid(),cod:o.cod||'',nom:o.nom||'',ape:'',ced:'',fincas:o.finca?[o.finca]:[],act:true});evals=await DB.all('evals');draft=await DB.get('kv','draft')||null;await loadMaps()}
/* Mapas de lotes traídos de Sioma (lotes/fincas.json). Se cargan una vez por versión y quedan guardados para usarse sin internet. */
async function loadMaps(){try{const r=await fetch('lotes/fincas.json');if(!r.ok)return;const j=await r.json();if(cfg.geoVer===j.version)return;
 const nat=(a,b)=>a.localeCompare(b,'es',{numeric:true});
 for(const [f,fc] of Object.entries(j.fincas)){cfg.geo[f]=fc;const names=fc.features.map(x=>x.properties.name);cfg.fincas[f]=[...new Set(names.concat(cfg.fincas[f]||[]))].sort(nat)}
 cfg.geoVer=j.version;await saveCfg()}catch(e){}}
const saveCfg=()=>DB.put('kv',cfg,'cfg');
const fillSel=(el,arr,all)=>{const v=el.value;el.innerHTML=(all?`<option value="">${esc(all)}</option>`:'')+arr.map(x=>`<option value="${esc(x[0])}">${esc(x[1])}</option>`).join('');if([...el.options].some(o=>o.value===v))el.value=v};
const myFincas=()=>{const all=Object.keys(cfg.fincas);return me&&!me.super&&me.fincas&&me.fincas.length?all.filter(f=>me.fincas.includes(f)):all};
function fillAll(){const fl=Object.keys(cfg.fincas).map(f=>[f,f]);const mf=myFincas().map(f=>[f,f]);fillSel($('#fFinca'),mf);fillSel($('#mFinca'),mf);fillSel($('#dFinca'),fl);fillSel($('#tFinca'),mf,'Todas las fincas');fillSel($('#hFinca'),mf,'Todas');fillSel($('#oFinca'),fl,'Todas');
 const tl=cfg.tpls.map(t=>[t.id,t.nombre]);fillSel($('#fTpl'),tl);fillSel($('#hTpl'),tl,'Todas');fillSel($('#dupFrom'),tl,'Labor en blanco');
 if(me)$('#fEvr').value=me.nombre;fillLotes()}
function fillLotes(){const F=$('#fFinca').value;fillSel($('#fLote'),(cfg.fincas[F]||[]).map(l=>[l,l]));
 const ops=cfg.ops.filter(o=>o.act!==false&&(!o.fincas||!o.fincas.length||o.fincas.includes(F)));$('#opList').innerHTML=ops.map(o=>`<option value="${esc(opLabel(o))}">`).join('')}

/* ================= evaluación en curso ================= */
const tplOf=id=>cfg.tpls.find(t=>t.id===id);
let miniMap=null,thumbUrls=[];
const saveDraft=()=>draft?DB.put('kv',draft,'draft'):DB.del('kv','draft');
let dTimer;const saveDraftSoon=()=>{clearTimeout(dTimer);dTimer=setTimeout(saveDraft,400)};
$('#fFinca').onchange=()=>{fillLotes();localStorage.setItem('evl_finca',$('#fFinca').value)};
$('#fLote').onchange=()=>{$('#fLote').dataset.auto='no'};
$('#bStart').onclick=async()=>{if(!can('evaluar')){toast('Su usuario no tiene permiso para evaluar');return}const op=$('#fOp').value.trim(),evr=me.nombre;if(!op){toast('Escriba o elija el operario');return}
 if(!cfg.ops.some(o=>opLabel(o)===op)&&can('operarios')){const ok=$('#bStart').dataset.sure;if(!ok){$('#bStart').dataset.sure=1;toast('Ese operario no está en la lista. Pulse otra vez para continuar igual.');return}}delete $('#bStart').dataset.sure;
 const t=tplOf($('#fTpl').value);const f=gps.fix&&Date.now()-gps.fix.t<60000?gps.fix:null;
 draft={id:uid(),fecha:$('#fFecha').value||today(),finca:$('#fFinca').value,lote:$('#fLote').value,tpl:t.id,labor:t.nombre,op,evr,evrId:me.id,ans:{},obs:'',acc:'',fotos:[],t0:Date.now(),track:f?[[f.lat,f.lng,f.t,Math.round(f.acc)]]:[]};
 await saveDraft();showRun();keepAwake(true);if(!f)toast('Iniciada. El punto de inicio se marca con la primera señal GPS.')};
gps.subs.add(f=>{if(!draft||f.acc>60)return;const tr=draft.track,l=tr[tr.length-1];if(!l||hav(l,[f.lat,f.lng])>=4||f.t-l[2]>20000){tr.push([f.lat,f.lng,f.t,Math.round(f.acc)]);saveDraftSoon();runTrk()}});
function runTrk(){if(!draft)return;$('#rTrk').textContent=`Recorrido: ${fmtM(trackLen(draft.track))} · ${draft.track.length} puntos · ${fmtDur(Date.now()-draft.t0)}`;
 if(miniMap)miniMap.set({fc:cfg.geo[draft.finca]||null,tracks:[{pts:draft.track,done:false,sel:true}],me:gps.fix})}
setInterval(runTrk,30000);
async function showRun(){$('#evStart').classList.add('hide');$('#evRun').classList.remove('hide');const t=tplOf(draft.tpl)||{nombre:draft.labor,crits:[]};
 $('#rTitle').textContent=t.nombre+' · '+draft.lote;$('#rSub').textContent=`${draft.finca} · Operario ${draft.op} · Evalúa ${draft.evr} · inicio ${hhmm(draft.t0)}`;
 $('#fObs').value=draft.obs;$('#fAcc').value=draft.acc;renderCrits();await renderThumbs();if(!miniMap)miniMap=MapView($('#miniMap'));miniMap.set({fc:cfg.geo[draft.finca]||null,tracks:[{pts:draft.track,done:false}],me:gps.fix},true);runTrk()}
function renderCrits(){const t=tplOf(draft.tpl);if(!t)return;
 $('#crits').innerHTML=`<div class="card" style="border-left:8px solid ${esc(t.hex)}"><h3>Criterios</h3>`+t.crits.map(c=>{const v=draft.ans[c.id];let ctl='';const sc=critScore(c,v);
  if(c.t==='pct')ctl=`<div class="pct"><input type="range" min="0" max="100" step="1" data-c="${c.id}" value="${v==null||v===''?0:esc(v)}" aria-label="${esc(c.n)}"><input type="number" min="0" max="100" inputmode="numeric" data-c="${c.id}" value="${v==null?'':esc(v)}" placeholder="%" aria-label="Porcentaje ${esc(c.n)}"></div><div class="quick">${[0,50,75,80,90,100].map(q=>`<button type="button" data-q="${q}" data-c="${c.id}">${q}%</button>`).join('')}</div>`;
  else if(c.t==='si'||c.t==='no')ctl=`<div class="seg">${['Sí','No'].map(o=>`<button type="button" data-c="${c.id}" data-v="${o}" class="${v===o?'sel'+(critScore(c,o)===0?' bad':''):''}">${o}</button>`).join('')}</div>`;
  else if(c.t==='opc')ctl=`<div class="seg">${(c.op||[]).map(o=>`<button type="button" data-c="${c.id}" data-v="${esc(o)}" class="${v===o?'sel'+(critScore(c,o)<minPass()?' bad':''):''}">${esc(o)}</button>`).join('')}</div>`;
  else if(c.t==='num')ctl=`<input type="number" step="any" inputmode="decimal" data-c="${c.id}" value="${v==null?'':esc(v)}" aria-label="${esc(c.n)}">`;
  else ctl=`<input data-c="${c.id}" value="${v==null?'':esc(v)}" aria-label="${esc(c.n)}">`;
  const rango=c.t==='num'&&(c.min!=null||c.max!=null)?` · aceptable ${c.min??'…'} a ${c.max??'…'}`:'';
  return `<div class="crit"><div class="ch"><div><div class="cn">${esc(c.n)}${c.cr?'<span class="tag">Crítico</span>':''}</div><div class="cm">${c.p?'Peso '+c.p:'Sin peso'}${c.ob?'':' · opcional'}${rango}</div></div><span data-chip="${c.id}">${c.t==='txt'||(c.t==='num'&&sc==null)?'':chipHtml(bandOf(sc))}</span></div>${ctl}</div>`}).join('')+'</div>';score()}
function setAns(id,v){draft.ans[id]=v;saveDraftSoon();const t=tplOf(draft.tpl),c=t.crits.find(x=>x.id===id);const ch=document.querySelector(`[data-chip="${id}"]`);if(ch&&c)ch.innerHTML=chipHtml(bandOf(critScore(c,v)));score()}
$('#crits').addEventListener('input',e=>{const i=e.target.closest('input[data-c]');if(!i)return;let v=i.value;if(i.type==='range'||(i.type==='number'&&i.closest('.pct'))){if(v!=='')v=String(Math.max(0,Math.min(100,Math.round(Number(v)))));i.closest('.pct').querySelectorAll('input').forEach(o=>{if(o!==i)o.value=v===''?(o.type==='range'?0:''):v})}setAns(i.dataset.c,v)});
$('#crits').addEventListener('click',e=>{const b=e.target.closest('button[data-c]');if(!b)return;if(b.dataset.q!==undefined){const w=b.closest('.crit');w.querySelectorAll('.pct input').forEach(o=>o.value=b.dataset.q);setAns(b.dataset.c,b.dataset.q);return}
 draft.ans[b.dataset.c]=draft.ans[b.dataset.c]===b.dataset.v?undefined:b.dataset.v;saveDraftSoon();renderCrits()});
$('#fObs').oninput=()=>{draft.obs=$('#fObs').value;saveDraftSoon()};$('#fAcc').oninput=()=>{draft.acc=$('#fAcc').value;saveDraftSoon()};
function score(){const t=tplOf(draft.tpl);const g=grade(t,draft.ans);const n=g.nota;
 $('#nota').textContent=n==null?'–':Math.round(n);$('#arc').setAttribute('stroke-dasharray',(g.raw==null?0:g.raw*2.64)+' 264');
 const colr={c1:'var(--b1)',c2:'var(--b2)',c3:'var(--b3)',c4:'var(--b4)'};$('#arc').style.stroke=g.band?colr[g.band.k]:'var(--b5)';
 $('#chip').outerHTML=(g.band?`<div id="chip" class="chip ${g.band.k}">`:'<div id="chip" class="chip none">')+(g.band?esc(g.band.ic+' '+g.band.n):'– Sin calificar')+'</div>';
 $('#scoreInfo').innerHTML=(g.band&&g.band.zero&&g.raw?`Promedio real ${g.raw}% → queda en 0 por ${g.crit.length?'falla crítica':'estar bajo '+minPass()+'%'}.<br><br>`:'')+(g.fails.length?'<b>Bajo el mínimo:</b><br>'+g.fails.map(esc).join('<br>'):'Sin criterios bajo el mínimo.')+(g.missing.length?`<br><br>Faltan ${g.missing.length} respuestas obligatorias.`:'')}
$('#bEnd').onclick=async()=>{const t=tplOf(draft.tpl),g=grade(t,draft.ans);if(g.missing.length){toast('Faltan '+g.missing.length+' respuestas obligatorias');return}
 const f=gps.fix&&Date.now()-gps.fix.t<60000?gps.fix:null;if(f){const l=draft.track[draft.track.length-1];if(!l||l[2]!==f.t)draft.track.push([f.lat,f.lng,f.t,Math.round(f.acc)])}
 const e=Object.assign({},draft,{t1:Date.now(),sem:isoWeek(draft.fecha),hora:hhmm(draft.t0),meta:minPass(),crits:t.crits.map(c=>({id:c.id,n:c.n,t:c.t,p:c.p})),nota:g.nota,raw:g.raw,band:g.band?g.band.k:null,bandN:g.band?g.band.n:'Sin calificar',fails:g.fails,crit:g.crit,dist:Math.round(trackLen(draft.track)),exp:false});
 await DB.put('evals',e);evals=evals.filter(x=>x.id!==e.id).concat(e);draft=null;await saveDraft();keepAwake(false);
 toast(`Guardada: ${Math.round(e.nota)}% · ${e.bandN}`);closeRun()};
$('#bCancel').onclick=async e=>{const b=e.currentTarget;if(!b.dataset.sure){b.dataset.sure=1;b.textContent='¿Descartar? Pulse otra vez';setTimeout(()=>{delete b.dataset.sure;b.textContent='Descartar'},4000);return}
 for(const id of draft.fotos)await DB.del('fotos',id);draft=null;await saveDraft();keepAwake(false);closeRun()};
function closeRun(){$('#evRun').classList.add('hide');$('#evStart').classList.remove('hide');$('#fOp').value='';$('#fLote').dataset.auto='';thumbUrls.forEach(URL.revokeObjectURL);thumbUrls=[];$('#bCancel').textContent='Descartar'}

/* ================= cámara ================= */
let stream=null,facing='environment';
async function openCam(){if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){$('#camFallback').click();return}
 try{stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:facing},width:{ideal:1920},height:{ideal:1080}},audio:false})}catch(e){toast('No se pudo abrir la cámara; se usa la del teléfono');$('#camFallback').click();return}
 $('#video').srcObject=stream;$('#cam').classList.remove('hide');camInfo();renderCamThumbs()}
function closeCam(){if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;$('#cam').classList.add('hide');renderThumbs()}
const camInfo=()=>{$('#camInfo').textContent=`${draft.fotos.length} fotos · ${draft.lote}`+(gps.fix?` · GPS ${Math.round(gps.fix.acc)} m`:' · sin GPS')};
async function stampAndSave(src,w,h){const k=Math.min(1,1600/Math.max(w,h));const c=document.createElement('canvas');c.width=Math.round(w*k);c.height=Math.round(h*k);const x=c.getContext('2d');x.drawImage(src,0,0,c.width,c.height);
 const f=gps.fix;const lines=[new Date().toLocaleString('es'),draft.finca+' · '+draft.lote+' · '+draft.labor,f?`${f.lat.toFixed(6)}, ${f.lng.toFixed(6)} ±${Math.round(f.acc)} m`:'Sin GPS'];const fs=Math.max(16,Math.round(c.width/48));
 x.fillStyle='rgba(0,0,0,.55)';x.fillRect(0,c.height-fs*1.35*lines.length-fs*.6,c.width,fs*1.35*lines.length+fs*.6);x.fillStyle='#fff';x.font=`600 ${fs}px system-ui,sans-serif`;lines.forEach((l,i)=>x.fillText(l,fs*.6,c.height-fs*.6-(lines.length-1-i)*fs*1.35));
 const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.72));const id=uid();await DB.put('fotos',{id,ev:draft.id,blob,t:Date.now(),lat:f?f.lat:null,lng:f?f.lng:null});draft.fotos.push(id);await saveDraft()}
$('#bCam').onclick=openCam;$('#bCamClose').onclick=closeCam;
$('#bShot').onclick=async()=>{const v=$('#video');if(!v.videoWidth)return;$('#flash').classList.add('on');setTimeout(()=>$('#flash').classList.remove('on'),60);if(navigator.vibrate)navigator.vibrate(40);await stampAndSave(v,v.videoWidth,v.videoHeight);camInfo();renderCamThumbs()};
$('#bFlip').onclick=async()=>{facing=facing==='environment'?'user':'environment';if(stream)stream.getTracks().forEach(t=>t.stop());await openCam()};
$('#camFallback').onchange=async e=>{for(const file of e.target.files){const bmp=await createImageBitmap(file);await stampAndSave(bmp,bmp.width,bmp.height)}e.target.value='';renderThumbs()};
async function renderCamThumbs(){const fs=await DB.byEv(draft.id);$('#camThumbs').innerHTML='';fs.slice(-6).forEach(f=>{const i=new Image();i.src=URL.createObjectURL(f.blob);thumbUrls.push(i.src);$('#camThumbs').appendChild(i)})}
async function renderThumbs(){if(!draft)return;const fs=(await DB.byEv(draft.id)).filter(f=>draft.fotos.includes(f.id));$('#fotoCount').textContent=fs.length+(fs.length===1?' foto':' fotos');
 $('#thumbs').innerHTML='';fs.forEach(f=>{const fig=document.createElement('figure');const i=new Image();i.src=URL.createObjectURL(f.blob);thumbUrls.push(i.src);i.alt='Foto';const b=document.createElement('button');b.textContent='×';b.setAttribute('aria-label','Borrar foto');b.onclick=async()=>{await DB.del('fotos',f.id);draft.fotos=draft.fotos.filter(x=>x!==f.id);await saveDraft();renderThumbs()};fig.append(i,b);$('#thumbs').appendChild(fig)});
 if(miniMap)miniMap.set({pins:fs.filter(f=>f.lat!=null)})}

/* ================= mapa general ================= */
let bigMap=null,mSel=null;
function mapa(){if(!bigMap)bigMap=MapView($('#bigMap'));if(!$('#mFecha').value)$('#mFecha').value=today();
 const F=$('#mFinca').value,D=$('#mFecha').value,S=isoWeek(D);const list=evals.filter(e=>e.finca===F&&e.fecha===D).sort((a,b)=>a.t0-b.t0);
 const fill={};const colr={c1:'#93b4f5',c2:'#8fd3a5',c3:'#f3d77a',c4:'#f29a9a'};evals.filter(e=>e.finca===F&&e.sem===S).sort((a,b)=>a.t0-b.t0).forEach(e=>{if(e.band)fill[e.lote]=colr[e.band]});
 const pal=['#2563eb','#9333ea','#ea580c','#0891b2','#be185d','#4d7c0f'];
 $('#mList').innerHTML=`<h3>${list.length} evaluaciones el ${esc(D)}</h3>`+(list.length?list.map((e,i)=>`<button class="mi${mSel===e.id?' sel':''}" data-id="${esc(e.id)}" style="border-left:6px solid ${pal[i%pal.length]}"><b>${esc(e.labor)} · ${esc(e.lote)}</b><span class="mini">${esc(e.evr)} · ${esc(e.hora)}–${e.t1?hhmm(e.t1):''} · ${fmtM(e.dist||0)}</span><br>${chipHtml(cfg.bands.find(b=>b.k===e.band))} <b style="display:inline">${Math.round(e.nota)}%</b></button>`).join(''):'<p class="mini">No hay evaluaciones en esta fecha. Cambie la fecha o la finca.</p>');
 bigMap.set({fc:cfg.geo[F]||null,fill,tracks:list.map((e,i)=>({pts:e.track||[],color:pal[i%pal.length],sel:mSel?mSel===e.id:undefined})),me:gps.fix,pins:[]},true)}
$('#mList').onclick=e=>{const b=e.target.closest('.mi');if(!b)return;mSel=mSel===b.dataset.id?null:b.dataset.id;mapa()};
['#mFinca','#mFecha'].forEach(s=>$(s).addEventListener('change',()=>{mSel=null;mapa()}));
$('#bLoc').onclick=()=>{if(!gps.fix){toast('Sin señal GPS todavía');return}bigMap.set({me:gps.fix});bigMap.center(gps.fix)};
gps.subs.add(f=>{if(bigMap&&location.hash==='#mapa')bigMap.set({me:f})});

/* ================= historial ================= */
const bandName=k=>(cfg.bands.find(b=>b.k===k)||{n:'Sin calificar'}).n;
const histRows=()=>{const F=$('#hFinca').value,T=$('#hTpl').value,D=$('#hDesde').value,Q=$('#hBus').value.toLowerCase();return evals.filter(e=>(!F||e.finca===F)&&(!T||e.tpl===T)&&(!D||e.fecha>=D)&&(!Q||[e.op,e.lote,e.evr].join(' ').toLowerCase().includes(Q))).sort((a,b)=>b.t0-a.t0)};
function historial(){const r=histRows();$('#hCount').textContent=r.length+' evaluaciones';
 $('#tHist').innerHTML='<thead><tr><th>Fecha</th><th>Finca</th><th>Lote</th><th>Labor</th><th>Operario</th><th>Evaluador</th><th class="num">Nota</th><th>Calificación</th><th class="num">Recorrido</th><th class="num">Fotos</th></tr></thead><tbody>'+(r.length?r.map(e=>`<tr data-id="${esc(e.id)}"><td class="num">${esc(e.fecha)} ${esc(e.hora)}</td><td>${esc(e.finca)}</td><td>${esc(e.lote)}</td><td>${esc(e.labor)}</td><td>${esc(e.op)}</td><td>${esc(e.evr)}</td><td class="num"><b>${Math.round(e.nota)}</b></td><td>${chipHtml(cfg.bands.find(b=>b.k===e.band))}</td><td class="num">${fmtM(e.dist||0)}</td><td class="num">${(e.fotos||[]).length}</td></tr>`).join(''):'<tr><td colspan="10">Aún no hay evaluaciones guardadas en este equipo.</td></tr>')+'</tbody>'}
['#hFinca','#hTpl','#hDesde','#hBus'].forEach(s=>$(s).addEventListener('input',historial));
let dlgUrls=[];
$('#tHist').onclick=async e=>{const tr=e.target.closest('tr[data-id]');if(!tr)return;const ev=evals.find(x=>x.id===tr.dataset.id);if(!ev)return;
 $('#dlgBody').innerHTML=`<h3>${esc(ev.labor)} · ${esc(ev.lote)}</h3><p class="mini">${esc(ev.fecha)} ${esc(ev.hora)}${ev.t1?'–'+hhmm(ev.t1):''} · ${esc(ev.finca)} · Operario ${esc(ev.op)} · Evaluó ${esc(ev.evr)} · ${fmtM(ev.dist||0)} recorridos</p><p style="font-size:28px;font-weight:800;margin:6px 0">${Math.round(ev.nota)}% ${chipHtml(cfg.bands.find(b=>b.k===ev.band))}</p>${ev.raw!=null&&ev.raw!==ev.nota?`<p class="mini">Promedio real ${ev.raw}%</p>`:''}<div class="scroll"><table>${(ev.crits||[]).map(c=>`<tr><td>${esc(c.n)}</td><td class="num">${esc(ev.ans[c.id]??'—')}${c.t==='pct'&&ev.ans[c.id]!=null&&ev.ans[c.id]!==''?'%':''}</td></tr>`).join('')}</table></div>${ev.obs?'<p><b>Observaciones:</b> '+esc(ev.obs)+'</p>':''}${ev.acc?'<p><b>Acción correctiva:</b> '+esc(ev.acc)+'</p>':''}<div class="mapbox" id="dlgMap"></div><div class="thumbs" id="dlgFotos"></div>`;
 $('#dlg').showModal();const fs=await DB.byEv(ev.id);MapView($('#dlgMap')).set({fc:cfg.geo[ev.finca]||null,tracks:[{pts:ev.track||[]}],pins:fs.filter(f=>f.lat!=null)},true);
 fs.forEach(f=>{const a=document.createElement('a');a.href=URL.createObjectURL(f.blob);a.target='_blank';dlgUrls.push(a.href);const i=new Image();i.src=a.href;i.alt='Foto';a.appendChild(i);$('#dlgFotos').appendChild(a)})};
$('#dlgClose').onclick=()=>{$('#dlg').close();dlgUrls.forEach(URL.revokeObjectURL);dlgUrls=[]};
const csv=()=>{const r=histRows();const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';const h=['Fecha','Semana','Hora inicio','Hora fin','Finca','Lote','Labor','Operario','Evaluador','Nota','Promedio real','Calificacion','Bajo minimo','Observaciones','Accion correctiva','Recorrido m','Fotos','Lat inicio','Lng inicio','Lat fin','Lng fin'];
 return '﻿'+[h.join(';')].concat(r.map(e=>{const a=(e.track||[])[0]||[],b=(e.track||[]).slice(-1)[0]||[];return[e.fecha,e.sem,e.hora,e.t1?hhmm(e.t1):'',e.finca,e.lote,e.labor,e.op,e.evr,String(e.nota).replace('.',','),String(e.raw??'').replace('.',','),e.bandN,(e.fails||[]).join(' | '),e.obs,e.acc,e.dist,(e.fotos||[]).length,a[0],a[1],b[0],b[1]].map(q).join(';')})).join('\r\n')};
$('#bCsv').onclick=()=>download('evaluaciones-'+today()+'.csv',csv(),'text/csv;charset=utf-8');

/* ================= tablero ================= */
function sample(){const out=[];const fs=Object.keys(cfg.fincas).slice(0,4);let s=11;const r=()=>(s=s*16807%2147483647)/2147483647;const d0=new Date();
 for(let w=7;w>=0;w--)for(let k=0;k<16;k++){const d=new Date(d0);d.setDate(d0.getDate()-w*7-Math.floor(r()*5));const fecha=dstr(d);const t=cfg.tpls[Math.floor(r()*cfg.tpls.length)];const f=fs[Math.floor(r()*fs.length)];const a={};
  for(const c of t.crits){const base=70+r()*30+w*-.6;if(c.t==='pct')a[c.id]=String(Math.round(Math.min(100,base+(r()<.15?-25:0))));else if(c.t==='si')a[c.id]=r()<.9?'Sí':'No';else if(c.t==='opc')a[c.id]=c.op[r()<.8?0:1];else if(c.t==='num'&&c.min!=null)a[c.id]=String(r()<.85?c.min:c.min-1)}
  const g=grade(t,a);out.push({id:'m'+out.length,fecha,sem:isoWeek(fecha),t0:+d,finca:f,lote:cfg.fincas[f][Math.floor(r()*Math.min(8,cfg.fincas[f].length))],tpl:t.id,labor:t.nombre,op:'Operario '+pad(1+Math.floor(r()*12)),evr:'Supervisor '+(1+Math.floor(r()*3)),ans:a,crits:t.crits,nota:g.nota,raw:g.raw,band:g.band.k,fails:g.fails,dist:Math.round(300+r()*1500),t1:+d+(20+r()*40)*60000})}
 return out}
const bcol=k=>({c1:'var(--b1)',c2:'var(--b2)',c3:'var(--b3)',c4:'var(--b4)'}[k]||'var(--b5)');
function tablero(){const real=evals.length>0;const all=real?evals:sample();$('#sampleNote').classList.toggle('hide',real);
 const F=$('#tFinca').value;const data=all.filter(e=>!F||e.finca===F);const sems=[...new Set(all.map(e=>e.sem))].sort();
 const sv=$('#tSem').value;fillSel($('#tSem'),sems.slice().reverse().map(s=>[s,'Semana '+wkn(s)+' · '+s.slice(0,4)]));if(!sems.includes(sv))$('#tSem').value=sems[sems.length-1]||'';
 const S=$('#tSem').value,iS=sems.indexOf(S);const wk=data.filter(e=>e.sem===S);const n=avg(wk.map(e=>e.nota));
 $('#tTitle').textContent=n==null?'Sin evaluaciones esta semana':`Nota promedio ${n.toFixed(1)}% · semana ${wkn(S)}`;$('#tSub').textContent=(F||'Todas las fincas')+' · '+wk.length+' evaluaciones';
 $('#bandKpis').innerHTML=cfg.bands.map(b=>{const c=wk.filter(e=>e.band===b.k).length;return`<div class="kpi chip ${b.k}" style="display:block;white-space:normal"><span>${esc(b.ic)} ${esc(b.n)} ${b.zero?'&lt;'+minPass():b.min+'+'}</span><b>${c}</b><span>${wk.length?Math.round(c/wk.length*100):0}% de la semana</span></div>`}).join('');
 const bl=cfg.tpls.map(t=>{const x=wk.filter(e=>e.tpl===t.id);return[t.nombre,avg(x.map(e=>e.nota)),x.length]}).filter(x=>x[2]).sort((a,b)=>a[1]-b[1]);
 $('#barsLab').innerHTML=bl.length?bl.map(b=>`<div class="r"><span>${esc(b[0])} <span class="mini">(${b[2]})</span></span><div class="t"><span style="width:${b[1]}%;background:${bcol(bandOf(b[1]).k)}"></span></div><span class="v">${Math.round(b[1])}</span></div>`).join(''):'<p class="mini">Sin datos.</p>';
 const cm={};wk.forEach(e=>(e.crits||[]).forEach(c=>{if(c.t!=='pct')return;const v=Number(e.ans[c.id]);if(e.ans[c.id]===''||e.ans[c.id]==null||isNaN(v))return;const k=e.labor+' · '+c.n;(cm[k]=cm[k]||[]).push(v)}));
 const cl=Object.entries(cm).map(([k,a])=>[k,avg(a),a.length]).sort((a,b)=>a[1]-b[1]).slice(0,7);
 $('#barsCrit').innerHTML=cl.length?cl.map(c=>`<div class="r"><span>${esc(c[0])}</span><div class="t"><span style="width:${c[1]}%;background:${bcol(bandOf(c[1]).k)}"></span></div><span class="v">${Math.round(c[1])}</span></div>`).join(''):'<p class="mini">Sin criterios en porcentaje esta semana.</p>';
 const win=data.filter(e=>{const i=sems.indexOf(e.sem);return i>iS-4&&i<=iS});const by=(key)=>{const m={};win.forEach(e=>(m[e[key]]=m[e[key]]||[]).push(e));return Object.entries(m)};
 $('#tOps').innerHTML='<thead><tr><th>Operario</th><th class="num">Nota</th><th class="num">Evals</th><th class="num">En cero</th></tr></thead><tbody>'+by('op').map(([o,a])=>[o,avg(a.map(e=>e.nota)),a.length,a.filter(e=>e.band==='c4').length]).sort((a,b)=>a[1]-b[1]).slice(0,8).map(o=>`<tr><td>${esc(o[0])}</td><td class="num"><b style="color:${bcol(bandOf(o[1]).k)}">${o[1].toFixed(1)}</b></td><td class="num">${o[2]}</td><td class="num">${o[3]}</td></tr>`).join('')+'</tbody>';
 $('#tEvr').innerHTML='<thead><tr><th>Evaluador</th><th class="num">Evals</th><th class="num">Recorrido prom.</th><th class="num">Duración prom.</th></tr></thead><tbody>'+by('evr').map(([o,a])=>`<tr><td>${esc(o)}</td><td class="num">${a.length}</td><td class="num">${fmtM(avg(a.map(e=>e.dist||0)))}</td><td class="num">${fmtDur(avg(a.filter(e=>e.t1).map(e=>e.t1-e.t0))||0)}</td></tr>`).join('')+'</tbody>';
 const s6=sems.slice(Math.max(0,iS-5),iS+1);const lotes=[...new Set(data.filter(e=>s6.includes(e.sem)).map(e=>e.lote))].sort((a,b)=>a.localeCompare(b,'es',{numeric:true}));
 $('#tHeat').innerHTML='<tr><th>Lote</th>'+s6.map(s=>`<th class="num">S${wkn(s)}</th>`).join('')+'</tr>'+lotes.map(l=>'<tr><th>'+esc(l)+'</th>'+s6.map(s=>{const v=avg(data.filter(e=>e.lote===l&&e.sem===s).map(e=>e.nota));return`<td style="background:${v==null?'transparent':'color-mix(in srgb,'+bcol(bandOf(v).k)+' 24%,transparent)'}">${v==null?'':Math.round(v)}</td>`}).join('')+'</tr>').join('')}
['#tFinca','#tSem'].forEach(s=>$(s).addEventListener('change',tablero));

/* ================= plantillas ================= */
const TIPOS=[['pct','Porcentaje 0 a 100'],['si','Sí / No (bien = Sí)'],['no','Sí / No (bien = No)'],['opc','Opciones'],['num','Número con rango'],['txt','Texto']];
function plantillas(){
 $('#bandsEd').innerHTML=cfg.bands.map((b,i)=>`<div class="chip ${b.k}" style="display:block;white-space:normal;padding:10px;border-radius:12px"><input data-b="${i}" data-f="n" value="${esc(b.n)}" aria-label="Nombre del rango">${b.zero?`<div style="margin-top:6px">Menor a ${minPass()} = 0</div>`:`<label style="margin-top:6px">Desde %<input type="number" data-b="${i}" data-f="min" value="${b.min}"></label>`}</div>`).join('');
 $('#zeroCrit').checked=!!cfg.zeroCrit;
 $('#tpls').innerHTML=cfg.tpls.map((t,ti)=>`<div class="tpl" style="--c:${esc(t.hex)}" data-t="${ti}"><div class="row"><input data-k="nombre" value="${esc(t.nombre)}" style="flex:2;font-weight:700" aria-label="Nombre de la plantilla"><label class="row" style="font-weight:400">Color<input type="color" data-k="hex" value="${esc(t.hex)}" style="width:52px;padding:2px"></label><button class="btn sm" data-a="del">Eliminar plantilla</button></div>
  <div class="inp mini"><span>Criterio</span><span>Tipo</span><span>Peso</span><span>Mín / opciones</span><span>Máx</span><span>Oblig.</span><span>Crítico</span><span></span></div>
  ${t.crits.map((c,ci)=>`<div class="inp" data-c="${ci}"><input data-f="n" value="${esc(c.n)}" aria-label="Criterio"><select data-f="t" aria-label="Tipo">${TIPOS.map(o=>`<option value="${o[0]}"${o[0]===c.t?' selected':''}>${o[1]}</option>`).join('')}</select><input type="number" data-f="p" value="${esc(c.p)}" aria-label="Peso">${c.t==='opc'?`<input data-f="op" value="${esc((c.op||[]).join(', '))}" title="Separe con comas; la primera es la mejor" style="grid-column:span 2" aria-label="Opciones">`:`<input type="number" step="any" data-f="min" value="${esc(c.min??'')}" ${c.t==='num'?'':'disabled'} aria-label="Mínimo"><input type="number" step="any" data-f="max" value="${esc(c.max??'')}" ${c.t==='num'?'':'disabled'} aria-label="Máximo">`}<input type="checkbox" data-f="ob" ${c.ob?'checked':''} aria-label="Obligatorio"><input type="checkbox" data-f="cr" ${c.cr?'checked':''} aria-label="Crítico"><button class="btn sm" data-a="rm" aria-label="Quitar criterio">×</button></div>`).join('')}
  <div class="row" style="margin-top:8px"><button class="btn sm" data-a="add">Agregar criterio</button><span class="mini">Peso total ${t.crits.reduce((a,c)=>a+Number(c.p||0),0)}</span></div></div>`).join('')}
$('#bandsEd').addEventListener('change',e=>{const i=e.target.dataset.b;if(i==null)return;const b=cfg.bands[i];if(e.target.dataset.f==='min')b.min=Number(e.target.value)||0;else b.n=e.target.value;cfg.bands.sort((a,c)=>c.min-a.min);plantillas()});
$('#zeroCrit').onchange=e=>{cfg.zeroCrit=e.target.checked};
$('#tpls').addEventListener('change',e=>{const box=e.target.closest('[data-t]');if(!box)return;const t=cfg.tpls[box.dataset.t];const k=e.target.dataset.k;if(k){t[k]=e.target.value;if(k==='hex')box.style.setProperty('--c',e.target.value);return}
 const r=e.target.closest('[data-c]');if(!r)return;const c=t.crits[r.dataset.c];const f=e.target.dataset.f;const v=e.target.type==='checkbox'?e.target.checked:e.target.value;
 if(f==='p')c.p=Number(v)||0;else if(f==='min'||f==='max')c[f]=v===''?null:Number(v);else if(f==='op')c.op=v.split(',').map(s=>s.trim()).filter(Boolean);else c[f]=v;if(f==='t'){if(v==='opc'&&!c.op)c.op=['Bien','Regular','Mal'];plantillas()}});
$('#tpls').addEventListener('click',e=>{const b=e.target.closest('button[data-a]');if(!b)return;const box=b.closest('[data-t]');const t=cfg.tpls[box.dataset.t];const a=b.dataset.a;
 if(a==='add')t.crits.push({id:'c'+uid(),n:'Nuevo criterio',t:'pct',p:10,ob:true,cr:false});if(a==='rm')t.crits.splice(b.closest('[data-c]').dataset.c,1);
 if(a==='del'){if(!b.dataset.sure){b.dataset.sure=1;b.textContent='¿Seguro? Pulse otra vez';return}cfg.tpls.splice(box.dataset.t,1)}plantillas()});
$('#bNewTpl').onclick=()=>{const src=tplOf($('#dupFrom').value);const crits=src?src.crits.map(c=>Object.assign(deep(c),{id:'c'+uid()})):[{id:'c'+uid(),n:'Primer criterio',t:'pct',p:50,ob:true,cr:false},{id:'c'+uid(),n:'Segundo criterio',t:'pct',p:50,ob:true,cr:false}];
 cfg.tpls.push({id:'t-'+uid(),nombre:src?src.nombre+' (copia)':'Nueva labor',hex:src?src.hex:'#1d5c3a',crits});plantillas();const last=$('#tpls').lastElementChild;if(last){last.scrollIntoView({block:'center'});const i=last.querySelector('[data-k=nombre]');i.focus();i.select()}toast('Escriba el nombre de la labor y pulse Guardar')};
$('#bSaveTpl').onclick=async()=>{await saveCfg();fillAll();toast('Plantillas y rangos guardados')};
$('#bResetTpl').onclick=e=>{const b=e.currentTarget;if(!b.dataset.sure){b.dataset.sure=1;b.textContent='Pulse otra vez para restaurar';return}cfg.tpls=deep(TPL0);cfg.bands=deep(BANDS0);plantillas();toast('Restauradas; pulse Guardar para confirmar')};

/* ================= fincas ================= */
let fMap=null;
function fincas(){const F=$('#dFinca').value;$('#dLotes').value=(cfg.fincas[F]||[]).join('\n');
 const g=cfg.geo[F];$('#geoInfo').textContent=g?`${g.features.length} lotes con mapa en ${F}.`:`${F} todavía no tiene mapa de lotes.`;if(!fMap)fMap=MapView($('#fMap'));fMap.set({fc:g||null,tracks:[],fill:{}},true)}
$('#dFinca').onchange=fincas;
$('#bLotes').onclick=async()=>{cfg.fincas[$('#dFinca').value]=$('#dLotes').value.split('\n').map(s=>s.trim()).filter(Boolean);await saveCfg();fillAll();toast('Lotes guardados')};
$('#bNewF').onclick=async()=>{const n=$('#dNewF').value.trim();if(!n||cfg.fincas[n])return;cfg.fincas[n]=[];$('#dNewF').value='';await saveCfg();fillAll();$('#dFinca').value=n;fincas()};
/* ================= operarios ================= */
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const nextCod=()=>{const n=cfg.ops.map(o=>(String(o.cod).match(/^V(\d+)$/i)||[])[1]).filter(Boolean).map(Number);return 'V'+String((n.length?Math.max(...n):0)+1).padStart(4,'0')};
function operarios(){const Q=norm($('#oBus').value),F=$('#oFinca').value,E=$('#oEst').value;
 const r=cfg.ops.filter(o=>(!Q||norm([o.cod,o.nom,o.ape,o.ced].join(' ')).includes(Q))&&(!F||(o.fincas||[]).includes(F))&&(E===''||String(o.act!==false?1:0)===E)).sort((a,b)=>opName(a).localeCompare(opName(b),'es'));
 $('#oSub').textContent=`${cfg.ops.filter(o=>o.act!==false).length} activos de ${cfg.ops.length} · mostrando ${r.length}`;
 $('#tOps2').innerHTML='<thead><tr><th>Código</th><th>Nombre</th><th>Cédula</th><th>Fincas</th><th>Estado</th></tr></thead><tbody>'+(r.length?r.map(o=>`<tr data-op="${esc(o.id)}"><td class="num">${esc(o.cod)}</td><td><b>${esc(opName(o))}</b></td><td class="num">${esc(o.ced)}</td><td>${(o.fincas||[]).map(f=>`<span class="pill">${esc(f)}</span>`).join('')||'<span class="pill off">Todas</span>'}</td><td>${o.act!==false?'<span class="pill">Activo</span>':'<span class="pill off">Inactivo</span>'}</td></tr>`).join(''):'<tr><td colspan="5">No hay operarios con ese filtro.</td></tr>')+'</tbody>'}
['#oBus','#oFinca','#oEst'].forEach(s=>$(s).addEventListener('input',operarios));
function opForm(o){const nuevo=!o;o=o||{id:uid(),cod:nextCod(),nom:'',ape:'',ced:'',fincas:$('#oFinca').value?[$('#oFinca').value]:[],act:true};
 $('#oForm').innerHTML=`<h3>${nuevo?'Nuevo operario':'Editar operario'}</h3><div class="grid g2"><label>Nombres<input id="oNom" value="${esc(o.nom)}" required autocomplete="off"></label><label>Apellidos<input id="oApe" value="${esc(o.ape)}" autocomplete="off"></label><label>Código<input id="oCod" value="${esc(o.cod)}" autocomplete="off"></label><label>Cédula<input id="oCed" value="${esc(o.ced)}" inputmode="numeric" autocomplete="off"></label></div>
 <b>Fincas donde trabaja</b><span class="mini">Sin marcar = todas</span><div class="perms">${Object.keys(cfg.fincas).map(f=>`<label><input type="checkbox" data-f="${esc(f)}" ${(o.fincas||[]).includes(f)?'checked':''}>${esc(f)}</label>`).join('')}</div>
 <label class="chk"><input type="checkbox" id="oAct" ${o.act!==false?'checked':''}> Activo</label>
 <div class="row end"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn pri" id="oSave" value="ok">Guardar</button></div>`;
 $('#oForm').onsubmit=async e=>{if(e.submitter&&e.submitter.value!=='ok')return;const nom=$('#oNom').value.trim();if(!nom){e.preventDefault();toast('Escriba el nombre');return}
  const cod=$('#oCod').value.trim();if(cod&&cfg.ops.some(x=>x.id!==o.id&&String(x.cod).toLowerCase()===cod.toLowerCase())){e.preventDefault();toast('Ese código ya existe');return}
  Object.assign(o,{nom,ape:$('#oApe').value.trim(),cod,ced:$('#oCed').value.trim(),fincas:[...$('#oForm').querySelectorAll('[data-f]:checked')].map(x=>x.dataset.f),act:$('#oAct').checked});
  if(nuevo)cfg.ops.push(o);await saveCfg();fillLotes();operarios();toast(nuevo?'Operario agregado':'Operario actualizado')};
 $('#odlg').showModal();setTimeout(()=>$('#oNom').focus(),50)}
$('#bNewOp').onclick=()=>opForm();
$('#tOps2').onclick=e=>{const tr=e.target.closest('tr[data-op]');if(tr)opForm(cfg.ops.find(o=>o.id===tr.dataset.op))};
$('#bBulk').onclick=async()=>{const F=$('#oFinca').value;let n=0;for(const l of $('#oBulk').value.split('\n')){const p=l.split(/\t|;/).map(s=>s.trim());if(!p[1]&&!p[0])continue;const cod=p[0]||nextCod();if(cfg.ops.some(o=>String(o.cod).toLowerCase()===cod.toLowerCase()))continue;cfg.ops.push({id:uid(),cod,nom:p[1]||'',ape:p[2]||'',ced:p[3]||'',fincas:F?[F]:[],act:true});n++}
 $('#oBulk').value='';await saveCfg();fillLotes();operarios();toast(n+' operarios agregados')};

/* ================= usuarios ================= */
function usuarios(){$('#tUsers').innerHTML='<thead><tr><th>Nombre</th><th>Usuario</th><th>Rol y permisos</th><th>Fincas</th><th>Estado</th></tr></thead><tbody>'+cfg.users.map(u=>`<tr data-u="${esc(u.id)}"><td><b>${esc(u.nombre)}</b>${u.id===me.id?' <span class="mini">(usted)</span>':''}</td><td>${esc(u.usuario)}</td><td>${u.super?'<span class="pill su">Superusuario · todo</span>':PERMS.filter(p=>u.perms&&u.perms[p[0]]).map(p=>`<span class="pill">${esc(p[1])}</span>`).join('')||'<span class="pill off">Sin permisos</span>'}</td><td>${u.super||!(u.fincas||[]).length?'<span class="pill off">Todas</span>':u.fincas.map(f=>`<span class="pill">${esc(f)}</span>`).join('')}</td><td>${u.act!==false?'<span class="pill">Activo</span>':'<span class="pill off">Inactivo</span>'}</td></tr>`).join('')+'</tbody>'}
function userForm(u,preset){const nuevo=!u;u=u||{id:uid(),nombre:'',usuario:'',super:false,perms:preset||{evaluar:true},fincas:[],act:true};
 $('#uForm').innerHTML=`<h3>${nuevo?'Nuevo usuario':'Editar usuario'}</h3><div class="grid g2"><label>Nombre completo<input id="uNom" value="${esc(u.nombre)}" required autocomplete="off"></label><label>Usuario para entrar<input id="uUsr" value="${esc(u.usuario)}" required autocapitalize="none" autocomplete="off"></label><label>${nuevo?'Contraseña':'Nueva contraseña (vacío = no cambiar)'}<input id="uPw" type="password" autocomplete="new-password" ${nuevo?'required':''}></label><label>Repita la contraseña<input id="uPw2" type="password" autocomplete="new-password"></label></div>
 <label class="chk"><input type="checkbox" id="uSu" ${u.super?'checked':''}> <b>Superusuario</b>: acceso a todo y puede crear usuarios y dar permisos</label>
 <div id="uPermsW" ${u.super?'class="hide"':''}><b>Permisos</b><div class="perms">${PERMS.map(p=>`<label><input type="checkbox" data-p="${p[0]}" ${u.perms&&u.perms[p[0]]?'checked':''}>${esc(p[1])}</label>`).join('')}</div>
 <b>Fincas que puede ver</b><span class="mini"> Sin marcar = todas</span><div class="perms">${Object.keys(cfg.fincas).map(f=>`<label><input type="checkbox" data-f="${esc(f)}" ${(u.fincas||[]).includes(f)?'checked':''}>${esc(f)}</label>`).join('')}</div></div>
 <label class="chk"><input type="checkbox" id="uAct" ${u.act!==false?'checked':''}> Activo (puede entrar)</label><p class="lerr" id="uErr"></p>
 <div class="row end"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn pri" value="ok">Guardar</button></div>`;
 $('#uSu').onchange=e=>$('#uPermsW').classList.toggle('hide',e.target.checked);
 $('#uForm').onsubmit=async e=>{if(e.submitter&&e.submitter.value!=='ok')return;e.preventDefault();const err=m=>{$('#uErr').textContent=m};
  const nombre=$('#uNom').value.trim(),usuario=$('#uUsr').value.trim(),pw=$('#uPw').value,su=$('#uSu').checked,act=$('#uAct').checked;
  if(!nombre||!usuario)return err('Escriba nombre y usuario');const dup=findUser(usuario);if(dup&&dup.id!==u.id)return err('Ese usuario ya existe');
  if(pw||nuevo){if(pw.length<6)return err('La contraseña debe tener al menos 6 caracteres');if(pw!==$('#uPw2').value)return err('Las contraseñas no coinciden')}
  const supers=cfg.users.filter(x=>x.super&&x.act!==false&&x.id!==u.id).length;if(!nuevo&&u.super&&(!su||!act)&&!supers)return err('Debe quedar al menos un superusuario activo');
  if(u.id===me.id&&!act)return err('No puede desactivar su propio usuario');
  Object.assign(u,{nombre,usuario,super:su,act,perms:Object.fromEntries([...$('#uForm').querySelectorAll('[data-p]')].map(x=>[x.dataset.p,x.checked])),fincas:su?[]:[...$('#uForm').querySelectorAll('[data-f]:checked')].map(x=>x.dataset.f)});
  if(pw)Object.assign(u,await hashPass(pw));if(nuevo)cfg.users.push(u);await saveCfg();$('#udlg').close();if(u.id===me.id){me=u;applyMe()}usuarios();toast(nuevo?'Usuario creado':'Usuario actualizado')};
 $('#udlg').showModal();setTimeout(()=>$('#uNom').focus(),50)}
$('#bNewUser').onclick=()=>userForm();
$('#bNewEvr').onclick=()=>userForm(null,{evaluar:true,mapa:true,historial:true});
$('#tUsers').onclick=e=>{const tr=e.target.closest('tr[data-u]');if(tr)userForm(cfg.users.find(u=>u.id===tr.dataset.u))};
document.addEventListener('click',e=>{const b=e.target.closest('dialog button[value=cancel]');if(b){e.preventDefault();b.closest('dialog').close()}});

/* ================= inicio de sesión ================= */
let setupMode=false;
function showLogin(){setupMode=!cfg.users.length;$('#login').classList.remove('hide');$('#lErr').textContent='';$('#lPass').value='';$('#lPass2').value='';
 $('#lTitle').textContent=setupMode?'Crear superusuario':'Iniciar sesión';$('#lSub').textContent=setupMode?'Primera vez en este equipo. Este usuario tendrá acceso a todo y podrá crear los demás usuarios. Si ya tiene una configuración exportada, impórtela abajo.':'Funciona sin internet una vez instalada.';
 $('#lNameW').classList.toggle('hide',!setupMode);$('#lPass2W').classList.toggle('hide',!setupMode);$('#lBtn').textContent=setupMode?'Crear y entrar':'Entrar';$('#lPass').autocomplete=setupMode?'new-password':'current-password';
 if(setupMode){$('#lName').value=$('#lName').value||'John S';$('#lUser').value=$('#lUser').value||'John S'}else $('#lUser').value=localStorage.getItem('evl_lastUser')||'';
 setTimeout(()=>(setupMode||!$('#lUser').value?$('#lUser'):$('#lPass')).focus(),50)}
$('#loginForm').onsubmit=async e=>{e.preventDefault();const err=m=>{$('#lErr').textContent=m};const usuario=$('#lUser').value.trim(),pw=$('#lPass').value;
 if(!crypto.subtle)return err('Abra la app desde su dirección https para poder entrar.');
 if(setupMode){const nombre=$('#lName').value.trim();if(!nombre||!usuario)return err('Escriba nombre y usuario');if(pw.length<6)return err('La contraseña debe tener al menos 6 caracteres');if(pw!==$('#lPass2').value)return err('Las contraseñas no coinciden');
  const u=Object.assign({id:uid(),nombre,usuario,super:true,perms:{},fincas:[],act:true},await hashPass(pw));cfg.users.push(u);await saveCfg();return enter(u)}
 const u=findUser(usuario);if(!u||u.act===false)return err('Usuario o contraseña incorrectos');const h=await hashPass(pw,u.salt);if(h.hash!==u.hash)return err('Usuario o contraseña incorrectos');enter(u)};
function enter(u){me=u;localStorage.setItem('evl_sess',u.id);localStorage.setItem('evl_lastUser',u.usuario);$('#login').classList.add('hide');applyMe();
 route();if(draft){location.hash='#evaluar';showRun();keepAwake(true);if(draft.evrId&&draft.evrId!==me.id)toast('Hay una evaluación en curso de otro usuario en este equipo')}}
function applyMe(){$('#meName').textContent=me.nombre;$('#meRole').textContent=me.super?'Superusuario':'Usuario';
 document.querySelectorAll('#nav a').forEach(a=>{const v=a.getAttribute('href').slice(1);a.classList.toggle('hide',!can(VIEW_PERM[v]))});
 $('#cfgCard').classList.toggle('hide',!me.super);fillAll()}
const logout=()=>{if(draft){toast('Termine o descarte la evaluación en curso antes de salir');return}me=null;localStorage.removeItem('evl_sess');showLogin()};
$('#bLogout').onclick=logout;$('#bLogout2').onclick=logout;
$('#lImpFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const p=JSON.parse(await f.text());if(p.tipo!=='evaluaciones-config')throw 0;await applyConfig(p);toast('Configuración cargada: ya puede entrar');showLogin()}catch(err){$('#lErr').textContent='Ese archivo no es una configuración válida'}};
async function applyConfig(p){const c=p.cfg||{};for(const k of ['fincas','tpls','ops','users','bands','zeroCrit','geo','geoVer'])if(c[k]!==undefined)cfg[k]=c[k];if(p.lotes){for(const [f,ls] of Object.entries(p.lotes))cfg.fincas[f]=[...new Set(ls.concat(cfg.fincas[f]||[]))].sort((a,b)=>a.localeCompare(b,'es',{numeric:true}))}if(p.opsMerge){for(const o of p.opsMerge)if(!cfg.ops.some(x=>String(x.cod).toLowerCase()===String(o.cod).toLowerCase()&&o.cod))cfg.ops.push(o)}await saveCfg();fillAll()}
$('#geoFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const fc=parseGeo(await f.text(),f.name);const F=$('#dFinca').value;cfg.geo[F]=fc;const names=fc.features.map(x=>x.properties.name);cfg.fincas[F]=[...new Set((cfg.fincas[F]||[]).concat(names))];await saveCfg();fillAll();fincas();toast(fc.features.length+' lotes cargados en '+F)}catch(err){toast(err.message||'No se pudo leer el mapa')}};

/* ================= respaldo ================= */
const b64=blob=>new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(blob)});
async function exportar(soloNuevo){const list=soloNuevo?evals.filter(e=>!e.exp):evals;if(!list.length){toast('No hay evaluaciones para exportar');return}
 const fotos=[];for(const e of list)for(const f of await DB.byEv(e.id))fotos.push({id:f.id,ev:f.ev,t:f.t,lat:f.lat,lng:f.lng,data:await b64(f.blob)});
 download(`paquete-evaluaciones-${($('#fEvr').value||'equipo').replace(/\W+/g,'_')}-${today()}.json`,JSON.stringify({tipo:'evaluaciones-campo',v:1,creado:new Date().toISOString(),cfg,evals:list,fotos}),'application/json');
 for(const e of list){e.exp=true;await DB.put('evals',e)}datos();toast(list.length+' evaluaciones exportadas')}
$('#bExpAll').onclick=()=>exportar(false);$('#bExpNew').onclick=()=>exportar(true);
$('#bExpGeo').onclick=()=>{const fc={type:'FeatureCollection',features:evals.filter(e=>(e.track||[]).length).flatMap(e=>{const p={finca:e.finca,lote:e.lote,labor:e.labor,evaluador:e.evr,operario:e.op,fecha:e.fecha,nota:e.nota,calificacion:e.bandN};const c=e.track.map(t=>[t[1],t[0]]);return[{type:'Feature',properties:Object.assign({tipo:'recorrido'},p),geometry:{type:'LineString',coordinates:c}},{type:'Feature',properties:Object.assign({tipo:'inicio'},p),geometry:{type:'Point',coordinates:c[0]}},{type:'Feature',properties:Object.assign({tipo:'fin'},p),geometry:{type:'Point',coordinates:c[c.length-1]}}]})};download('recorridos-'+today()+'.geojson',JSON.stringify(fc),'application/geo+json')};
$('#bExpCfg').onclick=()=>{if(!me.super)return;download('configuracion-evaluaciones-'+today()+'.json',JSON.stringify({tipo:'evaluaciones-config',v:1,creado:new Date().toISOString(),por:me.nombre,cfg}),'application/json');toast('Configuración exportada. Impórtela en cada teléfono.')};
$('#impFile').onchange=async e=>{let n=0,nf=0;for(const file of e.target.files){try{const p=JSON.parse(await file.text());
  if(p.tipo==='evaluaciones-config'){if(!me.super){toast('Solo un superusuario puede cargar configuración');continue}const keepMe=me.id;await applyConfig(p);if(!cfg.users.some(u=>u.id===keepMe&&u.act!==false&&u.super)){if(p.cfg&&p.cfg.users){cfg.users.push(me);await saveCfg()}}toast('Configuración cargada');continue}
  if(p.tipo!=='evaluaciones-campo')throw 0;
  for(const ev of p.evals||[]){if(!evals.some(x=>x.id===ev.id)){await DB.put('evals',ev);evals.push(ev);n++}}
  for(const f of p.fotos||[]){if(await DB.get('fotos',f.id))continue;const blob=await (await fetch(f.data)).blob();await DB.put('fotos',{id:f.id,ev:f.ev,t:f.t,lat:f.lat,lng:f.lng,blob});nf++}
  if(p.cfg&&p.cfg.geo)for(const k in p.cfg.geo)if(!cfg.geo[k])cfg.geo[k]=p.cfg.geo[k];}catch(err){toast('El archivo '+file.name+' no es un paquete válido')}}
 e.target.value='';await saveCfg();datos();toast(`Importadas ${n} evaluaciones y ${nf} fotos`)};
async function datos(){const pend=evals.filter(e=>!e.exp).length;$('#expInfo').textContent=`${evals.length} evaluaciones en este equipo, ${pend} sin exportar.`;
 let t='';try{const s=await navigator.storage.estimate();t=`Usado ${(s.usage/1048576).toFixed(1)} MB de ${(s.quota/1048576).toFixed(0)} MB disponibles.`;if(navigator.storage.persisted&&await navigator.storage.persisted())t+=' Datos protegidos.'}catch(e){}$('#storeInfo').textContent=t||'Datos guardados en el navegador de este equipo.'}
$('#bPersist').onclick=async()=>{try{const ok=await navigator.storage.persist();toast(ok?'Datos protegidos del borrado automático':'El navegador no lo permitió; instale la app en la pantalla de inicio')}catch(e){toast('No disponible en este navegador')}datos()};

/* ================= navegación ================= */
const VIEWS=['evaluar','mapa','historial','tablero','plantillas','operarios','fincas','usuarios','datos'];
function route(){if(!me)return;let v=VIEWS.includes(location.hash.slice(1))?location.hash.slice(1):'evaluar';if(!can(VIEW_PERM[v])){v=VIEWS.find(x=>can(VIEW_PERM[x]));if(!v){VIEWS.forEach(x=>$('#v-'+x).classList.add('hide'));toast('Su usuario no tiene permisos. Hable con un superusuario.');return}}
 VIEWS.forEach(x=>$('#v-'+x).classList.toggle('hide',x!==v));document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('act',a.getAttribute('href')==='#'+v));
 ({mapa,historial,tablero,plantillas,operarios,fincas,usuarios,datos}[v]||(()=>{}))()}
addEventListener('hashchange',route);

(async()=>{await load();$('#fFecha').value=today();
 netUp();gpsOn();const sid=localStorage.getItem('evl_sess');const u=sid&&cfg.users.find(x=>x.id===sid&&x.act!==false);
 if(u){me=u;$('#login').classList.add('hide');applyMe();const lf=localStorage.getItem('evl_finca');if(cfg.fincas[lf]&&myFincas().includes(lf)){$('#fFinca').value=lf;fillLotes()}route()}else showLogin();
 if(draft&&me){location.hash='#evaluar';showRun();keepAwake(true);toast('Se recuperó la evaluación en curso')}
 if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
 if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})})();
}
