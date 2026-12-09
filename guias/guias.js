'use strict';
/* Viesfrut · Guías de despacho.
   Cargue: fotos del camión o contenedor + tipo y cantidad de cajas, destino, chofer, placa y contenedor → se envía al grupo de WhatsApp.
   Oficina: hace la guía en el sistema, sube la foto de la guía, «OK, enviar» → se cierra y se envía al mismo grupo.
   Usa la misma nube (Dropbox, app «Evaluaciones Campo») y los mismos usuarios que Evaluación de labores. */

const $=s=>document.querySelector(s);
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const pad=n=>String(n).padStart(2,'0');
const dstr=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>dstr(new Date());
const hhmm=t=>{const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes())};
const MES3=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const fdl=s=>{const p=String(s||'').split('-');return p.length<3?s:`${+p[2]} ${MES3[p[1]-1]} ${p[0]}`};
const fdt=t=>{const d=new Date(t);return `${d.getDate()} ${MES3[d.getMonth()]} ${hhmm(t)}`};
const nf=n=>Number(n||0).toLocaleString('es-CO');
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('on'),3000)};
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const sha=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const b64d=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
const safeName=s=>String(s||'').replace(/[\\/:*?"<>|#%]+/g,'-').replace(/\s+/g,' ').trim().slice(0,100);
const hdrJson=o=>JSON.stringify(o).replace(/[\u007f-￿]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
const download=(name,blob)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)};
const nat=(a,b)=>String(a).localeCompare(String(b),'es',{numeric:true});

/* ================= base de datos del teléfono ================= */
const mkDB=(name,up)=>{let p;const open=()=>p||(p=new Promise((res,rej)=>{const r=indexedDB.open(name,1);r.onupgradeneeded=()=>up(r.result);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
 const tx=async(st,mode,fn)=>{const d=await open();return new Promise((res,rej)=>{const t=d.transaction(st,mode);const s=t.objectStore(st);let out;Promise.resolve(fn(s)).then(v=>out=v);t.oncomplete=()=>res(out);t.onerror=()=>rej(t.error)})};
 const req=r=>new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
 return{get:(st,k)=>tx(st,'readonly',s=>req(s.get(k))),put:(st,v,k)=>tx(st,'readwrite',s=>{k===undefined?s.put(v):s.put(v,k)}),del:(st,k)=>tx(st,'readwrite',s=>{s.delete(k)}),all:st=>tx(st,'readonly',s=>req(s.getAll())),
  byG:g=>tx('fotos','readonly',s=>req(s.index('g').getAll(g)))}};
const DB=mkDB('guias-despacho',d=>{d.createObjectStore('kv');d.createObjectStore('guias',{keyPath:'id'});const f=d.createObjectStore('fotos',{keyPath:'id'});f.createIndex('g','g')});
/* Base de la app de evaluaciones (mismo sitio): solo se lee, para entrar sin volver a conectar la nube. Se abre con su misma estructura. */
const EVDB=mkDB('evaluaciones-campo',d=>{d.createObjectStore('kv');d.createObjectStore('evals',{keyPath:'id'});const f=d.createObjectStore('fotos',{keyPath:'id'});f.createIndex('ev','ev')});

let cfg={users:[],fincas:{},dbx:null};            // usuarios y fincas (vienen de Evaluación de labores)
/* Marcas de caja: hoja MARCAS de Alicuotas_Materiales_Viesfrut.xlsx (receta Palmar 09/2026). */
const TIPOS0=["DEL MONTE AMERICANA POLITUBO X48","DEL MONTE BATUMI","DEL MONTE EUROPEA BANAVAC X54","DEL MONTE UTC MENA X54","ECUALITTA NEGRA GRANEL","ECUALITTA NEGRA PALLET X54 (19.50)","ECUALITTA NEGRA PALLET X54 (19.60)","ECUALITTA VERDE GRANEL","ECUALITTA VIOLETA GRANEL","ECUALITTA VIOLETA PALLET X54","GLOBAL VILLAGE KRAFT (CS)","GLOBAL VILLAGE KRAFT (EL)","HORMIGUITA SF101","JUMBO PALLET X54","LAVIDA 19.50 KG","LAVIDA 20.00 KG","O'GREEN A.D.","PRETTY LIZA BLANCA RENOVADA (CS)","PRETTY LIZA BLANCA RENOVADA (EL)","PRETTY LIZA KRAFT RENOVADA","PRETTY LIZA TANDER RENOVADA","TOCO PALLET PINO X54","TOCO PALLET X18","TOCO PALLET X54","VELAROSA AZUL GRANEL","YELLOW 209 PALLET X36","YELLOW 209 PALLET X54"];
let gcfg={tv:2,tipos:TIPOS0.slice(),destinos:[],exportadores:['COMERSUR'],grupo:'Consumo de empaque',u:0}; // ajustes de guías (compartidos en Dropbox)
let guias=[],me=null,draft=null;
const saveCfg=()=>DB.put('kv',cfg,'cfg');

/* ================= usuarios y permisos ================= */
const findUser=u=>cfg.users.find(x=>String(x.usuario).trim().toLowerCase()===String(u).trim().toLowerCase());
const can=p=>!!me&&me.act!==false&&(me.super||(p==='*'?!!(me.perms&&(me.perms.despachos||me.perms.guias)):p!=='__super'&&!!(me.perms&&me.perms[p])));
async function hashPass(pass,salt){const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pass),'PBKDF2',false,['deriveBits']);const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(salt),iterations:120000},k,256);return hex(bits)}
async function checkLocal(usuario,pw){const u=findUser(usuario);if(!u||u.act===false||!u.hash)return null;return (await hashPass(pw,u.salt))===u.hash?u:null}

/* ================= Dropbox (misma app y carpeta que Evaluación de labores) ================= */
const DBX_KEY='op9snb8kuor4s1r';
const ACCESO_URL='https://dl.dropboxusercontent.com/scl/fi/o2w937xq6zx76gipewzw4/acceso.json?rlkey=157iu0j0hyduslgujyjq8deiw&dl=1';
const DBX={tok:null,exp:0,busy:false,err:''};
const dbxKey=()=>(cfg.dbx&&cfg.dbx.key)||DBX_KEY;
const dbxOn=()=>!!(cfg.dbx&&cfg.dbx.refresh);
async function dbxTok(){if(DBX.tok&&Date.now()<DBX.exp)return DBX.tok;
 const r=await fetch('https://api.dropboxapi.com/oauth2/token',{method:'POST',body:new URLSearchParams({grant_type:'refresh_token',refresh_token:cfg.dbx.refresh,client_id:dbxKey()})});const j=await r.json().catch(()=>({}));
 if(!j.access_token){const e=new Error(j.error==='invalid_grant'?'El permiso de Dropbox fue retirado: un superusuario debe volver a conectarlo':'Sin acceso a Dropbox');e.auth=true;throw e}
 DBX.tok=j.access_token;DBX.exp=Date.now()+((j.expires_in||14400)-60)*1000;return DBX.tok}
async function dbxFetch(url,opt){const r=await fetch(url,{method:'POST',body:opt.body,headers:Object.assign({Authorization:'Bearer '+await dbxTok()},opt.headers)});if(r.status===401)DBX.tok=null;if(!r.ok){const e=new Error(await r.text());e.status=r.status;throw e}return r}
const dbxRpc=(ep,body)=>dbxFetch('https://api.dropboxapi.com/2/'+ep,{headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}).then(r=>r.json());
const dbxUp=(path,data)=>dbxFetch('https://content.dropboxapi.com/2/files/upload',{headers:{'Content-Type':'application/octet-stream','Dropbox-API-Arg':hdrJson({path,mode:'overwrite',mute:true})},body:data}).then(r=>r.json());
const dbxDown=path=>dbxFetch('https://content.dropboxapi.com/2/files/download',{headers:{'Dropbox-API-Arg':hdrJson({path})}});
const jsonBlob=o=>new Blob([JSON.stringify(o)],{type:'application/json'});

/* Copia usuarios y conexión desde la app de evaluaciones de este mismo teléfono, si ya se usó aquí. */
async function bootEval(){try{const c=await EVDB.get('kv','cfg');if(!c)return false;let ch=false;
 if(c.users&&c.users.length&&!cfg.users.length){cfg.users=c.users;cfg.fincas=c.fincas||{};ch=true}
 if(c.dbx&&c.dbx.refresh&&!dbxOn()){cfg.dbx={key:c.dbx.key,refresh:c.dbx.refresh,desde:new Date().toISOString()};ch=true}
 if(ch)await saveCfg();return ch}catch(e){return false}}
/* Llavero de acceso de Evaluación de labores: la conexión a Dropbox va cifrada con la contraseña de cada usuario. */
async function cloudJoin(usuario,pw){let d;try{const r=await fetch(ACCESO_URL+'&t='+Date.now(),{cache:'no-store'});if(!r.ok)throw 0;d=await r.json()}catch(x){return 'net'}
 const id=await sha('evl-usuario:'+String(usuario).trim().toLowerCase());const en=(d.c||[]).find(x=>x.id===id);if(!en)return 'none';
 let cr;try{const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveKey']);const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:new TextEncoder().encode(en.salt),iterations:310000},k,{name:'AES-GCM',length:256},false,['decrypt']);
  cr=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64d(en.iv)},key,b64d(en.ct))))}catch(e){return 'bad'}
 cfg.dbx={key:cr.key,refresh:cr.refresh,desde:new Date().toISOString()};await saveCfg();
 try{await pullCfg()}catch(e){return 'net'}return 'ok'}
/* Usuarios y fincas: se leen de la configuración compartida de evaluaciones (no se modifica desde aquí). */
async function pullCfg(){const P='/config/configuracion.json';const meta=await dbxRpc('files/get_metadata',{path:P});if(meta.rev===cfg.cfgRev)return false;
 const r=await (await dbxDown(P)).json();if(r.users)cfg.users=r.users;if(r.fincas)cfg.fincas=r.fincas;cfg.cfgRev=meta.rev;await saveCfg();
 if(me){const u=cfg.users.find(x=>x.id===me.id);if(!u||u.act===false){me=null;localStorage.removeItem('gui_sess');showLogin();return true}me=u;applyMe()}return true}
const GCFG='/guias/config.json';
async function syncGcfg(){let meta=null;try{meta=await dbxRpc('files/get_metadata',{path:GCFG})}catch(e){if(e.status!==409)throw e}
 if(gcfg.dirty){const o=Object.assign({},gcfg);delete o.dirty;delete o.rev;const r=await dbxUp(GCFG,jsonBlob(o));gcfg.rev=r.rev;delete gcfg.dirty;await DB.put('kv',gcfg,'gcfg');return}
 if(meta&&meta.rev!==gcfg.rev){const r=await (await dbxDown(GCFG)).json();gcfg=Object.assign({},gcfg,r,{rev:meta.rev});if(!gcfg.exportadores)gcfg.exportadores=['COMERSUR'];await DB.put('kv',gcfg,'gcfg');fillLists()}}

/* Un despacho en Dropbox: /guias/datos/AAAA-MM/<id>.json y sus fotos en /guias/fotos/AAAA-MM/<fecha destino placa>/ */
const gDir=g=>`/guias/fotos/${g.fecha.slice(0,7)}/${safeName(`${g.fecha} ${String(g.hora||'').replace(':','h')} ${g.destino} - ${g.placa} (${g.cod})`)}`;
async function pushGuia(g){const fs=(await DB.byG(g.id)).sort((a,b)=>a.t-b.t);const meta=[];let nc=0,ng=0;
 for(const f of fs){const n=f.k==='guia'?++ng:++nc;if(!f.path){const ext=f.type==='application/pdf'?'pdf':'jpg';const r=await dbxUp(`${gDir(g)}/${f.k==='guia'?'Guia':'Cargue'} ${pad(n)}.${ext}`,f.blob);f.path=r.path_display||r.path_lower;await DB.put('fotos',f)}
  meta.push({id:f.id,k:f.k,t:f.t,type:f.type,path:f.path})}
 const keep=new Set(meta.map(m=>m.id));g.fotosMeta=meta.concat((g.fotosMeta||[]).filter(m=>!keep.has(m.id)&&m.path));
 const out=Object.assign({},g);['sync','rev'].forEach(k=>delete out[k]);
 const r=await dbxUp(`/guias/datos/${g.fecha.slice(0,7)}/${g.id}.json`,jsonBlob(out));g.sync=1;g.rev=r.rev;await DB.put('guias',g)}
/* Si el mismo despacho cambió en dos equipos: manda el más reciente, pero la guía hecha y los envíos nunca se pierden. */
function merge(a,b){const n=(a.u||0)>=(b.u||0)?a:b,o=n===a?b:a;const r=Object.assign({},n);
 if(!r.guia&&o.guia){r.guia=o.guia;if(r.estado==='pendiente')r.estado='cerrada'}
 const ids=new Set((r.fotosMeta||[]).map(m=>m.id));r.fotosMeta=(r.fotosMeta||[]).concat((o.fotosMeta||[]).filter(m=>!ids.has(m.id)));
 r.wa=Object.assign({},o.wa,n.wa);return r}
async function pullGuias(){let res;
 try{res=cfg.gcur?await dbxRpc('files/list_folder/continue',{cursor:cfg.gcur}):await dbxRpc('files/list_folder',{path:'/guias/datos',recursive:true,limit:2000})}
 catch(e){if(e.status===409&&!cfg.gcur)return 0;if(e.status===409&&cfg.gcur){cfg.gcur=null;return pullGuias()}throw e}
 const ents=res.entries.slice();while(res.has_more){res=await dbxRpc('files/list_folder/continue',{cursor:res.cursor});ents.push(...res.entries)}
 let n=0;for(const en of ents){if(en['.tag']!=='file'||!/\.json$/i.test(en.name))continue;const id=en.name.replace(/\.json$/i,'');const loc=guias.find(x=>x.id===id);if(loc&&loc.rev===en.rev)continue;
  const rem=await (await dbxDown(en.path_lower)).json();let g;
  if(loc&&!loc.sync){g=merge(loc,rem);g.sync=0}else g=Object.assign(rem,{sync:1});g.rev=en.rev;await DB.put('guias',g);guias=guias.filter(x=>x.id!==id).concat(g);n++}
 cfg.gcur=res.cursor;await saveCfg();return n}
let syncT=null;const syncSoon=ms=>{clearTimeout(syncT);syncT=setTimeout(()=>syncNow(false),ms==null?2000:ms)};
async function syncNow(manual){
 if(!dbxOn()||!navigator.onLine||DBX.busy||!me){syncUI();if(manual&&!navigator.onLine)toast('Sin internet: se envía sola cuando vuelva la señal');return}
 DBX.busy=true;DBX.err='';syncUI('Sincronizando…');let up=0,down=0;
 try{await pullCfg();await syncGcfg();down=await pullGuias();
  for(const g of guias.filter(x=>!x.sync)){await pushGuia(g);up++}
  cfg.last=Date.now();await saveCfg()}
 catch(err){DBX.err=err.auth?err.message:'No se pudo sincronizar; se reintenta sola.';console.warn('Dropbox',err)}
 DBX.busy=false;syncUI();if(up||down)refresh();if(manual&&!DBX.err)toast(`Al día: ${up} subidos, ${down} recibidos`)}
function syncUI(msg){const pend=guias.filter(g=>!g.sync).length;
 const t=msg||(!dbxOn()?'Sin conexión a la nube':DBX.err||(pend?`${pend} por subir${navigator.onLine?'…':' cuando haya internet'}`:'Todo en Dropbox'+(cfg.last?' · '+hhmm(cfg.last):'')));
 document.querySelectorAll('.syncTxt').forEach(x=>x.textContent=t);$('#syncSide').classList.toggle('on',dbxOn()&&!pend&&!DBX.err);
 $('#mDot').classList.toggle('on',navigator.onLine&&!pend&&!DBX.err)}

/* ================= fotos ================= */
const loadImg=f=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=URL.createObjectURL(f)});
/* Reduce la foto (máx. 1600 px) y le imprime fecha, hora y quién la tomó. */
async function prepFoto(file,k,stamp){if(file.type==='application/pdf')return{blob:file,type:'application/pdf'};
 const img=await loadImg(file);const max=k==='guia'?2200:1600;const s=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
 const c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*s);c.height=Math.round(img.naturalHeight*s);const x=c.getContext('2d');x.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(img.src);
 if(stamp){const fs=Math.max(14,Math.round(c.width/45));x.font=`700 ${fs}px system-ui,sans-serif`;const lines=stamp.filter(Boolean);const h=lines.length*fs*1.35+fs*.6;
  x.fillStyle='rgba(0,0,0,.55)';x.fillRect(0,c.height-h,c.width,h);x.fillStyle='#fff';lines.forEach((l,i)=>x.fillText(l,fs*.6,c.height-h+fs*1.15+i*fs*1.35))}
 const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.82));return{blob,type:'image/jpeg'}}
async function addFotos(files,g,k,stamp){let n=0;for(const f of files){try{const p=await prepFoto(f,k,stamp);await DB.put('fotos',{id:uid(),g,k,t:Date.now(),blob:p.blob,type:p.type});n++}catch(e){toast('No se pudo leer una foto')}}return n}
/* Fotos de un despacho; las que se tomaron en otro equipo se bajan de Dropbox y quedan guardadas aquí. */
async function fotosOf(g,k){const loc=await DB.byG(g.id);const have=new Set(loc.map(f=>f.id));
 for(const m of (g.fotosMeta||[]))if(!have.has(m.id)&&m.path&&dbxOn()&&navigator.onLine){try{const blob=await (await dbxDown(m.path)).blob();const f={id:m.id,g:g.id,k:m.k,t:m.t,type:m.type||blob.type,path:m.path,blob};await DB.put('fotos',f);loc.push(f)}catch(e){console.warn(e)}}
 return loc.filter(f=>!k||f.k===k).sort((a,b)=>a.t-b.t)}
let urls=[];const objUrl=b=>{const u=URL.createObjectURL(b);urls.push(u);return u};
function thumbsHtml(fs,del){return fs.map(f=>f.type==='application/pdf'?`<figure><div class="doc" data-big="${f.id}">PDF</div>${del?`<button type="button" data-del="${f.id}" aria-label="Quitar">×</button>`:''}</figure>`:`<figure><img src="${objUrl(f.blob)}" data-big="${f.id}" alt="">${del?`<button type="button" data-del="${f.id}" aria-label="Quitar">×</button>`:''}</figure>`).join('')}
async function showBig(id){const f=await DB.get('fotos',id);if(!f)return;if(f.type==='application/pdf'){window.open(URL.createObjectURL(f.blob),'_blank');return}$('#imgBig').src=objUrl(f.blob);$('#imgdlg').showModal()}
$('#imgClose').onclick=()=>$('#imgdlg').close();
document.addEventListener('click',e=>{const b=e.target.closest('[data-big]');if(b)showBig(b.dataset.big)});

/* ================= mensaje y envío a WhatsApp ================= */
const VEH={camion:'Camión',contenedor:'Contenedor'};
const totalCajas=g=>(g.items||[]).reduce((s,i)=>s+(+i.cant||0),0);
function txtCargue(g){return [`🚚 *CARGUE DE CAJAS* · ${g.cod}`,`📅 ${fdl(g.fecha)} ${g.hora}`,`📍 Destino: *${g.destino}*`,g.exp?`🏷️ Exportador: ${g.exp}`:'',
 ...(g.items||[]).map(i=>`📦 ${i.tipo}: *${nf(i.cant)}*`),(g.items||[]).length>1?`Total: *${nf(totalCajas(g))}* cajas`:'',
 `${g.veh==='contenedor'?'🚛 Contenedor':'🚚 Camión'} · Placa *${g.placa}*`,g.veh==='contenedor'&&g.cont?`N° contenedor: *${g.cont}*`:'',`👤 Chofer: ${g.chofer}`,g.obs?`📝 ${g.obs}`:'',`Registró: ${g.usr}`].filter(Boolean).join('\n')}
function txtGuia(g){return [`✅ *GUÍA HECHA* N° *${g.guia.num}*`,`Despacho ${g.cod} · ${fdl(g.fecha)} ${g.hora}`,`📍 ${g.destino} · ${(g.items||[]).map(i=>`${i.tipo} ${nf(i.cant)}`).join(' · ')}`,
 `Placa ${g.placa}${g.cont?' · Cont. '+g.cont:''} · ${g.chofer}`,g.guia.obs?`📝 ${g.guia.obs}`:'',`Hizo la guía: ${g.guia.usr}`].filter(Boolean).join('\n')}
const toFiles=(fs,pref)=>fs.map((f,i)=>new File([f.blob],`${pref} ${pad(i+1)}.${f.type==='application/pdf'?'pdf':'jpg'}`,{type:f.type||'image/jpeg'}));
/* Abre «Compartir» del teléfono con las fotos y el texto: se elige WhatsApp y el grupo. Debe llamarse justo después del toque. */
async function share(text,files){const grupo=gcfg.grupo?` Elija el grupo «${gcfg.grupo}».`:'';
 if(navigator.share&&navigator.canShare&&files.length&&navigator.canShare({files})){if(grupo)toast(grupo.trim());
  try{await navigator.share({files,text});return true}catch(e){if(e.name==='AbortError')return false;console.warn(e)}}
 shFiles=files;$('#shTxt').value=text;$('#shWa').href='https://wa.me/?text='+encodeURIComponent(text);$('#shHint').textContent='Copie el texto y péguelo en el grupo con las fotos.'+grupo;$('#shdlg').showModal();return null}
let shFiles=[];
$('#shClose').onclick=()=>$('#shdlg').close();
$('#shCopy').onclick=async()=>{try{await navigator.clipboard.writeText($('#shTxt').value);toast('Texto copiado')}catch(e){$('#shTxt').select();document.execCommand('copy');toast('Texto copiado')}};
$('#shFotos').onclick=()=>shFiles.forEach((f,i)=>setTimeout(()=>download(f.name,f),i*400));
async function markWa(g,k,ok){if(ok===false)return;g.wa=Object.assign({},g.wa,{[k]:Date.now()});g.u=Date.now();g.sync=0;await DB.put('guias',g);syncSoon(500)}

/* ================= cargue ================= */
function fillLists(){const dest=[...new Set((gcfg.destinos.length?gcfg.destinos:[]).concat(Object.keys(cfg.fincas||{})))].sort(nat);
 $('#destList').innerHTML=dest.map(d=>`<option value="${esc(d)}">`).join('');$('#tipoList').innerHTML=gcfg.tipos.map(t=>`<option value="${esc(t)}">`).join('');$('#expList').innerHTML=(gcfg.exportadores||[]).map(t=>`<option value="${esc(t)}">`).join('');
 const hd=$('#hDest').value;$('#hDest').innerHTML='<option value="">Todos</option>'+[...new Set(dest.concat(guias.map(g=>g.destino)))].sort(nat).map(d=>`<option>${esc(d)}</option>`).join('');$('#hDest').value=hd;
 $('#aTipos').value=gcfg.tipos.join('\n');$('#aDest').value=(gcfg.destinos.length?gcfg.destinos:Object.keys(cfg.fincas||{}).sort(nat)).join('\n');$('#aExp').value=(gcfg.exportadores||[]).join('\n');$('#aGrupo').value=gcfg.grupo||''}
const newDraft=()=>({id:uid(),fecha:today(),veh:'camion',destino:'',exp:localStorage.getItem('gui_exp')||(gcfg.exportadores||[])[0]||'',items:[{tipo:'',cant:''}],chofer:'',placa:'',cont:'',obs:''});
const saveDraft=()=>DB.put('kv',draft,'draft');let dT;const saveDraftSoon=()=>{clearTimeout(dT);dT=setTimeout(saveDraft,300)};
function draftToForm(){$('#cDest').value=draft.destino;$('#cExp').value=draft.exp||'';$('#cFecha').value=draft.fecha;$('#cChofer').value=draft.chofer;$('#cPlaca').value=draft.placa;$('#cCont').value=draft.cont;$('#cObs').value=draft.obs;setVeh(draft.veh);renderItems();renderCThumbs();$('#cErr').textContent=''}
function setVeh(v){draft.veh=v;document.querySelectorAll('#cVeh button').forEach(b=>b.classList.toggle('sel',b.dataset.v===v));$('#cContW').classList.toggle('hide',v!=='contenedor');$('#cPlacaL').firstChild.textContent=v==='contenedor'?'Placa (tractomula o contenedor)':'Placa del camión'}
$('#cVeh').onclick=e=>{const b=e.target.closest('button');if(b){setVeh(b.dataset.v);saveDraftSoon()}};
function renderItems(){$('#cItems').innerHTML=draft.items.map((it,i)=>`<div class="item" data-i="${i}"><label>Tipo de caja<select class="iTipo"><option value="">Elija…</option>${[...new Set(gcfg.tipos.concat(it.tipo?[it.tipo]:[]))].map(t=>`<option ${t===it.tipo?'selected':''}>${esc(t)}</option>`).join('')}</select></label><label>Cantidad<input class="iCant" type="number" inputmode="numeric" min="1" value="${esc(it.cant)}"></label><button type="button" class="x ${draft.items.length<2?'hide':''}" aria-label="Quitar">×</button></div>`).join('');itemsTot()}
const itemsTot=()=>{const t=draft.items.reduce((s,i)=>s+(+i.cant||0),0);$('#cTotal').textContent=t?`Total ${nf(t)} cajas`:''};
$('#cItems').oninput=$('#cItems').onchange=e=>{const r=e.target.closest('.item');if(!r)return;const it=draft.items[+r.dataset.i];it.tipo=r.querySelector('.iTipo').value;it.cant=r.querySelector('.iCant').value;itemsTot();saveDraftSoon()};
$('#cItems').onclick=e=>{const x=e.target.closest('.x');if(!x)return;draft.items.splice(+x.closest('.item').dataset.i,1);renderItems();saveDraftSoon()};
$('#cAddItem').onclick=()=>{draft.items.push({tipo:'',cant:''});renderItems();saveDraftSoon();setTimeout(()=>$('#cItems .item:last-child select').focus(),30)};
[['#cDest','destino'],['#cExp','exp'],['#cFecha','fecha'],['#cChofer','chofer'],['#cPlaca','placa'],['#cCont','cont'],['#cObs','obs']].forEach(([s,k])=>$(s).addEventListener('input',e=>{draft[k]=e.target.value;saveDraftSoon()}));
$('#cPlaca').addEventListener('change',e=>{e.target.value=draft.placa=e.target.value.toUpperCase().replace(/\s+/g,' ').trim();saveDraft()});
$('#cCont').addEventListener('change',e=>{e.target.value=draft.cont=e.target.value.toUpperCase().trim();saveDraft()});
let cFotos=[];
async function renderCThumbs(){urls.forEach(URL.revokeObjectURL);urls=[];cFotos=(await DB.byG(draft.id)).sort((a,b)=>a.t-b.t);$('#cThumbs').innerHTML=thumbsHtml(cFotos,true);$('#cFotoN').textContent=cFotos.length+(cFotos.length===1?' foto':' fotos')}
$('#cThumbs').onclick=async e=>{const b=e.target.closest('[data-del]');if(!b)return;await DB.del('fotos',b.dataset.del);renderCThumbs()};
const stampCargue=()=>[`Viesfrut · Cargue ${new Date().toLocaleString('es-CO',{dateStyle:'medium',timeStyle:'short'})}`,[draft.destino,draft.placa].filter(Boolean).join(' · '),me?me.nombre:''];
const onFotos=async e=>{const fs=[...e.target.files];e.target.value='';if(!fs.length)return;toast('Guardando foto…');await addFotos(fs,draft.id,'carga',stampCargue());renderCThumbs()};
$('#cCam').onchange=onFotos;$('#cGal').onchange=onFotos;
$('#cClear').onclick=async e=>{const b=e.currentTarget;if(!b.dataset.sure){b.dataset.sure=1;b.textContent='¿Borrar todo? Toque otra vez';setTimeout(()=>{delete b.dataset.sure;b.textContent='Limpiar'},3000);return}
 delete b.dataset.sure;b.textContent='Limpiar';for(const f of await DB.byG(draft.id))await DB.del('fotos',f.id);draft=newDraft();await saveDraft();draftToForm()};
function codOf(){const d=new Date(),ini=String(me.nombre||me.usuario).split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase();return `D${String(d.getFullYear()).slice(2)}${pad(d.getMonth()+1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${ini}`}
$('#cForm').onsubmit=async e=>{e.preventDefault();const err=m=>{$('#cErr').textContent=m;return false};
 const items=draft.items.map(i=>({tipo:String(i.tipo||'').trim(),cant:+i.cant||0}));
 if(!draft.destino.trim())return err('Escriba el destino');
 if(!items.length||items.some(i=>!i.tipo||i.cant<=0))return err('Elija el tipo de caja y la cantidad');
 if(!draft.chofer.trim())return err('Escriba el nombre del chofer');if(!draft.placa.trim())return err('Escriba la placa');
 if(draft.veh==='contenedor'&&!draft.cont.trim())return err('Escriba el número del contenedor');
 if(!cFotos.length)return err('Tome al menos una foto del cargue');err('');
 const now=Date.now();const g={id:draft.id,cod:codOf(),fecha:draft.fecha||today(),hora:hhmm(now),t0:now,u:now,veh:draft.veh,destino:draft.destino.trim(),exp:String(draft.exp||'').trim().toUpperCase(),items,chofer:draft.chofer.trim(),placa:draft.placa.trim().toUpperCase(),cont:draft.veh==='contenedor'?draft.cont.trim().toUpperCase():'',obs:draft.obs.trim(),usr:me.nombre,usrId:me.id,estado:'pendiente',wa:{},sync:0};
 if(g.exp)localStorage.setItem('gui_exp',g.exp);const files=toFiles(cFotos,`Cargue ${g.placa}`);
 const saved=(async()=>{await DB.put('guias',g);guias.push(g);draft=newDraft();await saveDraft()})();
 const ok=await share(txtCargue(g),files);await saved;await markWa(g,'cargue',ok);draftToForm();refresh();syncSoon(300);
 toast(ok===false?'Guardado. Puede reenviarlo desde Guías.':'Cargue guardado')};

/* ================= guías por hacer y detalle ================= */
const ago=t=>{const m=Math.round((Date.now()-t)/60000);return m<60?`hace ${m} min`:m<1440?`hace ${Math.floor(m/60)} h ${pad(m%60)} min`:`hace ${Math.floor(m/1440)} d`};
const EST={pendiente:'Guía por hacer',cerrada:'Guía hecha',anulada:'Anulado'};
async function firstThumb(g){const fs=await DB.byG(g.id);const f=fs.filter(x=>x.k==='carga'&&x.type!=='application/pdf').sort((a,b)=>a.t-b.t)[0];return f?objUrl(f.blob):null}
async function pendientes(){const L=guias.filter(g=>g.estado==='pendiente').sort((a,b)=>a.t0-b.t0);
 $('#pList').innerHTML=L.length?L.map(g=>`<button class="gc" data-id="${esc(g.id)}"><span class="ph" data-th="${esc(g.id)}"></span><span><b>${esc(g.destino)} · ${nf(totalCajas(g))} cajas</b><span class="mini">${esc((g.items||[]).map(i=>i.tipo).join(', '))} · ${esc(g.placa)}${g.cont?' · '+esc(g.cont):''}</span><br><span class="when ${Date.now()-g.t0>3*3600e3?'old':''}">${fdt(g.t0)} · ${ago(g.t0)}</span></span></button>`).join(''):'<p class="empty">No hay guías pendientes ✓</p>';
 for(const g of L){const u=await firstThumb(g);const ph=$(`[data-th="${CSS.escape(g.id)}"]`);if(u&&ph)ph.outerHTML=`<img src="${u}" alt="">`}}
$('#pList').onclick=e=>{const b=e.target.closest('[data-id]');if(b)openGuia(b.dataset.id)};
let gFotos=[],dFiles={cargue:[],guia:[]};
async function openGuia(id){const g=guias.find(x=>x.id===id);if(!g)return;
 $('#gBody').innerHTML=`<div class="row between" style="margin:0"><h3 style="margin:0">${esc(g.destino)} · ${nf(totalCajas(g))} cajas</h3><span class="est ${g.estado}">${EST[g.estado]}</span></div>
 <dl class="dl"><dt>Despacho</dt><dd>${esc(g.cod)}</dd><dt>Fecha</dt><dd>${fdl(g.fecha)} ${esc(g.hora)}</dd>${g.exp?`<dt>Exportador</dt><dd>${esc(g.exp)}</dd>`:''}${(g.items||[]).map(i=>`<dt>${esc(i.tipo)}</dt><dd>${nf(i.cant)} cajas</dd>`).join('')}
 <dt>Vehículo</dt><dd>${VEH[g.veh]||''} · ${esc(g.placa)}</dd>${g.cont?`<dt>Contenedor</dt><dd>${esc(g.cont)}</dd>`:''}<dt>Chofer</dt><dd>${esc(g.chofer)}</dd>${g.obs?`<dt>Obs.</dt><dd>${esc(g.obs)}</dd>`:''}<dt>Registró</dt><dd>${esc(g.usr)}${g.wa&&g.wa.cargue?' · enviado '+fdt(g.wa.cargue):''}</dd></dl>
 <div class="thumbs" id="gTh"><span class="mini">Cargando fotos…</span></div>
 ${g.guia?`<div class="gsec"><dl class="dl"><dt>N° de guía</dt><dd>${esc(g.guia.num)}</dd><dt>Hizo la guía</dt><dd>${esc(g.guia.usr)} · ${fdt(g.guia.t)}</dd>${g.guia.obs?`<dt>Obs.</dt><dd>${esc(g.guia.obs)}</dd>`:''}</dl><div class="thumbs" id="gThG"></div></div>`:''}
 ${g.estado==='pendiente'&&can('guias')?`<form class="gsec" id="gForm" novalidate><h3>Hacer guía</h3><label>N° de guía<input id="gNum" inputmode="numeric" required></label>
  <div class="row" style="margin-top:10px"><label class="btn file">📷 Foto de la guía<input type="file" id="gCam" accept="image/*" capture="environment"></label><label class="btn file">Archivo<input type="file" id="gFile" accept="image/*,application/pdf" multiple></label></div>
  <div class="thumbs" id="gThN"></div><label style="margin-top:10px">Observación<input id="gObs"></label><p class="lerr" id="gErr"></p>
  <div class="row end"><button type="submit" class="btn pri big" id="gOk">OK, enviar</button></div></form>`:''}
 <div class="row end"><button type="button" class="btn" id="gClose">Cerrar</button>${me.super&&g.estado!=='anulada'?'<button type="button" class="btn danger" id="gAnular">Anular</button>':''}<button type="button" class="btn" id="gWa1" disabled>Reenviar cargue</button>${g.guia?'<button type="button" class="btn" id="gWa2" disabled>Reenviar guía</button>':''}</div>`;
 $('#gdlg').showModal();$('#gClose').onclick=()=>$('#gdlg').close();
 if($('#gAnular'))$('#gAnular').onclick=async e=>{const b=e.currentTarget;if(!b.dataset.sure){b.dataset.sure=1;b.textContent='¿Anular? Toque otra vez';return}g.estado='anulada';g.anulada={usr:me.nombre,t:Date.now()};g.u=Date.now();g.sync=0;await DB.put('guias',g);$('#gdlg').close();refresh();syncSoon(300);toast('Despacho anulado')};
 const fc=await fotosOf(g,'carga');$('#gTh').innerHTML=thumbsHtml(fc)||'<span class="mini">Sin fotos (se ven con internet)</span>';dFiles.cargue=toFiles(fc,`Cargue ${g.placa}`);$('#gWa1').disabled=false;
 $('#gWa1').onclick=async()=>markWa(g,'cargue',await share(txtCargue(g),dFiles.cargue));
 if(g.guia){const fg=await fotosOf(g,'guia');$('#gThG').innerHTML=thumbsHtml(fg);dFiles.guia=toFiles(fg,`Guia ${g.guia.num}`);$('#gWa2').disabled=false;$('#gWa2').onclick=async()=>markWa(g,'guia',await share(txtGuia(g),dFiles.guia))}
 if($('#gForm')){const tmp='tmp-'+g.id;gFotos=[];
  const rTh=async()=>{gFotos=(await DB.byG(tmp)).sort((a,b)=>a.t-b.t);$('#gThN').innerHTML=thumbsHtml(gFotos,true)};await rTh();
  const on=async e=>{const fs=[...e.target.files];e.target.value='';if(!fs.length)return;await addFotos(fs,tmp,'guia',null);rTh()};$('#gCam').onchange=on;$('#gFile').onchange=on;
  $('#gThN').onclick=async e=>{const b=e.target.closest('[data-del]');if(b){await DB.del('fotos',b.dataset.del);rTh()}};
  $('#gForm').onsubmit=async e=>{e.preventDefault();const num=$('#gNum').value.trim();const er=m=>{$('#gErr').textContent=m};
   if(!num)return er('Escriba el número de la guía');if(!gFotos.length)return er('Suba la foto de la guía');
   g.guia={num,obs:$('#gObs').value.trim(),usr:me.nombre,usrId:me.id,t:Date.now()};g.estado='cerrada';g.u=Date.now();g.sync=0;
   const files=toFiles(gFotos,`Guia ${num}`);
   const saved=(async()=>{for(const f of gFotos){f.g=g.id;await DB.put('fotos',f)}await DB.put('guias',g)})();
   const ok=await share(txtGuia(g),files);await saved;await markWa(g,'guia',ok);$('#gdlg').close();refresh();syncSoon(300);toast(`Guía ${num} cerrada`)}}}
$('#gdlg').addEventListener('close',()=>{urls.forEach(URL.revokeObjectURL);urls=[];if(location.hash==='#cargue')renderCThumbs()});

/* ================= historial ================= */
function histRows(){const D=$('#hDesde').value,H=$('#hHasta').value,De=$('#hDest').value,E=$('#hEst').value,Q=norm($('#hBus').value);
 return guias.filter(g=>(!D||g.fecha>=D)&&(!H||g.fecha<=H)&&(!De||g.destino===De)&&(!E||g.estado===E)&&(!Q||norm([g.placa,g.cont,g.chofer,g.cod,g.guia&&g.guia.num,g.usr,g.destino,g.exp].join(' ')).includes(Q))).sort((a,b)=>b.t0-a.t0)}
function historial(){const R=histRows();const act=R.filter(g=>g.estado!=='anulada');const tipos={};act.forEach(g=>(g.items||[]).forEach(i=>tipos[i.tipo]=(tipos[i.tipo]||0)+(+i.cant||0)));
 $('#hTot').innerHTML=`<div><b>${nf(act.reduce((s,g)=>s+totalCajas(g),0))}</b><span>cajas</span></div><div><b>${act.length}</b><span>despachos</span></div><div><b>${act.filter(g=>g.estado==='pendiente').length}</b><span>guías por hacer</span></div>`+Object.entries(tipos).sort((a,b)=>b[1]-a[1]).map(([t,n])=>`<div><b>${nf(n)}</b><span>${esc(t)}</span></div>`).join('');
 $('#hCount').textContent=R.length+' despachos';
 $('#hTable').innerHTML='<thead><tr><th>Fecha</th><th>Destino</th><th>Cajas</th><th>Vehículo</th><th>Chofer</th><th>Guía</th><th>Estado</th></tr></thead><tbody>'+R.map(g=>`<tr data-id="${esc(g.id)}"><td data-l="Fecha">${fdl(g.fecha)} ${esc(g.hora)}</td><td data-l="Destino"><b>${esc(g.destino)}</b></td><td data-l="Cajas">${(g.items||[]).map(i=>`${esc(i.tipo)} ${nf(i.cant)}`).join('<br>')}</td><td data-l="Vehículo">${esc(g.placa)}${g.cont?'<br>'+esc(g.cont):''}</td><td data-l="Chofer">${esc(g.chofer)}</td><td data-l="Guía">${g.guia?esc(g.guia.num):'—'}</td><td data-l="Estado"><span class="est ${g.estado}">${EST[g.estado]}</span>${g.sync?'':' <span class="pill off">por subir</span>'}</td></tr>`).join('')+'</tbody>'}
['#hDesde','#hHasta','#hDest','#hEst','#hBus'].forEach(s=>$(s).addEventListener('input',historial));
$('#hTable').onclick=e=>{const tr=e.target.closest('tr[data-id]');if(tr)openGuia(tr.dataset.id)};
$('#hCsv').onclick=()=>{const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';const rows=[['Despacho','Fecha','Hora','Destino','Exportador','Tipo de caja','Cantidad','Vehiculo','Placa','Contenedor','Chofer','Registro','Estado','N guia','Hizo la guia','Fecha guia','Observaciones']];
 for(const g of histRows())for(const i of (g.items||[]))rows.push([g.cod,g.fecha,g.hora,g.destino,g.exp||'',i.tipo,i.cant,VEH[g.veh],g.placa,g.cont,g.chofer,g.usr,EST[g.estado],g.guia?g.guia.num:'',g.guia?g.guia.usr:'',g.guia?new Date(g.guia.t).toLocaleString('es-CO'):'',[g.obs,g.guia&&g.guia.obs].filter(Boolean).join(' / ')]);
 download(`guias-despacho-${today()}.csv`,new Blob(['﻿'+rows.map(r=>r.map(q).join(';')).join('\r\n')],{type:'text/csv'}))};

/* ================= ajustes ================= */
const lines=s=>[...new Set(s.split('\n').map(x=>x.trim()).filter(Boolean))];
$('#aSave').onclick=async()=>{const t=lines($('#aTipos').value);if(!t.length){toast('Escriba al menos un tipo de caja');return}
 gcfg.tipos=t;gcfg.destinos=lines($('#aDest').value);gcfg.exportadores=lines($('#aExp').value);gcfg.grupo=$('#aGrupo').value.trim();gcfg.u=Date.now();gcfg.dirty=1;await DB.put('kv',gcfg,'gcfg');fillLists();if(draft)renderItems();syncSoon(300);toast('Ajustes guardados')};

/* ================= sesión ================= */
async function showLogin(){$('#login').classList.remove('hide');$('#lErr').textContent='';$('#lPass').value='';$('#lUser').value=localStorage.getItem('evl_lastUser')||'';setTimeout(()=>($('#lUser').value?$('#lPass'):$('#lUser')).focus(),50)}
$('#loginForm').onsubmit=async e=>{e.preventDefault();const err=m=>{$('#lErr').textContent=m};const usuario=$('#lUser').value.trim(),pw=$('#lPass').value;
 if(!crypto.subtle)return err('Abra la app desde su dirección https.');
 $('#lBtn').disabled=true;$('#lBtn').textContent='Entrando…';
 try{let u=await checkLocal(usuario,pw);
  if(!u||!dbxOn()){if(await bootEval())u=await checkLocal(usuario,pw)}
  if(navigator.onLine&&(!u||!dbxOn())){$('#lBtn').textContent='Conectando con la nube…';
   if(!dbxOn()){const j=await cloudJoin(usuario,pw);if(j!=='ok'&&!u)return err(j==='net'?'No se pudo llegar a la nube. Revise el internet.':j==='bad'?'Usuario o contraseña incorrectos':'Usuario no activado: entre primero a Evaluación de labores con este usuario.')}
   else{try{await pullCfg()}catch(x){}}
   u=await checkLocal(usuario,pw)}
  if(!u)return err(navigator.onLine||cfg.users.length?'Usuario o contraseña incorrectos':'Sin internet: la primera vez necesita señal.');
  if(!u.super&&!(u.perms&&(u.perms.despachos||u.perms.guias)))return err('Su usuario no tiene permiso para guías. Pida a un superusuario que lo active.');
  enter(u)}
 finally{$('#lBtn').disabled=false;$('#lBtn').textContent='Entrar'}};
function enter(u){me=u;localStorage.setItem('gui_sess',u.id);localStorage.setItem('evl_lastUser',u.usuario);$('#login').classList.add('hide');applyMe();route();syncSoon(800)}
function applyMe(){$('#meName').textContent=$('#uName').textContent=me.nombre;$('#meRole').textContent=$('#uRole').textContent=me.super?'Superusuario':'Usuario';
 $('#uIni').textContent=String(me.nombre||me.usuario||'?').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase();$('#uBtn').classList.remove('hide');
 document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('hide',!can(a.dataset.p)))}
const uMenu=open=>{$('#uMenu').classList.toggle('hide',!open);$('#uBtn').setAttribute('aria-expanded',open)};
$('#uBtn').onclick=e=>{e.stopPropagation();uMenu($('#uMenu').classList.contains('hide'))};
document.addEventListener('click',e=>{if(!e.target.closest('#uMenu'))uMenu(false)});
const logout=()=>{uMenu(false);me=null;localStorage.removeItem('gui_sess');showLogin()};
$('#bLogout').onclick=logout;$('#bLogout2').onclick=logout;
$('#bSync').onclick=async()=>{uMenu(false);cfg.cfgRev=null;gcfg.rev=gcfg.dirty?gcfg.rev:null;await syncNow(true);try{const r=await navigator.serviceWorker?.getRegistration();if(r)await r.update()}catch(e){}};

/* ================= instalar ================= */
let instEv=null;const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const instUI=()=>document.querySelectorAll('.bInstall').forEach(b=>b.classList.toggle('hide',standalone()));
addEventListener('beforeinstallprompt',e=>{e.preventDefault();instEv=e;instUI()});
document.addEventListener('click',async e=>{if(!e.target.closest('.bInstall'))return;e.preventDefault();if(instEv){instEv.prompt();instEv=null;return}$('#instdlg').showModal()});
$('#instClose').onclick=()=>$('#instdlg').close();

/* ================= navegación ================= */
const VIEWS={cargue:'despachos',pendientes:'*',historial:'*',ajustes:'__super'};
function badge(){const n=guias.filter(g=>g.estado==='pendiente').length;$('#pBadge').textContent=n;$('#pBadge').classList.toggle('hide',!n);document.title=(n?`(${n}) `:'')+'Viesfrut · Guías de despacho'}
function route(){if(!me)return;let v=location.hash.slice(1);if(!VIEWS[v]||!can(VIEWS[v]))v=can('guias')&&!can('despachos')?'pendientes':Object.keys(VIEWS).find(k=>can(VIEWS[k]));if(!v)return;
 Object.keys(VIEWS).forEach(k=>$('#v-'+k).classList.toggle('hide',k!==v));document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('act',a.getAttribute('href')==='#'+v));
 badge();if(v==='cargue')renderCThumbs();if(v==='pendientes')pendientes();if(v==='historial')historial();if(v==='ajustes')fillLists()}
function refresh(){badge();fillLists();const v=location.hash.slice(1);if(v==='pendientes')pendientes();if(v==='historial')historial()}
addEventListener('hashchange',route);
addEventListener('online',()=>syncSoon(800));addEventListener('offline',()=>syncUI());
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&me)syncSoon(500)});
setInterval(()=>{if(me&&!DBX.busy)syncNow(false)},60000);

(async()=>{const c=await DB.get('kv','cfg');if(c)cfg=Object.assign(cfg,c);const gc=await DB.get('kv','gcfg');if(gc)gcfg=Object.assign(gcfg,gc);
 if(!gcfg.tv){if(gcfg.tipos.join()==='Hormiguita,Yellow')gcfg.tipos=TIPOS0.slice();if(!gcfg.grupo)gcfg.grupo='Consumo de empaque';if(!gcfg.exportadores)gcfg.exportadores=['COMERSUR'];gcfg.tv=2}
 guias=await DB.all('guias');draft=await DB.get('kv','draft')||newDraft();
 if(!cfg.users.length||!dbxOn())await bootEval();
 fillLists();draftToForm();instUI();syncUI();
 const sid=localStorage.getItem('gui_sess');const u=sid&&cfg.users.find(x=>x.id===sid&&x.act!==false);
 if(u){me=u;$('#login').classList.add('hide');applyMe();route();syncSoon(1500)}else showLogin();
 if('serviceWorker' in navigator){const had=!!navigator.serviceWorker.controller;navigator.serviceWorker.register('sw.js').catch(()=>{});navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had)location.reload()})}
 if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})})();
