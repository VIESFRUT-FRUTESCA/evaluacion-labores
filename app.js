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
const PERMS=[['evaluar','Hacer evaluaciones'],['mapa','Ver mapa de recorridos'],['historial','Ver historial'],['tablero','Ver tablero'],['reporte','Ver reporte e imprimir'],['labores','Crear y editar labores'],['operarios','Crear y editar operarios'],['fincas','Editar fincas y mapas'],['despachos','Guías: registrar cargues'],['guias','Guías: hacer y cerrar guías'],['alicuotas','Alícuotas: guías Palmar, cortes y saldos']];
const VIEW_PERM={evaluar:'evaluar',mapa:'mapa',historial:'historial',tablero:'tablero',reporte:'reporte',plantillas:'labores',operarios:'operarios',fincas:'fincas',usuarios:'__super',datos:'__super'};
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
const netUp=()=>{const on=navigator.onLine;$('#net').classList.toggle('on',on);$('#mDot').classList.toggle('on',on);$('#mDot').title=on?'Con internet':'Sin internet';$('#netTxt').textContent=on?'Con internet · los datos están en este equipo':'Sin internet: todo se guarda en este equipo'};
addEventListener('online',netUp);addEventListener('offline',netUp);
const gps={fix:null,watch:null,subs:new Set()};
function gpsOn(){if(gps.watch!=null||!navigator.geolocation){if(!navigator.geolocation)$('#gpsHint').textContent='Este navegador no da ubicación GPS.';return}
 gps.watch=navigator.geolocation.watchPosition(p=>{gps.err=null;gps.fix={lat:p.coords.latitude,lng:p.coords.longitude,acc:p.coords.accuracy,t:p.timestamp};gps.subs.forEach(f=>f(gps.fix))},e=>{gps.err=e.code;$('#gpsHint').textContent=e.code===1?'Permiso de ubicación negado: actívelo para registrar el recorrido.':'Sin señal GPS todavía…';gpsWarn()},{enableHighAccuracy:true,maximumAge:5000,timeout:30000})}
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
  data.pins.forEach((p,i)=>{if(p.lat==null)return;const q=S(p.lng,p.lat);g+=`<rect data-pin="${i}" x="${q[0]-8}" y="${q[1]-8}" width="16" height="16" rx="4" fill="#f2c12e" stroke="#1f2937" stroke-width="1.5" style="cursor:pointer"><title>${esc(p.tip||'Foto')}</title></rect>`});
  if(data.me){const q=S(data.me.lng,data.me.lat);g+=`<circle cx="${q[0]}" cy="${q[1]}" r="${Math.max(9,data.me.acc*v.k)}" fill="#2563eb" opacity=".15"/><circle cx="${q[0]}" cy="${q[1]}" r="7" fill="#2563eb" stroke="#fff" stroke-width="3"/>`}
  svg.innerHTML=g}
 const zoomAt=(f,px,py)=>{const W=el.clientWidth,H=el.clientHeight;const wx=(px-W/2)/v.k+v.x,wy=(py-H/2)/v.k+v.y;v.k*=f;v.x=wx-(px-W/2)/v.k;v.y=wy-(py-H/2)/v.k;draw()};
 const [zi,zo,zf]=z.querySelectorAll('button');zi.onclick=()=>zoomAt(1.5,el.clientWidth/2,el.clientHeight/2);zo.onclick=()=>zoomAt(1/1.5,el.clientWidth/2,el.clientHeight/2);zf.onclick=fit;
 el.addEventListener('wheel',e=>{e.preventDefault();const r=el.getBoundingClientRect();zoomAt(e.deltaY<0?1.2:1/1.2,e.clientX-r.left,e.clientY-r.top)},{passive:false});
 const ptr=new Map();let last=null,down=null;
 svg.addEventListener('pointerdown',e=>{const pin=e.target.closest&&e.target.closest('[data-pin]');down={pin:pin?+pin.dataset.pin:null,x:e.clientX,y:e.clientY};svg.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);last=null});
 svg.addEventListener('pointerup',e=>{if(down&&down.pin!=null&&Math.hypot(e.clientX-down.x,e.clientY-down.y)<8&&api.onPin)api.onPin(data.pins[down.pin]);down=null});
 svg.addEventListener('pointermove',e=>{if(!ptr.has(e.pointerId))return;const prev=ptr.get(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);
  if(ptr.size===1){v.x-=(e.clientX-prev[0])/v.k;v.y-=(e.clientY-prev[1])/v.k;draw()}
  else if(ptr.size===2){const [a,b]=[...ptr.values()];const d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(last){const r=el.getBoundingClientRect();zoomAt(d/last,(a[0]+b[0])/2-r.left,(a[1]+b[1])/2-r.top)}last=d}});
 const up=e=>{ptr.delete(e.pointerId);last=null};svg.addEventListener('pointerup',up);svg.addEventListener('pointercancel',up);
 const ro=new ResizeObserver(()=>{if(!fitB)fit();else draw()});ro.observe(el);
 const api={onPin:openPhoto,set(d,refit){Object.assign(data,d);const b=bounds();if(b){const c=data.fc?data.fc.features[0]:null;const r=c?ringsOf(c.geometry)[0]:null;lat0=r?r[0][0][1]:data.tracks[0]&&data.tracks[0].pts[0]?data.tracks[0].pts[0][0]:data.me?data.me.lat:0}if(refit||!fitB)fit();else draw()},center(f){const [x,y]=P(f.lng,f.lat);v.x=x;v.y=y;if(v.k<0.5)v.k=1.5;draw()},fit,draw};return api}

/* ================= arranque de datos ================= */
async function load(){const c=await DB.get('kv','cfg');if(c)cfg=Object.assign(cfg,c);if(!cfg.bands||!cfg.bands.length)cfg.bands=deep(BANDS0);if(!cfg.users)cfg.users=[];
 cfg.ops=(cfg.ops||[]).map(o=>o.id?o:{id:uid(),cod:o.cod||'',nom:o.nom||'',ape:'',ced:'',fincas:o.finca?[o.finca]:[],act:true});evals=await DB.all('evals');draft=await DB.get('kv','draft')||null;await loadMaps()}
/* Mapas de lotes traídos de Sioma (lotes/fincas.json). Se cargan una vez por versión y quedan guardados para usarse sin internet. */
async function loadMaps(){try{const r=await fetch('lotes/fincas.json');if(!r.ok)return;const j=await r.json();if(cfg.geoVer===j.version)return;
 const nat=(a,b)=>a.localeCompare(b,'es',{numeric:true});
 for(const [f,fc] of Object.entries(j.fincas)){cfg.geo[f]=fc;const names=fc.features.map(x=>x.properties.name);cfg.fincas[f]=[...new Set(names.concat(cfg.fincas[f]||[]))].sort(nat)}
 cfg.geoVer=j.version;await saveCfg()}catch(e){}}
const saveCfg=async()=>{await DB.put('kv',cfg,'cfg');if(typeof syncSoon==='function'&&!DBX.busy)syncSoon(8000)};
const fillSel=(el,arr,all)=>{const v=el.value;el.innerHTML=(all?`<option value="">${esc(all)}</option>`:'')+arr.map(x=>`<option value="${esc(x[0])}">${esc(x[1])}</option>`).join('');if([...el.options].some(o=>o.value===v))el.value=v};
const myFincas=()=>{const all=Object.keys(cfg.fincas);return me&&!me.super&&me.fincas&&me.fincas.length?all.filter(f=>me.fincas.includes(f)):all};
function fillAll(){const fl=Object.keys(cfg.fincas).map(f=>[f,f]);const mf=myFincas().map(f=>[f,f]);fillSel($('#fFinca'),mf);fillSel($('#mFinca'),mf);fillSel($('#dFinca'),fl);fillSel($('#tFinca'),mf,'Todas las fincas');fillSel($('#hFinca'),mf,'Todas');fillSel($('#oFinca'),fl,'Todas');
 const tl=cfg.tpls.map(t=>[t.id,t.nombre]);fillSel($('#fTpl'),myTpls().map(t=>[t.id,t.nombre]));document.querySelectorAll('.pTpl:not(#fTpl),#aTpl').forEach(s=>{const v=s.value;s.innerHTML=$('#fTpl').innerHTML;if(v)s.value=v});fillSel($('#hTpl'),tl,'Todas');fillSel($('#dupFrom'),tl,'Labor en blanco');
 if(me)$('#fEvr').value=me.nombre;fillLotes()}
function fillLotes(){const F=$('#fFinca').value;fillSel($('#fLote'),(cfg.fincas[F]||[]).map(l=>[l,l]));
 const ops=cfg.ops.filter(o=>o.act!==false&&(!o.fincas||!o.fincas.length||o.fincas.includes(F)));$('#opList').innerHTML=ops.map(o=>`<option value="${esc(opLabel(o))}">`).join('')}

/* ================= evaluación en curso ================= */
const tplOf=id=>cfg.tpls.find(t=>t.id===id);
/* Labores que el usuario puede evaluar: las que marcó el superusuario (sin marcar = todas). */
function myTpls(){const L=me&&!me.super&&(me.labs||[]).length?cfg.tpls.filter(t=>me.labs.includes(t.id)):cfg.tpls;return L.length?L:cfg.tpls}
let miniMap=null,thumbUrls=[];
const saveDraft=()=>draft?DB.put('kv',draft,'draft'):DB.del('kv','draft');
let dTimer;const saveDraftSoon=()=>{clearTimeout(dTimer);dTimer=setTimeout(saveDraft,400)};
$('#fFinca').onchange=()=>{fillLotes();localStorage.setItem('evl_finca',$('#fFinca').value)};
$('#fLote').onchange=()=>{$('#fLote').dataset.auto='no'};
/* Varias labores en un mismo recorrido de lote: cada par labor + operario es una evaluación propia (sus criterios, fotos y nota),
   con el mismo recorrido GPS. Los campos del par activo viven arriba en draft (así funciona todo lo demás sin cambios) y los otros en draft.items. */
const IKEYS=['id','tpl','labor','op','ans','obs','acc','fotos'];
const pickItem=d=>{const o={};IKEYS.forEach(k=>o[k]=d[k]);return JSON.parse(JSON.stringify(o))};
function ensureItems(){if(!draft)return;if(!draft.items){draft.items=[pickItem(draft)];draft.cur=0;draft.grp=draft.grp||draft.id}}
function stashItem(){ensureItems();draft.items[draft.cur]=pickItem(draft)}
const newItem=(t,op)=>({id:uid(),tpl:t.id,labor:t.nombre,op,ans:{},obs:'',acc:'',fotos:[]});
async function useItem(i){stashItem();draft.cur=i;Object.assign(draft,JSON.parse(JSON.stringify(draft.items[i])));await saveDraft();thumbUrls.forEach(URL.revokeObjectURL);thumbUrls=[];await showRun();scrollTo({top:0,behavior:'smooth'})}
function runTabs(){ensureItems();const el=$('#runTabs');stashItem();
 el.innerHTML=draft.items.map((it,i)=>{const g=grade(tplOf(it.tpl),it.ans);return `<button type="button" class="rtab${i===draft.cur?' on':''}" data-it="${i}"><b>${esc(it.labor)}</b><span>${esc(opShort(it.op)||it.op)}</span><em class="chip ${g.band?g.band.k:'none'}">${g.nota==null?'–':Math.round(g.nota)+'%'}</em></button>`}).join('')+`<button type="button" class="rtab add" id="bAddTab">+ Labor</button>`;
 el.classList.toggle('one',draft.items.length<2)}
$('#runTabs').addEventListener('click',e=>{const b=e.target.closest('[data-it]');if(b){const i=+b.dataset.it;if(i!==draft.cur)useItem(i);return}if(e.target.closest('#bAddTab'))openAdd()});
function openAdd(){$('#aOp').value='';$('#adddlg').showModal();setTimeout(()=>$('#aTpl').focus(),50)}
$('#bAddRun').onclick=openAdd;
$('#addForm').onsubmit=async e=>{if(e.submitter&&e.submitter.value!=='ok')return;e.preventDefault();const op=$('#aOp').value.trim(),t=tplOf($('#aTpl').value);if(!t)return;if(!op){toast('Escriba o elija el operario');return}
 stashItem();draft.items.push(newItem(t,op));$('#adddlg').close();await useItem(draft.items.length-1);toast('Agregada: '+t.nombre+' · '+(opShort(op)||op))};
function addPair(tplId){const p=document.createElement('div');p.className='pair';p.innerHTML=`<label>Labor<select class="pTpl">${$('#fTpl').innerHTML}</select></label><label>Operario<input class="pOp" list="opList" autocomplete="off" placeholder="Código o nombre"></label><button type="button" class="pdel" aria-label="Quitar">×</button>`;
 if(tplId)p.querySelector('select').value=tplId;$('#pairs').appendChild(p);p.querySelector('select').focus();pairsUI()}
function pairsUI(){const ps=document.querySelectorAll('#pairs .pair');ps.forEach(p=>p.querySelector('.pdel').classList.toggle('hide',ps.length<2))}
$('#bAddPair').onclick=()=>addPair();
$('#pairs').addEventListener('click',e=>{const d=e.target.closest('.pdel');if(!d)return;const p=d.closest('.pair');if(p.querySelector('#fTpl')){const n=p.nextElementSibling;if(!n)return;p.querySelector('#fTpl').value=n.querySelector('select').value;p.querySelector('#fOp').value=n.querySelector('input').value;n.remove()}else p.remove();pairsUI()});
$('#bStart').onclick=async()=>{if(!can('evaluar')){toast('Su usuario no tiene permiso para evaluar');return}const evr=me.nombre;
 const pairs=[...document.querySelectorAll('#pairs .pair')].map(p=>({t:tplOf(p.querySelector('select').value),op:p.querySelector('input').value.trim()}));
 if(pairs.some(p=>!p.op)){toast('Escriba o elija el operario de cada labor');return}if(pairs.some(p=>!p.t)){toast('Elija la labor');return}
 if(pairs.some(p=>!cfg.ops.some(o=>opLabel(o)===p.op))&&can('operarios')){const ok=$('#bStart').dataset.sure;if(!ok){$('#bStart').dataset.sure=1;toast('Hay un operario que no está en la lista. Pulse otra vez para continuar igual.');return}}delete $('#bStart').dataset.sure;
 const f=gps.fix&&Date.now()-gps.fix.t<60000?gps.fix:null;const items=pairs.map(p=>newItem(p.t,p.op));
 draft=Object.assign({grp:uid(),fecha:$('#fFecha').value||today(),finca:$('#fFinca').value,lote:$('#fLote').value,evr,evrId:me.id,t0:Date.now(),track:f?[[f.lat,f.lng,f.t,Math.round(f.acc)]]:[],items,cur:0},JSON.parse(JSON.stringify(items[0])));
 await saveDraft();showRun();keepAwake(true);gpsOn();gpsWarn();toast(f?'GPS activado: se está grabando su recorrido':'Iniciada. El recorrido empieza con la primera señal GPS.')};
gps.subs.add(f=>{gpsWarn();if(!draft||f.acc>80)return;const tr=draft.track,l=tr[tr.length-1];if(!l||hav(l,[f.lat,f.lng])>=4||f.t-l[2]>20000){tr.push([f.lat,f.lng,f.t,Math.round(f.acc)]);saveDraftSoon();runTrk()}});
function gpsWarn(){const w=$('#gpsWarn');if(!w)return;if(!draft){w.classList.add('hide');return}
 const m=!navigator.geolocation?'Este teléfono no da GPS: el recorrido no se puede grabar.':gps.err===1?'El GPS no tiene permiso. Active la ubicación del teléfono y permita «Ubicación precisa» para esta app; el recorrido se grabará en cuanto haya señal.':(!gps.fix||Date.now()-gps.fix.t>90000)?'Buscando señal GPS… Manténgase a cielo abierto unos segundos. El recorrido se grabará aunque no haya internet.':'';
 w.textContent=m;w.classList.toggle('hide',!m)}
setInterval(gpsWarn,15000);
function runTrk(){if(!draft)return;$('#rTrk').textContent=`Recorrido: ${fmtM(trackLen(draft.track))} · ${draft.track.length} puntos · ${fmtDur(Date.now()-draft.t0)}`;
 if(miniMap)miniMap.set({fc:cfg.geo[draft.finca]||null,tracks:[{pts:draft.track,done:false,sel:true}],me:gps.fix})}
setInterval(runTrk,30000);
async function showRun(){$('#evStart').classList.add('hide');$('#evRun').classList.remove('hide');const t=tplOf(draft.tpl)||{nombre:draft.labor,crits:[]};
 $('#rTitle').textContent=t.nombre+' · '+draft.lote;$('#rSub').textContent=`${draft.finca} · Operario ${draft.op} · Evalúa ${draft.evr} · inicio ${hhmm(draft.t0)}`;
 $('#fObs').value=draft.obs;$('#fAcc').value=draft.acc;renderCrits();await renderThumbs();if(!miniMap)miniMap=MapView($('#miniMap'));miniMap.set({fc:cfg.geo[draft.finca]||null,tracks:[{pts:draft.track,done:false}],me:gps.fix},true);runTrk();runTabs()}
function renderCrits(){const t=tplOf(draft.tpl);if(!t)return;
 $('#crits').innerHTML=`<div class="card" style="border-left:8px solid ${esc(t.hex)}"><h3>Criterios</h3>`+t.crits.map(c=>{const v=draft.ans[c.id];let ctl='';const sc=critScore(c,v);
  if(c.t==='pct')ctl=`<div class="pct"><input type="range" min="0" max="100" step="1" data-c="${c.id}" value="${v==null||v===''?0:esc(v)}" aria-label="${esc(c.n)}"><input type="number" min="0" max="100" inputmode="numeric" data-c="${c.id}" value="${v==null?'':esc(v)}" placeholder="%" aria-label="Porcentaje ${esc(c.n)}"></div><div class="quick">${[0,50,75,80,90,100].map(q=>`<button type="button" data-q="${q}" data-c="${c.id}">${q}%</button>`).join('')}</div>`;
  else if(c.t==='si'||c.t==='no')ctl=`<div class="seg">${['Sí','No'].map(o=>`<button type="button" data-c="${c.id}" data-v="${o}" class="${v===o?'sel'+(critScore(c,o)===0?' bad':''):''}">${o}</button>`).join('')}</div>`;
  else if(c.t==='opc')ctl=`<div class="seg">${(c.op||[]).map(o=>`<button type="button" data-c="${c.id}" data-v="${esc(o)}" class="${v===o?'sel'+(critScore(c,o)<minPass()?' bad':''):''}">${esc(o)}</button>`).join('')}</div>`;
  else if(c.t==='num')ctl=`<input type="number" step="any" inputmode="decimal" data-c="${c.id}" value="${v==null?'':esc(v)}" aria-label="${esc(c.n)}">`;
  else ctl=`<input data-c="${c.id}" value="${v==null?'':esc(v)}" aria-label="${esc(c.n)}">`;
  const rango=c.t==='num'&&(c.min!=null||c.max!=null)?` · aceptable ${c.min??'…'} a ${c.max??'…'}`:'';
  return `<div class="crit"><div class="ch"><div><div class="cn">${esc(c.n)}${c.cr?'<span class="tag">Crítico</span>':''}</div><div class="cm">${c.p?'Peso '+c.p:'Sin peso'}${c.ob?'':' · opcional'}${rango}</div></div><span data-chip="${c.id}">${c.t==='txt'||(c.t==='num'&&sc==null)?'':chipHtml(bandOf(sc))}</span></div>${ctl}</div>`}).join('')+'</div>';score()}
function setAns(id,v){draft.ans[id]=v;saveDraftSoon();const t=tplOf(draft.tpl),c=t&&t.crits.find(x=>x.id===id);const ch=document.querySelector(`[data-chip="${id}"]`);if(ch&&c)ch.innerHTML=chipHtml(bandOf(critScore(c,v)));score()}
$('#crits').addEventListener('input',e=>{const i=e.target.closest('input[data-c]');if(!i)return;let v=i.value;if(i.type==='range'||(i.type==='number'&&i.closest('.pct'))){if(v!=='')v=String(Math.max(0,Math.min(100,Math.round(Number(v)))));i.closest('.pct').querySelectorAll('input').forEach(o=>{if(o!==i)o.value=v===''?(o.type==='range'?0:''):v})}setAns(i.dataset.c,v)});
$('#crits').addEventListener('click',e=>{const b=e.target.closest('button[data-c]');if(!b)return;if(b.dataset.q!==undefined){const w=b.closest('.crit');w.querySelectorAll('.pct input').forEach(o=>o.value=b.dataset.q);setAns(b.dataset.c,b.dataset.q);return}
 draft.ans[b.dataset.c]=draft.ans[b.dataset.c]===b.dataset.v?undefined:b.dataset.v;saveDraftSoon();renderCrits()});
$('#fObs').oninput=()=>{draft.obs=$('#fObs').value;saveDraftSoon()};$('#fAcc').oninput=()=>{draft.acc=$('#fAcc').value;saveDraftSoon()};
function score(){const t=tplOf(draft.tpl);const g=grade(t,draft.ans);const n=g.nota;
 $('#nota').textContent=n==null?'–':Math.round(n);$('#arc').setAttribute('stroke-dasharray',(g.raw==null?0:g.raw*2.64)+' 264');
 const colr={c1:'var(--b1)',c2:'var(--b2)',c3:'var(--b3)',c4:'var(--b4)'};$('#arc').style.stroke=g.band?colr[g.band.k]:'var(--b5)';
 $('#chip').outerHTML=(g.band?`<div id="chip" class="chip ${g.band.k}">`:'<div id="chip" class="chip none">')+(g.band?esc(g.band.ic+' '+g.band.n):'– Sin calificar')+'</div>';
 if(draft&&draft.items){const b=document.querySelector('#runTabs .rtab.on em');if(b){b.className='chip '+(g.band?g.band.k:'none');b.textContent=n==null?'–':Math.round(n)+'%'}}
 $('#scoreInfo').innerHTML=(g.band&&g.band.zero&&g.raw?`Promedio real ${g.raw}% → queda en 0 por ${g.crit.length?'falla crítica':'estar bajo '+minPass()+'%'}.<br><br>`:'')+(g.fails.length?'<b>Bajo el mínimo:</b><br>'+g.fails.map(esc).join('<br>'):'Sin criterios bajo el mínimo.')+(g.missing.length?`<br><br>Faltan ${g.missing.length} respuestas obligatorias.`:'')}
$('#bEnd').onclick=async()=>{stashItem();
 for(let i=0;i<draft.items.length;i++){const it=draft.items[i],g=grade(tplOf(it.tpl),it.ans);if(g.missing.length){if(i!==draft.cur)await useItem(i);toast(`${it.labor}: faltan ${g.missing.length} respuestas obligatorias`);return}}
 const f=gps.fix&&Date.now()-gps.fix.t<60000?gps.fix:null;if(f){const l=draft.track[draft.track.length-1];if(!l||l[2]!==f.t)draft.track.push([f.lat,f.lng,f.t,Math.round(f.acc)])}
 const t1=Date.now(),dist=Math.round(trackLen(draft.track)),out=[];
 for(const it of draft.items){const t=tplOf(it.tpl),g=grade(t,it.ans);
  const e=Object.assign({},it,{grp:draft.grp,fecha:draft.fecha,finca:draft.finca,lote:draft.lote,evr:draft.evr,evrId:draft.evrId,t0:draft.t0,track:draft.track,t1,sem:isoWeek(draft.fecha),hora:hhmm(draft.t0),meta:minPass(),crits:t.crits.map(c=>({id:c.id,n:c.n,t:c.t,p:c.p})),nota:g.nota,raw:g.raw,band:g.band?g.band.k:null,bandN:g.band?g.band.n:'Sin calificar',fails:g.fails,crit:g.crit,dist,exp:false});
  await DB.put('evals',e);evals=evals.filter(x=>x.id!==e.id).concat(e);out.push(e)}
 draft=null;await saveDraft();keepAwake(false);
 toast(out.length>1?`Guardadas ${out.length} evaluaciones: `+out.map(e=>e.labor+' '+Math.round(e.nota)+'%').join(' · '):`Guardada: ${Math.round(out[0].nota)}% · ${out[0].bandN}`);closeRun();syncSoon(1500)};
$('#bCancel').onclick=async e=>{const b=e.currentTarget;if(!b.dataset.sure){b.dataset.sure=1;b.textContent='¿Descartar? Pulse otra vez';setTimeout(()=>{delete b.dataset.sure;b.textContent='Descartar'},4000);return}
 stashItem();for(const it of draft.items)for(const id of it.fotos)await DB.del('fotos',id);draft=null;await saveDraft();keepAwake(false);closeRun()};
function closeRun(){$('#gpsWarn').classList.add('hide');$('#evRun').classList.add('hide');$('#evStart').classList.remove('hide');$('#fOp').value='';document.querySelectorAll('#pairs .pair:not(:first-child)').forEach(p=>p.remove());pairsUI();$('#fLote').dataset.auto='';thumbUrls.forEach(URL.revokeObjectURL);thumbUrls=[];$('#bCancel').textContent='Descartar'}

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
 const F=$('#mFinca').value,D=$('#mFecha').value,S=isoWeek(D);const list=visEvals().filter(e=>e.finca===F&&e.fecha===D).sort((a,b)=>a.t0-b.t0);
 const fill={};const colr={c1:'#93b4f5',c2:'#8fd3a5',c3:'#f3d77a',c4:'#f29a9a'};evals.filter(e=>e.finca===F&&e.sem===S).sort((a,b)=>a.t0-b.t0).forEach(e=>{if(e.band)fill[e.lote]=colr[e.band]});
 const pal=['#2563eb','#9333ea','#ea580c','#0891b2','#be185d','#4d7c0f'];
 $('#mList').innerHTML=`<h3>${list.length} evaluaciones el ${esc(D)}</h3>`+(list.length?list.map((e,i)=>`<button class="mi${mSel===e.id?' sel':''}" data-id="${esc(e.id)}" style="border-left:6px solid ${pal[i%pal.length]}"><b>${esc(e.labor)} · ${esc(e.lote)}</b><span class="mini">${esc(e.evr)} · ${esc(e.hora)}–${e.t1?hhmm(e.t1):''} · ${fmtM(e.dist||0)}</span><br>${chipHtml(cfg.bands.find(b=>b.k===e.band))} <b style="display:inline">${Math.round(e.nota)}%</b></button>`).join(''):'<p class="mini">No hay evaluaciones en esta fecha. Cambie la fecha o la finca.</p>');
 bigMap.set({fc:cfg.geo[F]||null,fill,tracks:list.map((e,i)=>({pts:e.track||[],color:pal[i%pal.length],sel:mSel?mSel===e.id:undefined})),me:gps.fix,pins:[]},true);
 photoPins(mSel?list.filter(e=>e.id===mSel):list).then(p=>bigMap.set({pins:p}))}
/* Fotos de una evaluación: del teléfono si están aquí; si no, desde Dropbox (con internet). */
async function fotosOf(e){const loc=(await DB.byEv(e.id)).sort((a,b)=>a.t-b.t);if(loc.length)return loc.map(f=>({id:f.id,t:f.t,lat:f.lat,lng:f.lng,blob:f.blob,path:f.path}));return (e.fotosMeta||[]).map(m=>Object.assign({},m))}
async function photoPins(list){const out=[];for(const e of list){for(const f of await fotosOf(e))if(f.lat!=null)out.push(Object.assign(f,{tip:`${e.labor} · ${e.lote} · ${opShort(e.op)} · ${hhmm(f.t)}`}))}return out}
const opShort=s=>String(s||'').replace(/^[A-Z]?\d+\s*-\s*/,'');
const linkCache={};
async function fotoUrl(f){if(f.blob)return URL.createObjectURL(f.blob);if(!f.path||!dbxOn()||!navigator.onLine)return null;
 if(!linkCache[f.path])linkCache[f.path]=dbxRpc('files/get_temporary_link',{path:f.path}).then(j=>j.link).catch(()=>{delete linkCache[f.path];return null});return linkCache[f.path]}
/* Visor de fotos: abre una foto y permite pasar a las demás de la misma evaluación (botones o deslizando). */
let gal={list:[],i:0};
async function openPhoto(p,list,i){if(!p)return;gal={list:list&&list.length?list:[p],i:list&&list.length?(i!=null?i:Math.max(0,list.indexOf(p))):0};await showGal()}
async function showGal(){const p=gal.list[gal.i];const u=await fotoUrl(p);if(!u){toast('Esta foto se ve cuando haya internet');return}
 const old=$('#phImg').src;if(old&&old.startsWith('blob:'))URL.revokeObjectURL(old);$('#phImg').src=u;const n=gal.list.length;
 $('#phTxt').textContent=(n>1?`Foto ${gal.i+1} de ${n} · `:'')+(p.tip||'')+(p.t?' · '+hhmm(p.t):'');$('#phPrev').classList.toggle('hide',n<2);$('#phNext').classList.toggle('hide',n<2);if(!$('#phdlg').open)$('#phdlg').showModal()}
const galMove=d=>{const n=gal.list.length;if(n<2)return;gal.i=(gal.i+d+n)%n;showGal()};
$('#phPrev').onclick=()=>galMove(-1);$('#phNext').onclick=()=>galMove(1);
$('#phdlg').addEventListener('keydown',e=>{if(e.key==='ArrowLeft')galMove(-1);if(e.key==='ArrowRight')galMove(1)});
{let x0=null;$('#phImg').addEventListener('touchstart',e=>{x0=e.touches[0].clientX},{passive:true});$('#phImg').addEventListener('touchend',e=>{if(x0==null)return;const dx=e.changedTouches[0].clientX-x0;x0=null;if(Math.abs(dx)>40)galMove(dx<0?1:-1)})}
$('#phClose').onclick=()=>{$('#phdlg').close();const s=$('#phImg').src;if(s.startsWith('blob:'))URL.revokeObjectURL(s);$('#phImg').removeAttribute('src')};
$('#mList').onclick=e=>{const b=e.target.closest('.mi');if(!b)return;mSel=mSel===b.dataset.id?null:b.dataset.id;mapa()};
['#mFinca','#mFecha'].forEach(s=>$(s).addEventListener('change',()=>{mSel=null;mapa()}));
$('#bLoc').onclick=()=>{if(!gps.fix){toast('Sin señal GPS todavía');return}bigMap.set({me:gps.fix});bigMap.center(gps.fix)};
gps.subs.add(f=>{if(bigMap&&location.hash==='#mapa')bigMap.set({me:f})});

/* ================= historial ================= */
const bandName=k=>(cfg.bands.find(b=>b.k===k)||{n:'Sin calificar'}).n;
const histRows=()=>{const F=$('#hFinca').value,T=$('#hTpl').value,D=$('#hDesde').value,Q=$('#hBus').value.toLowerCase();return visEvals().filter(e=>(!F||e.finca===F)&&(!T||e.tpl===T)&&(!D||e.fecha>=D)&&(!Q||[e.op,e.lote,e.evr].join(' ').toLowerCase().includes(Q))).sort((a,b)=>b.t0-a.t0)};
function historial(){const r=histRows();$('#hCount').textContent=r.length+' evaluaciones';
 $('#tHist').innerHTML='<thead><tr><th>Fecha</th><th>Finca</th><th>Lote</th><th>Labor</th><th>Operario</th><th>Evaluador</th><th class="num">Nota</th><th>Calificación</th><th class="num">Recorrido</th><th class="num">Fotos</th>'+(me&&me.super?'<th></th>':'')+'</tr></thead><tbody>'+(r.length?r.map(e=>`<tr data-id="${esc(e.id)}"><td class="num">${esc(e.fecha)} ${esc(e.hora)}</td><td>${esc(e.finca)}</td><td>${esc(e.lote)}</td><td>${esc(e.labor)}</td><td>${esc(e.op)}</td><td>${esc(e.evr)}</td><td class="num"><b>${Math.round(e.nota)}</b></td><td>${chipHtml(cfg.bands.find(b=>b.k===e.band))}</td><td class="num">${fmtM(e.dist||0)}</td><td class="num">${(e.fotos||[]).length} ${syncIcon(e)}</td>${me&&me.super?`<td><button class="btn sm danger" data-del="${esc(e.id)}">Borrar</button></td>`:''}</tr>`).join(''):'<tr><td colspan="10">Aún no hay evaluaciones guardadas en este equipo.</td></tr>')+'</tbody>'}
['#hFinca','#hTpl','#hDesde','#hBus'].forEach(s=>$(s).addEventListener('input',historial));
let dlgUrls=[];const galCache={};
$('#tHist').onclick=e=>{const dl=e.target.closest('[data-del]');if(dl){const ev=evals.find(x=>x.id===dl.dataset.del);if(ev)delEval(ev);return}const tr=e.target.closest('tr[data-id]');if(tr)openEval(tr.dataset.id)};
let dlgEv=null;
async function openEval(id){const ev=evals.find(x=>x.id===id);if(!ev)return;dlgEv=ev;$('#dlgDel').classList.toggle('hide',!(me&&me.super));
 $('#dlgBody').innerHTML=`<h3>${esc(ev.labor)} · ${esc(ev.lote)}</h3><p class="mini">${esc(ev.fecha)} ${esc(ev.hora)}${ev.t1?'–'+hhmm(ev.t1):''} · ${esc(ev.finca)} · Operario ${esc(ev.op)} · Evaluó ${esc(ev.evr)} · ${fmtM(ev.dist||0)} recorridos</p><div class="thumbs" id="dlgFotos"></div><p style="font-size:28px;font-weight:800;margin:6px 0">${Math.round(ev.nota)}% ${chipHtml(cfg.bands.find(b=>b.k===ev.band))}</p>${ev.raw!=null&&ev.raw!==ev.nota?`<p class="mini">Promedio real ${ev.raw}%</p>`:''}<div class="scroll"><table>${(ev.crits||[]).map(c=>`<tr><td>${esc(c.n)}</td><td class="num">${esc(ev.ans[c.id]??'—')}${c.t==='pct'&&ev.ans[c.id]!=null&&ev.ans[c.id]!==''?'%':''}</td></tr>`).join('')}</table></div>${ev.obs?'<p><b>Observaciones:</b> '+esc(ev.obs)+'</p>':''}${ev.acc?'<p><b>Acción correctiva:</b> '+esc(ev.acc)+'</p>':''}<div class="mapbox" id="dlgMap"></div>`;
 if(!$('#dlg').open)$('#dlg').showModal();const fs=await fotosOf(ev);fs.forEach(f=>f.tip=`${ev.labor} · ${ev.lote} · ${hhmm(f.t)}`);MapView($('#dlgMap')).set({fc:cfg.geo[ev.finca]||null,tracks:[{pts:ev.track||[]}],pins:fs.filter(f=>f.lat!=null)},true);
 if(!fs.length)$('#dlgFotos').innerHTML='<p class="mini">Sin fotos.</p>';
 for(const f of fs){const u=await fotoUrl(f);const b=document.createElement('button');b.type='button';b.className='thumbbtn';b.onclick=()=>openPhoto(f,fs);if(u){if(u.startsWith('blob:'))dlgUrls.push(u);const i=new Image();i.src=u;i.alt='Foto';b.appendChild(i)}else{b.textContent='Foto en la nube (sin internet)';}$('#dlgFotos').appendChild(b)}}
$('#dlgPrint').onclick=()=>{if(dlgEv)printEvals([dlgEv])};
/* Borrar evaluaciones (solo superusuarios): se borra en este equipo, se anota en la lista compartida 'borradas'
   para que desaparezca de los demás equipos, y se quitan de Dropbox su archivo de datos y su carpeta de fotos. */
const borradaIds=()=>new Set((cfg.borradas||[]).map(b=>b.id));
async function dropLocal(id){for(const f of await DB.byEv(id))await DB.del('fotos',f.id);await DB.del('evals',id);evals=evals.filter(x=>x.id!==id)}
async function delEval(ev){if(!me||!me.super)return toast('Solo un superusuario puede borrar evaluaciones');
 if(!confirm('¿Borrar la evaluación de '+ev.labor+' · '+ev.lote+' del '+ev.fecha+' (operario '+opShort(ev.op)+')?\n\nSe borra en todos los equipos y en Dropbox, con sus fotos. No se puede deshacer en la app.'))return;
 const paths=['/datos/'+ev.fecha.slice(0,7)+'/'+ev.id+'.json'];const fp=((ev.fotosMeta||[])[0]||{}).path||((await DB.byEv(ev.id)).find(f=>f.path)||{}).path;if(fp)paths.push(fp.slice(0,fp.lastIndexOf('/')));
 const q=(await DB.get('kv','delPend'))||[];q.push(...paths);await DB.put('kv',q,'delPend');
 cfg.borradas=(cfg.borradas||[]).filter(b=>b.id!==ev.id).concat({id:ev.id,por:me.usuario,t:Date.now()});await dropLocal(ev.id);
 $('#dlg').close();await saveCfg();route();toast('Evaluación borrada')}
async function applyBorradas(){const s=borradaIds();for(const e of evals.filter(x=>s.has(x.id)))await dropLocal(e.id)}
async function delFlush(){const q=(await DB.get('kv','delPend'))||[];while(q.length){try{await dbxRpc('files/delete_v2',{path:q[0]})}catch(e){if(e.status!==409)throw e}q.shift();await DB.put('kv',q,'delPend')}}
$('#dlgDel').onclick=()=>{if(dlgEv)delEval(dlgEv)};$('#dlgClose').onclick=()=>{$('#dlg').close();dlgUrls.forEach(URL.revokeObjectURL);dlgUrls=[]};
const csv=()=>{const r=histRows();const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';const h=['Fecha','Semana','Hora inicio','Hora fin','Finca','Lote','Labor','Operario','Evaluador','Nota','Promedio real','Calificacion','Bajo minimo','Observaciones','Accion correctiva','Recorrido m','Fotos','Lat inicio','Lng inicio','Lat fin','Lng fin'];
 return '﻿'+[h.join(';')].concat(r.map(e=>{const a=(e.track||[])[0]||[],b=(e.track||[]).slice(-1)[0]||[];return[e.fecha,e.sem,e.hora,e.t1?hhmm(e.t1):'',e.finca,e.lote,e.labor,e.op,e.evr,String(e.nota).replace('.',','),String(e.raw??'').replace('.',','),e.bandN,(e.fails||[]).join(' | '),e.obs,e.acc,e.dist,(e.fotos||[]).length,a[0],a[1],b[0],b[1]].map(q).join(';')})).join('\r\n')};
$('#bCsv2').onclick=()=>$('#bCsv').click();$('#bCsv').onclick=()=>download('evaluaciones-'+today()+'.csv',csv(),'text/csv;charset=utf-8');

/* ================= tablero ================= */
function sample(){const out=[];const fs=Object.keys(cfg.fincas).slice(0,4);let s=11;const r=()=>(s=s*16807%2147483647)/2147483647;const d0=new Date();
 for(let w=7;w>=0;w--)for(let k=0;k<16;k++){const d=new Date(d0);d.setDate(d0.getDate()-w*7-Math.floor(r()*5));const fecha=dstr(d);const t=cfg.tpls[Math.floor(r()*cfg.tpls.length)];const f=fs[Math.floor(r()*fs.length)];const a={};
  for(const c of t.crits){const base=70+r()*30+w*-.6;if(c.t==='pct')a[c.id]=String(Math.round(Math.min(100,base+(r()<.15?-25:0))));else if(c.t==='si')a[c.id]=r()<.9?'Sí':'No';else if(c.t==='opc')a[c.id]=c.op[r()<.8?0:1];else if(c.t==='num'&&c.min!=null)a[c.id]=String(r()<.85?c.min:c.min-1)}
  const g=grade(t,a);out.push({id:'m'+out.length,fecha,sem:isoWeek(fecha),t0:+d,finca:f,lote:cfg.fincas[f][Math.floor(r()*Math.min(8,cfg.fincas[f].length))],tpl:t.id,labor:t.nombre,op:'Operario '+pad(1+Math.floor(r()*12)),evr:'Supervisor '+(1+Math.floor(r()*3)),ans:a,crits:t.crits,nota:g.nota,raw:g.raw,band:g.band.k,fails:g.fails,dist:Math.round(300+r()*1500),t1:+d+(20+r()*40)*60000})}
 return out}
const bcol=k=>({c1:'var(--b1)',c2:'var(--b2)',c3:'var(--b3)',c4:'var(--b4)'}[k]||'var(--b5)');
function tablero(){const vis=visEvals();const real=vis.length>0;const all=real?vis:sample();$('#sampleNote').classList.toggle('hide',real);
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
 if(a==='del'){if(!b.dataset.sure){b.dataset.sure=1;b.textContent='¿Seguro? Pulse otra vez';return}const q=cfg.tpls.splice(box.dataset.t,1)[0];if(q)cfg.quitadas=[...new Set((cfg.quitadas||[]).concat(q.id))]}plantillas()});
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
 $('#tOps2').innerHTML='<thead><tr><th>Código</th><th>Nombre</th><th>Cédula</th><th>Fincas</th><th>Labores</th><th>Estado</th></tr></thead><tbody>'+(r.length?r.map(o=>`<tr data-op="${esc(o.id)}"><td class="num">${esc(o.cod)}</td><td><b>${esc(opName(o))}</b></td><td class="num">${esc(o.ced)}</td><td>${(o.fincas||[]).map(f=>`<span class="pill">${esc(f)}</span>`).join('')||'<span class="pill off">Todas</span>'}</td><td>${o.act!==false?'<span class="pill">Activo</span>':'<span class="pill off">Inactivo</span>'}</td></tr>`).join(''):'<tr><td colspan="5">No hay operarios con ese filtro.</td></tr>')+'</tbody>'}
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
function usuarios(){$('#tUsers').innerHTML='<thead><tr><th>Nombre</th><th>Usuario</th><th>Rol y permisos</th><th>Fincas</th><th>Labores</th><th>Estado</th></tr></thead><tbody>'+cfg.users.map(u=>`<tr data-u="${esc(u.id)}"><td><b>${esc(u.nombre)}</b>${u.id===me.id?' <span class="mini">(usted)</span>':''}</td><td>${esc(u.usuario)}</td><td>${u.super?'<span class="pill su">Superusuario · todo</span>':PERMS.filter(p=>u.perms&&u.perms[p[0]]).map(p=>`<span class="pill">${esc(p[1])}</span>`).join('')||'<span class="pill off">Sin permisos</span>'}</td><td>${u.super||!(u.fincas||[]).length?'<span class="pill off">Todas</span>':u.fincas.map(f=>`<span class="pill">${esc(f)}</span>`).join('')}</td><td>${u.super||!(u.labs||[]).length?'<span class="pill off">Todas</span>':`<span class="pill">${u.labs.filter(id=>cfg.tpls.some(t=>t.id===id)).length} labores</span>`}</td><td>${u.act!==false?'<span class="pill">Activo</span>':'<span class="pill off">Inactivo</span>'}</td></tr>`).join('')+'</tbody>'}
function userForm(u,preset){const nuevo=!u;u=u||{id:uid(),nombre:'',usuario:'',super:false,perms:preset||{evaluar:true},fincas:[],act:true};
 $('#uForm').innerHTML=`<h3>${nuevo?'Nuevo usuario':'Editar usuario'}</h3><div class="grid g2"><label>Nombre completo<input id="uNom" value="${esc(u.nombre)}" required autocomplete="off"></label><label>Usuario para entrar<input id="uUsr" value="${esc(u.usuario)}" required autocapitalize="none" autocomplete="off"></label><label>${nuevo?'Contraseña':'Nueva contraseña (vacío = no cambiar)'}<input id="uPw" type="password" autocomplete="new-password" ${nuevo?'required':''}></label><label>Repita la contraseña<input id="uPw2" type="password" autocomplete="new-password"></label></div>
 <label class="chk"><input type="checkbox" id="uSu" ${u.super?'checked':''}> <b>Superusuario</b>: acceso a todo y puede crear usuarios y dar permisos</label>
 <div id="uPermsW" ${u.super?'class="hide"':''}><b>Permisos</b><div class="perms">${PERMS.map(p=>`<label><input type="checkbox" data-p="${p[0]}" ${u.perms&&u.perms[p[0]]?'checked':''}>${esc(p[1])}</label>`).join('')}</div>
 <b>Fincas que puede ver</b><span class="mini"> Sin marcar = todas</span><div class="perms">${Object.keys(cfg.fincas).map(f=>`<label><input type="checkbox" data-f="${esc(f)}" ${(u.fincas||[]).includes(f)?'checked':''}>${esc(f)}</label>`).join('')}</div>
 <div class="row between" style="margin:10px 0 0"><span><b>Labores que puede evaluar</b><span class="mini"> Sin marcar = todas</span></span><span class="row"><button type="button" class="btn sm" id="uLabAll">Todas</button><button type="button" class="btn sm" id="uLabNone">Ninguna</button></span></div><div class="perms">${cfg.tpls.map(t=>`<label><input type="checkbox" data-l="${esc(t.id)}" ${(u.labs||[]).includes(t.id)?'checked':''}>${esc(t.nombre)}</label>`).join('')}</div></div>
 <label class="chk"><input type="checkbox" id="uAct" ${u.act!==false?'checked':''}> Activo (puede entrar)</label><p class="lerr" id="uErr"></p>
 <div class="row end"><button class="btn" value="cancel" formnovalidate>Cancelar</button><button class="btn pri" value="ok">Guardar</button></div>`;
 $('#uSu').onchange=e=>$('#uPermsW').classList.toggle('hide',e.target.checked);
 $('#uLabAll').onclick=()=>$('#uForm').querySelectorAll('[data-l]').forEach(x=>x.checked=true);$('#uLabNone').onclick=()=>$('#uForm').querySelectorAll('[data-l]').forEach(x=>x.checked=false);
 $('#uForm').onsubmit=async e=>{if(e.submitter&&e.submitter.value!=='ok')return;e.preventDefault();const err=m=>{$('#uErr').textContent=m};
  const nombre=$('#uNom').value.trim(),usuario=$('#uUsr').value.trim(),pw=$('#uPw').value,su=$('#uSu').checked,act=$('#uAct').checked;
  if(!nombre||!usuario)return err('Escriba nombre y usuario');const dup=findUser(usuario);if(dup&&dup.id!==u.id)return err('Ese usuario ya existe');
  if(pw||nuevo){if(pw.length<6)return err('La contraseña debe tener al menos 6 caracteres');if(pw!==$('#uPw2').value)return err('Las contraseñas no coinciden')}
  const supers=cfg.users.filter(x=>x.super&&x.act!==false&&x.id!==u.id).length;if(!nuevo&&u.super&&(!su||!act)&&!supers)return err('Debe quedar al menos un superusuario activo');
  if(u.id===me.id&&!act)return err('No puede desactivar su propio usuario');
  const oldUsr=nuevo?'':u.usuario;if(!nuevo&&!pw&&act&&u.usuario.toLowerCase()!==usuario.toLowerCase())return err('Al cambiar el usuario escriba también una contraseña, para que pueda entrar desde otros equipos');
  Object.assign(u,{nombre,usuario,super:su,act,perms:Object.fromEntries([...$('#uForm').querySelectorAll('[data-p]')].map(x=>[x.dataset.p,x.checked])),fincas:su?[]:[...$('#uForm').querySelectorAll('[data-f]:checked')].map(x=>x.dataset.f),labs:su?[]:[...$('#uForm').querySelectorAll('[data-l]:checked')].map(x=>x.dataset.l)});
  if(pw)Object.assign(u,await hashPass(pw));if(nuevo)cfg.users.push(u);await saveCfg();
  if(dbxOn()){try{if(oldUsr&&oldUsr.toLowerCase()!==usuario.toLowerCase())await accQueue({id:await accId(oldUsr),del:true});if(!act)await accQueue({id:await accId(usuario),del:true});else if(pw){await accQueue(await sealFor(usuario,pw));localStorage.setItem('evl_acc_'+u.id+'_'+String(u.hash).slice(0,10),'1')}}catch(x){console.warn(x)}}$('#udlg').close();if(u.id===me.id){me=u;applyMe()}usuarios();toast(nuevo?'Usuario creado':'Usuario actualizado')};
 $('#udlg').showModal();setTimeout(()=>$('#uNom').focus(),50)}
$('#bNewUser').onclick=()=>userForm();
$('#bNewEvr').onclick=()=>userForm(null,{evaluar:true,mapa:true,historial:true});
$('#tUsers').onclick=e=>{const tr=e.target.closest('tr[data-u]');if(tr)userForm(cfg.users.find(u=>u.id===tr.dataset.u))};
document.addEventListener('click',e=>{const b=e.target.closest('dialog button[value=cancel]');if(b){e.preventDefault();b.closest('dialog').close()}});

/* ================= inicio de sesión ================= */
/* Llavero de acceso: en Dropbox (archivo acceso/acceso.json, publicado como enlace de solo lectura) cada usuario tiene una entrada
   con la conexión a Dropbox cifrada con SU contraseña (AES-GCM, clave PBKDF2 de 310 000 vueltas). El nombre de usuario va como huella.
   Así un teléfono o navegador nuevo solo pide usuario y contraseña: abre su entrada, se conecta a Dropbox y baja todo. */
const ACCESO_URL='https://dl.dropboxusercontent.com/scl/fi/o2w937xq6zx76gipewzw4/acceso.json?rlkey=157iu0j0hyduslgujyjq8deiw&dl=1';
const ACC_PATH='/acceso/acceso.json';
const b64e=u8=>{let s='';u8.forEach(b=>s+=String.fromCharCode(b));return btoa(s)};
const b64d=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const accId=u=>sha('evl-usuario:'+String(u).trim().toLowerCase());
async function aesKey(pass,salt){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveKey']);return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(salt),iterations:310000},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function sealFor(usuario,pass){const salt=hex(crypto.getRandomValues(new Uint8Array(16)));const iv=crypto.getRandomValues(new Uint8Array(12));
 const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},await aesKey(pass,salt),new TextEncoder().encode(JSON.stringify({key:dbxKey(),refresh:cfg.dbx.refresh}))));
 return{id:await accId(usuario),salt,iv:b64e(iv),ct:b64e(ct)}}
async function openFor(en,pass){try{const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64d(en.iv)},await aesKey(pass,en.salt),b64d(en.ct));return JSON.parse(new TextDecoder().decode(pt))}catch(e){return null}}
async function accQueue(op){const q=(await DB.get('kv','accPend'))||[];const i=q.findIndex(x=>x.id===op.id);if(i>=0)q.splice(i,1);q.push(op);await DB.put('kv',q,'accPend');syncSoon(1500)}
async function accFlush(){const q=(await DB.get('kv','accPend'))||[];if(!q.length)return;let doc={v:1,c:[]};
 try{doc=await (await dbxDown(ACC_PATH)).json()}catch(e){if(e.status!==409)throw e}
 for(const op of q){doc.c=(doc.c||[]).filter(x=>x.id!==op.id);if(!op.del)doc.c.push(op)}
 await dbxUp(ACC_PATH,new Blob([JSON.stringify(doc)],{type:'application/json'}));await DB.put('kv',[],'accPend')}
async function accFetch(){if(!ACCESO_URL)return null;const r=await fetch(ACCESO_URL+(ACCESO_URL.includes('?')?'&':'?')+'t='+Date.now(),{cache:'no-store'});if(!r.ok)throw new Error('acceso '+r.status);return r.json()}
/* Guarda (cifrada) la entrada de acceso de un usuario cuando se conoce su contraseña: al entrar o al crearlo/cambiarla. */
async function accRemember(u,pw){if(!dbxOn()||!u)return;const flag='evl_acc_'+u.id+'_'+String(u.hash).slice(0,10);if(localStorage.getItem(flag))return;await accQueue(await sealFor(u.usuario,pw));localStorage.setItem(flag,'1')}
/* Conecta este equipo a la nube con la entrada de acceso del usuario y baja todo: configuración, operarios, mapas y evaluaciones. */
async function cloudJoin(usuario,pw){let d;try{d=await accFetch()}catch(x){return 'net'}
 const id=await accId(usuario);const mine=d&&(d.c||[]).find(x=>x.id===id);if(!mine)return 'none';const cr=await openFor(mine,pw);if(!cr)return 'bad';
 cfg.dbx={key:cr.key,refresh:cr.refresh,desde:new Date().toISOString()};await DB.put('kv',cfg,'cfg');$('#lBtn').textContent='Descargando datos…';
 try{await syncCfg();await DB.put('kv',cfg,'cfg');fillAll();await loadMaps();await pullEvals();await DB.put('kv',cfg,'cfg')}catch(x){console.warn(x);return 'net'}return 'ok'}
let setupMode=false;
async function showLogin(){$('#login').classList.remove('hide');$('#lErr').textContent='';$('#lPass').value='';$('#lPass2').value='';
 let hay=cfg.users.length>0,sinRed=false;
 if(!hay){try{const d=await accFetch();hay=!!(d&&d.c&&d.c.length)}catch(e){sinRed=true;hay=true}}
 setupMode=!hay&&!ACCESO_URL; // con la nube configurada nunca se vuelve a crear el primer usuario
 $('#lTitle').textContent=setupMode?'Crear superusuario':'Iniciar sesión';
 $('#lSub').textContent=setupMode?'':(!cfg.users.length?(sinRed?'Conéctese a internet para entrar la primera vez.':''):'');
 $('#lNameW').classList.toggle('hide',!setupMode);$('#lPass2W').classList.toggle('hide',!setupMode);$('#lImp').classList.toggle('hide',!setupMode);
 $('#lBtn').textContent=setupMode?'Crear y entrar':'Entrar';$('#lPass').autocomplete=setupMode?'new-password':'current-password';
 if(setupMode){$('#lName').value=$('#lName').value||'John S';$('#lUser').value=$('#lUser').value||'John S'}else $('#lUser').value=localStorage.getItem('evl_lastUser')||'';
 setTimeout(()=>(setupMode||!$('#lUser').value?$('#lUser'):$('#lPass')).focus(),50)}
async function checkLocal(usuario,pw){const u=findUser(usuario);if(!u||u.act===false||!u.hash)return null;const h=await hashPass(pw,u.salt);return h.hash===u.hash?u:null}
$('#loginForm').onsubmit=async e=>{e.preventDefault();const err=m=>{$('#lErr').textContent=m};const usuario=$('#lUser').value.trim(),pw=$('#lPass').value;
 if(!crypto.subtle)return err('Abra la app desde su dirección https para poder entrar.');
 if(setupMode){const nombre=$('#lName').value.trim();if(!nombre||!usuario)return err('Escriba nombre y usuario');if(pw.length<6)return err('La contraseña debe tener al menos 6 caracteres');if(pw!==$('#lPass2').value)return err('Las contraseñas no coinciden');
  const u=Object.assign({id:uid(),nombre,usuario,super:true,perms:{},fincas:[],act:true},await hashPass(pw));cfg.users.push(u);await saveCfg();return enter(u)}
 $('#lBtn').disabled=true;$('#lBtn').textContent='Entrando…';
 try{let u=await checkLocal(usuario,pw);
  if(navigator.onLine&&(!u||!dbxOn())){
   if(!dbxOn()){$('#lBtn').textContent='Conectando con la nube…';const j=await cloudJoin(usuario,pw);
    if(j==='ok'){u=await checkLocal(usuario,pw)}
    else if(!u)return err(j==='net'?'No se pudo llegar a la nube. Revise el internet e intente de nuevo.':j==='bad'?'Usuario o contraseña incorrectos':'Este usuario aún no está activado. En el computador donde ya trabaja, acepte «Activar su usuario en el celular».');
    else toast('Este equipo todavía no está conectado a la nube: en el computador acepte «Activar su usuario en el celular».')}
   else{$('#lBtn').textContent='Descargando datos…';try{await syncCfg();await DB.put('kv',cfg,'cfg');fillAll();await pullEvals();await DB.put('kv',cfg,'cfg')}catch(x){console.warn(x)}u=await checkLocal(usuario,pw)}}
  if(!u)return err(navigator.onLine||cfg.users.length?'Usuario o contraseña incorrectos':'Sin internet: la primera vez en este equipo necesita señal.');
  accRemember(u,pw).catch(()=>{});enter(u)}
 finally{$('#lBtn').disabled=false;if(!setupMode)$('#lBtn').textContent='Entrar'}};
function enter(u){me=u;localStorage.setItem('evl_sess',u.id);localStorage.setItem('evl_lastUser',u.usuario);$('#login').classList.add('hide');applyMe();
 route();syncUI();syncSoon(1500);setTimeout(accCheck,4000);if(draft){location.hash='#evaluar';showRun();keepAwake(true);if(draft.evrId&&draft.evrId!==me.id)toast('Hay una evaluación en curso de otro usuario en este equipo')}}
function applyMe(){$('#meName').textContent=me.nombre;$('#meRole').textContent=me.super?'Superusuario':'Usuario';
 $('#uName').textContent=me.nombre;$('#uRole').textContent=me.super?'Superusuario':'Usuario';$('#uIni').textContent=String(me.nombre||me.usuario||'?').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase();$('#uDatos').classList.toggle('hide',!can(VIEW_PERM.datos));$('#uBtn').classList.remove('hide');
 document.querySelectorAll('#nav a').forEach(a=>{const v=a.getAttribute('href').slice(1);a.classList.toggle('hide',!can(VIEW_PERM[v]))});
 $('#cfgCard').classList.toggle('hide',!me.super);fillAll()}
const uMenu=open=>{$('#uMenu').classList.toggle('hide',!open);$('#uBtn').setAttribute('aria-expanded',open)};
$('#uBtn').onclick=e=>{e.stopPropagation();uMenu($('#uMenu').classList.contains('hide'))};
document.addEventListener('click',e=>{if(!e.target.closest('#uMenu'))uMenu(false);else if(e.target.closest('a,button'))setTimeout(()=>uMenu(false),0)});
/* Pide la contraseña una sola vez a quien ya tiene la sesión abierta y todavía no tiene su entrada de acceso en la nube */
let accAsked=false;
async function accCheck(){if(accAsked||!me||!dbxOn()||!navigator.onLine||!ACCESO_URL)return;accAsked=true;
 if(localStorage.getItem('evl_acc_'+me.id+'_'+String(me.hash).slice(0,10)))return;
 try{const d=await accFetch();const id=await accId(me.usuario);if((d.c||[]).some(x=>x.id===id)){localStorage.setItem('evl_acc_'+me.id+'_'+String(me.hash).slice(0,10),'1');return}}catch(e){accAsked=false;return}
 $('#accErr').textContent='';$('#accPw').value='';$('#accdlg').showModal();setTimeout(()=>$('#accPw').focus(),50)}
$('#accForm').onsubmit=async e=>{if(e.submitter&&e.submitter.value!=='ok')return;e.preventDefault();const u=await checkLocal(me.usuario,$('#accPw').value);
 if(!u){$('#accErr').textContent='Contraseña incorrecta';return}await accRemember(u,$('#accPw').value);$('#accdlg').close();syncSoon(300);toast('Listo: ya puede entrar desde cualquier celular con su usuario y contraseña')};
const logout=()=>{uMenu(false);if(draft){toast('Termine o descarte la evaluación en curso antes de salir');return}me=null;localStorage.removeItem('evl_sess');showLogin()};
$('#bLogout').onclick=logout;$('#bLogout2').onclick=logout;
$('#lImpFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const p=JSON.parse(await f.text());if(p.tipo!=='evaluaciones-config')throw 0;await applyConfig(p);toast('Configuración cargada: ya puede entrar');showLogin()}catch(err){$('#lErr').textContent='Ese archivo no es una configuración válida'}};
async function applyConfig(p){const c=p.cfg||{};for(const k of ['fincas','tpls','ops','users','bands','zeroCrit','geo','geoVer'])if(c[k]!==undefined)cfg[k]=c[k];if(c.dbx&&c.dbx.refresh)cfg.dbx={key:c.dbx.key,refresh:c.dbx.refresh,desde:c.dbx.desde};if(p.lotes){for(const [f,ls] of Object.entries(p.lotes))cfg.fincas[f]=[...new Set(ls.concat(cfg.fincas[f]||[]))].sort((a,b)=>a.localeCompare(b,'es',{numeric:true}))}if(p.opsMerge){for(const o of p.opsMerge)if(!cfg.ops.some(x=>String(x.cod).toLowerCase()===String(o.cod).toLowerCase()&&o.cod))cfg.ops.push(o)}await saveCfg();fillAll()}
$('#geoFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;try{const fc=parseGeo(await f.text(),f.name);const F=$('#dFinca').value;cfg.geo[F]=fc;const names=fc.features.map(x=>x.properties.name);cfg.fincas[F]=[...new Set((cfg.fincas[F]||[]).concat(names))];await saveCfg();fillAll();fincas();toast(fc.features.length+' lotes cargados en '+F)}catch(err){toast(err.message||'No se pudo leer el mapa')}};

/* ================= respaldo ================= */
const b64=blob=>new Promise(r=>{const fr=new FileReader();fr.onload=()=>r(fr.result);fr.readAsDataURL(blob)});
async function exportar(soloNuevo){const list=soloNuevo?evals.filter(e=>!e.exp):evals;if(!list.length){toast('No hay evaluaciones para exportar');return}
 const fotos=[];for(const e of list)for(const f of await DB.byEv(e.id))fotos.push({id:f.id,ev:f.ev,t:f.t,lat:f.lat,lng:f.lng,data:await b64(f.blob)});
 download(`paquete-evaluaciones-${($('#fEvr').value||'equipo').replace(/\W+/g,'_')}-${today()}.json`,JSON.stringify({tipo:'evaluaciones-campo',v:1,creado:new Date().toISOString(),cfg:{geo:cfg.geo},evals:list,fotos}),'application/json');
 for(const e of list){e.exp=true;await DB.put('evals',e)}datos();toast(list.length+' evaluaciones exportadas')}
$('#bExpAll').onclick=()=>exportar(false);$('#bExpNew').onclick=()=>exportar(true);
$('#bExpGeo').onclick=()=>{const fc={type:'FeatureCollection',features:evals.filter(e=>(e.track||[]).length).flatMap(e=>{const p={finca:e.finca,lote:e.lote,labor:e.labor,evaluador:e.evr,operario:e.op,fecha:e.fecha,nota:e.nota,calificacion:e.bandN};const c=e.track.map(t=>[t[1],t[0]]);return[{type:'Feature',properties:Object.assign({tipo:'recorrido'},p),geometry:{type:'LineString',coordinates:c}},{type:'Feature',properties:Object.assign({tipo:'inicio'},p),geometry:{type:'Point',coordinates:c[0]}},{type:'Feature',properties:Object.assign({tipo:'fin'},p),geometry:{type:'Point',coordinates:c[c.length-1]}}]})};download('recorridos-'+today()+'.geojson',JSON.stringify(fc),'application/geo+json')};
$('#bExpCfg').onclick=()=>{if(!me.super)return;download('configuracion-evaluaciones-'+today()+'.json',JSON.stringify({tipo:'evaluaciones-config',v:1,creado:new Date().toISOString(),por:me.nombre,cfg:Object.assign({},cfg,{dbx:cfg.dbx?{key:cfg.dbx.key,refresh:cfg.dbx.refresh,desde:cfg.dbx.desde}:null})}),'application/json');toast('Configuración exportada. Impórtela una vez en cada teléfono.'+(dbxOn()?' Incluye la conexión a Dropbox: guárdela en un lugar privado.':''))};
$('#impFile').onchange=async e=>{let n=0,nf=0;for(const file of e.target.files){try{const p=JSON.parse(await file.text());
  if(p.tipo==='evaluaciones-config'){if(!me.super){toast('Solo un superusuario puede cargar configuración');continue}const keepMe=me.id;await applyConfig(p);if(!cfg.users.some(u=>u.id===keepMe&&u.act!==false&&u.super)){if(p.cfg&&p.cfg.users){cfg.users.push(me);await saveCfg()}}toast('Configuración cargada');continue}
  if(p.tipo!=='evaluaciones-campo')throw 0;
  for(const ev of p.evals||[]){if(!evals.some(x=>x.id===ev.id)){await DB.put('evals',ev);evals.push(ev);n++}}
  for(const f of p.fotos||[]){if(await DB.get('fotos',f.id))continue;const blob=await (await fetch(f.data)).blob();await DB.put('fotos',{id:f.id,ev:f.ev,t:f.t,lat:f.lat,lng:f.lng,blob});nf++}
  if(p.cfg&&p.cfg.geo)for(const k in p.cfg.geo)if(!cfg.geo[k])cfg.geo[k]=p.cfg.geo[k];}catch(err){toast('El archivo '+file.name+' no es un paquete válido')}}
 e.target.value='';await saveCfg();datos();toast(`Importadas ${n} evaluaciones y ${nf} fotos`)};
async function datos(){syncUI();const pend=evals.filter(e=>!e.exp).length;$('#expInfo').textContent=`${evals.length} evaluaciones en este equipo, ${pend} sin exportar.`;
 let t='';try{const s=await navigator.storage.estimate();t=`Usado ${(s.usage/1048576).toFixed(1)} MB de ${(s.quota/1048576).toFixed(0)} MB disponibles.`;if(navigator.storage.persisted&&await navigator.storage.persisted())t+=' Datos protegidos.'}catch(e){}$('#storeInfo').textContent=t||'Datos guardados en el navegador de este equipo.'}
$('#bPersist').onclick=async()=>{try{const ok=await navigator.storage.persist();toast(ok?'Datos protegidos del borrado automático':'El navegador no lo permitió; instale la app en la pantalla de inicio')}catch(e){toast('No disponible en este navegador')}datos()};

/* ================= visibilidad por finca ================= */
function visEvals(){if(!me||me.super||!me.fincas||!me.fincas.length)return evals;return evals.filter(e=>me.fincas.includes(e.finca))}
function syncIcon(e){return e.remote?'<span class="pill su" title="Hecha en otro teléfono">☁ otro equipo</span>':e.sync?'<span class="pill" title="Guardada en Dropbox">☁</span>':dbxOn()?'<span class="pill off" title="Se sube sola cuando haya internet">por subir</span>':''}

/* ================= Dropbox: guarda evaluaciones, fotos y recorridos en la nube =================
   Cada teléfono trabaja sin internet. Cuando hay señal sube lo pendiente a la carpeta de la app en Dropbox
   y baja lo que hicieron los demás teléfonos. La configuración (usuarios, operarios, labores, fincas, mapas)
   también se comparte por ahí. La conexión usa OAuth con PKCE: no hay ninguna clave secreta en el código. */
const DBX_KEY='op9snb8kuor4s1r'; // app "Evaluaciones Campo" (carpeta propia en Dropbox › Aplicaciones)
const DBX={tok:null,exp:0,busy:false,err:''};
const dbxKey=()=>(cfg.dbx&&cfg.dbx.key)||DBX_KEY;
function dbxOn(){return !!(cfg.dbx&&cfg.dbx.refresh&&dbxKey())}
const REDIR=()=>location.origin+location.pathname;
const b64u=buf=>btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const hdrJson=o=>JSON.stringify(o).replace(/[\u007f-￿]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
const safeName=s=>String(s||'').replace(/[\\/:*?"<>|#%]+/g,'-').replace(/\s+/g,' ').trim().slice(0,100);
async function dbxConnect(){const key=($('#dbxKey').value||'').trim()||dbxKey();if(!key){toast('Escriba la clave (App key) de la app de Dropbox');return}
 if(!navigator.onLine){toast('Necesita internet para conectar Dropbox');return}
 const ver=b64u(crypto.getRandomValues(new Uint8Array(48)));const ch=b64u(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ver)));
 sessionStorage.setItem('dbx_pkce',JSON.stringify({ver,key}));
 location.href='https://www.dropbox.com/oauth2/authorize?'+new URLSearchParams({client_id:key,response_type:'code',code_challenge:ch,code_challenge_method:'S256',token_access_type:'offline',redirect_uri:REDIR()})}
async function dbxReturn(){const q=new URLSearchParams(location.search);if(!q.has('code')&&!q.has('error'))return;const st=JSON.parse(sessionStorage.getItem('dbx_pkce')||'null');sessionStorage.removeItem('dbx_pkce');history.replaceState(null,'',REDIR()+'#datos');
 if(q.has('error')){toast('Dropbox no se conectó: '+(q.get('error_description')||q.get('error')));return}if(!st)return;
 try{const r=await fetch('https://api.dropboxapi.com/oauth2/token',{method:'POST',body:new URLSearchParams({code:q.get('code'),grant_type:'authorization_code',client_id:st.key,code_verifier:st.ver,redirect_uri:REDIR()})});const j=await r.json();if(!j.refresh_token)throw new Error(j.error_description||j.error||'sin permiso');
  cfg.dbx={key:st.key,refresh:j.refresh_token,desde:new Date().toISOString()};DBX.tok=j.access_token;DBX.exp=Date.now()+((j.expires_in||14400)-60)*1000;await DB.put('kv',cfg,'cfg');toast('Dropbox conectado. Ahora exporte la configuración para los teléfonos.')}catch(e){toast('No se pudo conectar Dropbox: '+e.message)}}
async function dbxTok(){if(DBX.tok&&Date.now()<DBX.exp)return DBX.tok;
 const r=await fetch('https://api.dropboxapi.com/oauth2/token',{method:'POST',body:new URLSearchParams({grant_type:'refresh_token',refresh_token:cfg.dbx.refresh,client_id:dbxKey()})});const j=await r.json().catch(()=>({}));
 if(!j.access_token){const e=new Error(j.error==='invalid_grant'?'El permiso de Dropbox fue retirado: un superusuario debe volver a conectarlo':(j.error_description||'Sin acceso a Dropbox'));e.auth=true;throw e}
 DBX.tok=j.access_token;DBX.exp=Date.now()+((j.expires_in||14400)-60)*1000;return DBX.tok}
async function dbxFetch(url,opt){const r=await fetch(url,{method:'POST',body:opt.body,headers:Object.assign({Authorization:'Bearer '+await dbxTok()},opt.headers)});if(r.status===401)DBX.tok=null;if(!r.ok){const e=new Error(await r.text());e.status=r.status;throw e}return r}
const dbxRpc=(ep,body)=>dbxFetch('https://api.dropboxapi.com/2/'+ep,{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(r=>r.json());
const dbxUp=(path,data)=>dbxFetch('https://content.dropboxapi.com/2/files/upload',{headers:{'Content-Type':'application/octet-stream','Dropbox-API-Arg':hdrJson({path,mode:'overwrite',mute:true})},body:data}).then(r=>r.json());
const dbxDown=path=>dbxFetch('https://content.dropboxapi.com/2/files/download',{headers:{'Dropbox-API-Arg':hdrJson({path})}});
const SHARED=['fincas','tpls','ops','users','bands','zeroCrit','geo','geoVer','borradas','quitadas'];
const sharedCfg=()=>{const o={};SHARED.forEach(k=>o[k]=cfg[k]);return o};
const sha=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const canEditCfg=()=>!!me&&(me.super||can('operarios')||can('labores')||can('fincas'));
async function syncCfg(force){const d=cfg.dbx,P='/config/configuracion.json';const h=await sha(JSON.stringify(sharedCfg()));let meta=null;
 try{meta=await dbxRpc('files/get_metadata',{path:P})}catch(e){if(e.status!==409)throw e}
 const changed=h!==d.cfgHash;
 if(meta&&meta.rev!==d.cfgRev&&(!changed||!d.cfgHash||!canEditCfg()||force)){
  const remote=await (await dbxDown(P)).json();SHARED.forEach(k=>{if(remote[k]!==undefined)cfg[k]=remote[k]});
  if(me&&!cfg.users.some(u=>u.id===me.id))cfg.users.push(me);if(me)me=cfg.users.find(u=>u.id===me.id);
  d.cfgRev=meta.rev;d.cfgHash=await sha(JSON.stringify(sharedCfg()));return 'down'}
 if(meta&&meta.rev!==d.cfgRev&&changed&&canEditCfg()){
  /* Otro equipo cambió la nube y este también: se combinan. Lo de la nube manda; lo nuevo de este equipo se agrega. */
  const remote=await (await dbxDown(P)).json();const byId=(r,l)=>{const ids=new Set((r||[]).map(x=>x.id));return (r||[]).concat((l||[]).filter(x=>!ids.has(x.id)))};
  ['tpls','ops','users'].forEach(k=>{if(remote[k])cfg[k]=byId(remote[k],cfg[k])});
  ['fincas','geo'].forEach(k=>{if(remote[k])cfg[k]=Object.assign({},cfg[k],remote[k])});
  if(remote.borradas)cfg.borradas=byId(remote.borradas,cfg.borradas);
  /* Labores, operarios o usuarios quitados en otro equipo no vuelven a aparecer. */
  const q=new Set((remote.quitadas||[]).concat(cfg.quitadas||[]));cfg.quitadas=[...q];['tpls','ops','users'].forEach(k=>{cfg[k]=(cfg[k]||[]).filter(x=>!q.has(x.id))});['bands','zeroCrit'].forEach(k=>{if(remote[k]!==undefined)cfg[k]=remote[k]});
  if(remote.geoVer)cfg.geoVer=remote.geoVer;if(me)me=cfg.users.find(u=>u.id===me.id)||me;
  const h2=await sha(JSON.stringify(sharedCfg()));const r=await dbxUp(P,new Blob([JSON.stringify(sharedCfg())],{type:'application/json'}));d.cfgRev=r.rev;d.cfgHash=h2;return 'down'}
 if(changed&&canEditCfg()){const r=await dbxUp(P,new Blob([JSON.stringify(sharedCfg())],{type:'application/json'}));d.cfgRev=r.rev;d.cfgHash=h;return 'up'}
 return ''}
async function pushEval(e){const fs=(await DB.byEv(e.id)).sort((a,b)=>a.t-b.t);
 const dir=`/Fotos/${e.fecha.slice(0,7)}/${safeName(`${e.fecha} ${String(e.hora||'').replace(':','h')} ${e.finca} - ${e.lote} - ${e.labor} - ${opShort(e.op)}`)} (${e.id.slice(-4)})`;const meta=[];let i=0;
 for(const f of fs){i++;if(!f.path){const r=await dbxUp(`${dir}/Foto ${pad(i)}.jpg`,f.blob);f.path=r.path_display||r.path_lower;await DB.put('fotos',f)}meta.push({id:f.id,t:f.t,lat:f.lat,lng:f.lng,path:f.path})}
 e.fotosMeta=meta;const out=Object.assign({},e);['sync','exp','remote','rev'].forEach(k=>delete out[k]);
 await dbxUp(`/datos/${e.fecha.slice(0,7)}/${e.id}.json`,new Blob([JSON.stringify(out)],{type:'application/json'}));e.sync=Date.now();await DB.put('evals',e)}
async function pullEvals(){const d=cfg.dbx;let res,n=0;
 try{res=d.cursor?await dbxRpc('files/list_folder/continue',{cursor:d.cursor}):await dbxRpc('files/list_folder',{path:'/datos',recursive:true,limit:2000})}
 catch(e){if(e.status===409&&!d.cursor)return 0;if(e.status===409&&d.cursor){d.cursor=null;return pullEvals()}throw e}
 const ents=res.entries.slice();while(res.has_more){res=await dbxRpc('files/list_folder/continue',{cursor:res.cursor});ents.push(...res.entries)}
 for(const en of ents){if(en['.tag']!=='file'||!/\.json$/i.test(en.name))continue;const id=en.name.replace(/\.json$/i,'');if(borradaIds().has(id))continue;const loc=evals.find(x=>x.id===id);if(loc&&(!loc.remote||loc.rev===en.rev))continue;
  const ev=await (await dbxDown(en.path_lower)).json();Object.assign(ev,{remote:true,sync:Date.now(),rev:en.rev});await DB.put('evals',ev);evals=evals.filter(x=>x.id!==id).concat(ev);n++}
 d.cursor=res.cursor;return n}
let syncT=null;
function syncSoon(ms){clearTimeout(syncT);syncT=setTimeout(()=>syncNow(false),ms==null?3000:ms)}
async function syncNow(manual,force){
 if(!dbxOn()){syncUI();if(manual)toast('Primero conecte Dropbox en Respaldo');return}
 if(!navigator.onLine){syncUI();if(manual)toast('Sin internet: se sincroniza sola cuando vuelva la señal');return}
 if(DBX.busy||!me)return;DBX.busy=true;DBX.err='';syncUI('Sincronizando con Dropbox…');let up=0,down=0,cf='';
 try{cf=await syncCfg(force);await applyBorradas();await accFlush();if(me.super)await delFlush();
  for(const e of evals.filter(x=>!x.sync&&!x.remote&&!borradaIds().has(x.id))){await pushEval(e);up++;syncUI(`Subiendo a Dropbox… ${up}`)}
  down=await pullEvals();cfg.dbx.last=Date.now();await DB.put('kv',cfg,'cfg');
 }catch(err){DBX.err=err.auth?err.message:'No se pudo sincronizar con Dropbox; se reintenta sola.';console.warn('Dropbox',err)}
 DBX.busy=false;syncUI();
 if(cf==='down'&&me){applyMe()}
 if((up||down||cf==='down')&&!(draft&&location.hash==='#evaluar'))route();
 if(manual&&!DBX.err)toast(`Dropbox al día: ${up} subidas, ${down} recibidas`)}
function syncUI(msg){const pend=evals.filter(e=>!e.sync&&!e.remote).length;
 const t=msg||(!dbxOn()?'Dropbox sin conectar: los datos quedan en este teléfono':DBX.err||(pend?`${pend} evaluaci${pend===1?'ón':'ones'} por subir a Dropbox${navigator.onLine?'':' cuando haya internet'}`:'Todo guardado en Dropbox'+(cfg.dbx&&cfg.dbx.last?' · '+hhmm(cfg.dbx.last):'')));
 document.querySelectorAll('.syncTxt').forEach(x=>x.textContent=t);$('#syncSide').classList.toggle('on',dbxOn()&&!pend&&!DBX.err);
 const on=dbxOn(),su=!!(me&&me.super);
 $('#dbxInfo').textContent=on?`Conectado desde ${cfg.dbx.desde?cfg.dbx.desde.slice(0,10):'—'}. Las evaluaciones, fotos y recorridos se suben solos a su Dropbox (carpeta Aplicaciones) cuando hay internet, y se ven desde cualquier teléfono. Usuarios, operarios, labores y mapas también se comparten.`:'Sin conectar. '+(su?'Escriba la clave de la app de Dropbox y pulse Conectar. Después exporte la configuración e impórtela una vez en cada teléfono.':'Un superusuario debe conectarlo.');
 $('#dbxSetup').classList.toggle('hide',on||!su||!!DBX_KEY);$('#bDbx').classList.toggle('hide',on||!su);$('#bDbxOff').classList.toggle('hide',!on||!su);$('#bSync').classList.toggle('hide',!on)}
$('#bDbx').onclick=dbxConnect;$('#bSync').onclick=()=>syncNow(true);
/* Actualizar datos: baja la configuración de la nube (labores, operarios, usuarios) y la versión nueva de la app. */
$('#bRefresh').onclick=async()=>{uMenu(false);if(!dbxOn()||!navigator.onLine){toast('Necesita internet para actualizar');return}
 cfg.dbx.cfgRev=null;toast('Actualizando datos…');while(DBX.busy)await new Promise(r=>setTimeout(r,300));await syncNow(true,true);await DB.put('kv',cfg,'cfg');
 try{const rg=await navigator.serviceWorker?.getRegistration();if(rg)await rg.update()}catch(e){}
 if(!draft)location.reload();else toast(`Listo: ${cfg.tpls.length} labores, ${cfg.ops.length} operarios`)};
/* Al volver a la app: sincroniza y busca versión nueva. */
document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible')return;if(me)syncSoon(800);navigator.serviceWorker?.getRegistration().then(r=>r&&r.update()).catch(()=>{})});
$('#bDbxOff').onclick=async e=>{const b=e.currentTarget;if(!b.dataset.sure){b.dataset.sure=1;b.textContent='¿Desconectar este equipo? Pulse otra vez';return}delete b.dataset.sure;b.textContent='Desconectar';cfg.dbx=null;DBX.tok=null;await DB.put('kv',cfg,'cfg');syncUI();toast('Dropbox desconectado en este equipo')};
addEventListener('online',()=>syncSoon(1500));addEventListener('offline',()=>syncUI());
setInterval(()=>{if(!DBX.busy&&me)syncNow(false)},120000);

/* ================= reporte (como el informe de Viesfrut, con los datos de esta app) ================= */
const MESL=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
const MES3=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const TRIM=['ene–mar','abr–jun','jul–sep','oct–dic'];
const triOf=f=>f.slice(0,4)+'-T'+(Math.floor((+f.slice(5,7)-1)/3)+1);
const triLbl=k=>'T'+k.slice(-1)+' '+k.slice(0,4);
const mesLbl=k=>MESL[+k.slice(5)-1]+' '+k.slice(0,4);
const fdl=s=>{const p=String(s).split('-');return p.length<3?s:`${+p[2]} ${MES3[p[1]-1]} ${p[0]}`};
const P1=v=>v==null?'—':(Math.round(v*10)/10).toString().replace('.',',')+'%';
const bk=v=>{const b=bandOf(v);return b?b.k:'none'};
const chipK=(k,txt)=>{const b=cfg.bands.find(x=>x.k===k);return b?`<span class="chip ${b.k}">${esc(b.ic||'')} ${esc(txt||b.n)}</span>`:`<span class="chip none">– ${esc(txt||'Sin calificar')}</span>`};
let rsel={y:'',m:'',w:'',d:'',f:'',a:'',l:''},rTab='resumen',rBand=null,rLote=null,rTrab=null;
const RK=['y','m','w','d','f','a','l'],RF={y:'anio',m:'mes',w:'tri',d:'fecha',f:'finca',a:'evr',l:'labor'};
function repData(){return visEvals().map(e=>({e,id:e.id,fecha:e.fecha,hora:e.hora||'',finca:e.finca,lote:e.lote,labor:e.labor,trab:opShort(e.op)||e.op,evr:e.evr,pct:e.nota,raw:e.raw,band:e.band||'none',anio:e.fecha.slice(0,4),mes:e.fecha.slice(0,7),tri:triOf(e.fecha),obs:e.obs||'',
 items:(e.crits||[]).filter(c=>c.t!=='txt').map(c=>[c.n,critScore(c,(e.ans||{})[c.id])]).filter(x=>x[1]!=null)}))}
const rfilt=(all,skip)=>all.filter(r=>RK.every(k=>k===skip||!rsel[k]||r[RF[k]]===rsel[k]));
const RLAB={y:v=>v,m:mesLbl,w:v=>triLbl(v)+' ('+TRIM[+v.slice(-1)-1]+')',d:fdl,f:v=>v,a:v=>v,l:v=>v};
function rOpts(all){for(const k of RK){const vals=[...new Set(rfilt(all,k).map(r=>r[RF[k]]))].sort((a,b)=>String(a).localeCompare(String(b),'es',{numeric:true}));if('ymwd'.includes(k))vals.reverse();
 $('#r'+k).innerHTML=`<option value="">${'dfl'.includes(k)?'Todas':'Todos'}</option>`+vals.map(v=>`<option value="${esc(v)}"${v===rsel[k]?' selected':''}>${esc(RLAB[k](v))}</option>`).join('')}}
function gaugeSvg(v){const cx=130,cy=122,r=96,sw=18;const pt=a=>[cx+r*Math.cos(Math.PI*(1-a)),cy-r*Math.sin(Math.PI*(1-a))];
 const arc=(a0,a1,c,o)=>{const[x0,y0]=pt(a0),[x1,y1]=pt(a1);return `<path d="M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}" style="stroke:${c};opacity:${o}" stroke-width="${sw}" fill="none"/>`};
 const bs=cfg.bands.slice().sort((a,b)=>a.min-b.min);let s='';bs.forEach((b,i)=>{const a0=(i?b.min:0)/100+.004,a1=(i<bs.length-1?bs[i+1].min:100)/100-.004;s+=arc(a0,a1,bcol(b.k),.28)});
 if(v!=null){const a=Math.max(.006,Math.min(1,v/100));s+=arc(0,a,bcol(bk(v)),1);const[nx,ny]=pt(a);s+=`<circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="7" fill="#fff" stroke="#14201a" stroke-width="2"/>`}
 [0].concat(bs.slice(1).map(b=>b.min),[100]).forEach(t=>{const a=t/100;const x=cx+(r+20)*Math.cos(Math.PI*(1-a)),y=cy-(r+20)*Math.sin(Math.PI*(1-a));s+=`<text x="${x.toFixed(1)}" y="${(y+4).toFixed(1)}" font-size="11" text-anchor="middle" style="fill:var(--mut)">${t}</text>`});
 return `<svg viewBox="0 0 260 140" width="100%" style="max-width:300px" aria-hidden="true">${s}</svg>`}
function evTable(list,withPrint){return '<thead><tr><th>Fecha</th><th>Finca</th><th>Lote</th><th>Labor</th><th>Trabajador</th><th>Evaluador</th><th class="num">Nota</th><th>Calificación</th><th class="num">Fotos</th>'+(withPrint?'<th class="noprint"></th>':'')+'</tr></thead><tbody>'+
 (list.length?list.slice().sort((a,b)=>(b.fecha+b.hora).localeCompare(a.fecha+a.hora)).map(r=>`<tr data-id="${esc(r.id)}"><td class="num">${esc(fdl(r.fecha))} ${esc(r.hora)}</td><td>${esc(r.finca)}</td><td>${esc(r.lote)}</td><td>${esc(r.labor)}</td><td>${esc(r.trab)}</td><td>${esc(r.evr)}</td><td class="num"><b>${r.pct==null?'—':Math.round(r.pct)}</b></td><td>${chipK(r.band)}</td><td class="num">${(r.e.fotos||[]).length}</td>${withPrint?`<td class="noprint"><button class="btn sm" data-print="${esc(r.id)}">Imprimir</button>${me&&me.super?` <button class="btn sm danger" data-del="${esc(r.id)}">Borrar</button>`:''}</td>`:''}</tr>`).join(''):'<tr><td colspan="10">Sin evaluaciones con estos filtros.</td></tr>')+'</tbody>'}
function perTxt(){return [rsel.d?fdl(rsel.d):'',rsel.w?triLbl(rsel.w):'',rsel.m?mesLbl(rsel.m):'',rsel.y&&!rsel.m&&!rsel.w?rsel.y:''].filter(Boolean).join(' · ')}
function reporte(){const all=repData();rOpts(all);const D=rfilt(all);const rated=D.filter(r=>r.pct!=null);const av=avg(rated.map(r=>r.pct));
 const uq=k=>[...new Set(D.map(r=>r[k]))];
 $('#rpSub').textContent=`${D.length} evaluaciones · ${rsel.f||'todas las fincas'} · ${perTxt()||'todo el período'}`+(rsel.a?' · '+rsel.a:'')+(rsel.l?' · '+rsel.l:'');
 $('#rpFilTxt').textContent='Impreso el '+new Date().toLocaleString('es')+' · Filtros: '+(RK.filter(k=>rsel[k]).map(k=>RLAB[k](rsel[k])).join(' · ')||'ninguno')+' · Escala: '+cfg.bands.map(b=>b.n+(b.zero?' <'+minPass()+' = 0':' '+b.min+'+')).join(' · ');
 $('#rpLeg').innerHTML=cfg.bands.map(b=>chipK(b.k,b.n+(b.zero?' <'+minPass()+' = 0':' '+b.min+(b===cfg.bands[0]?'–100':'–'+(cfg.bands[cfg.bands.indexOf(b)-1].min-1))))).join('')+chipK('none');
 // puntaje promedio frente al período anterior
 const byM=!!rsel.m,keyf=byM?(r=>r.mes):(r=>r.tri),lbl=byM?mesLbl:triLbl;const base=all.filter(r=>r.pct!=null&&['f','a','l'].every(k=>!rsel[k]||r[RF[k]]===rsel[k]));
 let KD=rated,kd='';if(rated.length){const cur=rated.map(keyf).sort().pop();if(!rsel.y&&!rsel.m&&!rsel.w&&!rsel.d)KD=rated.filter(r=>keyf(r)===cur);const kv0=avg(KD.map(r=>r.pct));
  const pk=[...new Set(base.map(keyf))].filter(k=>k<cur).sort().pop();if(pk){const d=Math.round((kv0-avg(base.filter(r=>keyf(r)===pk).map(r=>r.pct)))*10)/10;kd=`<span class="${d>0?'up':d<0?'dn':''}">${d>0?'+':''}${d.toFixed(1).replace('.',',')} pts</span> vs ${lbl(pk)}`}else kd='Sin período anterior para comparar';kd+=`<br>${lbl(cur)} · ${KD.length} calificadas`}
 const kv=avg(KD.map(r=>r.pct));$('#rpKv').textContent=kv==null?'—':kv.toFixed(1).replace('.',',');$('#rpKv').style.color=kv==null?'':bcol(bk(kv));$('#rpKd').innerHTML=kd||'Sin evaluaciones calificadas';$('#rpGauge').innerHTML=gaugeSvg(kv)+(kv==null?'':'<div>'+chipK(bk(kv))+'</div>');
 // distribución
 const keys=cfg.bands.map(b=>b.k).concat('none');const cnt={};keys.forEach(k=>cnt[k]=0);D.forEach(r=>cnt[r.band]=(cnt[r.band]||0)+1);const tot=D.length||1;
 $('#rpDist').innerHTML=keys.filter(k=>cnt[k]).map(k=>`<div style="flex:${cnt[k]};background:${bcol(k)}" title="${cnt[k]}">${cnt[k]/tot>.08?Math.round(cnt[k]/tot*100)+'%':''}</div>`).join('')||'<div style="flex:1"></div>';
 $('#rpBands').innerHTML=keys.map(k=>`<button type="button" class="kpi chip ${k}" data-band="${k}" style="display:block;white-space:normal;text-align:left;border:0;cursor:pointer;${rBand===k?'outline:3px solid var(--ink)':''}"><span>${esc((cfg.bands.find(b=>b.k===k)||{n:'Sin calificar'}).n)}</span><b>${cnt[k]}</b><span>${Math.round(cnt[k]/tot*100)}%</span></button>`).join('');
 $('#rpTiles').innerHTML=[[D.length,'evaluaciones'],[uq('trab').length,'trabajadores'],[uq('lote').length,'lotes'],[uq('evr').length,'evaluadores']].map(x=>`<div><b>${x[0]}</b><span>${x[1]}</span></div>`).join('');
 const grp=(k,L=D)=>{const m={};L.forEach(r=>(m[r[k]]=m[r[k]]||[]).push(r));return Object.entries(m).map(([n,a])=>({n,a,av:avg(a.filter(r=>r.pct!=null).map(r=>r.pct))}))};
 const barRow=(o,attr)=>`<div class="r${attr?' cl':''}" ${attr||''}><span>${esc(o.n)} <span class="mini">(${o.a.length})</span></span><div class="t"><span style="width:${o.av||0}%;background:${bcol(bk(o.av))}"></span></div><span class="v">${o.av==null?'S/C':Math.round(o.av)}</span></div>`;
 const fin=grp('finca',rfilt(all,'f')).sort((a,b)=>(b.av??-1)-(a.av??-1));$('#rpFin').innerHTML=fin.length?fin.map(o=>barRow(o,`data-rf="${esc(o.n)}" style="${rsel.f===o.n?'outline:2px solid var(--ink)':''}"`)).join(''):'<p class="mini">Sin datos.</p>';
 const lab=grp('labor').sort((a,b)=>(a.av??101)-(b.av??101));$('#rpLab').innerHTML=lab.length?lab.map(o=>barRow(o,`data-rl="${esc(o.n)}"`)).join(''):'<p class="mini">Sin datos.</p>';
 const cr={};rated.forEach(r=>r.items.forEach(([n,s])=>{const k=r.labor+' · '+n;(cr[k]=cr[k]||{n:k,ev:0,f:0});cr[k].ev++;if(s<minPass())cr[k].f++}));
 const fl=Object.values(cr).filter(c=>c.f).sort((a,b)=>b.f/b.ev-a.f/a.ev||b.f-a.f).slice(0,8);
 $('#rpFail').innerHTML=fl.length?fl.map(c=>`<div class="r"><span>${esc(c.n)} <span class="mini">· ${c.f} de ${c.ev}</span></span><div class="t"><span style="width:${c.f/c.ev*100}%;background:var(--b4)"></span></div><span class="v">${Math.round(c.f/c.ev*100)}%</span></div>`).join(''):'<p class="mini">No hay criterios bajo el mínimo con estos filtros.</p>';
 $('#rpRates').innerHTML=lab.length?lab.slice().sort((a,b)=>b.a.length-a.a.length).map(l=>`<div class="rate"><h4>Rating individual · ${esc(l.n)}</h4>${grp('trab',l.a).sort((a,b)=>a.n.localeCompare(b.n,'es')).map(o=>`<button class="it" type="button" data-rt="${esc(o.n)}"><div class="tp"><span>${esc(o.n)} <span class="mini">(${o.a.length})</span></span><span>${o.av==null?'S/C':Math.round(o.av)+'%'}</span></div><div class="bt"><i style="width:${o.av||0}%;background:${bcol(bk(o.av))}"></i></div></button>`).join('')}</div>`).join(''):'<p class="mini">Sin datos.</p>';
 const fs=(rBand?D.filter(r=>r.band===rBand):D.filter(r=>r.pct!=null&&r.pct<90)).sort((a,b)=>(a.pct??101)-(b.pct??101)).slice(0,40);
 $('#rpFind').innerHTML=fs.length?fs.map(r=>`<div class="find" data-id="${esc(r.id)}"><div class="fx"><b>${esc(r.labor)} · ${esc(r.lote)} · ${esc(r.trab)}</b><span class="mini">${esc(fdl(r.fecha))} ${esc(r.hora)} · ${esc(r.finca)} · Evaluador: ${esc(r.evr)}</span><div class="mini">${esc(r.obs||'Sin observaciones')}</div><div class="fstrip" data-th="${esc(r.id)}"></div><div class="fchip">${chipK(r.band,r.pct==null?'Sin calificar':P1(r.pct))}</div></div></div>`).join(''):'<p class="mini">Nada que requiera atención con estos filtros.</p>';
 fs.forEach(async r=>{const L=await fotosOf(r.e);const tip=[r.labor,r.lote,r.trab].join(' · ');L.forEach(f=>f.tip=tip);galCache[r.id]=L;const el=document.querySelector(`[data-th="${CSS.escape(r.id)}"]`);if(!el||!L.length)return;
  el.innerHTML=L.map((f,i)=>`<button type="button" class="fth" data-gal="${esc(r.id)}" data-i="${i}" aria-label="Foto ${i+1}"></button>`).join('');
  L.forEach(async(f,i)=>{const u=await fotoUrl(f);const b=el.children[i];if(u&&b){const im=new Image();im.src=u;im.alt='';b.appendChild(im)}else if(b)b.textContent=i+1})});
 // lotes
 const lm={};D.forEach(r=>{const k=r.finca+'|'+r.lote;(lm[k]=lm[k]||{k,f:r.finca,l:r.lote,a:[]}).a.push(r)});const L=Object.values(lm).map(o=>Object.assign(o,{av:avg(o.a.filter(r=>r.pct!=null).map(r=>r.pct))})).sort((a,b)=>a.f.localeCompare(b.f)||a.l.localeCompare(b.l,'es',{numeric:true}));
 const multi=uq('finca').length>1;
 $('#rpLotes').innerHTML=(L.length?L.map(o=>`<button type="button" class="lote" data-lk="${esc(o.k)}" style="border-left-color:${bcol(bk(o.av))};${rLote===o.k?'outline:3px solid var(--ink)':''}"><div class="mini">${multi?esc(o.f)+' · ':''}${esc(o.l)}</div><div class="pv">${P1(o.av)}</div>${chipK(bk(o.av))}<small>${o.a.length} evaluaciones · ${new Set(o.a.map(r=>r.trab)).size} trabajadores<br>${esc([...new Set(o.a.map(r=>r.labor))].join(', '))}</small></button>`).join(''):'<p class="mini">Sin lotes con estos filtros.</p>')
  +(rLote&&lm[rLote]?`<div class="card" style="grid-column:1/-1"><h3>${esc(lm[rLote].l)} · ${esc(lm[rLote].f)}</h3><div class="scroll"><table class="stack">${evTable(lm[rLote].a)}</table></div></div>`:'');
 // trabajadores
 const W=grp('trab').sort((a,b)=>(a.av??101)-(b.av??101));
 $('#rpTrab').innerHTML='<thead><tr><th>Trabajador</th><th>Labores</th><th>Lotes</th><th class="num">Evaluaciones</th><th>Estado</th><th class="num">Promedio</th></tr></thead><tbody>'+(W.length?W.map(o=>`<tr data-tw="${esc(o.n)}" style="cursor:pointer"><td><b>${esc(o.n)}</b><br><span class="mini">${esc([...new Set(o.a.map(r=>r.finca))].join(', '))}</span></td><td>${esc([...new Set(o.a.map(r=>r.labor))].join(', '))}</td><td>${esc([...new Set(o.a.map(r=>r.lote))].join(', '))}</td><td class="num">${o.a.length}</td><td>${chipK(bk(o.av))}</td><td class="num"><b>${P1(o.av)}</b></td></tr>`+(rTrab===o.n?`<tr><td colspan="6"><div class="scroll"><table>${evTable(o.a)}</table></div></td></tr>`:'')).join(''):'<tr><td colspan="6">Sin trabajadores con estos filtros.</td></tr>')+'</tbody>';
 // labores y criterios
 $('#rpCrit').innerHTML=lab.length?lab.slice().sort((a,b)=>b.a.length-a.a.length).map(o=>{const m={};o.a.forEach(r=>r.items.forEach(([n,s])=>{(m[n]=m[n]||{ok:0,no:0,s:[]});s>=minPass()?m[n].ok++:m[n].no++;m[n].s.push(s)}));
  return `<div class="card"><div class="row between" style="margin:0 0 8px"><h3 style="margin:0">${esc(o.n)}</h3>${chipK(bk(o.av),o.av==null?'Sin calificar':P1(o.av)+' · '+(bandOf(o.av)||{n:''}).n)}<span class="mini">${o.a.length} evaluaciones</span></div><div class="bars">${Object.entries(m).map(([n,c])=>`<div class="r"><span>${esc(n)} <span class="mini">· prom. ${Math.round(avg(c.s))}</span></span><div class="t" style="display:flex"><span style="width:${c.ok/(c.ok+c.no)*100}%;background:var(--b2)"></span><span style="width:${c.no/(c.ok+c.no)*100}%;background:var(--b4)"></span></div><span class="v">${Math.round(c.ok/(c.ok+c.no)*100)}%</span></div>`).join('')}</div></div>`}).join('')+'<p class="maplegend"><span><i style="background:var(--b2)"></i>Cumplió</span><span><i style="background:var(--b4)"></i>Bajo '+minPass()+'</span></p>':'<p class="mini">Sin labores con estos filtros.</p>';
 $('#rpList').innerHTML=evTable(D,true);
 // recorridos del evaluador por finca
 const RP=['#2563eb','#9333ea','#ea580c','#0891b2','#be185d','#4d7c0f','#b45309','#0f766e'];
 const gKeys=L=>[...new Set(L.map(r=>r.e.grp||r.id))],gIdx=(L,r)=>gKeys(L).indexOf(r.e.grp||r.id),uTr=L=>gKeys(L).map((k,i)=>({pts:(L.find(r=>(r.e.grp||r.id)===k).e.track),color:RP[i%RP.length]}));
 const conTr=D.filter(r=>(r.e.track||[]).length>1).sort((a,b)=>(b.fecha+b.hora).localeCompare(a.fecha+a.hora));const porF={};conTr.forEach(r=>(porF[r.finca]=porF[r.finca]||[]).push(r));
 const FR=Object.keys(porF).sort();$('#rcR').textContent=conTr.length;
 $('#rpReco').innerHTML=FR.length?(conTr.length>25*FR.length?'<p class="mini noprint">Se muestran los 25 recorridos más recientes por finca. Use el filtro Fecha para ver un día.</p>':'')+FR.map((F,fi)=>{const L=porF[F].slice(0,25);return `<div class="card reco"><div class="row between" style="margin:0 0 8px"><h3 style="margin:0">${esc(F)}</h3><span class="mini">${gKeys(L).length} recorridos · ${L.length} evaluaciones</span></div><div class="mapbox noprint" id="rmap${fi}"></div><div class="printonly">${staticMap(cfg.geo[F]||null,uTr(L),[],700,360)}</div><div class="recol">${L.map((r,i)=>`<button type="button" class="rl" data-id="${esc(r.id)}"><i style="background:${RP[gIdx(L,r)%RP.length]}"></i><span><b>${esc(r.evr)}</b> · ${esc(r.labor)} · ${esc(r.lote)}<br><span class="mini">${esc(fdl(r.fecha))} ${esc(r.hora)}${r.e.t1?'–'+hhmm(r.e.t1):''} · ${fmtM(r.e.dist||0)} · ${esc(r.trab)}</span></span>${chipK(r.band,r.pct==null?'S/C':Math.round(r.pct)+'%')}</button>`).join('')}</div></div>`}).join('')+'<p class="maplegend"><span><i style="background:#16a34a"></i>Inicio</span><span><i style="background:#dc2626"></i>Fin</span><span><i style="background:#f2c12e;border-radius:3px"></i>Foto</span><span>Cada color es un recorrido</span></p>':'<p class="mini">No hay recorridos GPS con estos filtros.</p>';
 if(rTab==='reco')requestAnimationFrame(()=>FR.forEach((F,fi)=>{const L=porF[F].slice(0,25);const mv=MapView($('#rmap'+fi));mv.set({fc:cfg.geo[F]||null,tracks:uTr(L),pins:[]},true);photoPins(L.map(r=>r.e)).then(p=>mv.set({pins:p}))}));
 $('#rcL').textContent=L.length;$('#rcT').textContent=W.length;$('#rcC').textContent=lab.length;$('#rcE').textContent=D.length;
 document.querySelectorAll('#rTabs button').forEach(b=>b.classList.toggle('on',b.dataset.r===rTab));document.querySelectorAll('#v-reporte .rv').forEach(s=>s.classList.toggle('on',s.id==='r-'+rTab));
 window.__rep=D}
RK.forEach(k=>$('#r'+k).addEventListener('change',e=>{rsel[k]=e.target.value;rBand=null;rLote=null;rTrab=null;reporte()}));
$('#rClear').onclick=()=>{RK.forEach(k=>rsel[k]='');rBand=null;rLote=null;rTrab=null;reporte()};
$('#rTabs').onclick=e=>{const b=e.target.closest('button[data-r]');if(!b)return;rTab=b.dataset.r;reporte()};
$('#v-reporte').addEventListener('click',e=>{const t=e.target;
 const dl=t.closest('[data-del]');if(dl){const ev=evals.find(x=>x.id===dl.dataset.del);if(ev)delEval(ev);return}
 const gp=t.closest('[data-gal]');if(gp){const L=galCache[gp.dataset.gal]||[];openPhoto(L[+gp.dataset.i],L,+gp.dataset.i);return}
 const pr=t.closest('[data-print]');if(pr){const ev=evals.find(x=>x.id===pr.dataset.print);if(ev)printEvals([ev]);return}
 const bd=t.closest('[data-band]');if(bd){rBand=rBand===bd.dataset.band?null:bd.dataset.band;reporte();return}
 const rf=t.closest('[data-rf]');if(rf){rsel.f=rsel.f===rf.dataset.rf?'':rf.dataset.rf;reporte();return}
 const rl=t.closest('[data-rl]');if(rl){rsel.l=rsel.l===rl.dataset.rl?'':rl.dataset.rl;reporte();return}
 const rt=t.closest('[data-rt]');if(rt){rTrab=rt.dataset.rt;rTab='trab';reporte();scrollTo({top:0});return}
 const lk=t.closest('[data-lk]');if(lk){rLote=rLote===lk.dataset.lk?null:lk.dataset.lk;reporte();return}
 const tw=t.closest('tr[data-tw]');if(tw){rTrab=rTrab===tw.dataset.tw?null:tw.dataset.tw;reporte();return}
 const row=t.closest('[data-id]');if(row)openEval(row.dataset.id)});
$('#bPrintRep').onclick=async()=>{const D=(window.__rep||[]).slice().sort((a,b)=>(a.fecha+a.hora).localeCompare(b.fecha+b.hora));const box=$('#rpFotos');box.innerHTML='';
 if(D.length>60&&!confirm('Hay '+D.length+' evaluaciones: el PDF llevará las fotos de las 60 más recientes. ¿Continuar?'))return;toast('Preparando el reporte con fotos…');
 const L=D.slice(-60);let html='',urls=[];
 for(const r of L){const fs=await fotosOf(r.e);if(!fs.length)continue;const us=[];for(const f of fs){const u=await fotoUrl(f);if(u){us.push(u);if(u.startsWith('blob:'))printUrls.push(u)}}if(!us.length)continue;
  html+=`<div class="pfev"><div class="pfh"><b>${esc(r.labor)} · ${esc(r.lote)} · ${esc(r.trab)}</b><span>${esc(fdl(r.fecha))} ${esc(r.hora)} · ${esc(r.finca)} · ${esc(r.evr)} · ${r.pct==null?'S/C':Math.round(r.pct)+'%'}</span></div><div class="pfg">${us.map((u,i)=>`<figure><img src="${u}" alt=""><figcaption>Foto ${i+1}</figcaption></figure>`).join('')}</div></div>`}
 box.innerHTML=html?'<h2 class="h2">Fotos de las evaluaciones</h2>'+html:'';
 await Promise.all([...box.querySelectorAll('img')].map(i=>i.complete?0:new Promise(r=>{i.onload=i.onerror=r;setTimeout(r,15000)})));
 window.print()};
window.addEventListener('afterprint',()=>{if(!document.body.classList.contains('pr-one')){$('#rpFotos').innerHTML=''}});
$('#bPrintDet').onclick=()=>{const L=(window.__rep||[]).map(r=>r.e);if(!L.length){toast('No hay evaluaciones con estos filtros');return}if(L.length>40&&!confirm(`Se imprimirán ${L.length} evaluaciones con sus fotos. ¿Continuar?`))return;printEvals(L.sort((a,b)=>a.t0-b.t0))};

/* ================= impresión de evaluaciones (con mapa del recorrido y fotos) ================= */
function staticMap(fc,track,pins,W,H){W=W||700;H=H||300;const trs=(track&&track.length&&track[0]&&track[0].pts?track:[{pts:track||[],color:'#2563eb'}]).map(o=>({c:o.color||'#2563eb',p:(o.pts||[]).map(p=>[p[1],p[0]])}));const tr=trs.flatMap(o=>o.p),pn=(pins||[]).filter(p=>p.lat!=null).map(p=>[p.lng,p.lat]);
 const all=tr.concat(pn);let lat0=all.length?all[0][1]:0;const lots=[];if(fc)fc.features.forEach(f=>ringsOf(f.geometry).forEach(p=>lots.push({n:f.properties.sioma_label||f.properties.name,r:p})));
 if(!all.length&&lots.length)lat0=lots[0].r[0][0][1];if(!all.length&&!lots.length)return '';
 const P=(lng,lat)=>[lng*Math.cos(lat0*Math.PI/180)*111320,-lat*110540];let b=[Infinity,Infinity,-Infinity,-Infinity];const add=c=>{const[x,y]=P(c[0],c[1]);b=[Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x),Math.max(b[3],y)]};
 (all.length?all:lots.flatMap(l=>l.r[0])).forEach(add);let w=b[2]-b[0],h=b[3]-b[1];const mw=Math.max(w*1.3,250),mh=Math.max(h*1.3,250*H/W);const cx=(b[0]+b[2])/2,cy=(b[1]+b[3])/2;const k=Math.min(W/mw,H/mh);
 const S=c=>{const[x,y]=P(c[0],c[1]);return[((x-cx)*k+W/2).toFixed(1),((y-cy)*k+H/2).toFixed(1)]};let g='';
 lots.forEach(l=>{const d=l.r.map(ring=>'M'+ring.map(c=>S(c).join(',')).join('L')+'Z').join('');g+=`<path d="${d}" fill="#cfe0cc" fill-opacity=".8" stroke="#2d5a3c" stroke-width="1" fill-rule="evenodd"/>`;
  const o=l.r[0];let sx=0,sy=0;o.forEach(c=>{const s=S(c);sx+=+s[0];sy+=+s[1]});sx/=o.length;sy/=o.length;if(sx>0&&sx<W&&sy>0&&sy<H)g+=`<text x="${sx.toFixed(1)}" y="${sy.toFixed(1)}" font-size="11" text-anchor="middle" fill="#1f3326" font-weight="600">${esc(String(l.n).replace(/^.*?\b(L\d+V?)$/,'$1'))}</text>`});
 trs.forEach(o=>{if(!o.p.length)return;g+=`<polyline points="${o.p.map(c=>S(c).join(',')).join(' ')}" fill="none" stroke="${o.c}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>`;const a=S(o.p[0]),z=S(o.p[o.p.length-1]);g+=`<circle cx="${a[0]}" cy="${a[1]}" r="7" fill="#16a34a" stroke="#fff" stroke-width="2"/><circle cx="${z[0]}" cy="${z[1]}" r="7" fill="#dc2626" stroke="#fff" stroke-width="2"/>`});
 (pins||[]).forEach((p,i)=>{if(p.lat==null)return;const q=S([p.lng,p.lat]);g+=`<rect x="${q[0]-8}" y="${q[1]-8}" width="16" height="16" rx="3" fill="#f2c12e" stroke="#1f2937"/><text x="${q[0]}" y="${+q[1]+4}" font-size="10" text-anchor="middle" font-weight="700" fill="#1f2937">${i+1}</text>`});
 return `<svg class="smap" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"><rect width="${W}" height="${H}" fill="#eef3ec"/>${g}</svg>`}
let printUrls=[];
async function printEvals(list){toast('Preparando la impresión…');const out=[];
 for(const ev of list){const fs=await fotosOf(ev);const urls=[];for(const f of fs){const u=await fotoUrl(f);if(u&&u.startsWith('blob:'))printUrls.push(u);urls.push(u)}
  const dur=ev.t1?fmtDur(ev.t1-ev.t0):'—';
  out.push(`<article class="pev"><div class="row between" style="margin:0"><div><h2>${esc(ev.labor)} · ${esc(ev.lote)}</h2><div class="mini">Evaluación de labor · ${esc(ev.finca)}</div></div><div style="text-align:right"><div style="font-size:34px;font-weight:800">${ev.nota==null?'—':Math.round(ev.nota)+'%'}</div>${chipK(ev.band||'none')}</div></div>
  <div class="meta"><div><b>Fecha:</b> ${esc(fdl(ev.fecha))}</div><div><b>Hora:</b> ${esc(ev.hora||'')}${ev.t1?' – '+hhmm(ev.t1):''} (${dur})</div><div><b>Semana:</b> ${esc(ev.sem||'')}</div><div><b>Finca:</b> ${esc(ev.finca)}</div><div><b>Lote:</b> ${esc(ev.lote)}</div><div><b>Labor:</b> ${esc(ev.labor)}</div><div><b>Trabajador:</b> ${esc(ev.op)}</div><div><b>Evaluador:</b> ${esc(ev.evr)}</div><div><b>Recorrido:</b> ${fmtM(ev.dist||0)}</div></div>
  ${ev.raw!=null&&ev.raw!==ev.nota?`<p class="mini">Promedio real ${String(ev.raw).replace('.',',')}%: queda en 0 por ${ev.crit&&ev.crit.length?'falla en criterio crítico':'estar bajo '+(ev.meta||minPass())+'%'}.</p>`:''}
  <table><thead><tr><th>Criterio</th><th class="num">Peso</th><th class="num">Respuesta</th><th class="num">Puntaje</th></tr></thead><tbody>${(ev.crits||[]).map(c=>{const v=(ev.ans||{})[c.id];const s=critScore(c,v);return `<tr><td>${esc(c.n)}</td><td class="num">${c.p||''}</td><td class="num">${v==null||v===''?'—':esc(v)+(c.t==='pct'?'%':'')}</td><td class="num" style="color:${s==null?'':bcol(bk(s))};font-weight:700">${s==null?'':Math.round(s)}</td></tr>`}).join('')}</tbody></table>
  ${ev.obs?`<p><b>Observaciones:</b> ${esc(ev.obs)}</p>`:''}${ev.acc?`<p><b>Acción correctiva:</b> ${esc(ev.acc)}</p>`:''}
  ${(ev.track||[]).length||fs.some(f=>f.lat!=null)?`<h3 style="margin-top:10px">Recorrido del evaluador</h3>${staticMap(cfg.geo[ev.finca],ev.track,fs)}<p class="mini">Verde: inicio · Rojo: fin · Cuadros numerados: fotos</p>`:''}
  ${fs.length?`<div class="fotos">${fs.map((f,i)=>`<figure>${urls[i]?`<img src="${esc(urls[i])}" alt="Foto ${i+1}">`:'<div class="noimg" style="height:190px;display:grid;place-items:center">Foto sin conexión</div>'}<figcaption>Foto ${i+1} · ${hhmm(f.t)}${f.lat!=null?` · ${f.lat.toFixed(5)}, ${f.lng.toFixed(5)}`:''}</figcaption></figure>`).join('')}</div>`:''}
  <div class="firmas" style="display:grid"><div><span></span>Evaluador: ${esc(ev.evr)}</div><div><span></span>Trabajador: ${esc(opShort(ev.op))}</div><div><span></span>Jefe de finca</div></div></article>`)}
 $('#printArea').innerHTML=out.join('');
 await Promise.race([Promise.all([...$('#printArea').querySelectorAll('img')].map(i=>i.complete?1:new Promise(r=>{i.onload=i.onerror=r}))),new Promise(r=>setTimeout(r,10000))]);
 if($('#dlg').open)$('#dlg').close();document.body.classList.add('pr-one');setTimeout(()=>window.print(),50)}
addEventListener('afterprint',()=>{if(!document.body.classList.contains('pr-one'))return;document.body.classList.remove('pr-one');$('#printArea').innerHTML='';printUrls.forEach(URL.revokeObjectURL);printUrls=[]});

/* ================= instalar en el teléfono ================= */
let instEv=null;
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function instUI(){document.querySelectorAll('.bInstall').forEach(b=>b.classList.toggle('hide',standalone()))}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();instEv=e;instUI()});
addEventListener('appinstalled',()=>{instEv=null;instUI();toast('App instalada en la pantalla de inicio')});
document.addEventListener('click',async e=>{if(!e.target.closest('.bInstall'))return;e.preventDefault();if(instEv){instEv.prompt();try{await instEv.userChoice}catch(x){}instEv=null;instUI();return}$('#instdlg').showModal()});
$('#instClose').onclick=()=>$('#instdlg').close();

/* ================= navegación ================= */
const VIEWS=['evaluar','mapa','historial','tablero','reporte','plantillas','operarios','fincas','usuarios','datos'];
function route(){if(!me)return;let v=VIEWS.includes(location.hash.slice(1))?location.hash.slice(1):'evaluar';if(!can(VIEW_PERM[v])){v=VIEWS.find(x=>can(VIEW_PERM[x]));if(!v){VIEWS.forEach(x=>$('#v-'+x).classList.add('hide'));toast('Su usuario no tiene permisos. Hable con un superusuario.');return}}
 VIEWS.forEach(x=>$('#v-'+x).classList.toggle('hide',x!==v));document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('act',a.getAttribute('href')==='#'+v));
 ({mapa,historial,tablero,reporte,plantillas,operarios,fincas,usuarios,datos}[v]||(()=>{}))()}
addEventListener('hashchange',route);

(async()=>{await load();await dbxReturn();$('#fFecha').value=today();instUI();syncUI();
 netUp();gpsOn();const sid=localStorage.getItem('evl_sess');const u=sid&&cfg.users.find(x=>x.id===sid&&x.act!==false);
 if(u&&!dbxOn()&&ACCESO_URL&&navigator.onLine&&!draft){localStorage.removeItem('evl_sess');await showLogin();$('#lSub').textContent='Entre una vez para conectar este equipo con la nube.'}
 else if(u){me=u;$('#login').classList.add('hide');applyMe();setTimeout(accCheck,4000);const lf=localStorage.getItem('evl_finca');if(cfg.fincas[lf]&&myFincas().includes(lf)){$('#fFinca').value=lf;fillLotes()}route()}else showLogin();
 if(draft&&me){location.hash='#evaluar';showRun();keepAwake(true);toast('Se recuperó la evaluación en curso')}
 if(me)syncSoon(2500);
 if('serviceWorker' in navigator){const had=!!navigator.serviceWorker.controller;navigator.serviceWorker.register('sw.js').catch(()=>{});navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had&&!draft)location.reload()})}
 if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})})();
}
