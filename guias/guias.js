'use strict';
/* Viesfrut · Despachos y alícuotas.
   DESPACHOS — Cargue: fotos del camión o contenedor + cajas por finca y marca, puerto de destino, chofer, placa y contenedor → grupo de WhatsApp.
               Guías: la oficina hace la guía, sube su foto y «OK, enviar» → se cierra y se envía al mismo grupo.
   ALÍCUOTAS — Guía: foto de la guía de materiales que llega a la finca (de cualquier exportadora); se leen ítems, cantidades, N° y fecha.
               Corte: cajas por marca que cortó cada finca → alícuota de materiales (receta Palmar).
               Saldos: recibido − alícuota por finca. Consolidado por día y por semana (superusuario).
   Misma nube (Dropbox, app «Evaluaciones Campo») y mismos usuarios que Evaluación de labores. */

const $=s=>document.querySelector(s);
const esc=v=>String(v==null?'':v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const pad=n=>String(n).padStart(2,'0');
const dstr=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const today=()=>dstr(new Date());
const pdate=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const addDays=(s,n)=>{const d=pdate(s);d.setDate(d.getDate()+n);return dstr(d)};
const monday=s=>{const d=pdate(s);return addDays(s,-((d.getDay()+6)%7))};
const isoWeek=s=>{const [y,m,d]=s.split('-').map(Number);const t=new Date(Date.UTC(y,m-1,d));const dn=t.getUTCDay()||7;t.setUTCDate(t.getUTCDate()+4-dn);const y0=new Date(Date.UTC(t.getUTCFullYear(),0,1));return Math.ceil(((t-y0)/864e5+1)/7)};
const hhmm=t=>{const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes())};
const MES3=['ene','feb','mar','abr','may','jun','jul','ago','sep','oct','nov','dic'];
const DIA3=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
const fdl=s=>{const p=String(s||'').split('-');return p.length<3?s:`${+p[2]} ${MES3[p[1]-1]} ${p[0]}`};
const fdt=t=>{const d=new Date(t);return `${d.getDate()} ${MES3[d.getMonth()]} ${hhmm(t)}`};
const nf=n=>Number(n||0).toLocaleString('es-CO');
const nq=v=>{v=+v||0;const a=Math.abs(v);return v.toLocaleString('es-CO',{maximumFractionDigits:a&&a<1?3:a<100?2:0})};
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(t._h);t._h=setTimeout(()=>t.classList.remove('on'),3000)};
const hex=b=>[...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');
const sha=async s=>hex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)));
const b64d=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().trim();
const safeName=s=>String(s||'').replace(/[\\/:*?"<>|#%]+/g,'-').replace(/\s+/g,' ').trim().slice(0,100);
const hdrJson=o=>JSON.stringify(o).replace(/[\u007f-￿]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
const download=(name,blob)=>{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)};
const nat=(a,b)=>String(a).localeCompare(String(b),'es',{numeric:true});
const csvDl=(name,rows)=>{const q=v=>'"'+String(v??'').replace(/"/g,'""')+'"';download(name,new Blob(['﻿'+rows.map(r=>r.map(q).join(';')).join('\r\n')],{type:'text/csv'}))};
const opts=(arr,sel,first)=>(first!=null?`<option value="">${esc(first)}</option>`:'')+arr.map(v=>`<option ${v===sel?'selected':''}>${esc(v)}</option>`).join('');

/* ================= base de datos del teléfono ================= */
const mkDB=(name,ver,up)=>{let p;const open=()=>p||(p=new Promise((res,rej)=>{const r=indexedDB.open(name,ver);r.onupgradeneeded=e=>up(r.result,e.oldVersion);r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
 const tx=async(st,mode,fn)=>{const d=await open();return new Promise((res,rej)=>{const t=d.transaction(st,mode);const s=t.objectStore(st);let out;Promise.resolve(fn(s)).then(v=>out=v);t.oncomplete=()=>res(out);t.onerror=()=>rej(t.error)})};
 const req=r=>new Promise((res,rej)=>{r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)});
 return{get:(st,k)=>tx(st,'readonly',s=>req(s.get(k))),put:(st,v,k)=>tx(st,'readwrite',s=>{k===undefined?s.put(v):s.put(v,k)}),del:(st,k)=>tx(st,'readwrite',s=>{s.delete(k)}),all:st=>tx(st,'readonly',s=>req(s.getAll())),
  byG:g=>tx('fotos','readonly',s=>req(s.index('g').getAll(g)))}};
const DB=mkDB('guias-despacho',2,(d,old)=>{if(old<1){d.createObjectStore('kv');d.createObjectStore('guias',{keyPath:'id'});const f=d.createObjectStore('fotos',{keyPath:'id'});f.createIndex('g','g')}if(old<2)d.createObjectStore('docs',{keyPath:'id'})});
/* Base de la app de evaluaciones (mismo sitio): solo se lee, para entrar sin volver a conectar la nube. Se abre con su misma estructura. */
const EVDB=mkDB('evaluaciones-campo',1,d=>{d.createObjectStore('kv');d.createObjectStore('evals',{keyPath:'id'});const f=d.createObjectStore('fotos',{keyPath:'id'});f.createIndex('ev','ev')});

const PUERTOS=['Yilport Machala','Naportec','Posorja'];
const MARCAS=Object.keys(ALI.marcas);
const LIN=Object.fromEntries(ALI.lineas.map(l=>[l.k,l]));
let cfg={users:[],fincas:{},dbx:null,cur:{}};       // usuarios y fincas (vienen de Evaluación de labores)
let gcfg={tv:3,tipos:MARCAS.slice(),destinos:PUERTOS.slice(),exportadores:['COMERSUR'],grupo:'Consumo de empaque',u:0}; // ajustes compartidos
const D={guias:[],palmar:[],cortes:[],conteos:[],transf:[]};
let me=null,draft=null,pDraft=null,kDraft=null;
const saveCfg=()=>DB.put('kv',cfg,'cfg');
/* Las 8 haciendas de Viesfrut; se suman las que se creen en Evaluación de labores.
   «Frutesca» no es otra hacienda: es Hda San Juan 2 (la compañía Frutesca S.A.). Todo lo que diga Frutesca se cuenta en San Juan 2. */
const FINCAS_BASE=['Finca Paulita','Fruta De Pan','Hacienda Porvenir','Hda San Juan 2','Hda San Juan 3','Maria Auxiliadora','Previsora 1-2','Previsora 3'];
const ALIAS_FINCA={'Frutesca':'Hda San Juan 2'};
const finN=f=>ALIAS_FINCA[f]||f;
const fincasAll=()=>[...new Set(FINCAS_BASE.concat(Object.keys(cfg.fincas||{})).map(finN))].sort(nat);
const myFincas=()=>{const a=fincasAll();const mf=(me&&me.fincas||[]).map(finN);return me&&!me.super&&mf.length?a.filter(f=>mf.includes(f)):a};
/* Registros guardados antes con «Frutesca» pasan a Hda San Juan 2 (una sola vez, y se suben corregidos). */
/* Cartón por separado, como viene en la guía y en la alícuota del corte: Tapas, Fondos y Pads/cartulinas. */
const tipoCarton=t=>{t=norm(t);return /\btapas?\b/.test(t)?'TAP':/\bfondos?\b/.test(t)?'FON':/\b(pads?|cartulinas?)\b/.test(t)?'PAD':null};
async function unirFrutesca(){for(const c of ['guias','palmar','cortes','conteos','transf'])for(const d of D[c]){let ch=false;
 for(const i of (c==='guias'?[]:d.items||[])){if(i.k==='TFP'){i.k=tipoCarton(i.d||'')||'TAP';i.f=1;ch=true}
  if(!d.cv){const nk=(i.code&&ALI.palmar[i.code]&&ALI.palmar[i.code].k)||ALI.remap[i.k];if(nk&&nk!==i.k)i.k=nk}}
 if(c!=='guias'&&!d.cv){d.cv=2;ch=true}
 for(const k of ['finca','origen','destino'])if(ALIAS_FINCA[d[k]]){d[k]=finN(d[k]);ch=true}
 for(const i of d.items||[])if(ALIAS_FINCA[i.finca]){i.finca=finN(i.finca);ch=true}
 if(ch){d.u=Date.now();d.sync=0;await DB.put(COLS[c].store,d)}}
 const lf=localStorage.getItem('ali_finca');if(ALIAS_FINCA[lf])localStorage.setItem('ali_finca',finN(lf))}

/* ================= usuarios y permisos ================= */
const findUser=u=>cfg.users.find(x=>String(x.usuario).trim().toLowerCase()===String(u).trim().toLowerCase());
/* Permisos propios de esta app (Ajustes › Usuarios). Quien ya tenía permiso marcado antes los conserva hasta que se cambien aquí. */
const PERMS_G=[['despachos','Cargues'],['guias','Cerrar guías'],['alicuotas','Alícuotas']];
const permOf=u=>{if(!u)return{};const g=gcfg.permisos&&gcfg.permisos[u.id];if(g)return g;const o={};for(const [k] of PERMS_G)if(u.perms&&u.perms[k])o[k]=true;return o};
const tienePerm=u=>!!u&&(u.super||PERMS_G.some(([k])=>permOf(u)[k]));
const P=()=>permOf(me);
const can=p=>!!me&&me.act!==false&&(me.super||(p==='desp*'?!!(P().despachos||P().guias):p==='*any'?!!(P().despachos||P().guias||P().alicuotas):p!=='__super'&&!!P()[p]));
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
async function pullCfg(){const Pth='/config/configuracion.json';const meta=await dbxRpc('files/get_metadata',{path:Pth});if(meta.rev===cfg.cfgRev)return false;
 const r=await (await dbxDown(Pth)).json();if(r.users)cfg.users=r.users;if(r.fincas)cfg.fincas=r.fincas;cfg.cfgRev=meta.rev;await saveCfg();
 if(me){const u=cfg.users.find(x=>x.id===me.id);if(!u||u.act===false){me=null;localStorage.removeItem('gui_sess');showLogin();return true}me=u;applyMe()}fillLists();return true}
const GCFG='/guias/config.json';
async function syncGcfg(){let meta=null;try{meta=await dbxRpc('files/get_metadata',{path:GCFG})}catch(e){if(e.status!==409)throw e}
 if(gcfg.dirty){const o=Object.assign({},gcfg);delete o.dirty;delete o.rev;const r=await dbxUp(GCFG,jsonBlob(o));gcfg.rev=r.rev;delete gcfg.dirty;await DB.put('kv',gcfg,'gcfg');return}
 if(meta&&meta.rev!==gcfg.rev){const r=await (await dbxDown(GCFG)).json();gcfg=Object.assign({},gcfg,r,{rev:meta.rev});migrate();await DB.put('kv',gcfg,'gcfg');fillLists()}}
/* Ajustes guardados antes de esta versión: marcas del Excel, puertos como destino. */
function migrate(){if(!gcfg.exportadores)gcfg.exportadores=['COMERSUR'];if(!gcfg.grupo)gcfg.grupo='Consumo de empaque';
 if((gcfg.tv||0)<2&&gcfg.tipos.join()==='Hormiguita,Yellow')gcfg.tipos=MARCAS.slice();
 if((gcfg.tv||0)<3&&!(gcfg.destinos||[]).length)gcfg.destinos=PUERTOS.slice();gcfg.tv=3}

/* ================= colecciones en Dropbox ================= */
/* Despacho: /guias/datos/AAAA-MM/<id>.json · Guía de materiales: /alicuotas/guias/… · Corte: /alicuotas/cortes/…
   Fotos: una carpeta por usuario que tomó la foto (el usuario con que se abrió la app; no se puede cambiar):
   /guias/fotos/<Usuario>/AAAA-MM/… y /alicuotas/fotos/<Usuario>/AAAA-MM/… */
const carpUsr=(d,f)=>safeName((f&&f.usr)||(f&&f.k==='guia'&&d.guia&&d.guia.usr)||d.usr||'Sin usuario');
const COLS={
 guias:{store:'guias',dir:'/guias/datos',fdir:(g,f)=>`/guias/fotos/${carpUsr(g,f)}/${g.fecha.slice(0,7)}/${safeName(`${g.fecha} ${String(g.hora||'').replace(':','h')} ${g.destino} - ${g.placa} (${g.cod})`)}`},
 palmar:{store:'docs',dir:'/alicuotas/guias',fdir:(d,f)=>`/alicuotas/fotos/${carpUsr(d,f)}/${d.fecha.slice(0,7)}/${safeName(`${d.fecha} ${d.finca} - Guia ${d.exp||''} ${d.num||''} (${d.id.slice(-4)})`)}`},
 cortes:{store:'docs',dir:'/alicuotas/cortes',fdir:null},
 conteos:{store:'docs',dir:'/alicuotas/conteos',fdir:null},
 transf:{store:'docs',dir:'/alicuotas/transferencias',fdir:null}};
const FNAME={carga:'Cargue',guia:'Guia',palmar:'Guia'};
async function saveDoc(col,d){d.col=col;d.cv=d.cv||2;d.u=Date.now();d.sync=0;await DB.put(COLS[col].store,d);D[col]=D[col].filter(x=>x.id!==d.id).concat(d);syncSoon(400)}
async function pushDoc(col,d){const C=COLS[col];const fs=(await DB.byG(d.id)).sort((a,b)=>a.t-b.t);const meta=[];const n={};
 for(const f of fs){n[f.k]=(n[f.k]||0)+1;if(!f.path&&C.fdir){const ext=f.type==='application/pdf'?'pdf':'jpg';const r=await dbxUp(`${C.fdir(d,f)}/${FNAME[f.k]||'Foto'} ${pad(n[f.k])}.${ext}`,f.blob);f.path=r.path_display||r.path_lower;await DB.put('fotos',f)}
  if(f.path)meta.push({id:f.id,k:f.k,t:f.t,type:f.type,path:f.path,usr:f.usr||''})}
 const keep=new Set(meta.map(m=>m.id));d.fotosMeta=meta.concat((d.fotosMeta||[]).filter(m=>!keep.has(m.id)&&m.path));
 const out=Object.assign({},d);['sync','rev'].forEach(k=>delete out[k]);
 const r=await dbxUp(`${C.dir}/${d.fecha.slice(0,7)}/${d.id}.json`,jsonBlob(out));d.sync=1;d.rev=r.rev;await DB.put(C.store,d)}
/* Si el mismo registro cambió en dos equipos: manda el más reciente, pero una guía hecha y los envíos nunca se pierden. */
function merge(a,b){const n=(a.u||0)>=(b.u||0)?a:b,o=n===a?b:a;const r=Object.assign({},n);
 if(!r.guia&&o.guia){r.guia=o.guia;if(r.estado==='pendiente')r.estado='cerrada'}
 const ids=new Set((r.fotosMeta||[]).map(m=>m.id));r.fotosMeta=(r.fotosMeta||[]).concat((o.fotosMeta||[]).filter(m=>!ids.has(m.id)));
 if(a.wa||b.wa)r.wa=Object.assign({},o.wa,n.wa);return r}
async function pullCol(col){const C=COLS[col];cfg.cur=cfg.cur||{};if(cfg.gcur&&col==='guias'){cfg.cur.guias=cfg.gcur;delete cfg.gcur}let res;
 try{res=cfg.cur[col]?await dbxRpc('files/list_folder/continue',{cursor:cfg.cur[col]}):await dbxRpc('files/list_folder',{path:C.dir,recursive:true,limit:2000})}
 catch(e){if(e.status===409&&!cfg.cur[col])return 0;if(e.status===409){cfg.cur[col]=null;return pullCol(col)}throw e}
 const ents=res.entries.slice();while(res.has_more){res=await dbxRpc('files/list_folder/continue',{cursor:res.cursor});ents.push(...res.entries)}
 let n=0;for(const en of ents){if(en['.tag']!=='file'||!/\.json$/i.test(en.name))continue;const id=en.name.replace(/\.json$/i,'');const loc=D[col].find(x=>x.id===id);if(loc&&loc.rev===en.rev)continue;
  const rem=await (await dbxDown(en.path_lower)).json();let g;
  if(loc&&!loc.sync){g=merge(loc,rem);g.sync=0}else g=Object.assign(rem,{sync:1});g.col=col;g.rev=en.rev;for(const k of ['finca','origen','destino'])if(ALIAS_FINCA[g[k]]){g[k]=finN(g[k]);g.sync=0}for(const i of g.items||[])if(ALIAS_FINCA[i.finca]){i.finca=finN(i.finca);g.sync=0}await DB.put(C.store,g);D[col]=D[col].filter(x=>x.id!==id).concat(g);n++}
 cfg.cur[col]=res.cursor;await saveCfg();return n}
let syncT=null;const syncSoon=ms=>{clearTimeout(syncT);syncT=setTimeout(()=>syncNow(false),ms==null?2000:ms)};
const pendAll=()=>Object.keys(COLS).reduce((s,c)=>s+D[c].filter(x=>!x.sync).length,0);
async function syncNow(manual){
 if(!dbxOn()||!navigator.onLine||DBX.busy||!me){syncUI();if(manual&&!navigator.onLine)toast('Sin internet: se envía sola cuando vuelva la señal');return}
 DBX.busy=true;DBX.err='';syncUI('Sincronizando…');let up=0,down=0;
 try{await pullCfg();await syncGcfg();
  for(const c of Object.keys(COLS)){down+=await pullCol(c);for(const d of D[c].filter(x=>!x.sync)){await pushDoc(c,d);up++}}
  cfg.last=Date.now();await saveCfg()}
 catch(err){DBX.err=err.auth?err.message:'No se pudo sincronizar; se reintenta sola.';console.warn('Dropbox',err)}
 DBX.busy=false;syncUI();if(up||down)refresh();if(manual&&!DBX.err)toast(`Al día: ${up} subidos, ${down} recibidos`)}
function syncUI(msg){const pend=pendAll();
 const t=msg||(!dbxOn()?'Sin conexión a la nube':DBX.err||(pend?`${pend} por subir${navigator.onLine?'…':' cuando haya internet'}`:'Todo en Dropbox'+(cfg.last?' · '+hhmm(cfg.last):'')));
 document.querySelectorAll('.syncTxt').forEach(x=>x.textContent=t);$('#syncSide').classList.toggle('on',dbxOn()&&!pend&&!DBX.err);
 $('#mDot').classList.toggle('on',navigator.onLine&&!pend&&!DBX.err)}

/* ================= fotos ================= */
const loadImg=f=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=URL.createObjectURL(f)});
/* Reduce la foto (máx. 1600 px; guías 2200 px para poder leerlas) y en los cargues imprime fecha, hora y quién la tomó. */
async function prepFoto(file,k,stamp){if(file.type==='application/pdf')return{blob:file,type:'application/pdf'};
 const img=await loadImg(file);const max=k==='carga'?1600:2200;const s=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight));
 const c=document.createElement('canvas');c.width=Math.round(img.naturalWidth*s);c.height=Math.round(img.naturalHeight*s);const x=c.getContext('2d');x.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(img.src);
 if(stamp){const fs=Math.max(14,Math.round(c.width/45));x.font=`700 ${fs}px system-ui,sans-serif`;const lines=stamp.filter(Boolean);const h=lines.length*fs*1.35+fs*.6;
  x.fillStyle='rgba(0,0,0,.55)';x.fillRect(0,c.height-h,c.width,h);x.fillStyle='#fff';lines.forEach((l,i)=>x.fillText(l,fs*.6,c.height-h+fs*1.15+i*fs*1.35))}
 const blob=await new Promise(r=>c.toBlob(r,'image/jpeg',.85));return{blob,type:'image/jpeg'}}
async function addFotos(files,g,k,stamp){let n=0;for(const f of files){try{const p=await prepFoto(f,k,stamp);await DB.put('fotos',{id:uid(),g,k,t:Date.now(),blob:p.blob,type:p.type,usr:me&&me.nombre||''});n++}catch(e){toast('No se pudo leer una foto')}}return n}
/* Fotos de un registro; las que se tomaron en otro equipo se bajan de Dropbox y quedan guardadas aquí. */
async function fotosOf(g,k){const loc=await DB.byG(g.id);const have=new Set(loc.map(f=>f.id));
 for(const m of (g.fotosMeta||[]))if(!have.has(m.id)&&m.path&&dbxOn()&&navigator.onLine){try{const blob=await (await dbxDown(m.path)).blob();const f={id:m.id,g:g.id,k:m.k,t:m.t,type:m.type||blob.type,path:m.path,blob};await DB.put('fotos',f);loc.push(f)}catch(e){console.warn(e)}}
 return loc.filter(f=>!k||f.k===k).sort((a,b)=>a.t-b.t)}
let urls=[];const objUrl=b=>{const u=URL.createObjectURL(b);urls.push(u);return u};
const freeUrls=()=>{urls.forEach(URL.revokeObjectURL);urls=[]};
function thumbsHtml(fs,del){return fs.map(f=>f.type==='application/pdf'?`<figure><div class="doc" data-big="${f.id}">PDF</div>${del?`<button type="button" data-del="${f.id}" aria-label="Quitar">×</button>`:''}</figure>`:`<figure><img src="${objUrl(f.blob)}" data-big="${f.id}" alt="">${del?`<button type="button" data-del="${f.id}" aria-label="Quitar">×</button>`:''}</figure>`).join('')}
async function showBig(id){const f=await DB.get('fotos',id);if(!f)return;if(f.type==='application/pdf'){window.open(URL.createObjectURL(f.blob),'_blank');return}$('#imgBig').src=objUrl(f.blob);$('#imgdlg').showModal()}
$('#imgClose').onclick=()=>$('#imgdlg').close();
document.addEventListener('click',e=>{const b=e.target.closest('[data-big]');if(b)showBig(b.dataset.big)});

/* ================= mensaje y envío a WhatsApp ================= */
const VEH={camion:'Camión',contenedor:'Contenedor'};
const totalCajas=g=>(g.items||[]).reduce((s,i)=>s+(+i.cant||0),0);
const itemTxt=i=>(i.finca?i.finca+' · ':'')+i.tipo;
function txtCargue(g){return [`🚚 *CARGUE DE CAJAS* · ${g.cod}`,`📅 ${fdl(g.fecha)} ${g.hora}`,`⚓ Destino: *${g.destino}*`,g.exp?`🏷️ Exportador: ${g.exp}`:'',
 ...(g.items||[]).map(i=>`📦 ${itemTxt(i)}: *${nf(i.cant)}*`),(g.items||[]).length>1?`Total: *${nf(totalCajas(g))}* cajas`:'',
 `${g.veh==='contenedor'?'🚛 Contenedor':'🚚 Camión'} · Placa *${g.placa}*`,g.veh==='contenedor'&&g.cont?`N° contenedor: *${g.cont}*`:'',`👤 Chofer: ${g.chofer}`,g.obs?`📝 ${g.obs}`:'',`Registró: ${g.usr}`].filter(Boolean).join('\n')}
function txtGuia(g){return [`✅ *GUÍA HECHA* N° *${g.guia.num}*`,`Despacho ${g.cod} · ${fdl(g.fecha)} ${g.hora}`,`⚓ ${g.destino} · ${nf(totalCajas(g))} cajas`,...(g.items||[]).map(i=>`📦 ${itemTxt(i)}: ${nf(i.cant)}`),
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
async function markWa(g,k,ok){if(ok===false)return;g.wa=Object.assign({},g.wa,{[k]:Date.now()});await saveDoc('guias',g)}

/* ================= listas ================= */
function fillLists(){const F=fincasAll(),MF=myFincas();
 const cd=$('#cDest').value;$('#cDest').innerHTML=opts([...new Set(gcfg.destinos.concat(draft&&draft.destino&&!gcfg.destinos.includes(draft.destino)?[draft.destino]:[]))],cd||(draft&&draft.destino),'Elija el puerto…');
 $('#expList').innerHTML=(gcfg.exportadores||[]).map(t=>`<option value="${esc(t)}">`).join('');
 const hd=$('#hDest').value;$('#hDest').innerHTML=opts([...new Set(gcfg.destinos.concat(D.guias.map(g=>g.destino)))].sort(nat),hd,'Todos');
 const hf=$('#hFinca').value;$('#hFinca').innerHTML=opts(F,hf,'Todas');
 $('#kFinca').innerHTML=opts(MF,$('#kFinca').value||MF[0]);const MU=misUbic();['#pFinca','#sFinca','#cnFinca','#tOrig'].forEach(s=>{const v=$(s).value;$(s).innerHTML=opts(MU,v||MU[0])});
 $('#aTipos').value=gcfg.tipos.join('\n');$('#aDest').value=gcfg.destinos.join('\n');$('#aExp').value=(gcfg.exportadores||[]).join('\n');$('#aGrupo').value=gcfg.grupo||'';renderPermisos()}
function renderPermisos(){const us=cfg.users.filter(u=>u.act!==false).sort((a,b)=>nat(a.nombre,b.nombre));
 $('#aPerm').innerHTML=`<table class="mat"><thead><tr><th>Usuario</th>${PERMS_G.map(([,t])=>`<th>${esc(t)}</th>`).join('')}</tr></thead><tbody>${us.map(u=>`<tr><td><b>${esc(u.nombre)}</b><br><span class="mini">${esc(u.usuario)}</span></td>${u.super?`<td colspan="${PERMS_G.length}" class="mini">Superusuario: todo</td>`:PERMS_G.map(([k])=>`<td><input type="checkbox" data-u="${esc(u.id)}" data-k="${k}"${permOf(u)[k]?' checked':''} aria-label="${esc(u.nombre)}"></td>`).join('')}</tr>`).join('')}</tbody></table>`}

/* ================= DESPACHOS: cargue ================= */
const newDraft=()=>({id:uid(),fecha:today(),veh:'camion',destino:localStorage.getItem('gui_dest')||'',exp:localStorage.getItem('gui_exp')||(gcfg.exportadores||[])[0]||'',items:[{finca:'',tipo:'',cant:''}],chofer:'',placa:'',cont:'',obs:''});
const saveDraft=()=>DB.put('kv',draft,'draft');let dT;const saveDraftSoon=()=>{clearTimeout(dT);dT=setTimeout(saveDraft,300)};
function draftToForm(){fillLists();$('#cDest').value=draft.destino;$('#cExp').value=draft.exp||'';$('#cFecha').value=draft.fecha;$('#cChofer').value=draft.chofer;$('#cPlaca').value=draft.placa;$('#cCont').value=draft.cont;$('#cObs').value=draft.obs;setVeh(draft.veh);renderItems();renderCThumbs();$('#cErr').textContent=''}
function setVeh(v){draft.veh=v;document.querySelectorAll('#cVeh button').forEach(b=>b.classList.toggle('sel',b.dataset.v===v));$('#cContW').classList.toggle('hide',v!=='contenedor');$('#cPlacaL').firstChild.textContent=v==='contenedor'?'Placa (tractomula o contenedor)':'Placa del camión'}
$('#cVeh').onclick=e=>{const b=e.target.closest('button');if(b){setVeh(b.dataset.v);saveDraftSoon()}};
function renderItems(){const F=fincasAll();$('#cItems').innerHTML=draft.items.map((it,i)=>`<div class="item" data-i="${i}">
 <label class="iFinca">Finca<select class="iF">${opts([...new Set(F.concat(it.finca?[it.finca]:[]))],it.finca,'Elija…')}</select></label>
 <label class="iTipoL">Marca de caja<select class="iTipo">${opts([...new Set(gcfg.tipos.concat(it.tipo?[it.tipo]:[]))],it.tipo,'Elija…')}</select></label>
 <label class="iCantL">Cajas<input class="iCant" type="number" inputmode="numeric" min="1" value="${esc(it.cant)}"></label>
 <button type="button" class="x ${draft.items.length<2?'hide':''}" aria-label="Quitar">×</button></div>`).join('');itemsTot()}
const itemsTot=()=>{const t=draft.items.reduce((s,i)=>s+(+i.cant||0),0);$('#cTotal').textContent=t?`Total ${nf(t)} cajas`:''};
$('#cItems').oninput=$('#cItems').onchange=e=>{const r=e.target.closest('.item');if(!r)return;const it=draft.items[+r.dataset.i];it.finca=r.querySelector('.iF').value;it.tipo=r.querySelector('.iTipo').value;it.cant=r.querySelector('.iCant').value;itemsTot();saveDraftSoon()};
$('#cItems').onclick=e=>{const x=e.target.closest('.x');if(!x)return;draft.items.splice(+x.closest('.item').dataset.i,1);renderItems();saveDraftSoon()};
$('#cAddItem').onclick=()=>{const last=draft.items[draft.items.length-1]||{};draft.items.push({finca:last.finca||'',tipo:'',cant:''});renderItems();saveDraftSoon();setTimeout(()=>$('#cItems .item:last-child .iTipo').focus(),30)};
[['#cDest','destino'],['#cExp','exp'],['#cFecha','fecha'],['#cChofer','chofer'],['#cPlaca','placa'],['#cCont','cont'],['#cObs','obs']].forEach(([s,k])=>{const f=e=>{draft[k]=e.target.value;saveDraftSoon()};$(s).addEventListener('input',f);$(s).addEventListener('change',f)});
$('#cPlaca').addEventListener('change',e=>{e.target.value=draft.placa=e.target.value.toUpperCase().replace(/\s+/g,' ').trim();saveDraft()});
$('#cCont').addEventListener('change',e=>{e.target.value=draft.cont=e.target.value.toUpperCase().trim();saveDraft()});
let cFotos=[];
async function renderCThumbs(){freeUrls();cFotos=(await DB.byG(draft.id)).sort((a,b)=>a.t-b.t);$('#cThumbs').innerHTML=thumbsHtml(cFotos,true);$('#cFotoN').textContent=cFotos.length+(cFotos.length===1?' foto':' fotos')}
$('#cThumbs').onclick=async e=>{const b=e.target.closest('[data-del]');if(!b)return;await DB.del('fotos',b.dataset.del);renderCThumbs()};
const stampCargue=()=>[`Viesfrut · Cargue ${new Date().toLocaleString('es-CO',{dateStyle:'medium',timeStyle:'short'})}`,[draft.destino,draft.placa].filter(Boolean).join(' · '),me?me.nombre:''];
const onFotos=async e=>{const fs=[...e.target.files];e.target.value='';if(!fs.length)return;toast('Guardando foto…');await addFotos(fs,draft.id,'carga',stampCargue());renderCThumbs()};
$('#cCam').onchange=onFotos;$('#cGal').onchange=onFotos;
const sureBtn=(b,txt,fn)=>{if(!b.dataset.sure){b.dataset.sure=1;const o=b.textContent;b.textContent=txt;setTimeout(()=>{delete b.dataset.sure;b.textContent=o},3000);return}delete b.dataset.sure;fn()};
$('#cClear').onclick=e=>sureBtn(e.currentTarget,'¿Borrar todo? Toque otra vez',async()=>{for(const f of await DB.byG(draft.id))await DB.del('fotos',f.id);draft=newDraft();await saveDraft();draftToForm()});
function codOf(){const d=new Date(),ini=String(me.nombre||me.usuario).split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase();return `D${String(d.getFullYear()).slice(2)}${pad(d.getMonth()+1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${ini}`}
$('#cForm').onsubmit=async e=>{e.preventDefault();const err=m=>{$('#cErr').textContent=m;return false};
 const items=draft.items.map(i=>({finca:i.finca||'',tipo:String(i.tipo||'').trim(),cant:+i.cant||0}));
 if(!draft.destino)return err('Elija el puerto de destino');
 if(!items.length||items.some(i=>!i.finca))return err('Elija la finca de cada línea');
 if(items.some(i=>!i.tipo||i.cant<=0))return err('Elija la marca de caja y la cantidad');
 if(!draft.chofer.trim())return err('Escriba el nombre del chofer');if(!draft.placa.trim())return err('Escriba la placa');
 if(draft.veh==='contenedor'&&!draft.cont.trim())return err('Escriba el número del contenedor');
 if(!cFotos.length)return err('Tome al menos una foto del cargue');err('');
 const now=Date.now();const g={id:draft.id,col:'guias',cod:codOf(),fecha:draft.fecha||today(),hora:hhmm(now),t0:now,u:now,veh:draft.veh,destino:draft.destino,exp:String(draft.exp||'').trim().toUpperCase(),items,chofer:draft.chofer.trim(),placa:draft.placa.trim().toUpperCase(),cont:draft.veh==='contenedor'?draft.cont.trim().toUpperCase():'',obs:draft.obs.trim(),usr:me.nombre,usrId:me.id,estado:'pendiente',wa:{},sync:0};
 if(g.exp)localStorage.setItem('gui_exp',g.exp);localStorage.setItem('gui_dest',g.destino);const files=toFiles(cFotos,`Cargue ${g.placa}`);
 const saved=(async()=>{await DB.put('guias',g);D.guias.push(g);draft=newDraft();await saveDraft()})();
 const ok=await share(txtCargue(g),files);await saved;await markWa(g,'cargue',ok);draftToForm();refresh();
 toast(ok===false?'Guardado. Puede reenviarlo desde Guías.':'Cargue guardado')};

/* ================= DESPACHOS: guías por hacer y detalle ================= */
const ago=t=>{const m=Math.round((Date.now()-t)/60000);return m<60?`hace ${m} min`:m<1440?`hace ${Math.floor(m/60)} h ${pad(m%60)} min`:`hace ${Math.floor(m/1440)} d`};
const EST={pendiente:'Guía por hacer',cerrada:'Guía hecha',anulada:'Anulado'};
const fincasOf=g=>[...new Set((g.items||[]).map(i=>i.finca).filter(Boolean))].join(', ');
async function firstThumb(g){const fs=await DB.byG(g.id);const f=fs.filter(x=>x.k==='carga'&&x.type!=='application/pdf').sort((a,b)=>a.t-b.t)[0];return f?objUrl(f.blob):null}
async function pendientes(){const L=D.guias.filter(g=>g.estado==='pendiente').sort((a,b)=>a.t0-b.t0);
 $('#pList').innerHTML=L.length?L.map(g=>`<button class="gc" data-id="${esc(g.id)}"><span class="ph" data-th="${esc(g.id)}"></span><span><b>⚓ ${esc(g.destino)} · ${nf(totalCajas(g))} cajas</b><span class="mini">${esc(fincasOf(g)||(g.items||[]).map(i=>i.tipo).join(', '))} · ${esc(g.placa)}${g.cont?' · '+esc(g.cont):''}</span><br><span class="when ${Date.now()-g.t0>3*3600e3?'old':''}">${fdt(g.t0)} · ${ago(g.t0)}</span></span></button>`).join(''):'<p class="empty">No hay guías pendientes ✓</p>';
 for(const g of L){const u=await firstThumb(g);const ph=$(`[data-th="${CSS.escape(g.id)}"]`);if(u&&ph)ph.outerHTML=`<img src="${u}" alt="">`}}
$('#pList').onclick=e=>{const b=e.target.closest('[data-id]');if(b)openGuia(b.dataset.id)};
let gFotos=[],dFiles={cargue:[],guia:[]};
async function openGuia(id){const g=D.guias.find(x=>x.id===id);if(!g)return;
 $('#gBody').innerHTML=`<div class="row between" style="margin:0"><h3 style="margin:0">⚓ ${esc(g.destino)} · ${nf(totalCajas(g))} cajas</h3><span class="est ${g.estado}">${EST[g.estado]}</span></div>
 <dl class="dl"><dt>Despacho</dt><dd>${esc(g.cod)}</dd><dt>Fecha</dt><dd>${fdl(g.fecha)} ${esc(g.hora)}</dd>${g.exp?`<dt>Exportador</dt><dd>${esc(g.exp)}</dd>`:''}${(g.items||[]).map(i=>`<dt>${esc(i.finca||'Cajas')}</dt><dd>${esc(i.tipo)} · ${nf(i.cant)}</dd>`).join('')}
 <dt>Vehículo</dt><dd>${VEH[g.veh]||''} · ${esc(g.placa)}</dd>${g.cont?`<dt>Contenedor</dt><dd>${esc(g.cont)}</dd>`:''}<dt>Chofer</dt><dd>${esc(g.chofer)}</dd>${g.obs?`<dt>Obs.</dt><dd>${esc(g.obs)}</dd>`:''}<dt>Registró</dt><dd>${esc(g.usr)}${g.wa&&g.wa.cargue?' · enviado '+fdt(g.wa.cargue):''}</dd></dl>
 <div class="thumbs" id="gTh"><span class="mini">Cargando fotos…</span></div>
 ${g.guia?`<div class="gsec"><dl class="dl"><dt>N° de guía</dt><dd>${esc(g.guia.num)}</dd><dt>Hizo la guía</dt><dd>${esc(g.guia.usr)} · ${fdt(g.guia.t)}</dd>${g.guia.obs?`<dt>Obs.</dt><dd>${esc(g.guia.obs)}</dd>`:''}</dl><div class="thumbs" id="gThG"></div></div>`:''}
 ${g.estado==='pendiente'&&can('guias')?`<form class="gsec" id="gForm" novalidate><h3>Hacer guía</h3><label>N° de guía<input id="gNum" inputmode="numeric" required></label>
  <div class="row" style="margin-top:10px"><label class="btn file">📷 Foto de la guía<input type="file" id="gCam" accept="image/*" capture="environment"></label><label class="btn file">Archivo<input type="file" id="gFile" accept="image/*,application/pdf" multiple></label></div>
  <div class="thumbs" id="gThN"></div><label style="margin-top:10px">Observación<input id="gObs"></label><p class="lerr" id="gErr"></p>
  <div class="row end"><button type="submit" class="btn pri big" id="gOk">OK, enviar</button></div></form>`:''}
 <div class="row end"><button type="button" class="btn" id="gClose">Cerrar</button>${me.super&&g.estado!=='anulada'?'<button type="button" class="btn danger" id="gAnular">Anular</button>':''}<button type="button" class="btn" id="gWa1" disabled>Reenviar cargue</button>${g.guia?'<button type="button" class="btn" id="gWa2" disabled>Reenviar guía</button>':''}</div>`;
 $('#gdlg').showModal();$('#gClose').onclick=()=>$('#gdlg').close();
 if($('#gAnular'))$('#gAnular').onclick=e=>sureBtn(e.currentTarget,'¿Anular? Toque otra vez',async()=>{g.estado='anulada';g.anulada={usr:me.nombre,t:Date.now()};await saveDoc('guias',g);$('#gdlg').close();refresh();toast('Despacho anulado')});
 const fc=await fotosOf(g,'carga');$('#gTh').innerHTML=thumbsHtml(fc)||'<span class="mini">Sin fotos (se ven con internet)</span>';dFiles.cargue=toFiles(fc,`Cargue ${g.placa}`);$('#gWa1').disabled=false;
 $('#gWa1').onclick=async()=>markWa(g,'cargue',await share(txtCargue(g),dFiles.cargue));
 if(g.guia){const fg=await fotosOf(g,'guia');$('#gThG').innerHTML=thumbsHtml(fg);dFiles.guia=toFiles(fg,`Guia ${g.guia.num}`);$('#gWa2').disabled=false;$('#gWa2').onclick=async()=>markWa(g,'guia',await share(txtGuia(g),dFiles.guia))}
 if($('#gForm')){const tmp='tmp-'+g.id;gFotos=[];
  const rTh=async()=>{gFotos=(await DB.byG(tmp)).sort((a,b)=>a.t-b.t);$('#gThN').innerHTML=thumbsHtml(gFotos,true)};await rTh();
  const on=async e=>{const fs=[...e.target.files];e.target.value='';if(!fs.length)return;await addFotos(fs,tmp,'guia',null);rTh()};$('#gCam').onchange=on;$('#gFile').onchange=on;
  $('#gThN').onclick=async e=>{const b=e.target.closest('[data-del]');if(b){await DB.del('fotos',b.dataset.del);rTh()}};
  $('#gForm').onsubmit=async e=>{e.preventDefault();const num=$('#gNum').value.trim();const er=m=>{$('#gErr').textContent=m};
   if(!num)return er('Escriba el número de la guía');if(!gFotos.length)return er('Suba la foto de la guía');
   g.guia={num,obs:$('#gObs').value.trim(),usr:me.nombre,usrId:me.id,t:Date.now()};g.estado='cerrada';
   const files=toFiles(gFotos,`Guia ${num}`);
   const saved=(async()=>{for(const f of gFotos){f.g=g.id;await DB.put('fotos',f)}await saveDoc('guias',g)})();
   const ok=await share(txtGuia(g),files);await saved;await markWa(g,'guia',ok);$('#gdlg').close();refresh();toast(`Guía ${num} cerrada`)}}}
$('#gdlg').addEventListener('close',()=>{freeUrls();if(location.hash==='#cargue')renderCThumbs()});

/* ================= DESPACHOS: historial ================= */
function histRows(){const Dd=$('#hDesde').value,H=$('#hHasta').value,De=$('#hDest').value,F=$('#hFinca').value,E=$('#hEst').value,Q=norm($('#hBus').value);
 return D.guias.filter(g=>(!Dd||g.fecha>=Dd)&&(!H||g.fecha<=H)&&(!De||g.destino===De)&&(!F||(g.items||[]).some(i=>i.finca===F))&&(!E||g.estado===E)&&(!Q||norm([g.placa,g.cont,g.chofer,g.cod,g.guia&&g.guia.num,g.usr,g.destino,g.exp,fincasOf(g)].join(' ')).includes(Q))).sort((a,b)=>b.t0-a.t0)}
function historial(){const R=histRows();const act=R.filter(g=>g.estado!=='anulada');const F=$('#hFinca').value;const byF={};act.forEach(g=>(g.items||[]).forEach(i=>{if(!F||i.finca===F)byF[i.finca||'Sin finca']=(byF[i.finca||'Sin finca']||0)+(+i.cant||0)}));
 $('#hTot').innerHTML=`<div><b>${nf(Object.values(byF).reduce((a,b)=>a+b,0))}</b><span>cajas</span></div><div><b>${act.length}</b><span>despachos</span></div><div><b>${act.filter(g=>g.estado==='pendiente').length}</b><span>guías por hacer</span></div>`+Object.entries(byF).sort((a,b)=>b[1]-a[1]).map(([t,n])=>`<div><b>${nf(n)}</b><span>${esc(t)}</span></div>`).join('');
 $('#hCount').textContent=R.length+' despachos';
 $('#hTable').innerHTML='<thead><tr><th>Fecha</th><th>Destino</th><th>Cajas</th><th>Vehículo</th><th>Chofer</th><th>Guía</th><th>Estado</th></tr></thead><tbody>'+R.map(g=>`<tr data-id="${esc(g.id)}"><td data-l="Fecha">${fdl(g.fecha)} ${esc(g.hora)}</td><td data-l="Destino"><b>${esc(g.destino)}</b></td><td data-l="Cajas">${(g.items||[]).map(i=>`${esc(itemTxt(i))} <b>${nf(i.cant)}</b>`).join('<br>')}</td><td data-l="Vehículo">${esc(g.placa)}${g.cont?'<br>'+esc(g.cont):''}</td><td data-l="Chofer">${esc(g.chofer)}</td><td data-l="Guía">${g.guia?esc(g.guia.num):'—'}</td><td data-l="Estado"><span class="est ${g.estado}">${EST[g.estado]}</span>${g.sync?'':' <span class="pill off">por subir</span>'}</td></tr>`).join('')+'</tbody>'}
['#hDesde','#hHasta','#hDest','#hFinca','#hEst','#hBus'].forEach(s=>$(s).addEventListener('input',historial));
$('#hTable').onclick=e=>{const tr=e.target.closest('tr[data-id]');if(tr)openGuia(tr.dataset.id)};
$('#hCsv').onclick=()=>{const rows=[['Despacho','Fecha','Hora','Destino','Exportador','Finca','Marca de caja','Cajas','Vehiculo','Placa','Contenedor','Chofer','Registro','Estado','N guia','Hizo la guia','Fecha guia','Observaciones']];
 for(const g of histRows())for(const i of (g.items||[]))rows.push([g.cod,g.fecha,g.hora,g.destino,g.exp||'',i.finca||'',i.tipo,i.cant,VEH[g.veh],g.placa,g.cont,g.chofer,g.usr,EST[g.estado],g.guia?g.guia.num:'',g.guia?g.guia.usr:'',g.guia?new Date(g.guia.t).toLocaleString('es-CO'):'',[g.obs,g.guia&&g.guia.obs].filter(Boolean).join(' / ')]);
 csvDl(`despachos-${today()}.csv`,rows)};

/* ================= ALÍCUOTAS: cálculo ================= */
const vivo=d=>d.estado!=='anulada';
const recOf=p=>{const o={};(p.items||[]).forEach(i=>{if(i.k)o[i.k]=(o[i.k]||0)+(+i.q||0)*(i.f==null?1:+i.f)});return o};
/* Alícuota de un corte: cajas × cantidad por caja de cada marca (receta Palmar) + contenedores × alícuota por contenedor. */
function aliOf(k){const o={};(k.marcas||[]).forEach(m=>{const per=ALI.marcas[m.m]||{};for(const [l,q] of Object.entries(per))o[l]=(o[l]||0)+q*(+m.c||0)});
 ALI.lineas.filter(l=>l.pc).forEach(l=>{if(+k.cont)o[l.k]=(o[l.k]||0)+l.pc*(+k.cont)});return o}
const addTo=(a,b,s=1)=>{for(const [k,v] of Object.entries(b))a[k]=(a[k]||0)+v*s;return a};
/* Lugares con saldo: las fincas y la Bodega central. «Devolución a Palmar» solo es destino (el material sale del sistema). */
const BODEGA='Bodega central',DEVOL='Devolución a Palmar';
const ubicaciones=()=>fincasAll().concat(BODEGA);
const misUbic=()=>myFincas().concat(me&&(me.super||!(me.fincas||[]).length)?[BODEGA]:[]);
const itemsOf=d=>{const o={};(d.items||[]).forEach(i=>{if(i.k)o[i.k]=(o[i.k]||0)+(+i.q||0)});return o};
/* Movimientos de un lugar entre dos fechas (incluidas). Sin «desde» = todo lo anterior. */
function movs(L,desde,hasta){const r={rec:{},ali:{},tin:{},tout:{}};const en=f=>(!desde||f>=desde)&&f<=hasta;
 D.palmar.filter(p=>vivo(p)&&p.finca===L&&en(p.fecha)).forEach(p=>addTo(r.rec,recOf(p)));
 D.cortes.filter(k=>vivo(k)&&k.finca===L&&en(k.fecha)).forEach(k=>addTo(r.ali,aliOf(k)));
 D.transf.filter(t=>vivo(t)&&en(t.fecha)&&(t.origen===L||t.destino===L)).forEach(t=>{const o=itemsOf(t);if(t.destino===L)addTo(r.tin,o);if(t.origen===L)addTo(r.tout,o)});return r}
const neto=m=>{const o={};addTo(o,m.rec);addTo(o,m.tin);addTo(o,m.tout,-1);addTo(o,m.ali,-1);return o};
/* Saldo al cierre de una fecha. Si hay saldo real contado (conteo de bodega) para un material, ese conteo manda:
   saldo = lo contado + lo que pasó después de ese día. Sin conteo, saldo teórico = guías + transferencias − alícuota.
   skip: un conteo que no se toma en cuenta (para saber qué decía el sistema antes de contarlo). */
/* Detalle por material desde el último saldo real contado (o desde el inicio si nunca se contó) hasta el cierre de «fecha»:
   ini = saldo real contado · desde = fecha de ese conteo · rec = recibido en guías · tn = transferencias (recibidas − enviadas)
   ali = alícuota de los cortes · teo = lo que debió quedar = ini + rec + tn − ali. */
function detSaldo(L,fecha,skip){const cs=D.conteos.filter(c=>vivo(c)&&c.finca===L&&c.fecha<=fecha&&c.id!==skip).sort((a,b)=>a.fecha.localeCompare(b.fecha)||(a.t0||0)-(b.t0||0));
 const base={},desde={};for(const c of cs)for(const i of c.items||[])if(i.k&&i.q!==''&&i.q!=null){base[i.k]=+i.q;desde[i.k]=c.fecha}
 const cache={},mv=f=>cache[f||'']||(cache[f||'']=movs(L,f?addDays(f,1):null,fecha));
 const keys=new Set(Object.keys(base));const m0=mv(null);['rec','ali','tin','tout'].forEach(t=>Object.keys(m0[t]).forEach(k=>keys.add(k)));
 const out={};for(const k of keys){const m=mv(desde[k]);const ini=base[k]||0,rec=m.rec[k]||0,tn=(m.tin[k]||0)-(m.tout[k]||0),ali=m.ali[k]||0;out[k]={ini,desde:desde[k]||null,rec,tn,ali,teo:ini+rec+tn-ali}}
 return out}
/* Saldo al cierre de una fecha: el último saldo real contado manda; sin conteo, el teórico (guías + transferencias − alícuota). */
function saldoAl(L,fecha,skip){const det=detSaldo(L,fecha,skip),o={};for(const [k,v] of Object.entries(det))if(Math.abs(v.teo)>1e-9||v.desde)o[k]=v.teo;return o}
const tieneMov=(L,hasta)=>D.palmar.concat(D.cortes,D.conteos).some(d=>vivo(d)&&d.finca===L&&d.fecha<=hasta)||D.transf.some(t=>vivo(t)&&t.fecha<=hasta&&(t.origen===L||t.destino===L));
const soloSuper=()=>{toast('Solo el superusuario puede modificar o eliminar un registro guardado');return false};
const lineasCon=(...objs)=>ALI.lineas.filter(l=>objs.some(o=>Math.abs(o[l.k]||0)>1e-9));
const cls=v=>v<-1e-9?'neg':v>1e-9?'pos':'';

/* ================= ALÍCUOTAS: guía de materiales (cualquier exportadora; internamente «palmar») ================= */
const newPal=()=>({id:uid(),fecha:today(),finca:localStorage.getItem('ali_finca')||myFincas()[0]||'',exp:localStorage.getItem('ali_exp')||(gcfg.exportadores||[])[0]||'',num:'',items:[],obs:''});
const savePal=()=>DB.put('kv',pDraft,'pdraft');
function palForm(){fillLists();$('#pTit').textContent=pDraft.editing?'Guía (editar)':'Guía de materiales';$('#pExp').value=pDraft.exp||'';$('#pFinca').value=pDraft.finca;$('#pFecha').value=pDraft.fecha;$('#pNum').value=pDraft.num;$('#pObs').value=pDraft.obs;$('#pErr').textContent='';$('#pOcrMsg').textContent='';
 $('#pDel').classList.toggle('hide',!(pDraft.editing&&me&&me.super));renderPItems();renderPThumbs()}
const linOpts=k=>ALI.lineas.map(l=>`<option value="${esc(l.k)}" ${l.k===k?'selected':''}>${esc(l.d)}${l.cod&&l.cod!=='S/C'?' · '+esc(l.cod):''}</option>`).join('');
function renderPItems(){const it=pDraft.items;
 $('#pItems').innerHTML='<thead><tr><th>Material</th><th>Ítem de la guía</th><th class="n">Cantidad</th><th class="n">En finca</th><th></th></tr></thead><tbody>'+(it.length?it.map((i,n)=>{const l=LIN[i.k]||{};const f=i.f==null?1:+i.f;
  return `<tr data-i="${n}"><td><select class="pk"><option value="">—</option>${linOpts(i.k)}</select></td><td><span class="ocr ${i.ocr?'warn':''}">${esc(i.code||'')} ${esc(i.d||'')}${i.ocr?' · revisar':''}</span></td><td class="n"><input class="q pq" type="number" inputmode="decimal" step="any" value="${esc(i.q)}"></td><td class="n">${f===0?'<span class="ocr">va con la tapa</span>':nq((+i.q||0)*f)+' '+esc(l.u||'')}</td><td><button type="button" class="btn sm px">×</button></td></tr>`}).join(''):'<tr><td colspan="5" class="mini">Tome la foto y toque «Leer valores», o agregue los materiales a mano.</td></tr>')+'</tbody>';
 const tot=recOf(pDraft);$('#pItems').insertAdjacentHTML('beforeend','<tfoot>'+lineasCon(tot).map(l=>`<tr><td colspan="3">${esc(l.d)}</td><td class="n">${nq(tot[l.k])} ${esc(l.u)}</td><td></td></tr>`).join('')+'</tfoot>')}
$('#pItems').onchange=e=>{const r=e.target.closest('tr[data-i]');if(!r)return;const i=pDraft.items[+r.dataset.i];if(e.target.classList.contains('pk')){i.k=e.target.value;if(!i.code)i.d='';}if(e.target.classList.contains('pq'))i.q=e.target.value;i.ocr=false;savePal();renderPItems()};
$('#pItems').onclick=e=>{const b=e.target.closest('.px');if(!b)return;pDraft.items.splice(+b.closest('tr').dataset.i,1);savePal();renderPItems()};
$('#pAdd').onclick=()=>{pDraft.items.push({k:'',code:'',d:'',q:'',f:1});savePal();renderPItems();setTimeout(()=>$('#pItems tbody tr:last-child select').focus(),30)};
[['#pFinca','finca'],['#pExp','exp'],['#pFecha','fecha'],['#pNum','num'],['#pObs','obs']].forEach(([s,k])=>$(s).addEventListener('input',e=>{pDraft[k]=e.target.value;savePal()}));
let pFotos=[];
async function renderPThumbs(){pFotos=(await DB.byG(pDraft.id)).filter(f=>f.k==='palmar').sort((a,b)=>a.t-b.t);
 if(pDraft.editing&&!pFotos.length){const d=D.palmar.find(x=>x.id===pDraft.id);if(d)pFotos=await fotosOf(d,'palmar')}$('#pThumbs').innerHTML=thumbsHtml(pFotos,true)}
$('#pThumbs').onclick=async e=>{const b=e.target.closest('[data-del]');if(!b)return;await DB.del('fotos',b.dataset.del);renderPThumbs()};
const onPFotos=async e=>{const fs=[...e.target.files];e.target.value='';if(!fs.length)return;toast('Guardando…');await addFotos(fs,pDraft.id,'palmar',null);await renderPThumbs();leerGuia()};
$('#pCam').onchange=onPFotos;$('#pFile').onchange=onPFotos;$('#pLeer').onclick=()=>leerGuia();
$('#pNew').onclick=async()=>{pDraft=newPal();await savePal();palForm()};
$('#pForm').onsubmit=async e=>{e.preventDefault();const err=m=>{$('#pErr').textContent=m};
 if(!pDraft.finca)return err('Elija la finca');if(!pDraft.items.some(i=>i.k&&+i.q))return err('Agregue al menos un material con cantidad');
 if(pDraft.items.some(i=>(+i.q)&&!i.k))return err('Hay filas sin material: elija el material o quítelas');
 const old=D.palmar.find(x=>x.id===pDraft.id);const d=Object.assign(old||{t0:Date.now(),usr:me.nombre,usrId:me.id},{fecha:pDraft.fecha,finca:pDraft.finca,exp:String(pDraft.exp||'').trim().toUpperCase(),num:pDraft.num.trim(),obs:pDraft.obs.trim(),items:pDraft.items.filter(i=>i.k&&+i.q).map(i=>({k:i.k,code:i.code||'',d:i.d||'',q:+i.q,f:i.f==null?1:+i.f})),id:pDraft.id});
 if(old&&!me.super)return err('Solo el superusuario puede modificar una guía guardada');if(old)d.edit={usr:me.nombre,t:Date.now()};localStorage.setItem('ali_finca',d.finca);if(d.exp)localStorage.setItem('ali_exp',d.exp);await saveDoc('palmar',d);pDraft=newPal();await savePal();palForm();palList();toast('Guía guardada')};
$('#pDel').onclick=e=>sureBtn(e.currentTarget,'¿Eliminar? Toque otra vez',async()=>{if(!me.super)return soloSuper();const d=D.palmar.find(x=>x.id===pDraft.id);if(d){d.estado='anulada';d.anulada={usr:me.nombre,t:Date.now()};await saveDoc('palmar',d)}pDraft=newPal();await savePal();palForm();palList();toast('Guía eliminada')});
function palList(){const L=D.palmar.filter(p=>vivo(p)&&misUbic().includes(p.finca)).sort((a,b)=>b.fecha.localeCompare(a.fecha)||b.t0-a.t0).slice(0,40);
 $('#paList').innerHTML='<thead><tr><th>Fecha</th><th>Finca</th><th>Exportadora</th><th>N° guía</th><th>Materiales</th><th>Registró</th></tr></thead><tbody>'+(L.map(p=>{const r=recOf(p);return `<tr data-id="${esc(p.id)}" class="${vivo(p)?'':'anul'}"><td data-l="Fecha">${fdl(p.fecha)}</td><td data-l="Finca"><b>${esc(p.finca)}</b></td><td data-l="Exportadora">${esc(p.exp||'')}</td><td data-l="Guía">${esc(p.num||'—')}${vivo(p)?'':' <span class="est anulada">Anulada</span>'}</td><td data-l="Materiales">${lineasCon(r).slice(0,4).map(l=>`${esc(l.d)} <b>${nq(r[l.k])}</b>`).join('<br>')}${lineasCon(r).length>4?`<br><span class="mini">+${lineasCon(r).length-4} más</span>`:''}</td><td data-l="Registró">${esc(p.usr||'')}${p.sync?'':' <span class="pill off">por subir</span>'}</td></tr>`}).join('')||'<tr><td colspan="6" class="mini">Sin guías todavía</td></tr>')+'</tbody>'}
$('#paList').onclick=async e=>{const tr=e.target.closest('tr[data-id]');if(!tr)return;const d=D.palmar.find(x=>x.id===tr.dataset.id);if(!d||!vivo(d))return;if(!me.super)return soloSuper();
 pDraft={id:d.id,fecha:d.fecha,finca:d.finca,exp:d.exp||'',num:d.num||'',obs:d.obs||'',items:JSON.parse(JSON.stringify(d.items||[])),editing:true};await savePal();palForm();scrollTo({top:0,behavior:'smooth'})};

/* Lectura de la guía: en foto se reconoce el texto en el teléfono (Tesseract, se descarga la primera vez); en PDF se lee el texto.
   Se buscan los códigos de ítem (14 dígitos) o la descripción y la cantidad de esa línea; además el N° de guía (001302-000003129), la fecha,
   la finca y la exportadora. Siempre se revisa a mano. */
const loadJs=src=>new Promise((res,rej)=>{if(document.querySelector(`script[src="${src}"]`))return res();const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('No se pudo descargar el lector'));document.head.appendChild(s)});
async function textoPdf(blob){await loadJs('https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js');pdfjsLib.GlobalWorkerOptions.workerSrc='https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
 const pdf=await pdfjsLib.getDocument({data:await blob.arrayBuffer()}).promise;let out='';
 for(let p=1;p<=pdf.numPages;p++){const tc=await (await pdf.getPage(p)).getTextContent();const rows={};tc.items.forEach(i=>{const y=Math.round(i.transform[5]/3);(rows[y]=rows[y]||[]).push(i)});
  out+=Object.keys(rows).sort((a,b)=>b-a).map(y=>rows[y].sort((a,b)=>a.transform[4]-b.transform[4]).map(i=>i.str).join(' ')).join('\n')+'\n'}return out}
/* Antes de leer: la imagen se agranda (letra pequeña) y pasa a grises con más contraste. */
/* Preparación de la foto antes de leer:
   1) se agranda (letra pequeña) · 2) se endereza si la hoja salió inclinada (ang, en radianes) ·
   3) se empareja la luz: cada punto se divide por el brillo del papel alrededor, así las sombras y el reflejo del flash no tapan la letra ·
   4) gris con más contraste. */
async function paraLeer(blob,ang,plano){const img=await loadImg(blob);const s=Math.max(1,Math.min(3,2400/img.naturalWidth));const W=Math.round(img.naturalWidth*s),H=Math.round(img.naturalHeight*s);
 const c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#fff';x.fillRect(0,0,W,H);x.imageSmoothingQuality='high';
 if(plano)x.filter='grayscale(1) contrast(1.4)';if(ang){x.translate(W/2,H/2);x.rotate(-ang);x.translate(-W/2,-H/2)}x.drawImage(img,0,0,W,H);x.setTransform(1,0,0,1,0,0);URL.revokeObjectURL(img.src);
 if(plano)return new Promise(r=>c.toBlob(r,'image/png'));
 const sw=Math.max(8,W>>5),sh=Math.max(8,H>>5),b=document.createElement('canvas');b.width=sw;b.height=sh;const bx=b.getContext('2d');bx.filter='blur(2px)';bx.drawImage(c,0,0,sw,sh);
 const B=document.createElement('canvas');B.width=W;B.height=H;const Bx=B.getContext('2d',{willReadFrequently:true});Bx.imageSmoothingQuality='high';Bx.drawImage(b,0,0,W,H);
 const d=x.getImageData(0,0,W,H),g=Bx.getImageData(0,0,W,H).data,p=d.data;
 for(let i=0;i<p.length;i+=4){const v=.299*p[i]+.587*p[i+1]+.114*p[i+2],bg=Math.max(40,.299*g[i]+.587*g[i+1]+.114*g[i+2]);let o=v/bg*235;o=(o-128)*1.4+128;o=o<0?0:o>255?255:o;p[i]=p[i+1]=p[i+2]=o}
 x.putImageData(d,0,0);return new Promise(r=>c.toBlob(r,'image/png'))}
/* Inclinación de la hoja según los renglones que leyó la primera pasada (mediana del ángulo de las líneas largas). */
function inclinacion(lines,W){const a=(lines||[]).map(l=>l.baseline).filter(b=>b&&b.x1-b.x0>W*.25).map(b=>Math.atan2(b.y1-b.y0,b.x1-b.x0)).sort((p,q)=>p-q);return a.length>=3?a[Math.floor(a.length/2)]:0}
/* Dos pasadas: la normal (renglones de materiales) y una de texto suelto (recuadros de la cabecera: clave de acceso, N°, fecha). */
async function textoFoto(blob){await loadJs('https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js');
 let img=await paraLeer(blob);const w=await Tesseract.createWorker('spa',1,{logger:m=>{$('#pOcrMsg').textContent=m.status==='recognizing text'?`Leyendo… ${Math.round(m.progress*100)}%`:'Preparando lector…'}});
 try{let r=(await w.recognize(img)).data;const W=(r.lines||[]).reduce((m,l)=>Math.max(m,l.bbox.x1),0);const ang=inclinacion(r.lines,W);
  if(Math.abs(ang)>.006&&Math.abs(ang)<.35){img=await paraLeer(blob,ang);r=(await w.recognize(img)).data}
  const a=r.text;const col=await columnaCant(w,img,r.lines||[]);
  /* cabecera (N°, clave de acceso, fecha): texto suelto sobre la foto sin emparejar la luz, que conserva mejor los dígitos finos */
  await w.setParameters({tessedit_char_whitelist:'',tessedit_pageseg_mode:'11'});const b=(await w.recognize(await paraLeer(blob,Math.abs(ang)>.006&&Math.abs(ang)<.35?ang:0,true))).data.text;return{items:a,cab:a+'\n'+b,col}}finally{await w.terminate()}}
/* Segunda lectura solo de la columna de cantidades (números, sin letras): la impresión suele ser tenue y desfasada del renglón.
   Se ubica la columna con los números de dos decimales de los renglones de ítems (a la derecha o a la izquierda) y cada número leído
   se asigna al renglón de ítem más cercano en altura. Devuelve {texto del renglón: cantidad}. */
async function columnaCant(w,img,lines){const its=lines.filter(l=>itemDe(l.text.trim()));if(!its.length)return{};
 const isQ=t=>/^\d{1,3}(?:[.,]\d{3})*[.,]\d{1,2}$/.test(t.replace(/[^\d.,]/g,''))&&/\d[.,]\d/.test(t);
 const ws=its.map(l=>{const v=(l.words||[]).filter(x=>x.text.trim());const f=v[0],e=v[v.length-1];return f&&isQ(f.text)?{w:f,lado:'izq'}:e&&isQ(e.text)?{w:e,lado:'der'}:null}).filter(Boolean);
 if(!ws.length)return{};const lado=ws.filter(x=>x.lado==='der').length>=ws.length/2?'der':'izq';const xs=ws.filter(x=>x.lado===lado).map(x=>x.w.bbox);
 const med=a=>a.slice().sort((p,q)=>p-q)[Math.floor(a.length/2)];const ancho=med(xs.map(b=>b.x1-b.x0));
 const left=Math.max(0,(lado==='der'?med(xs.map(b=>b.x0)):Math.min(...xs.map(b=>b.x0)))-ancho*.8),right=(lado==='der'?Math.max(...xs.map(b=>b.x1)):med(xs.map(b=>b.x1)))+ancho*.5;
 const alto=med(its.map(l=>l.bbox.y1-l.bbox.y0)),top=Math.max(0,its[0].bbox.y0-alto),bot=its[its.length-1].bbox.y1+alto*.5;
 await w.setParameters({tessedit_char_whitelist:'0123456789.,',tessedit_pageseg_mode:'6'});
 const r=(await w.recognize(img,{rectangle:{left:Math.round(left),top:Math.round(top),width:Math.round(right-left),height:Math.round(bot-top)}})).data;
 const out={},usado=new Set();
 for(const l of r.lines||[]){const toks=l.text.trim().split(/\s+/).filter(t=>/[.,]\d{2}$/.test(t));if(!toks.length)continue;const t=lado==='der'?toks[toks.length-1]:toks[0];const v=pnum(t);if(!(v>0))continue;
  const cy=(l.bbox.y0+l.bbox.y1)/2;let best=null,bd=1e9;for(const it of its){if(usado.has(it))continue;const d=Math.abs((it.bbox.y0+it.bbox.y1)/2-cy);if(d<bd){bd=d;best=it}}
  if(best&&bd<alto*1.6){usado.add(best);out[best.text.trim()]=v}}
 return out}
function pnum(s){s=String(s).replace(/[^\d.,]/g,'');if(!/\d/.test(s))return NaN;const c=s.lastIndexOf(','),d=s.lastIndexOf('.');
 if(c>-1&&d>-1){const dec=c>d?',':'.',th=dec===','?'.':',';s=s.split(th).join('').replace(',','.')}
 else if(c>-1||d>-1){const sep=c>-1?',':'.';const p=s.split(sep);s=(p.length>2||p[p.length-1].length===3)?p.join(''):p.join('.')}return parseFloat(s)}
const PAL_TOK=Object.fromEntries(Object.entries(ALI.palmar).map(([c,v])=>[c,norm(v.d).split(/[^a-z0-9]+/).filter(w=>w.length>=3&&!/^\d+$/.test(w))]));
const PAL_NUM=Object.fromEntries(Object.entries(ALI.palmar).map(([c,v])=>[c,new Set((v.d.match(/\d+(?:[.,]\d+)?/g)||[]).map(pnum))]));
/* Un renglón de guía → ítem. 1) código de 14 dígitos + descripción (el lector suele equivocar 1 o 2 dígitos del código, así que se
   comparan los últimos 7 dígitos y la descripción juntos); 2) cartón sin código Palmar (IncarPalm: TAPA = 1 juego; FONDO y PAD van con la tapa). */
/* Una palabra de la descripción aparece en el renglón leído: exacta, en singular, o con 1 letra equivocada (2 si es larga),
   porque el lector a veces cambia letras (ECUALTITA por ECUALITTA). */
const lev=(a,b)=>{if(Math.abs(a.length-b.length)>2)return 9;let p=[...Array(b.length+1).keys()];for(let i=1;i<=a.length;i++){const q=[i];for(let j=1;j<=b.length;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=q}return p[b.length]};
const tokOk=(w,L,W)=>L.includes(w)||(w.length>4&&w.endsWith('s')&&L.includes(w.slice(0,-1)))||(w.length>=5&&!/\d/.test(w)&&(W||[]).some(x=>x.length>=4&&lev(x,w)<=(w.length>=8?2:1)));
/* Para el cartón también cuentan las medidas (480, 980, 275c, 501bc). */
const PAL_TOKN=Object.fromEntries(Object.entries(ALI.palmar).map(([c,v])=>[c,norm(v.d).split(/[^a-z0-9]+/).filter(w=>w.length>=3)]));
const ham=(a,b)=>{let d=0;for(let i=0;i<a.length;i++)if(a[i]!==b[i])d++;return d};
function itemDe(line){const L=norm(line),W=L.split(/[^a-z0-9]+/).filter(Boolean);const digs=(line.match(/\d[\d?]{6,}/g)||[]).map(x=>x.replace(/\D/g,'?'));let best=null,bs=0;
 const ct0=tipoCarton(L);
 for(const [c,t0] of Object.entries(PAL_TOK)){const tp=ALI.palmar[c].t;const carton=ct0&&tp===ct0;if(ct0&&['TAP','FON','PAD'].includes(tp)&&!carton)continue;
  const t=carton?PAL_TOKN[c]:t0;if(t.length<2)continue;const hit=t.filter(w=>tokOk(w,L,W)).length;let sc=hit/t.length+.02*hit+(carton?.15:0);
  for(const d of digs){if(d.length>=14&&d.slice(-14)===c){sc+=1;break}const h=ham(d.slice(-7),c.slice(-7));if(d.length>=7&&h===0){sc+=.5;break}if(d.length>=7&&h===1){sc+=.25;break}}
  if(sc>bs){bs=sc;best=c}}
 if(best&&bs>=.75)return{k:ALI.palmar[best].k,code:best,d:ALI.palmar[best].d,f:ALI.palmar[best].f,nums:PAL_NUM[best]};
 const cc=(line.match(/\bC\d{6}\b/)||[''])[0],d=line.replace(/^[\s\d.,]+/,'').replace(/[:]{2,}.*$/,'').trim().slice(0,70);
 const ct=tipoCarton(L);if(ct)return{k:ct,code:cc,d,f:1,nums:new Set()};
 return null}
/* Cantidad del renglón: primero los números con dos decimales (816.00, 1,200.00); si no hay, el último número suelto.
   No cuentan los números de la descripción (38 X 50, 100 ML, 62.5 GRS) ni los que van pegados a letras (22XU, C120693). */
function cantDe(line,it){const toks=line.split(/\s+/).map(t=>t.replace(/^[^\d]+|[^\d]+$/g,'')).filter((t,i,a)=>/^\d[\d.,]*$/.test(t)&&t.replace(/\D/g,'').length<8);
 const orig=line.split(/\s+/);const solos=toks.filter(t=>orig.some(o=>o.replace(/^[(«<=:;,]+|[),:;«<=,]+$/g,'')===t));
 const vals=solos.map(t=>({t,v:pnum(t)})).filter(x=>x.v>0&&!it.nums.has(x.v));
 const dec=vals.filter(x=>/[.,]\d{2}$/.test(x.t)&&!/[.,]\d{3}$/.test(x.t));return dec.length?dec[0].v:vals.length?vals[vals.length-1].v:''}
function parseGuia(text,col){const found={};col=col||{};
 for(const raw of text.split(/\n/)){const line=raw.trim();if(line.length<6)continue;const it=itemDe(line);if(!it)continue;
  const q=col[line]!=null?col[line]:cantDe(line,it);const key=it.code||it.d;const row=found[key]||(found[key]={k:it.k,code:it.code,d:it.d,q:'',f:it.f,ocr:true});
  if(q!=='')row.q=(+row.q||0)+q}
 return Object.values(found)}
/* Datos de cabecera de una guía de remisión (formato SRI): N° 001302-000003129, fecha dd/mm/aaaa, finca y exportadora si aparecen. */
/* La clave de acceso SRI (49 dígitos) trae al final un dígito verificador (módulo 11): si el lector equivocó un número, no cuadra y no se usa. */
function claveOk(dg){for(let i=0;i+49<=dg.length;i++){const k=dg.slice(i,i+49);let s=0,w=2;for(let j=47;j>=0;j--){s+=(+k[j])*w;w=w===7?2:w+1}let v=11-s%11;if(v===11)v=0;if(v===10)v=1;if(v===+k[48])return true}return false}
function cabecera(txt){const c={},T=norm(txt);
 /* Clave de acceso SRI (49 dígitos): ddmmaaaa + tipo (06 = guía de remisión) + RUC + ambiente + serie (6) + secuencial (9)… */
 for(const l of txt.split('\n')){const dg=l.replace(/\D/g,'');const m=claveOk(dg)&&dg.match(/(\d{2})(\d{2})(20\d{2})(0[1-7])\d{13}[12](\d{6})(\d{9})/);if(m){c.num=`${m[5]}-${m[6]}`;c.fclave=`${m[3]}-${m[2]}-${m[1]}`;c.seguro=1;break}}
 if(!c.num){const n=txt.match(/\b(\d{3})\s*[-–]?\s*(\d{3})\s*[-–]\s*(\d{9})\b/);if(n)c.num=`${n[1]}${n[2]}-${n[3]}`}
 if(!c.fecha){const f=txt.match(/\b(\d{2})\/(\d{2})\/(20\d{2})\b/);if(f)c.fecha=`${f[3]}-${f[2]}-${f[1]}`;else if(c.fclave)c.fecha=c.fclave}
 const STOP=new Set(['hacienda','finca','hda','hcda','de','la','el','los','las']);
 for(const fi of myFincas()){const t=norm(fi).split(/[^a-z0-9]+/).filter(w=>w&&!STOP.has(w));if(t.length&&t.every(w=>new RegExp('\\b'+w+'\\b').test(T))){c.finca=fi;break}}
 if(!c.finca)for(const [a,f] of Object.entries(ALIAS_FINCA))if(T.includes(norm(a))&&myFincas().includes(f)){c.finca=f;break}
 for(const e of (gcfg.exportadores||[]))if(T.includes(norm(e))){c.exp=e;break}
 if(!pDraft.num&&c.num)pDraft.num=c.num;if(c.fecha&&(!pDraft.num||pDraft.num===c.num))pDraft.fecha=c.fecha;if(c.finca)pDraft.finca=c.finca;if(c.exp)pDraft.exp=c.exp;return c}
const cabTxt=c=>[c.num&&'N° '+c.num+(c.seguro?' ✓':' (revise el N°)'),c.fecha&&fdl(c.fecha),c.finca,c.exp].filter(Boolean).join(' · ');
async function leerGuia(){if(!pFotos.length){toast('Primero tome la foto de la guía');return}if(!navigator.onLine){toast('La lectura necesita internet la primera vez');}
 $('#pLeer').disabled=true;let txt='';
 let cabT='';const col={};
 try{for(const f of pFotos){if(f.type==='application/pdf'){const t=await textoPdf(f.blob);txt+=t+'\n';cabT+=t+'\n'}else{const t=await textoFoto(f.blob);txt+=t.items+'\n';cabT+=t.cab+'\n';Object.assign(col,t.col)}}
  const rows=parseGuia(txt,col);const cab=cabecera(cabT);const msg=cabTxt(cab);if(!rows.length){palForm();$('#pOcrMsg').textContent=(msg?msg+' · ':'')+'No se reconocieron materiales: ingréselos a mano.';return}
  const keep=pDraft.items.filter(i=>!i.ocr);pDraft.items=keep.concat(rows);await savePal();palForm();const sinQ=rows.filter(r=>r.q==='').length;$('#pOcrMsg').textContent=`${msg?msg+' · ':''}${rows.length} materiales leídos${sinQ?` · ${sinQ} sin cantidad`:''} · revise`}
 catch(e){console.warn(e);$('#pOcrMsg').textContent='No se pudo leer: '+(e.message||'error')}
 finally{$('#pLeer').disabled=false}}

/* ================= ALÍCUOTAS: corte ================= */
const newCorte=()=>({id:uid(),fecha:today(),finca:localStorage.getItem('ali_finca')||myFincas()[0]||'',cont:0,exp:localStorage.getItem('ali_exp')||'',asig:'',marcas:[{m:'',c:''}],obs:''});
const saveK=()=>DB.put('kv',kDraft,'kdraft');
function corteForm(){fillLists();$('#kTit').textContent=kDraft.editing?'Corte (editar)':'Corte del día';$('#kFinca').value=kDraft.finca;$('#kFecha').value=kDraft.fecha;$('#kCont').value=kDraft.cont||0;$('#kExp').value=kDraft.exp||'';$('#kAsig').value=kDraft.asig||'';$('#kObs').value=kDraft.obs||'';$('#dlExp').innerHTML=[...new Set(D.cortes.map(k=>k.exp).concat(D.palmar.map(p=>p.exp)).filter(Boolean))].map(x=>`<option value="${esc(x)}">`).join('');$('#kErr').textContent='';$('#kDel').classList.toggle('hide',!(kDraft.editing&&me&&me.super));renderK()}
function renderK(){$('#kItems').innerHTML=kDraft.marcas.map((m,i)=>`<div class="item k" data-i="${i}"><label>Marca<select class="km">${opts(MARCAS.concat(m.m&&!MARCAS.includes(m.m)?[m.m]:[]),m.m,'Elija…')}</select></label><label>Cajas<input class="kc" type="number" inputmode="numeric" min="1" value="${esc(m.c)}"></label><button type="button" class="x ${kDraft.marcas.length<2?'hide':''}" aria-label="Quitar">×</button></div>`).join('');kAli()}
function kAli(){const t=kDraft.marcas.reduce((s,m)=>s+(+m.c||0),0);$('#kTotal').textContent=t?`Total ${nf(t)} cajas`:'';const a=aliOf(kDraft);const L=lineasCon(a);
 $('#kAli').innerHTML=L.length?'<thead><tr><th>Material</th><th>Código</th><th class="n">Alícuota</th><th class="n">A entregar</th></tr></thead><tbody>'+L.map(l=>`<tr><td>${esc(l.d)}</td><td>${esc(l.cod)}</td><td class="n">${nq(a[l.k])}</td><td class="n"><b>${nf(Math.ceil(a[l.k]-1e-9))}</b> ${esc(l.u)}</td></tr>`).join('')+'</tbody>':'<tbody><tr><td class="mini">Elija marca y cajas.</td></tr></tbody>'}
$('#kItems').oninput=$('#kItems').onchange=e=>{const r=e.target.closest('.item');if(!r)return;const m=kDraft.marcas[+r.dataset.i];m.m=r.querySelector('.km').value;m.c=r.querySelector('.kc').value;saveK();kAli()};
$('#kItems').onclick=e=>{const x=e.target.closest('.x');if(!x)return;kDraft.marcas.splice(+x.closest('.item').dataset.i,1);saveK();renderK()};
$('#kAdd').onclick=()=>{kDraft.marcas.push({m:'',c:''});saveK();renderK()};
[['#kFinca','finca'],['#kFecha','fecha'],['#kCont','cont'],['#kExp','exp'],['#kAsig','asig'],['#kObs','obs']].forEach(([s,k])=>$(s).addEventListener('input',e=>{kDraft[k]=e.target.value;saveK();if(k==='cont')kAli();if(k==='finca'||k==='fecha')cnSigueCorte()}));
/* El conteo de abajo sigue a la finca y fecha del corte (mientras no se haya empezado a contar). */
function cnSigueCorte(){if(cnDraft.editing||cnDraft.items.some(i=>i.q!==''&&i.q!=null))return;cnDraft.finca=kDraft.finca;cnDraft.fecha=kDraft.fecha;cnDraft.auto=true;cnDraft.items=[];saveCn();cnForm()}
$('#kNew').onclick=async()=>{kDraft=newCorte();await saveK();corteForm()};
$('#kForm').onsubmit=async e=>{e.preventDefault();const err=m=>{$('#kErr').textContent=m};const marcas=kDraft.marcas.filter(m=>m.m||+m.c).map(m=>({m:m.m,c:+m.c||0}));
 if(!kDraft.finca)return err('Elija la finca');if(!marcas.length||marcas.some(m=>!m.m||m.c<=0))return err('Elija la marca y las cajas de cada línea');
 const dup=D.cortes.find(k=>vivo(k)&&k.id!==kDraft.id&&k.finca===kDraft.finca&&k.fecha===kDraft.fecha);
 if(dup&&!e.submitter?.dataset.ok){e.submitter.dataset.ok=1;return err('Ya hay un corte de esta finca en esa fecha. Toque Guardar otra vez para agregar otro.')}
 const old=D.cortes.find(x=>x.id===kDraft.id);const d=Object.assign(old||{t0:Date.now(),usr:me.nombre,usrId:me.id},{id:kDraft.id,fecha:kDraft.fecha,finca:kDraft.finca,cont:+kDraft.cont||0,exp:String(kDraft.exp||'').trim(),asig:+kDraft.asig||0,marcas,obs:String(kDraft.obs||'').trim()});
 if(old&&!me.super)return err('Solo el superusuario puede modificar un corte guardado');if(e.submitter)delete e.submitter.dataset.ok;if(old)d.edit={usr:me.nombre,t:Date.now()};localStorage.setItem('ali_finca',d.finca);if(d.exp)localStorage.setItem('ali_exp',d.exp);await saveDoc('cortes',d);kDraft=newCorte();await saveK();corteForm();corteList();
 if(!cnDraft.editing){cnDraft=Object.assign(newConteo(),{finca:d.finca,fecha:d.fecha});await saveCn()}cnForm();cnList();guiaAlerta();
 const sg=sinGuia().find(x=>x.f===d.finca);toast(sg&&sg.dif>0?`Corte guardado · faltan ${nf(sg.dif)} cajas por hacer guía en ${d.finca}`:'Corte guardado · ahora cuente el real en bodega');setTimeout(()=>$('#rb').scrollIntoView({behavior:'smooth'}),250)};
$('#kDel').onclick=e=>sureBtn(e.currentTarget,'¿Eliminar? Toque otra vez',async()=>{if(!me.super)return soloSuper();const d=D.cortes.find(x=>x.id===kDraft.id);if(d){d.estado='anulada';d.anulada={usr:me.nombre,t:Date.now()};await saveDoc('cortes',d)}kDraft=newCorte();await saveK();corteForm();corteList();toast('Corte eliminado')});
function corteList(){const L=D.cortes.filter(k=>vivo(k)&&myFincas().includes(k.finca)).sort((a,b)=>b.fecha.localeCompare(a.fecha)||b.t0-a.t0).slice(0,40);
 $('#kList').innerHTML='<thead><tr><th>Fecha</th><th>Finca</th><th>Marcas</th><th class="n">Cajas</th><th>Registró</th><th></th></tr></thead><tbody>'+(L.map(k=>`<tr data-id="${esc(k.id)}"><td data-l="Fecha">${fdl(k.fecha)} · S${isoWeek(k.fecha)}</td><td data-l="Finca"><b>${esc(k.finca)}</b>${vivo(k)?'':' <span class="est anulada">Anulado</span>'}</td><td data-l="Marcas">${(k.marcas||[]).map(m=>`${esc(m.m)} <b>${nf(m.c)}</b>`).join('<br>')}</td><td data-l="Cajas" class="n">${nf((k.marcas||[]).reduce((s,m)=>s+m.c,0))}</td><td data-l="Registró">${esc(k.usr||'')}${k.sync?'':' <span class="pill off">por subir</span>'}</td><td><button type="button" class="btn sm kprint">🖨 Reporte</button></td></tr>`).join('')||'<tr><td colspan="6" class="mini">Sin cortes todavía</td></tr>')+'</tbody>'}
/* Todo debe ir con guía: cajas cortadas en cada finca contra cajas en guías de despacho (Cargue) desde su primer corte.
   Solo avisa, no detiene nada: a veces quedan cajas hechas (caramelo) que salen en el despacho del día siguiente. */
function sinGuia(){const out=[];for(const f of myFincas()){const ks=D.cortes.filter(k=>vivo(k)&&k.finca===f);if(!ks.length)continue;const f0=ks.map(k=>k.fecha).sort()[0];
 const cort=ks.reduce((s,k)=>s+(k.marcas||[]).reduce((a,m)=>a+(+m.c||0),0),0);let desp=0,sinN=0;
 for(const g of D.guias)if(g.estado!=='anulada'&&g.fecha>=f0)for(const i of g.items||[])if(finN(i.finca)===f){desp+=+i.cant||0;if(g.estado==='pendiente')sinN+=+i.cant||0}
 out.push({f,f0,cort,desp,sinN,dif:cort-desp})}return out}
function guiaAlerta(){const L=sinGuia();const fal=L.filter(x=>x.dif>0),sob=L.filter(x=>x.dif<0),pen=L.filter(x=>x.sinN>0);
 $('#kGuiaAl').innerHTML=(fal.length?`<div class="alr"><b>⚠ Faltan cajas por hacer guía</b><br>${fal.map(x=>`${esc(x.f)}: <b class="n">${nf(x.dif)}</b> cajas <span class="mini">(cortadas ${nf(x.cort)} · en guías ${nf(x.desp)} desde ${fdl(x.f0)})</span>`).join('<br>')}<br><span class="mini">No detiene el trabajo: si son cajas de caramelo para el próximo despacho, se cuadran cuando salgan en la guía.</span></div>`:'')+
  (sob.length?`<div class="alr"><b>Más cajas en guías que en cortes</b><br>${sob.map(x=>`${esc(x.f)}: ${nf(-x.dif)} cajas de más en guías (¿falta registrar un corte?)`).join('<br>')}</div>`:'')+
  (pen.length?`<div class="alr ok">Cargues sin N° de guía todavía: ${pen.map(x=>`${esc(x.f)} ${nf(x.sinN)} cajas`).join(' · ')}</div>`:'')}
$('#kList').onclick=async e=>{const tr=e.target.closest('tr[data-id]');if(!tr)return;const d=D.cortes.find(x=>x.id===tr.dataset.id);if(!d||!vivo(d))return;
 if(e.target.closest('.kprint'))return imprimirReporte(d.finca,d.fecha);if(!me.super)return soloSuper();
 kDraft={id:d.id,fecha:d.fecha,finca:d.finca,cont:d.cont||0,exp:d.exp||'',asig:d.asig||'',marcas:JSON.parse(JSON.stringify(d.marcas||[])),obs:d.obs||'',editing:true};await saveK();corteForm();scrollTo({top:0,behavior:'smooth'})};

/* ================= ALÍCUOTAS: saldo real en bodega (conteo) ================= */
/* Lo que la finca cuenta físicamente después del corte. Se compara con lo que dice el sistema y pasa a ser el saldo de ahí en adelante. */
let cnDraft=null;
const newConteo=()=>({id:uid(),fecha:today(),finca:localStorage.getItem('ali_finca')||misUbic()[0]||'',items:[],obs:'',auto:true});
const saveCn=()=>DB.put('kv',cnDraft,'cndraft');
function cnPrefill(){if(cnDraft.editing||!cnDraft.auto||cnDraft.items.some(i=>i.q!==''&&i.q!=null))return;const det=detSaldo(cnDraft.finca,cnDraft.fecha,cnDraft.id);cnDraft.items=ALI.lineas.filter(l=>{const v=det[l.k];return v&&(v.desde||[v.ini,v.rec,v.tn,v.ali].some(x=>Math.abs(x)>1e-9))}).map(l=>({k:l.k,q:'',fix:true}))}
function cnForm(){fillLists();if(cnDraft.finca&&!misUbic().includes(cnDraft.finca))cnDraft.finca=misUbic()[0]||'';$('#cnTit').textContent=cnDraft.editing?'Real en bodega (editar)':'Real en bodega';$('#cnFinca').value=cnDraft.finca;$('#cnFecha').value=cnDraft.fecha;$('#cnObs').value=cnDraft.obs||'';$('#cnErr').textContent='';
 $('#cnDel').classList.toggle('hide',!(cnDraft.editing&&me&&me.super));$('#cnPrint').classList.toggle('hide',!(cnLast&&D.conteos.some(x=>x.id===cnLast&&vivo(x))));cnPrefill();renderCn()}
const Z={ini:0,rec:0,tn:0,ali:0,teo:0,desde:null};
/* Diferencia = lo que según alícuota debió quedar − lo que hay de verdad en bodega. Positiva = falta material; negativa = sobra. */
const difTxt=v=>Math.abs(v)<1e-6?'<span class="tpos">✓ cuadra</span>':v>0?`<b class="tneg">${nq(v)}</b><br><span class="mini">falta</span>`:`<b class="tsob">${nq(-v)}</b><br><span class="mini">sobra</span>`;
function cnFilas(c,det,input){const it=c.items||[];return it.map((i,n)=>{const l=LIN[i.k]||{};const v=det[i.k]||Z;const has=i.q!==''&&i.q!=null;
  return `<tr data-i="${n}"><td>${!input||(i.fix&&i.k)?`<b>${esc(l.d||i.k)}</b>`:`<select class="ck"><option value="">—</option>${linOpts(i.k)}</select>`}<br><span class="mini">${esc(l.u||'')}</span></td><td class="n">${nq(v.ini)}${v.desde?`<br><span class="mini">${fdl(v.desde).replace(/ \d{4}$/,'')}</span>`:''}</td><td class="n">${nq(v.rec)}</td><td class="n">${v.tn?nq(v.tn):''}</td><td class="n">${nq(v.ali)}</td><td class="n"><b>${nq(v.teo)}</b></td>`+
   (input?`<td class="n"><input class="q cq" type="number" inputmode="decimal" step="any" min="0" value="${esc(i.q)}" placeholder="contar"></td>`:`<td class="n"><b>${has?nq(i.q):''}</b></td>`)+
   `<td class="n">${has?difTxt(v.teo-(+i.q)):''}</td>${input?'<td><button type="button" class="btn sm cx">×</button></td>':''}</tr>`}).join('')}
const cnHead=input=>`<thead><tr><th>Material</th><th class="n">Saldo inicial</th><th class="n">Recibido en guías</th><th class="n">Transf.</th><th class="n">Alícuota del corte</th><th class="n">Debió quedar</th><th class="n">Real en bodega</th><th class="n">Diferencia</th>${input?'<th></th>':''}</tr></thead>`;
function renderCn(){const det=detSaldo(cnDraft.finca,cnDraft.fecha,cnDraft.id);
 $('#cnItems').innerHTML=cnHead(true)+'<tbody>'+(cnDraft.items.length?cnFilas(cnDraft,det,true):'<tr><td colspan="9" class="mini">Sin materiales en el sistema para este lugar. Agréguelos con «+ Material».</td></tr>')+'</tbody>';rbGate()}
/* «Real en bodega» se habilita cuando el corte de esa finca y fecha ya está guardado (la Bodega central no corta). */
function rbGate(){const f=cnDraft.finca,ok=cnDraft.editing||f===BODEGA||D.cortes.some(k=>vivo(k)&&k.finca===f&&k.fecha===cnDraft.fecha);
 $('#cnForm').classList.toggle('hide',!ok);$('#rbLock').classList.toggle('hide',ok);if(!ok)$('#rbLock').innerHTML=`🔒 Guarde primero el corte de <b>${esc(f||'la finca')}</b> del <b>${fdl(cnDraft.fecha)}</b> (arriba). Luego se habilita «Real en bodega».`}
$('#cnItems').onchange=e=>{const r=e.target.closest('tr[data-i]');if(!r)return;const i=cnDraft.items[+r.dataset.i];if(e.target.classList.contains('ck'))i.k=e.target.value;if(e.target.classList.contains('cq'))i.q=e.target.value;saveCn();renderCn()};
$('#cnItems').onclick=e=>{const b=e.target.closest('.cx');if(!b)return;cnDraft.items.splice(+b.closest('tr').dataset.i,1);cnDraft.auto=false;saveCn();renderCn()};
$('#cnAdd').onclick=()=>{cnDraft.items.push({k:'',q:''});cnDraft.auto=false;saveCn();renderCn();setTimeout(()=>$('#cnItems tbody tr:last-child select').focus(),30)};
[['#cnFinca','finca'],['#cnFecha','fecha'],['#cnObs','obs']].forEach(([s,k])=>$(s).addEventListener('input',e=>{cnDraft[k]=e.target.value;if(k!=='obs'){cnPrefill();renderCn()}saveCn()}));
$('#cnNew').onclick=async()=>{cnDraft=newConteo();await saveCn();cnForm()};
$('#cnForm').onsubmit=async e=>{e.preventDefault();const err=m=>{$('#cnErr').textContent=m};const items=cnDraft.items.filter(i=>i.k&&i.q!==''&&i.q!=null).map(i=>({k:i.k,q:+i.q}));
 if(!cnDraft.finca)return err('Elija la finca');if(!items.length)return err('Escriba el saldo real de al menos un material');if(items.some(i=>i.q<0))return err('Las cantidades no pueden ser negativas');
 const old=D.conteos.find(x=>x.id===cnDraft.id);if(old&&!me.super)return err('Solo el superusuario puede modificar un conteo guardado');
 const det=detSaldo(cnDraft.finca,cnDraft.fecha,cnDraft.id);items.forEach(i=>{const v=det[i.k]||Z;i.teo=Math.round(v.teo*1000)/1000});
 const d=Object.assign(old||{t0:Date.now(),usr:me.nombre,usrId:me.id},{id:cnDraft.id,fecha:cnDraft.fecha,finca:cnDraft.finca,items,obs:String(cnDraft.obs||'').trim()});if(old)d.edit={usr:me.nombre,t:Date.now()};
 localStorage.setItem('ali_finca',d.finca);await saveDoc('conteos',d);cnLast=d.id;cnDraft=newConteo();await saveCn();cnForm();cnList();toast('Real en bodega guardado · puede imprimir el reporte')};
let cnLast=null;
$('#cnPrint').onclick=()=>{const c=D.conteos.find(x=>x.id===cnLast);if(c)imprimirReporte(c.finca,c.fecha)};
/* Orden del formato en papel: cartón (tapa, fondo, pad) y etiquetas por marca, luego los materiales como en la hoja de la finca. */
const ORD_PAPEL=['EMP094','EMP209','EMP059','EMP263','EMP076','EMP135','EMP181','EMP130','EMP129','EMP278','EMP131','EMP014','EMP107','EMP171','EMP017','EMP092','EMP049','EMP048','EMP036','EMP035','EMP052','EMP053','EMP050','EMP018','EMP213','EMP015','EMP142'];
const RANK=(()=>{const r={};(ALI.cart||[]).forEach((c,bi)=>['TAP','FON','PAD','ETQ'].forEach((t,ti)=>{if(c[t])r[c[t]]=(t==='ETQ'?2000:1000)+bi*4+ti}));
 r.TAP=1900;r.FON=1901;r.PAD=1902;r.ETQ=2900;ORD_PAPEL.forEach((k,i)=>{r[k]=3000+i});ALI.lineas.forEach((l,i)=>{if(r[l.k]==null)r[l.k]=4000+i});return r})();
const enOrden=keys=>[...keys].sort((a,b)=>(RANK[a]??9e3)-(RANK[b]??9e3));
const GRP=k=>{const v=RANK[k]??9e3;return v<2000?'Cartón: tapa · fondo · pad':v<3000?'Etiquetas':'Materiales y químicos'};
function hojaImprimir(html){$('#printBox').innerHTML=html;document.body.classList.add('prt');const fin=()=>{document.body.classList.remove('prt');removeEventListener('afterprint',fin)};addEventListener('afterprint',fin);setTimeout(()=>{print();setTimeout(fin,1500)},100)}
const cabRep=(tit,pares)=>`<div class="rep"><div class="ph"><img src="icon.svg" alt=""><div><b>VIESFRUT S.A.</b><br><span>Despachos y alícuotas</span></div></div><h2>${tit}</h2><div class="cab">${pares.map(([k,v])=>`<div>${k}: <b>${v}</b></div>`).join('')}</div>`;
/* REPORTE DE CONSUMO DE MATERIAL DE EMPAQUE de una finca en una fecha: el corte (marcas, cajas) y el real en bodega de ese día. */
function imprimirReporte(f,fecha){const ks=D.cortes.filter(k=>vivo(k)&&k.finca===f&&k.fecha===fecha);const cn=D.conteos.filter(c=>vivo(c)&&c.finca===f&&c.fecha===fecha).sort((a,b)=>(b.t0||0)-(a.t0||0))[0];
 const det=detSaldo(f,fecha,cn&&cn.id);const real={};(cn&&cn.items||[]).forEach(i=>{real[i.k]=+i.q});
 const mar={};ks.forEach(k=>(k.marcas||[]).forEach(m=>{mar[m.m]=(mar[m.m]||0)+(+m.c||0)}));const hech=Object.values(mar).reduce((a,b)=>a+b,0),asig=ks.reduce((s,k)=>s+(+k.asig||0),0);
 const keys=enOrden(new Set(Object.keys(det).filter(k=>{const v=det[k];return [v.ini,v.rec,v.tn,v.ali].some(x=>Math.abs(x)>1e-9)||v.desde}).concat(Object.keys(real))));let g0='';
 const rows=keys.map(k=>{const l=LIN[k]||{d:k,u:'',cod:k};const v=det[k]||Z;const r=real[k];const g=GRP(k);const gh=g!==g0?`<tr class="grp"><td colspan="10">${g}</td></tr>`:'';g0=g;
  return gh+`<tr><td>${esc(l.cod&&l.cod!=='S/C'?l.cod:'')}</td><td>${esc(l.d)}</td><td>${esc(l.u)}</td><td class="n">${nq(v.ini)}</td><td class="n">${nq(v.rec)}</td><td class="n">${v.tn?nq(v.tn):''}</td><td class="n">${nq(v.ali)}</td><td class="n"><b>${nq(v.teo)}</b></td><td class="n"><b>${r!=null?nq(r):''}</b></td><td class="n">${r!=null?difTxt(v.teo-r):''}</td></tr>`}).join('');
 hojaImprimir(cabRep('REPORTE DE CONSUMO DE MATERIAL DE EMPAQUE',[['Finca',esc(f)],['Exportador',esc([...new Set(ks.map(k=>k.exp).filter(Boolean))].join(', ')||'—')],['Semana',isoWeek(fecha)],['Fecha',fdl(fecha)],['Cajas asignadas',asig?nf(asig):'—'],['Cajas realizadas',nf(hech)],['Marca de caja',Object.entries(mar).map(([m,c])=>`${esc(m)} (${nf(c)})`).join(', ')||'—'],['Contenedores',nf(ks.reduce((s,k)=>s+(+k.cont||0),0))]])+
  `<table><thead><tr><th>Código</th><th>Descripción</th><th>Unidad</th><th class="n">Saldo inicial</th><th class="n">Recibido en guías</th><th class="n">Transf.</th><th class="n">Consumo (alícuota)</th><th class="n">Saldo (debió quedar)</th><th class="n">Real en bodega</th><th class="n">Diferencia</th></tr></thead><tbody>${rows||'<tr><td colspan="10">Sin movimientos</td></tr>'}</tbody></table>`+
  `<p class="mini">Consumo = alícuota Palmar de las cajas cortadas. Saldo = saldo inicial + recibido en guías ± transferencias − consumo. Diferencia = saldo − real en bodega (falta / sobra). El real en bodega es el saldo inicial de la próxima semana.</p>`+((cn&&cn.obs)?`<p>Observaciones: ${esc(cn.obs)}</p>`:'')+
  `<div class="firmas"><div>ELABORÓ (bodega): <b>${esc((cn||ks[0]||{}).usr||'')}</b><br><br>Firma: ________________________</div><div>REVISÓ:<br><br>Firma: ________________________</div></div><p class="mini">Impreso ${fdl(today())} ${hhmm(Date.now())}</p></div>`)}
/* Hoja de transferencia entre fincas (mismo formato en papel: enviado / recibido, firmas envía / recibe). */
function imprimirTransf(t){const rows=enOrden((t.items||[]).map(i=>i.k)).map(k=>{const i=t.items.find(x=>x.k===k);const l=LIN[k]||{d:k,u:'',cod:k};const rq=t.rec?(t.rec.items&&t.rec.items[k]!=null?t.rec.items[k]:i.q):null;
  return `<tr><td>${esc(l.cod&&l.cod!=='S/C'?l.cod:'')}</td><td>${esc(l.d)}</td><td>${esc(l.u)}</td><td class="n"><b>${nq(i.q)}</b></td><td class="n">${rq!=null?nq(rq):''}</td></tr>`}).join('');
 hojaImprimir(cabRep('TRANSFERENCIA DE MATERIAL DE EMPAQUE',[['Sale de',esc(t.origen)],['Va a',esc(t.destino)],['Semana',isoWeek(t.fecha)],['Fecha',fdl(t.fecha)]])+
  `<table><thead><tr><th>Código</th><th>Descripción</th><th>Unidad</th><th class="n">Enviado</th><th class="n">Recibido</th></tr></thead><tbody>${rows}</tbody></table>`+(t.obs?`<p>Observaciones: ${esc(t.obs)}</p>`:'')+
  `<div class="firmas"><div>ENVÍA: <b>${esc(t.usr||'')}</b><br><br>Firma: ________________________</div><div>RECIBE: <b>${esc(t.rec?t.rec.usr:'')}</b>${t.rec?`<br><span class="mini">confirmado ${fdl(new Date(t.rec.t-new Date(t.rec.t).getTimezoneOffset()*6e4).toISOString().slice(0,10))} ${hhmm(t.rec.t)}</span>`:''}<br><br>Firma: ________________________</div></div><p class="mini">Impreso ${fdl(today())} ${hhmm(Date.now())}</p></div>`)}
$('#cnDel').onclick=e=>sureBtn(e.currentTarget,'¿Eliminar? Toque otra vez',async()=>{if(!me.super)return soloSuper();const d=D.conteos.find(x=>x.id===cnDraft.id);if(d){d.estado='anulada';d.anulada={usr:me.nombre,t:Date.now()};await saveDoc('conteos',d)}cnDraft=newConteo();await saveCn();cnLast=null;cnForm();cnList();toast('Conteo eliminado')});
function cnList(){const L=D.conteos.filter(c=>vivo(c)&&misUbic().includes(c.finca)).sort((a,b)=>b.fecha.localeCompare(a.fecha)||b.t0-a.t0).slice(0,40);
 $('#cnList').innerHTML='<thead><tr><th>Fecha</th><th>Lugar</th><th>Diferencias (debió quedar − real)</th><th>Contó</th><th></th></tr></thead><tbody>'+(L.map(c=>{const det=detSaldo(c.finca,c.fecha,c.id);const df=(c.items||[]).map(i=>({l:LIN[i.k]||{d:i.k,u:''},d:(det[i.k]||Z).teo-(+i.q)})).filter(x=>Math.abs(x.d)>1e-6);
  return `<tr data-id="${esc(c.id)}"><td data-l="Fecha">${fdl(c.fecha)} · S${isoWeek(c.fecha)}</td><td data-l="Lugar"><b>${esc(c.finca)}</b><br><span class="mini">${(c.items||[]).length} materiales contados</span></td><td data-l="Diferencias">${df.length?df.slice(0,4).map(x=>`${esc(x.l.d)} <b class="${x.d>0?'tneg':'tsob'}">${x.d>0?'falta':'sobra'} ${nq(Math.abs(x.d))}</b> ${esc(x.l.u)}`).join('<br>')+(df.length>4?`<br><span class="mini">+${df.length-4} más</span>`:''):'<span class="tpos">Todo cuadra ✓</span>'}</td><td data-l="Contó">${esc(c.usr||'')}${c.sync?'':' <span class="pill off">por subir</span>'}</td><td><button type="button" class="btn sm cprint" title="Imprimir">🖨 Imprimir</button></td></tr>`}).join('')||'<tr><td colspan="5" class="mini">Sin conteos todavía</td></tr>')+'</tbody>'}
$('#cnList').onclick=async e=>{const tr=e.target.closest('tr[data-id]');if(!tr)return;const d=D.conteos.find(x=>x.id===tr.dataset.id);if(!d||!vivo(d))return;if(e.target.closest('.cprint'))return imprimirReporte(d.finca,d.fecha);if(!me.super)return soloSuper();
 cnDraft={id:d.id,fecha:d.fecha,finca:d.finca,items:JSON.parse(JSON.stringify(d.items||[])).map(i=>({k:i.k,q:i.q,fix:true})),obs:d.obs||'',editing:true};await saveCn();cnForm();scrollTo({top:0,behavior:'smooth'})};

/* ================= ALÍCUOTAS: transferencias ================= */
/* De una finca (o la Bodega central) a otra finca, a la Bodega central, o de vuelta a Palmar. Resta en el origen y suma en el destino. */
let tDraft=null;
const newTransf=()=>({id:uid(),fecha:today(),origen:localStorage.getItem('ali_finca')||misUbic()[0]||'',destino:'',items:[{k:'',q:''}],obs:''});
const saveT=()=>DB.put('kv',tDraft,'tdraft');
function tForm(){fillLists();if(tDraft.origen&&!misUbic().includes(tDraft.origen))tDraft.origen=misUbic()[0]||'';$('#tTit').textContent=tDraft.editing?'Transferencia (editar)':'Transferencia de materiales';$('#tOrig').value=tDraft.origen;$('#tFecha').value=tDraft.fecha;$('#tObs').value=tDraft.obs||'';$('#tErr').textContent='';
 $('#tDel').classList.toggle('hide',!(tDraft.editing&&me&&me.super));renderT()}
function renderT(){const ds=ubicaciones().filter(u=>u!==tDraft.origen).concat(DEVOL);$('#tDest').innerHTML=opts(ds,tDraft.destino,'Elija a dónde va…');
 const sal=saldoAl(tDraft.origen,tDraft.fecha);const it=tDraft.items;
 $('#tItems').innerHTML='<thead><tr><th>Material</th><th>Unidad</th><th class="n">Saldo en origen</th><th class="n">Cantidad</th><th></th></tr></thead><tbody>'+it.map((i,n)=>{const l=LIN[i.k]||{};const s=sal[i.k]||0;const over=i.k&&+i.q>s+1e-9;
  return `<tr data-i="${n}"><td><select class="tk"><option value="">—</option>${linOpts(i.k)}</select></td><td>${esc(l.u||'')}</td><td class="n ${cls(s)}">${i.k?nq(s):''}</td><td class="n"><input class="q tq" type="number" inputmode="decimal" step="any" min="0" value="${esc(i.q)}">${over?'<br><span class="mini tneg">más de lo que hay</span>':''}</td><td><button type="button" class="btn sm tx" ${it.length<2?'disabled':''}>×</button></td></tr>`}).join('')+'</tbody>'}
$('#tItems').onchange=e=>{const r=e.target.closest('tr[data-i]');if(!r)return;const i=tDraft.items[+r.dataset.i];if(e.target.classList.contains('tk'))i.k=e.target.value;if(e.target.classList.contains('tq'))i.q=e.target.value;saveT();renderT()};
$('#tItems').onclick=e=>{const b=e.target.closest('.tx');if(!b||tDraft.items.length<2)return;tDraft.items.splice(+b.closest('tr').dataset.i,1);saveT();renderT()};
$('#tAdd').onclick=()=>{tDraft.items.push({k:'',q:''});saveT();renderT();setTimeout(()=>$('#tItems tbody tr:last-child select').focus(),30)};
[['#tOrig','origen'],['#tDest','destino'],['#tFecha','fecha'],['#tObs','obs']].forEach(([s,k])=>$(s).addEventListener('input',e=>{tDraft[k]=e.target.value;if(k==='origen'&&tDraft.destino===tDraft.origen)tDraft.destino='';if(k!=='obs')renderT();saveT()}));
$('#tNew').onclick=async()=>{tDraft=newTransf();await saveT();tForm()};
$('#tForm').onsubmit=async e=>{e.preventDefault();const err=m=>{$('#tErr').textContent=m};const items=tDraft.items.filter(i=>i.k&&+i.q>0).map(i=>({k:i.k,q:+i.q}));
 if(!tDraft.origen)return err('Elija de dónde sale');if(!tDraft.destino)return err('Elija a dónde va');if(tDraft.destino===tDraft.origen)return err('El origen y el destino son el mismo');
 if(!items.length)return err('Agregue al menos un material con cantidad');if(tDraft.items.some(i=>+i.q>0&&!i.k))return err('Hay filas sin material: elíjalo o quítelas');
 const old=D.transf.find(x=>x.id===tDraft.id);if(old&&!me.super)return err('Solo el superusuario puede modificar una transferencia guardada');
 const d=Object.assign(old||{t0:Date.now(),usr:me.nombre,usrId:me.id},{id:tDraft.id,fecha:tDraft.fecha,origen:tDraft.origen,destino:tDraft.destino,items,obs:String(tDraft.obs||'').trim()});if(old)d.edit={usr:me.nombre,t:Date.now()};
 localStorage.setItem('ali_finca',d.origen);await saveDoc('transf',d);tDraft=newTransf();await saveT();tForm();tList();toast('Transferencia guardada')};
$('#tDel').onclick=e=>sureBtn(e.currentTarget,'¿Eliminar? Toque otra vez',async()=>{if(!me.super)return soloSuper();const d=D.transf.find(x=>x.id===tDraft.id);if(d){d.estado='anulada';d.anulada={usr:me.nombre,t:Date.now()};await saveDoc('transf',d)}tDraft=newTransf();await saveT();tForm();tList();toast('Transferencia eliminada')});
function tList(){const U=misUbic();const L=D.transf.filter(t=>vivo(t)&&(U.includes(t.origen)||U.includes(t.destino))).sort((a,b)=>b.fecha.localeCompare(a.fecha)||b.t0-a.t0).slice(0,40);
 $('#tList').innerHTML='<thead><tr><th>Fecha</th><th>De → A</th><th>Materiales</th><th>Registró</th><th>Recibido</th><th></th></tr></thead><tbody>'+(L.map(t=>`<tr data-id="${esc(t.id)}"><td data-l="Fecha">${fdl(t.fecha)} · S${isoWeek(t.fecha)}</td><td data-l="De → A"><b>${esc(t.origen)}</b> → <b>${esc(t.destino)}</b></td><td data-l="Materiales">${(t.items||[]).map(i=>`${esc((LIN[i.k]||{}).d||i.k)} <b>${nq(i.q)}</b> ${esc((LIN[i.k]||{}).u||'')}`).join('<br>')}</td><td data-l="Registró">${esc(t.usr||'')}${t.sync?'':' <span class="pill off">por subir</span>'}</td><td data-l="Recibido">${t.rec?`<span class="tpos">✓ ${esc(t.rec.usr)}</span>`:t.destino===DEVOL?'<span class="mini">Palmar</span>':U.includes(t.destino)?'<button type="button" class="btn sm trec">✓ Recibí</button>':'<span class="mini">por confirmar</span>'}</td><td><button type="button" class="btn sm tprint">🖨 Imprimir</button></td></tr>`).join('')||'<tr><td colspan="6" class="mini">Sin transferencias todavía</td></tr>')+'</tbody>'}
$('#tList').onclick=async e=>{const tr=e.target.closest('tr[data-id]');if(!tr)return;const d=D.transf.find(x=>x.id===tr.dataset.id);if(!d||!vivo(d))return;if(e.target.closest('.tprint'))return imprimirTransf(d);
 if(e.target.closest('.trec')){if(d.rec)return;d.rec={usr:me.nombre,usrId:me.id,t:Date.now()};await saveDoc('transf',d);tList();return toast('Recibido confirmado')}if(!me.super)return soloSuper();
 tDraft={id:d.id,fecha:d.fecha,origen:d.origen,destino:d.destino,items:JSON.parse(JSON.stringify(d.items||[])),obs:d.obs||'',editing:true};await saveT();tForm();scrollTo({top:0,behavior:'smooth'})};

/* ================= ALÍCUOTAS: saldos de una finca ================= */
function saldos(){const F=$('#sFinca').value||misUbic()[0];if(!$('#sHasta').value)$('#sHasta').value=today();if(!$('#sDesde').value)$('#sDesde').value=monday(today());
 const de=$('#sDesde').value,ha=$('#sHasta').value;if(!F){$('#sTable').innerHTML='';return}
 const ini=saldoAl(F,addDays(de,-1)),m=movs(F,de,ha),fin=saldoAl(F,ha),nt=neto(m),aj={};ALI.lineas.forEach(l=>{const v=(fin[l.k]||0)-(ini[l.k]||0)-(nt[l.k]||0);if(Math.abs(v)>1e-9)aj[l.k]=v});
 const L=lineasCon(ini,m.rec,m.ali,m.tin,m.tout,aj,fin);
 const uc=D.conteos.filter(c=>vivo(c)&&c.finca===F&&c.fecha<=ha).sort((a,b)=>b.fecha.localeCompare(a.fecha))[0];
 $('#sTable').innerHTML=L.length?`<thead><tr><th>Material</th><th>Unidad</th><th class="n">Saldo anterior</th><th class="n">Recibido en guías</th><th class="n">Transf. recibidas</th><th class="n">Transf. enviadas</th><th class="n">Alícuota cortes</th><th class="n">Ajuste por conteo</th><th class="n">Saldo</th></tr></thead><tbody>`+L.map(l=>`<tr><td>${esc(l.d)} <span class="mini">${esc(l.cod)}</span></td><td>${esc(l.u)}</td><td class="n">${nq(ini[l.k])}</td><td class="n">${nq(m.rec[l.k])}</td><td class="n">${nq(m.tin[l.k])}</td><td class="n">${nq(m.tout[l.k])}</td><td class="n">${nq(m.ali[l.k])}</td><td class="n ${cls(aj[l.k]||0)}">${aj[l.k]?nq(aj[l.k]):''}</td><td class="n ${cls(fin[l.k]||0)}"><b>${nq(fin[l.k])}</b></td></tr>`).join('')+'</tbody>'+(uc?`<tfoot><tr><td colspan="9" class="mini">Último saldo real contado: ${fdl(uc.fecha)} (${esc(uc.usr||'')}).</td></tr></tfoot>`:''):'<tbody><tr><td class="mini">Sin movimientos para este lugar.</td></tr></tbody>'}
['#sFinca','#sDesde','#sHasta'].forEach(s=>$(s).addEventListener('input',saldos));

/* ================= ALÍCUOTAS: consolidado (superusuario) ================= */
function semanas(){const s=new Set([monday(today())]);D.palmar.concat(D.cortes,D.conteos,D.transf).filter(vivo).forEach(d=>s.add(monday(d.fecha)));return [...s].sort().reverse()}
const semLbl=m=>{const e=addDays(m,6);return `Semana ${isoWeek(m)} · ${fdl(m).replace(/ \d{4}$/,'')} – ${fdl(e)}`};
let xData=null;
function consolidado(){const v=$('#xSem').value;$('#xSem').innerHTML=semanas().map(m=>`<option value="${m}">${esc(semLbl(m))}</option>`).join('');if(v)$('#xSem').value=v;
 const m0=$('#xSem').value,dias=[0,1,2,3,4,5,6].map(i=>addDays(m0,i)),fin=dias[6],ver=$('#xVer').value;
 const xf=$('#xFin').value;$('#xFin').innerHTML=opts(fincasAll(),xf,'Todas las fincas');$('#xFinL').classList.toggle('hide',ver!=='cuadre');
 if(ver==='cuadre')return cuadre(m0,fin,$('#xFin').value);
 const fincas=ubicaciones().filter(f=>tieneMov(f,fin));
 const per={};let html='';const csv=[[semLbl(m0)]];
 for(const f of fincas){const ini=saldoAl(f,addDays(m0,-1)),dia=dias.map(d=>saldoAl(f,d)),mv=movs(f,m0,fin);per[f]=dia[6];
  const tn={},aj={},nt=neto(mv);addTo(tn,mv.tin);addTo(tn,mv.tout,-1);ALI.lineas.forEach(l=>{const v=(dia[6][l.k]||0)-(ini[l.k]||0)-(nt[l.k]||0);if(Math.abs(v)>1e-9)aj[l.k]=v});
  const L=lineasCon(ini,mv.rec,mv.ali,tn,aj,dia[6]);if(!L.length)continue;
  if(ver==='dia'){html+=`<div class="card tw xfin"><h3>${esc(f)}</h3><table class="mat"><thead><tr><th>Material</th><th class="n">Saldo inicial</th>${dias.map((d,i)=>`<th class="n">${DIA3[i]} ${+d.slice(8)}</th>`).join('')}<th class="n">Recibido</th><th class="n">Transf. neta</th><th class="n">Alícuota</th><th class="n">Ajuste conteo</th><th class="n">Saldo final</th></tr></thead><tbody>`+
   L.map(l=>`<tr><td>${esc(l.d)} <span class="mini">${esc(l.u)}</span></td><td class="n">${nq(ini[l.k])}</td>${dia.map(s=>`<td class="n ${cls(s[l.k]||0)}">${nq(s[l.k])}</td>`).join('')}<td class="n">${nq(mv.rec[l.k])}</td><td class="n">${tn[l.k]?nq(tn[l.k]):''}</td><td class="n">${nq(mv.ali[l.k])}</td><td class="n ${cls(aj[l.k]||0)}">${aj[l.k]?nq(aj[l.k]):''}</td><td class="n ${cls(dia[6][l.k]||0)}"><b>${nq(dia[6][l.k])}</b></td></tr>`).join('')+'</tbody></table></div>';
   csv.push([],[f],['Material','Unidad','Saldo inicial',...dias.map((d,i)=>DIA3[i]+' '+d),'Recibido','Transf neta','Alicuota','Ajuste conteo','Saldo final']);L.forEach(l=>csv.push([l.d,l.u,ini[l.k]||0,...dia.map(s=>s[l.k]||0),mv.rec[l.k]||0,tn[l.k]||0,mv.ali[l.k]||0,aj[l.k]||0,dia[6][l.k]||0]))}}
 const FF=Object.keys(per),L=lineasCon(...Object.values(per));
 const tot=k=>FF.reduce((s,f)=>s+(per[f][k]||0),0);
 html=`<div class="card tw xfin"><h3>Consolidado de la semana · saldo al ${fdl(fin)}</h3>`+(L.length?`<table class="mat"><thead><tr><th>Material</th><th>Unidad</th>${FF.map(f=>`<th class="n">${esc(f)}</th>`).join('')}<th class="n">Total</th></tr></thead><tbody>`+L.map(l=>`<tr><td>${esc(l.d)}</td><td>${esc(l.u)}</td>${FF.map(f=>`<td class="n ${cls(per[f][l.k]||0)}">${nq(per[f][l.k])}</td>`).join('')}<td class="n ${cls(tot(l.k))}"><b>${nq(tot(l.k))}</b></td></tr>`).join('')+'</tbody></table>':'<p class="mini">Sin movimientos.</p>')+'</div>'+html;
 csv.splice(1,0,[],['CONSOLIDADO SEMANAL (saldo al '+fin+')'],['Material','Unidad',...FF,'Total'],...L.map(l=>[l.d,l.u,...FF.map(f=>per[f][l.k]||0),tot(l.k)]));
 const dif=difConteos(m0,fin);if(dif.length){html+=`<div class="card tw xfin"><h3>Diferencias del saldo real contra el sistema</h3><table class="mat"><thead><tr><th>Fecha</th><th>Lugar</th><th>Material</th><th class="n">Debió quedar</th><th class="n">Real en bodega</th><th class="n">Diferencia (falta + / sobra −)</th><th>Contó</th></tr></thead><tbody>`+dif.map(r=>`<tr><td>${fdl(r.fecha)}</td><td>${esc(r.finca)}</td><td>${esc(r.l.d)} <span class="mini">${esc(r.l.u)}</span></td><td class="n">${nq(r.teo)}</td><td class="n">${nq(r.real)}</td><td class="n ${cls(-r.dif)}"><b>${nq(r.dif)}</b></td><td>${esc(r.usr)}</td></tr>`).join('')+'</tbody></table></div>';
  csv.push([],['DIFERENCIAS SALDO REAL VS SISTEMA'],['Fecha','Lugar','Material','Unidad','Debio quedar','Real','Diferencia (falta + / sobra -)','Conto']);dif.forEach(r=>csv.push([r.fecha,r.finca,r.l.d,r.l.u,r.teo,r.real,r.dif,r.usr]))}
 $('#xBody').innerHTML=html+'<p class="mini">Verde = sobra · rojo = falta. Ajuste conteo = diferencia entre el saldo real contado en bodega y lo que decía el sistema.</p>';xData={m0,csv}}
/* ===== Saldos para cuadre con la exportadora (por ítem Palmar, como el reporte de la exportadora) =====
   Retiro  = lo que llegó en las guías (cantidad de la guía, en la unidad de Palmar).
   Proceso = lo que se gastó según los cortes: cajas × cantidad por caja de cada ítem en la receta Palmar de la marca.
   Falla dev = Proceso − Retiro (negativo = se retiró más de lo que se procesó).  Precio = Falla × precio unitario de la receta. */
function cuadre(m0,fin,finca){const ok=x=>vivo(x)&&x.fecha>=m0&&x.fecha<=fin&&(!finca||x.finca===finca);const ret={},pro={},sin={};
 D.palmar.filter(ok).forEach(p=>(p.items||[]).forEach(i=>{const c=String(i.code||'').trim();if(/^\d{14}$/.test(c))ret[c]=(ret[c]||0)+(+i.q||0);else if(i.k){const key=i.k+'|'+(i.d||'');sin[key]=(sin[key]||0)+(+i.q||0)}}));
 let cajas=0;D.cortes.filter(ok).forEach(k=>(k.marcas||[]).forEach(m=>{cajas+=+m.c||0;(ALI.receta[m.m]||[]).forEach(([it,q])=>pro[it]=(pro[it]||0)+q*(+m.c||0))}));
 const codes=[...new Set(Object.keys(ret).concat(Object.keys(pro)))].sort();const nom='VIESFRUT S.A.';let tp=0;
 const rows=codes.map(c=>{const r=ret[c]||0,p=pro[c]||0,f=p-r,pr=f*(ALI.precio[c]||0);tp+=pr;return{c,d:ALI.items[c]||(ALI.palmar[c]||{}).d||'',r,p,f,pr}});
 const n0=v=>Math.abs(v)<1e-9?'0':nq(v),money=v=>(Math.round(v*100)/100).toLocaleString('es-CO',{minimumFractionDigits:2,maximumFractionDigits:2}),rc=v=>v<-1e-9?'neg':'';
 let html=`<div class="card tw xfin"><h3>Saldos para cuadre exportadora · ${esc(finca||'Todas las fincas')} · ${esc(semLbl(m0))}</h3><p class="mini">${nf(cajas)} cajas procesadas en la semana. Retiro = guías recibidas · Proceso = cajas × receta Palmar · Falla dev = Proceso − Retiro · Precio = Falla × precio unitario.</p>`+
  (rows.length?`<table class="mat cuadre"><thead><tr><th>NOMBRE</th><th>Item</th><th>Ditem</th><th class="n">Suma de Retiro</th><th class="n">Suma de Proceso</th><th class="n">Suma de Falla dev</th><th class="n">Suma de Precio</th></tr></thead><tbody>`+
  rows.map(x=>`<tr><td>${nom}</td><td>${x.c}</td><td>${esc(x.d)}</td><td class="n">${n0(x.r)}</td><td class="n">${n0(x.p)}</td><td class="n ${rc(x.f)}">${n0(x.f)}</td><td class="n ${rc(x.pr)}">${money(x.pr)}</td></tr>`).join('')+
  `</tbody><tfoot><tr><td colspan="6"><b>Total</b></td><td class="n ${rc(tp)}"><b>${money(tp)}</b></td></tr></tfoot></table>`:'<p class="mini">Sin guías ni cortes en esta semana.</p>')+'</div>';
 const sk=Object.keys(sin);if(sk.length)html+=`<div class="card tw xfin"><h3>Recibido sin código de ítem Palmar</h3><p class="mini">Materiales de guías ingresados a mano sin el código de 14 dígitos: no entran al cuadre por ítem. Corríjalos en la guía con el ítem para que cuadren.</p><table class="mat"><thead><tr><th>Material</th><th>Descripción en la guía</th><th class="n">Cantidad</th></tr></thead><tbody>`+sk.map(k=>{const [l,dd]=k.split('|');return `<tr><td>${esc((LIN[l]||{}).d||l)}</td><td>${esc(dd)}</td><td class="n">${nq(sin[k])}</td></tr>`}).join('')+'</tbody></table></div>';
 $('#xBody').innerHTML=html;
 const csv=[['SALDOS PARA CUADRE EXPORTADORA',finca||'Todas las fincas',semLbl(m0)],['NOMBRE','Item','Ditem','Suma de Retiro','Suma de Proceso','Suma de Falla dev','Suma de Precio'],...rows.map(x=>[nom,'="'+x.c+'"',x.d,x.r,x.p,x.f,Math.round(x.pr*100)/100]),['Total','','','','','',Math.round(tp*100)/100]];
 xData={m0,csv,name:`cuadre-exportadora-semana-${isoWeek(m0)}-${m0.slice(0,4)}${finca?'-'+safeName(finca):''}.csv`}}
/* Para cada conteo: qué decía el sistema ese día (sin ese conteo) contra lo contado. Solo materiales con diferencia. */
function difConteos(desde,hasta){const out=[];D.conteos.filter(c=>vivo(c)&&c.fecha>=desde&&c.fecha<=hasta).sort((a,b)=>a.fecha.localeCompare(b.fecha)||a.finca.localeCompare(b.finca)).forEach(c=>{const teo=saldoAl(c.finca,c.fecha,c.id);
 (c.items||[]).forEach(i=>{if(!i.k||i.q===''||i.q==null)return;const t=teo[i.k]||0,dd=t-(+i.q);if(Math.abs(dd)>1e-6)out.push({fecha:c.fecha,finca:c.finca,l:LIN[i.k]||{d:i.k,u:''},teo:t,real:+i.q,dif:dd,usr:c.usr||''})})});return out}
['#xSem','#xVer','#xFin'].forEach(s=>$(s).addEventListener('input',consolidado));
$('#xCsv').onclick=()=>{if(xData)csvDl(xData.name||`saldos-semana-${isoWeek(xData.m0)}-${xData.m0.slice(0,4)}.csv`,xData.csv.map(r=>r.map(v=>typeof v==='number'?String(Math.round(v*1000)/1000).replace('.',','):v)))};
$('#xPrint').onclick=()=>print();

/* ================= ajustes ================= */
const lines=s=>[...new Set(s.split('\n').map(x=>x.trim()).filter(Boolean))];
$('#aSave').onclick=async()=>{const t=lines($('#aTipos').value),de=lines($('#aDest').value);if(!t.length||!de.length){toast('Escriba al menos una marca y un destino');return}
 gcfg.tipos=t;gcfg.destinos=de;gcfg.exportadores=lines($('#aExp').value);gcfg.grupo=$('#aGrupo').value.trim();const pm={};document.querySelectorAll('#aPerm input[data-u]').forEach(c=>{(pm[c.dataset.u]=pm[c.dataset.u]||{})[c.dataset.k]=c.checked});gcfg.permisos=Object.assign({},gcfg.permisos||{},pm);gcfg.u=Date.now();gcfg.dirty=1;await DB.put('kv',gcfg,'gcfg');fillLists();if(draft)renderItems();syncSoon(300);toast('Ajustes guardados')};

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
  if(!tienePerm(u)&&navigator.onLine&&dbxOn()){try{await syncGcfg()}catch(x){}}
  if(!tienePerm(u))return err('Su usuario no tiene permiso para esta app. Pida a un superusuario que lo active.');
  enter(u)}
 finally{$('#lBtn').disabled=false;$('#lBtn').textContent='Entrar'}};
function enter(u){me=u;localStorage.setItem('gui_sess',u.id);localStorage.setItem('evl_lastUser',u.usuario);$('#login').classList.add('hide');applyMe();route();syncSoon(800)}
function applyMe(){$('#meName').textContent=$('#uName').textContent=me.nombre;$('#meRole').textContent=$('#uRole').textContent=me.super?'Superusuario':'Usuario';
 $('#uIni').textContent=String(me.nombre||me.usuario||'?').split(/\s+/).filter(Boolean).slice(0,2).map(w=>w[0]).join('').toUpperCase();$('#uBtn').classList.remove('hide');
 document.querySelectorAll('#nav .kids a').forEach(a=>a.classList.toggle('hide',!can(a.dataset.p)));
 document.querySelectorAll('#nav a.grp').forEach(a=>{const first=firstOf(a.dataset.g);a.classList.toggle('hide',!first);if(first)a.setAttribute('href','#'+first)});fillLists()}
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

/* ================= navegación: Alícuotas primero, luego Despachos (Cargue, Guías, Historial) · Alícuotas (Guía, Corte, Saldos, Consolidado) · Ajustes ================= */
const VIEWS={cargue:['desp','despachos'],pendientes:['desp','desp*'],historial:['desp','desp*'],palmar:['ali','alicuotas'],corte:['ali','alicuotas'],transf:['ali','alicuotas'],saldos:['ali','alicuotas'],consolidado:['ali','__super'],ajustes:['cfg','__super']};
const firstOf=g=>{const ks=Object.keys(VIEWS).filter(k=>VIEWS[k][0]===g&&can(VIEWS[k][1]));if(g==='desp'&&ks.includes('pendientes')&&!can('despachos'))return 'pendientes';return ks[0]};
function badge(){const n=D.guias.filter(g=>g.estado==='pendiente').length;document.querySelectorAll('.pbadge,#pBadge').forEach(b=>{b.textContent=n;b.classList.toggle('hide',!n)});document.title=(n?`(${n}) `:'')+'Viesfrut · Despachos y alícuotas'}
function route(){if(!me)return;let v=location.hash.slice(1);if(v==='conteo'){location.replace('#corte');return}if(!VIEWS[v]||!can(VIEWS[v][1]))v=firstOf('ali')||firstOf('desp')||firstOf('cfg');if(!v)return;const g=VIEWS[v][0];
 Object.keys(VIEWS).forEach(k=>$('#v-'+k).classList.toggle('hide',k!==v));
 document.querySelectorAll('#nav a.grp').forEach(a=>a.classList.toggle('act',a.dataset.g===g));
 document.querySelectorAll('#nav .kids').forEach(k=>k.classList.toggle('open',k.dataset.g===g));
 document.querySelectorAll('#nav .kids a').forEach(a=>a.classList.toggle('act',a.getAttribute('href')==='#'+v));
 const kids=[...document.querySelectorAll(`#nav .kids[data-g="${g}"] a`)].filter(a=>!a.classList.contains('hide'));
 $('#subnav').innerHTML=kids.length>1?kids.map(a=>`<a href="${a.getAttribute('href')}" class="${a.getAttribute('href')==='#'+v?'act':''}">${esc(a.textContent)}${a.getAttribute('href')==='#pendientes'?'<i class="badge pbadge hide"></i>':''}</a>`).join(''):'';
 badge();
 ({cargue:renderCThumbs,pendientes,historial,palmar:()=>{palForm();palList()},corte:()=>{corteForm();corteList();cnForm();cnList();guiaAlerta()},transf:()=>{tForm();tList()},saldos,consolidado,ajustes:fillLists}[v])()}
function refresh(){badge();fillLists();const v=location.hash.slice(1);if(v==='pendientes')pendientes();if(v==='historial')historial();if(v==='palmar')palList();if(v==='corte'){corteList();renderCn();cnList();guiaAlerta()}if(v==='transf'){renderT();tList()}if(v==='saldos')saldos();if(v==='consolidado')consolidado()}
addEventListener('hashchange',route);
addEventListener('online',()=>syncSoon(800));addEventListener('offline',()=>syncUI());
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&me)syncSoon(500)});
setInterval(()=>{if(me&&!DBX.busy)syncNow(false)},60000);

(async()=>{const c=await DB.get('kv','cfg');if(c)cfg=Object.assign(cfg,c);const gc=await DB.get('kv','gcfg');if(gc)gcfg=Object.assign(gcfg,gc);migrate();
 D.guias=(await DB.all('guias')).map(g=>Object.assign(g,{col:'guias'}));const docs=await DB.all('docs');D.palmar=docs.filter(d=>d.col==='palmar');D.cortes=docs.filter(d=>d.col==='cortes');D.conteos=docs.filter(d=>d.col==='conteos');D.transf=docs.filter(d=>d.col==='transf');await unirFrutesca();
 draft=await DB.get('kv','draft')||newDraft();pDraft=await DB.get('kv','pdraft')||newPal();kDraft=await DB.get('kv','kdraft')||newCorte();cnDraft=await DB.get('kv','cndraft')||newConteo();tDraft=await DB.get('kv','tdraft')||newTransf();
 if(!cfg.users.length||!dbxOn())await bootEval();
 draftToForm();instUI();syncUI();
 const sid=localStorage.getItem('gui_sess');const u=sid&&cfg.users.find(x=>x.id===sid&&x.act!==false);
 if(u){me=u;$('#login').classList.add('hide');applyMe();route();syncSoon(1500)}else showLogin();
 if('serviceWorker' in navigator){const had=!!navigator.serviceWorker.controller;navigator.serviceWorker.register('sw.js').catch(()=>{});navigator.serviceWorker.addEventListener('controllerchange',()=>{if(had)location.reload()})}
 if(navigator.storage&&navigator.storage.persist)navigator.storage.persist().catch(()=>{})})();
