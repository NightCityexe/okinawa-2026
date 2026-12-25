(function(){
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const ICON=m=>/飛機/.test(m)?"✈️":/單軌/.test(m)?"🚝":/計程車/.test(m)?"🚕":/巴士/.test(m)?"🚌":/購物/.test(m)?"🛍️":/用餐/.test(m)?"🍜":/參觀/.test(m)?"🎫":"🚶";
const COLS=["exp","pack","shop","itin","dayinfo","vjw","esim","esimimg","flightcodes","flights"];
const KEY="okinawa2026_v2";
const TRIP_YEAR=2026;
const APP_VER=52;
const OFFLINE_CACHE="okinawa-guide-v52";

/* ===== Toast 與 5 秒誤刪復原（Undo） ===== */
let toastTimer=null,toastUndoFn=null;
function showToast(msg,undoFn){
 const bar=$("#toastBar"),txt=$("#toastMsg"),btn=$("#toastUndo");
 if(!bar||!txt)return;
 clearTimeout(toastTimer);toastUndoFn=undoFn||null;
 txt.textContent=msg;if(btn)btn.hidden=!undoFn;
 bar.classList.add("show");
 toastTimer=setTimeout(()=>{bar.classList.remove("show");toastUndoFn=null},undoFn?5500:2800);
}
if($("#toastUndo"))$("#toastUndo").addEventListener("click",()=>{
 if(toastUndoFn){const fn=toastUndoFn;toastUndoFn=null;$("#toastBar").classList.remove("show");fn()}
});
function removeWithUndo(col,id,label,renderFn){
 const snap=st[col]&&st[col][id]?JSON.parse(JSON.stringify(st[col][id])):null;
 remove(col,id);if(renderFn)renderFn();
 if(snap)showToast(`已刪除「${label}」`,()=>{commit(col,{...snap,deleted:false});if(renderFn)renderFn();showToast(`已復原「${label}」`)});
}

/* ===== 指給司機／店員看 全螢幕大字卡 ===== */
let bcCopyText="";
function openBigCard(eyebrow,title,sub,meta){
 if(!$("#bigCardDlg"))return;
 $("#bcEyebrow").textContent=eyebrow||"出示給司機／店員";
 $("#bcTitle").textContent=title||"";
 const sEl=$("#bcSub"),mEl=$("#bcMeta");
 sEl.hidden=!sub;sEl.textContent=sub||"";
 mEl.hidden=!meta;mEl.textContent=meta||"";
 bcCopyText=[title,sub,meta].filter(Boolean).join("\n");
 $("#bigCardDlg").showModal();
}
if($("#bcClose"))$("#bcClose").addEventListener("click",()=>$("#bigCardDlg").close());
if($("#bigCardDlg"))$("#bigCardDlg").addEventListener("click",e=>{if(e.target===$("#bigCardDlg"))$("#bigCardDlg").close()});
if($("#bcCopy"))$("#bcCopy").addEventListener("click",async()=>{
 try{await navigator.clipboard.writeText(bcCopyText);showToast("已複製到剪貼簿 ✓")}
 catch(e){prompt("長按複製：",bcCopyText)}
});

/* ===== 資料 ===== */
const seedLink=id=>SEED_LINKS[id]?[{url:SEED_LINKS[id][0],title:SEED_LINKS[id][1],desc:"",img:"",site:"transit.yahoo.co.jp"}]:[];
function seedItin(s,u){DAYS.forEach(d=>{s.dayinfo[d.id]={id:d.id,theme:d.theme,stay:d.stay,u};
 d.stops.forEach((x,i)=>{const id=x.id||`s_${d.id}_${i}`;const links=x.links?JSON.parse(JSON.stringify(x.links)):seedLink(id);s.itin[id]={id,day:d.id,t:x.t,title:x.title,mode:x.mode,dur:x.dur||"",detail:x.detail||"",note:x.note||"",move:!!x.move,backup:!!x.backup,links,imgs:[],u}})})}
function seed(){const s={people:["旅伴 1","旅伴 2"],rate:"",info:{ci:"",co:"",note:"",u:0},exp:{},pack:{},itin:{},dayinfo:{},migr1:1};
 [["護照","證件文件"],["機票／登機資訊（MM922、MM925）","證件文件"],["訂房確認","證件文件"],["日圓現金（部瀨名只收現金）","證件文件"],["信用卡（感應式）","證件文件"],["手機＋充電線","電子產品"],["行動電源（隨身，不可託運）","電子產品"],["網卡／eSIM","電子產品"],["薄外套","衣物"],["好走的鞋","衣物"],["盥洗用品","盥洗保養"],["常備藥","藥品"]]
 .forEach(([n,c],i)=>{s.pack["p"+i]={id:"p"+i,name:n,cat:c,done:false,u:0}});seedItin(s,0);return s}
let st=null;try{st=JSON.parse(localStorage.getItem(KEY))}catch(e){}
if(!st)st=seed();
COLS.forEach(k=>st[k]=st[k]||{});st.people=st.people||["旅伴 1","旅伴 2"];st.info=st.info||{ci:"",co:"",note:"",u:0};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){alert("本機儲存空間不足")}};
if(!st.migr1){Object.keys(SEED_LINKS).forEach(id=>{const o=st.itin[id];if(o&&!o.deleted&&!o.links)o.links=seedLink(id)});st.migr1=1;save()}
if(!st.migr2){
 DAYS.forEach(d=>d.stops.forEach((x,i)=>{
  const id=x.id||`s_${d.id}_${i}`,cur=st.itin[id];
  if(cur&&!cur.deleted&&x.note){
   if(cur.u===0)cur.note=x.note;
   else{
    const addLines=x.note.split("\n").filter(ln=>ln.startsWith("⚠️")||ln.startsWith("💡"));
    addLines.forEach(ln=>{if(!(cur.note||"").includes(ln.slice(0,12)))cur.note=(cur.note?cur.note+"\n":"")+ln});
   }
  }
 }));
 st.migr2=1;save();
}
const live=k=>Object.values(st[k]).filter(x=>!x.deleted);

/* ===== 雲端（Firebase Auth + Realtime Database REST） ===== */
const FB_URL="https://okinawa-2026-a62f1-default-rtdb.asia-southeast1.firebasedatabase.app";
const FB_KEY="AIzaSyCGf4C7_-akJTPqOTboNane2tnlar86_2Y";
const FB_CODE="okinawa2026";
let auth=null;try{auth=JSON.parse(localStorage.getItem(KEY+"_auth"))}catch(e){}
const saveAuth=()=>{if(auth)localStorage.setItem(KEY+"_auth",JSON.stringify(auth));else localStorage.removeItem(KEY+"_auth")};
let refreshP=null;
async function getTok(force){
 if(!auth||!auth.refreshToken)return null;
 if(!force&&auth.idToken&&Date.now()<(auth.exp||0))return auth.idToken;
 if(!refreshP){refreshP=(async()=>{
  const r=await fetch(`https://securetoken.googleapis.com/v1/token?key=${FB_KEY}`,{method:"POST",headers:{"Content-Type":"application/x-www-form-urlencoded"},body:`grant_type=refresh_token&refresh_token=${encodeURIComponent(auth.refreshToken)}`});
  const j=await r.json().catch(()=>({}));
  if(!r.ok||!j.id_token){const e=new Error("AUTH_EXPIRED");e.code=j.error&&j.error.message;throw e}
  auth.idToken=j.id_token;auth.refreshToken=j.refresh_token||auth.refreshToken;auth.uid=j.user_id||auth.uid;
  auth.exp=Date.now()+Math.max(60,(Number(j.expires_in)||3600)-120)*1000;saveAuth();return auth.idToken
 })().finally(()=>{refreshP=null})}
 return refreshP}
async function fbFetch(path,opts={}){
 let tok=await getTok(false);if(!tok)throw Object.assign(new Error("NO_AUTH"),{status:401});
 const req=t=>fetch(`${FB_URL}/${path}.json?auth=${encodeURIComponent(t)}`,opts);
 let r=await req(tok);
 if(r.status===401){tok=await getTok(true);r=await req(tok)}
 return r}
function authErr(r,e){
 if(e&&e.message==="AUTH_EXPIRED"){auth=null;saveAuth();clearInterval(timer);renderAuthUI();setSync(false,"登入已過期，請重新登入");return true}
 if(r&&(r.status===401||r.status===403)){setSync(false,"此帳號沒有雲端存取權限，請確認已加入 Firebase 白名單");return true}
 return false}
async function put(path,val){if(!auth)return;try{const r=await fbFetch(`trips/${FB_CODE}/${path}`,{method:"PUT",body:JSON.stringify(val)});if(!r.ok){if(!authErr(r))setSync(false,"同步失敗，資料先存在本機，連線恢復後會再同步");return}setSync(true)}catch(e){if(!authErr(null,e))setSync(false,"同步失敗，資料先存在本機，連線恢復後會再同步")}}
const newer=(a,b)=>!b||(a&&(a.u||0)>(b.u||0));
function merge(r){if(!r)return;COLS.forEach(k=>{const rk=r[k]||{};Object.keys(rk).forEach(id=>{if(newer(rk[id],st[k][id]))st[k][id]=rk[id]})});
 if(r.info&&newer(r.info,st.info))st.info=r.info;if(r.people)st.people=r.people;if(r.rate!=null)st.rate=r.rate;if(r.aikey!=null)st.aikey=r.aikey;if(r.tavilykey!=null)st.tavilykey=r.tavilykey}
async function pull(){if(!auth)return false;try{const r=await fbFetch(`trips/${FB_CODE}`);if(!r.ok){if(!authErr(r))setSync(false,"目前無法連線雲端，先使用本機資料");return false}merge(await r.json());save();renderAll();setSync(true);return true}catch(e){if(!authErr(null,e))setSync(false,"目前無法連線雲端，先使用本機資料");return false}}
async function pushAll(){if(!auth)return false;try{const g=await fbFetch(`trips/${FB_CODE}`);if(!g.ok){if(!authErr(g))setSync(false,"讀取雲端失敗，請稍後再試");return false}merge(await g.json());save();
 const p={people:st.people,rate:st.rate,info:st.info,aikey:st.aikey||"",tavilykey:st.tavilykey||""};COLS.forEach(k=>p[k]=st[k]);
 const r=await fbFetch(`trips/${FB_CODE}`,{method:"PATCH",body:JSON.stringify(p)});if(!r.ok){if(!authErr(r))setSync(false,"上傳失敗，請檢查網路連線");return false}setSync(true);return true}catch(e){if(!authErr(null,e))setSync(false,"上傳失敗，請檢查網路連線");return false}}
function renderAuthUI(){const on=!!auth;
 $("#authEmail").disabled=on;$("#authPass").disabled=on;if(on)$("#authEmail").value=auth.email||"";
 $("#authLoginBtn").hidden=on;$("#syncNowBtn").hidden=!on;$("#syncOff").hidden=!on;
 if($("#vjwBox"))renderVjw();if($("#flightBox"))renderFlightQr();if($("#esimBox"))renderEsim();if($("#aiKeyCard"))renderAiKeyUI()}
function setSync(ok,msg,syncing){const el=$("#syncState"),bn=$("#syncBanner"),chip=$("#syncChip"),ct=$("#syncChipText");
 if(!auth){el.className="sync";el.textContent=msg||"目前為「本機模式」：資料只存在這台裝置。登入授權帳號即可同步。";bn.style.display=msg?"block":"none";bn.textContent=msg||"";if(chip){chip.classList.remove("on");ct.textContent="本機"}return}
 const nowStr=new Date().toLocaleTimeString("zh-TW",{hour:"2-digit",minute:"2-digit",hour12:false});
 if(syncing){if(chip&&ct)ct.textContent="同步中…";return}
 const off=!navigator.onLine;
 el.className="sync"+(ok?" on":"");el.textContent=ok?`🔒 已登入雲端（${auth.email}），上次同步 ${nowStr}（每 8 秒自動同步）。`:(off?"📴 目前離線中：所有修改已暫存本機，連網後將自動補傳雲端。":msg);
 bn.style.display=ok?"none":"block";bn.textContent=ok?"":(off?"📴 離線暫存中，恢復網路後將自動同步":msg);
 if(chip){chip.classList.toggle("on",!!ok);ct.textContent=ok?"已同步":(off?"離線暫存":"待連線")}}
let timer=null;function startPoll(){clearInterval(timer);if(auth)timer=setInterval(()=>{if(!document.querySelector("dialog[open]"))pull()},8000)}
function commit(k,o){o.u=Date.now();st[k][o.id]=o;save();put(`${k}/${o.id}`,o)}
function remove(k,id){const o=st[k][id];if(o)commit(k,{id,deleted:true,day:o.day})}

/* ===== 圖片（IndexedDB＋雲端） ===== */
const idb=(()=>{let p=null;const open=()=>p||(p=new Promise((res,rej)=>{const r=indexedDB.open("okinawa_imgs",1);r.onupgradeneeded=()=>r.result.createObjectStore("img");r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}));
 const tx=(m,fn)=>open().then(db=>new Promise((res,rej)=>{const t=db.transaction("img",m);const q=fn(t.objectStore("img"));t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)}));
 return{get:k=>tx("readonly",s=>s.get(k)),set:(k,v)=>tx("readwrite",s=>s.put(v,k)),del:k=>tx("readwrite",s=>s.delete(k))}})();
async function getImg(im){if(im.url)return im.url;let d=null;try{d=await idb.get(im.id)}catch(e){}
 if(!d&&auth){try{const r=await fbFetch(`tripimg/${FB_CODE}/${im.id}`);if(r.ok){d=await r.json();if(d)idb.set(im.id,d).catch(()=>{})}}catch(e){}}return d}
async function putImg(id,data){try{await idb.set(id,data)}catch(e){}if(auth){try{await fbFetch(`tripimg/${FB_CODE}/${id}`,{method:"PUT",body:JSON.stringify(data)})}catch(e){}}}
function compress(f,q=0.72,max=1280){return new Promise((res,rej)=>{const fr=new FileReader();fr.onload=()=>{const im=new Image();im.onload=()=>{const k=Math.min(1,max/Math.max(im.width,im.height));const c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);res(c.toDataURL("image/jpeg",q))};im.onerror=()=>rej(0);im.src=fr.result};fr.onerror=()=>rej(0);fr.readAsDataURL(f)})}
const imgTag=im=>`<img data-img='${esc(JSON.stringify(im.url?{url:im.url}:{id:im.id}))}' alt="行程圖片" loading="lazy">`;
/* ===== 全螢幕可自由縮放／拖曳＋左右滑／方向鍵切換＋下載檢視器 ===== */
let ivScale=1,ivX=0,ivY=0,ivDrag=false,ivSX=0,ivSY=0,ivPinchDist=0,ivPinchStart=1,ivLastTap=0;
let ivList=[],ivIdx=0,ivSwipeX=0,ivSwipeY=0,ivSwiping=false;
function applyIv(){
 const im=$("#imgViewImg"),rs=$("#ivReset");
 ivScale=Math.min(5,Math.max(1,Math.round(ivScale*100)/100));
 if(ivScale<=1){ivX=0;ivY=0}
 else{const maxX=window.innerWidth*(ivScale-1)*0.65,maxY=window.innerHeight*(ivScale-1)*0.65;ivX=Math.max(-maxX,Math.min(maxX,ivX));ivY=Math.max(-maxY,Math.min(maxY,ivY))}
 if(im)im.style.transform=`translate3d(${ivX}px,${ivY}px,0) scale(${ivScale})`;
 if(rs)rs.textContent=Math.round(ivScale*100)+"%";
}
function updateIvNav(){
 const multi=ivList.length>1,pv=$("#ivPrev"),nx=$("#ivNext"),ct=$("#ivCount");
 if(pv){pv.hidden=!multi;pv.disabled=ivIdx<=0}
 if(nx){nx.hidden=!multi;nx.disabled=ivIdx>=ivList.length-1}
 if(ct){ct.hidden=!multi;ct.textContent=`${ivIdx+1} / ${ivList.length}`}
}
function ivStep(d){const n=ivIdx+d;if(n<0||n>=ivList.length)return;ivIdx=n;ivScale=1;ivX=0;ivY=0;$("#imgViewImg").src=ivList[ivIdx];applyIv();updateIvNav()}
function openImgView(src,qrMode,list,idx){
 ivList=(Array.isArray(list)&&list.length)?list:[src];
 ivIdx=typeof idx==="number"&&idx>=0&&idx<ivList.length?idx:Math.max(0,ivList.indexOf(src));
 ivScale=1;ivX=0;ivY=0;$("#imgView").classList.toggle("qr",!!qrMode);$("#imgViewImg").src=ivList[ivIdx]||src;
 applyIv();updateIvNav();$("#imgView").showModal();
}
function hydrate(el,qrMode=false){el.querySelectorAll("img[data-img]").forEach(async i=>{const s=await getImg(JSON.parse(i.dataset.img));if(s)i.src=s;else i.alt="圖片尚未同步";
 i.onerror=()=>{i.style.display="none"};i.onclick=()=>{
  if(!i.src)return;
  const grp=i.closest(".gallery,.vjw-grid,.thumbs");
  const sibs=grp?[...grp.querySelectorAll("img")].filter(x=>x.src&&x.style.display!=="none"):[i];
  openImgView(i.src,qrMode,sibs.map(x=>x.src),Math.max(0,sibs.indexOf(i)));
 }})}
$("#imgViewClose").addEventListener("click",()=>$("#imgView").close());
if($("#ivSave"))$("#ivSave").addEventListener("click",async()=>{
 const src=$("#imgViewImg").src;if(!src)return;
 const btn=$("#ivSave");btn.disabled=true;const orig=btn.textContent;btn.textContent="處理中…";
 try{
  const res=await fetch(src);const blob=await res.blob();
  const ext=(blob.type&&blob.type.includes("png"))?"png":"jpg";
  const fn=`okinawa2026_${Date.now().toString().slice(-6)}.${ext}`;
  const isTouch=window.matchMedia&&window.matchMedia("(pointer: coarse)").matches;
  const file=new File([blob],fn,{type:blob.type||"image/jpeg"});
  if(isTouch&&navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:"沖繩旅遊手冊圖片"})}
  else{const u=URL.createObjectURL(blob);const a=document.createElement("a");a.href=u;a.download=fn;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000)}
 }catch(err){if(err&&err.name!=="AbortError")window.open(src,"_blank","noopener")}
 finally{btn.disabled=false;btn.textContent=orig}
});
if($("#ivPrev"))$("#ivPrev").addEventListener("click",()=>ivStep(-1));
if($("#ivNext"))$("#ivNext").addEventListener("click",()=>ivStep(1));
if($("#ivIn"))$("#ivIn").addEventListener("click",()=>{ivScale=Math.min(5,ivScale+0.5);applyIv()});
if($("#ivOut"))$("#ivOut").addEventListener("click",()=>{ivScale=Math.max(1,ivScale-0.5);applyIv()});
if($("#ivReset"))$("#ivReset").addEventListener("click",()=>{ivScale=1;ivX=0;ivY=0;applyIv()});
window.addEventListener("keydown",e=>{if(!$("#imgView").open)return;if(e.key==="ArrowLeft"){e.preventDefault();ivStep(-1)}else if(e.key==="ArrowRight"){e.preventDefault();ivStep(1)}});
const ivStage=$("#ivStage");
if(ivStage){
 let ivMoved=false,ivDownX=0,ivDownY=0;
 ivStage.addEventListener("wheel",e=>{e.preventDefault();ivScale=Math.min(5,Math.max(1,ivScale+(e.deltaY<0?0.35:-0.35)));applyIv()},{passive:false});
 ivStage.addEventListener("dblclick",e=>{e.preventDefault();if(ivScale>1.1){ivScale=1;ivX=0;ivY=0}else ivScale=2.5;applyIv()});
 ivStage.addEventListener("mousedown",e=>{ivMoved=false;ivDownX=e.clientX;ivDownY=e.clientY;if(ivScale<=1)return;ivDrag=true;ivSX=e.clientX-ivX;ivSY=e.clientY-ivY;ivStage.classList.add("dragging")});
 window.addEventListener("mousemove",e=>{if(!ivDrag)return;if(Math.hypot(e.clientX-ivDownX,e.clientY-ivDownY)>6)ivMoved=true;ivX=e.clientX-ivSX;ivY=e.clientY-ivSY;applyIv()});
 window.addEventListener("mouseup",()=>{ivDrag=false;ivStage.classList.remove("dragging")});
 ivStage.addEventListener("click",e=>{if(ivMoved){ivMoved=false;return}const r=$("#imgViewImg").getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$("#imgView").close()});
 const tDist=ts=>Math.hypot(ts[0].clientX-ts[1].clientX,ts[0].clientY-ts[1].clientY);
 ivStage.addEventListener("touchstart",e=>{
  ivMoved=false;
  if(e.touches.length===2){ivDrag=false;ivSwiping=false;ivMoved=true;ivPinchDist=tDist(e.touches);ivPinchStart=ivScale}
  else if(e.touches.length===1){
   const now=Date.now();
   if(now-ivLastTap<280){e.preventDefault();ivMoved=true;if(ivScale>1.1){ivScale=1;ivX=0;ivY=0}else ivScale=2.5;applyIv();ivLastTap=0;return}
   ivLastTap=now;
   if(ivScale>1.05){ivDrag=true;ivSwiping=false;ivSX=e.touches[0].clientX-ivX;ivSY=e.touches[0].clientY-ivY}
   else{ivSwiping=true;ivSwipeX=e.touches[0].clientX;ivSwipeY=e.touches[0].clientY}
  }
 },{passive:false});
 ivStage.addEventListener("touchmove",e=>{
  if(e.touches.length===2&&ivPinchDist>0){e.preventDefault();ivMoved=true;ivScale=ivPinchStart*(tDist(e.touches)/ivPinchDist);applyIv()}
  else if(e.touches.length===1&&ivDrag&&ivScale>1.05){e.preventDefault();ivMoved=true;ivX=e.touches[0].clientX-ivSX;ivY=e.touches[0].clientY-ivSY;applyIv()}
 },{passive:false});
 ivStage.addEventListener("touchend",e=>{
  if(ivSwiping&&ivScale<=1.05&&e.changedTouches.length===1){const dx=e.changedTouches[0].clientX-ivSwipeX,dy=e.changedTouches[0].clientY-ivSwipeY;if(Math.abs(dx)>48&&Math.abs(dx)>Math.abs(dy)*1.2){ivMoved=true;ivStep(dx<0?1:-1)}}
  if(e.touches.length<2)ivPinchDist=0;if(e.touches.length===0){ivDrag=false;ivSwiping=false}
 });
}

/* ===== 連結預覽 ===== */
const safeUrl=u=>{try{const x=new URL(u);return /^https?:$/.test(x.protocol)?x.href:null}catch(e){return null}};
const host=u=>{try{return new URL(u).hostname.replace(/^www\./,"")}catch(e){return ""}};
const ytId=u=>{const m=/(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})/.exec(u);return m?m[1]:null};
const isMap=u=>/(google\.[^/]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps)/.test(u);
async function preview(url){const L={url,title:isMap(url)?"Google 地圖":"",desc:"",img:"",site:host(url)};
 const y=ytId(url);if(y)L.img=`https://img.youtube.com/vi/${y}/hqdefault.jpg`;
 try{const c=new AbortController();const t=setTimeout(()=>c.abort(),9000);
  const j=await (await fetch(`https://api.microlink.io/?url=${encodeURIComponent(url)}`,{signal:c.signal})).json();clearTimeout(t);
  if(j&&j.status==="success"&&j.data){const d=j.data;L.title=(d.title||L.title).slice(0,120);L.desc=(d.description||"").slice(0,200);L.img=L.img||(d.image&&d.image.url)||(d.logo&&d.logo.url)||"";if(d.publisher)L.site=String(d.publisher).slice(0,60)}else L.fail=1}catch(e){L.fail=1}
 return L}
function linkCard(L){const u=safeUrl(L.url);if(!u)return"";const ic=isMap(u)?"📍":/transit\.yahoo/.test(u)?"🚌":"🔗";
 const bg=L.img&&safeUrl(L.img)?`style="background-image:url('${esc(L.img)}')"`:"";
 return `<a class="lcard" href="${esc(u)}" target="_blank" rel="noopener noreferrer"><div class="lim" ${bg}>${bg?"":ic}</div><div class="lbody"><div class="lt">${esc(L.title||host(u))}</div>${L.desc?`<div class="ld">${esc(L.desc)}</div>`:""}<div class="ls"><img src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(host(u))}&sz=32" alt="" onerror="this.remove()">${esc(L.site||host(u))}</div></div></a>`}

/* ===== 淺色／深色模式切換（預設淺色） ===== */
function applyTheme(t){
 const dark=t==="dark";
 document.documentElement.dataset.theme=dark?"dark":"";
 try{localStorage.setItem(KEY+"_theme",dark?"dark":"light")}catch(e){}
 const btn=$("#themeToggle");if(btn){btn.textContent=dark?"☀️":"🌙";btn.title=dark?"切換成淺色模式":"切換成深色模式"}
 const meta=document.querySelector('meta[name="theme-color"]');if(meta)meta.content=dark?"#0b1520":"#0b6e99"}
applyTheme(localStorage.getItem(KEY+"_theme")==="dark"?"dark":"light");
if($("#themeToggle"))$("#themeToggle").addEventListener("click",()=>applyTheme(document.documentElement.dataset.theme==="dark"?"light":"dark"));

/* ===== 分頁 ===== */
const goPage=id=>{document.querySelectorAll("nav button").forEach(x=>x.classList.toggle("active",x.dataset.page===id));
 document.querySelectorAll("section.page").forEach(p=>p.classList.toggle("active",p.id===id));document.body.classList.toggle("on-p2",id==="p2");window.scrollTo({top:0})};
document.querySelectorAll("nav button").forEach(b=>b.addEventListener("click",()=>goPage(b.dataset.page)));
if($("#syncChip"))$("#syncChip").addEventListener("click",()=>goPage("p5"));

/* ===== 24 小時制時間輸入工具 ===== */
function normTime(v){
 const s=String(v||"").trim().replace(/[：.]/g,":");
 if(!s)return "";
 let h,m;
 if(s.includes(":")){const p=s.split(":");h=p[0].replace(/\D/g,"");m=(p[1]||"0").replace(/\D/g,"").slice(0,2)}
 else{const d=s.replace(/\D/g,"");if(d.length<=2){h=d;m="00"}else if(d.length===3){h=d[0];m=d.slice(1)}else{h=d.slice(0,2);m=d.slice(2,4)}}
 let hi=parseInt(h,10),mi=parseInt(m,10);
 if((!isFinite(hi)||hi>23)&&s.replace(/\D/g,"").length===3){const d=s.replace(/\D/g,"");hi=parseInt(d[0],10);mi=parseInt(d.slice(1),10)}
 if(!isFinite(hi)||!isFinite(mi)||hi<0||hi>23||mi<0||mi>59)return null;
 return String(hi).padStart(2,"0")+":"+String(mi).padStart(2,"0")}
document.querySelectorAll(".time-in").forEach(el=>{
 el.addEventListener("input",()=>{
  const v=el.value.replace(/[：.]/g,":");
  if(v.includes(":")){const [a,b=""]=v.split(":");el.value=a.replace(/\D/g,"").slice(0,2)+":"+b.replace(/\D/g,"").slice(0,2);return}
  const d=v.replace(/\D/g,"").slice(0,4);
  el.value=d.length>2?d.slice(0,2)+":"+d.slice(2):d});
 el.addEventListener("blur",()=>{const n=normTime(el.value);if(n)el.value=n})});

/* ===== 拖曳排序＋私人 VJW／eSIM（僅白名單登入可見） ===== */
function reorderByIdx(col,list,from,to,renderFn){
 if(from===to||from<0||to<0||from>=list.length||to>=list.length)return;
 const arr=[...list];const [m]=arr.splice(from,1);arr.splice(to,0,m);
 const base=Date.now();
 arr.forEach((it,idx)=>commit(col,{...it,created:base+idx*10}));
 renderFn();
}
function enableDragSort(container,sel,onMove){
 if(!container)return;
 const items=[...container.querySelectorAll(sel)];
 if(items.length<2)return;
 const clearCls=()=>items.forEach(x=>x.classList.remove("dragging","drag-over"));
 const hitIdx=(rects,cx,cy)=>{for(let k=0;k<rects.length;k++){const r=rects[k];if(cx>=r.left-10&&cx<=r.right+10&&cy>=r.top-10&&cy<=r.bottom+10)return k}return -1};
 items.forEach((el,i)=>{
  el.classList.add("sortable");
  el.addEventListener("dragstart",e=>e.preventDefault());
  el.addEventListener("contextmenu",e=>{if(e.target.closest("img"))e.preventDefault()});
  el.querySelectorAll("img").forEach(im=>{im.setAttribute("draggable","false");im.addEventListener("dragstart",e=>e.preventDefault())});
  let tActive=false,tHold=null,tSx=0,tSy=0,tOx=0,tOy=0,tOver=i,tGhost=null,tRects=[];
  const tClean=()=>{clearTimeout(tHold);tHold=null;if(tGhost){tGhost.remove();tGhost=null}clearCls();tActive=false};
  el.addEventListener("touchstart",e=>{
   if(e.touches.length!==1||e.target.closest("button"))return;
   const t=e.touches[0],r=el.getBoundingClientRect();
   tActive=false;tOver=i;tSx=t.clientX;tSy=t.clientY;tOx=t.clientX-r.left;tOy=t.clientY-r.top;
   clearTimeout(tHold);
   tHold=setTimeout(()=>{
    tActive=true;el.classList.add("dragging");
    if(navigator.vibrate)try{navigator.vibrate(18)}catch(v){}
    const cr=el.getBoundingClientRect();tRects=items.map(x=>x.getBoundingClientRect());
    tGhost=el.cloneNode(true);tGhost.classList.remove("dragging","drag-over");tGhost.classList.add("drag-ghost");
    tGhost.style.width=cr.width+"px";tGhost.style.height=cr.height+"px";tGhost.style.left=cr.left+"px";tGhost.style.top=cr.top+"px";
    (el.closest("dialog")||document.body).appendChild(tGhost);
   },280);
  },{passive:true});
  el.addEventListener("touchmove",e=>{
   if(e.touches.length!==1)return;
   const t=e.touches[0];
   if(!tActive){if(Math.hypot(t.clientX-tSx,t.clientY-tSy)>10){clearTimeout(tHold);tHold=null}return}
   e.preventDefault();
   if(tGhost){tGhost.style.left=(t.clientX-tOx)+"px";tGhost.style.top=(t.clientY-tOy)+"px"}
   const ti=hitIdx(tRects,t.clientX,t.clientY);
   items.forEach(x=>x.classList.remove("drag-over"));
   if(ti>=0&&ti!==i){items[ti].classList.add("drag-over");tOver=ti}else tOver=i;
  },{passive:false});
  const tEnd=()=>{
   clearTimeout(tHold);tHold=null;
   if(!tActive)return;const to=tOver;tClean();
   const stopClk=ce=>{ce.stopPropagation();ce.preventDefault()};
   window.addEventListener("click",stopClk,{capture:true,once:true});
   setTimeout(()=>window.removeEventListener("click",stopClk,{capture:true}),250);
   if(to>=0&&to!==i)onMove(i,to);
  };
  el.addEventListener("touchend",tEnd);el.addEventListener("touchcancel",tClean);
  el.addEventListener("mousedown",e=>{
   if(e.button!==0||e.target.closest("button"))return;
   e.preventDefault();
   const sx=e.clientX,sy=e.clientY,r=el.getBoundingClientRect(),ox=sx-r.left,oy=sy-r.top;
   let active=false,overIdx=i,ghost=null,rects=[];
   const onMv=ev=>{
    if(!active){
     if(Math.hypot(ev.clientX-sx,ev.clientY-sy)<6)return;
     active=true;el.classList.add("dragging");rects=items.map(x=>x.getBoundingClientRect());
     ghost=el.cloneNode(true);ghost.classList.remove("dragging","drag-over");ghost.classList.add("drag-ghost");
     ghost.style.width=r.width+"px";ghost.style.height=r.height+"px";ghost.style.left=r.left+"px";ghost.style.top=r.top+"px";
     (el.closest("dialog")||document.body).appendChild(ghost);
    }
    ev.preventDefault();
    if(ghost){ghost.style.left=(ev.clientX-ox)+"px";ghost.style.top=(ev.clientY-oy)+"px"}
    const ti=hitIdx(rects,ev.clientX,ev.clientY);
    items.forEach(x=>x.classList.remove("drag-over"));
    if(ti>=0&&ti!==i){items[ti].classList.add("drag-over");overIdx=ti}else overIdx=i;
   };
   const onUp=()=>{
    if(ghost){ghost.remove();ghost=null}clearCls();
    window.removeEventListener("mousemove",onMv);window.removeEventListener("mouseup",onUp);
    if(active){
     const stopClk=ce=>{ce.stopPropagation();ce.preventDefault()};
     window.addEventListener("click",stopClk,{capture:true,once:true});
     setTimeout(()=>window.removeEventListener("click",stopClk,{capture:true}),120);
     if(overIdx>=0&&overIdx!==i)onMove(i,overIdx);
    }
   };
   window.addEventListener("mousemove",onMv);window.addEventListener("mouseup",onUp);
  });
 });
}
function renderVjw(){
 const box=$("#vjwBox"),bar=$("#vjwBar");if(!box)return;
 if(!auth){bar.hidden=true;box.innerHTML=`<div class="vjw-lock"><span>🔒 VJW QR 碼含護照與入境個資，僅登入授權帳號後可檢視與上傳（不放公開網頁）。</span><button type="button" class="btn sm" id="vjwGoLogin">前往登入</button></div>`;
  $("#vjwGoLogin").addEventListener("click",()=>goPage("p5"));return}
 bar.hidden=false;
 const list=live("vjw").sort((a,b)=>(a.created||a.u||0)-(b.created||b.u||0));
 if(!list.length){box.innerHTML=`<div class="vjw-lock"><span>尚未上傳 VJW 截圖。點下方按鈕從手機相簿選取 2 張 QR 碼，就會加密同步至你們兩人的私人雲端，下飛機無網路也能離線放大掃描！</span></div>`;return}
 box.innerHTML=`<div class="vjw-grid">`+list.map(v=>`<div class="vjw-card"><div class="vjw-name">${esc(v.name||"VJW QR")}</div>${imgTag({id:v.imgId})}<div class="vjw-acts"><button type="button" class="btn ghost sm" data-ve="${v.id}">改名</button><button type="button" class="btn danger sm" data-vd="${v.id}">刪除</button></div></div>`).join("")+`</div>`+(list.length>1?`<div class="drag-hint">💡 手機長按約 0.3 秒即可拖曳排序（電腦直接拖曳）</div>`:"");
 hydrate(box,true);
 enableDragSort(box.querySelector(".vjw-grid"),".vjw-card",(f,t)=>reorderByIdx("vjw",list,f,t,renderVjw));
 box.querySelectorAll("[data-ve]").forEach(b=>b.addEventListener("click",()=>{const it=st.vjw[b.dataset.ve];const n=prompt("輸入顯示名稱（例如：WEI-CHEN、SHU-TING）",it.name||"");if(n&&n.trim()){commit("vjw",{...it,name:n.trim().slice(0,40)});renderVjw()}}));
 box.querySelectorAll("[data-vd]").forEach(b=>b.addEventListener("click",()=>{if(confirm("確定刪除此張 VJW QR 碼？")){const it=st.vjw[b.dataset.vd];if(it&&it.imgId){idb.del(it.imgId).catch(()=>{});if(auth)fbFetch(`tripimg/${FB_CODE}/${it.imgId}`,{method:"DELETE"}).catch(()=>{})}remove("vjw",b.dataset.vd);renderVjw()}}))}
if($("#vjwFile"))$("#vjwFile").addEventListener("change",async e=>{
 const fs=[...e.target.files].slice(0,4);e.target.value="";if(!fs.length||!auth)return;
 $("#vjwMsg").textContent="上傳與同步中…";let bad=0;
 const existing=live("vjw").length;
 for(let i=0;i<fs.length;i++){
  try{const data=await compress(fs[i],0.92,1400);const imgId="vjw_"+uid();await putImg(imgId,data);
   const defName=st.people[existing+i]||`旅伴 ${existing+i+1}`;
   commit("vjw",{id:uid(),name:defName,imgId,created:Date.now()+i})}
  catch(err){bad=1}}
 $("#vjwMsg").textContent=bad?"部分圖片讀不到（HEIC 請改用 JPG）":"已同步至私人雲端！點 QR 碼可全螢幕放大";
 renderVjw()});

/* ===== 私人 eSIM 啟用碼與 QR 截圖（僅白名單登入可見） ===== */
let editEsimId=null;
function renderEsim(){
 const box=$("#esimBox"),bar=$("#esimImgBar"),addBtn=$("#addEsim");if(!box)return;
 if(!auth){
  if(bar)bar.hidden=true;if(addBtn)addBtn.hidden=true;
  box.innerHTML=`<div class="vjw-lock"><span>🔒 eSIM 啟用碼與 QR 截圖含私人資訊，僅登入授權帳號後可檢視與編輯（不放公開網頁）。</span><button type="button" class="btn sm" id="esimGoLogin">前往登入</button></div>`;
  $("#esimGoLogin").addEventListener("click",()=>goPage("p5"));return;
 }
 if(bar)bar.hidden=false;if(addBtn)addBtn.hidden=false;
 const codes=live("esim").sort((a,b)=>(a.created||a.u||0)-(b.created||b.u||0));
 const imgs=live("esimimg").sort((a,b)=>(a.created||a.u||0)-(b.created||b.u||0));
 if(!codes.length&&!imgs.length){
  box.innerHTML=`<div class="vjw-lock"><span>尚未新增 eSIM 資料。點右上角「＋ 新增 eSIM」存入啟用碼（支援一鍵複製），或點下方按鈕上傳 eSIM QR 截圖！</span></div>`;return;
 }
 let html="";
 if(codes.length){
  html+=`<div class="esim-list">`+codes.map(c=>`<div class="esim-item"><div class="esim-top"><div class="esim-name">${esc(c.name)}</div><button type="button" class="stop-edit-btn" data-ee="${c.id}">✏️ 編輯</button></div><div class="esim-code-row"><div class="esim-code">${esc(c.code)}</div><button type="button" class="btn ghost sm" data-ec="${c.id}">📋 複製</button></div>${c.note?`<div class="esim-note">${esc(c.note)}</div>`:""}</div>`).join("")+`</div>`;
 }
 if(imgs.length){
  html+=`<div class="pass-subhead">📶 已上傳的 eSIM QR 截圖（點圖片可全螢幕再放大檢視）</div><div class="vjw-grid">`+imgs.map(v=>`<div class="vjw-card"><div class="vjw-name">${esc(v.name||"eSIM QR")}</div>${imgTag({id:v.imgId})}<div class="vjw-acts"><button type="button" class="btn ghost sm" data-ei-re="${v.id}">改名</button><button type="button" class="btn danger sm" data-ei-del="${v.id}">刪除</button></div></div>`).join("")+`</div>`+(imgs.length>1?`<div class="drag-hint">💡 手機長按約 0.3 秒即可拖曳排序（電腦直接拖曳）</div>`:"");
 }
 box.innerHTML=html;hydrate(box,true);
 enableDragSort(box.querySelector(".vjw-grid"),".vjw-card",(f,t)=>reorderByIdx("esimimg",imgs,f,t,renderEsim));
 box.querySelectorAll("[data-ee]").forEach(b=>b.addEventListener("click",()=>openEsim(st.esim[b.dataset.ee])));
 box.querySelectorAll("[data-ec]").forEach(b=>b.addEventListener("click",async()=>{
  const it=st.esim[b.dataset.ec];if(!it)return;
  try{await navigator.clipboard.writeText(it.code);b.textContent="已複製 ✓";setTimeout(()=>b.textContent="📋 複製",1500)}catch(err){prompt("長按複製代碼：",it.code)}
 }));
 box.querySelectorAll("[data-ei-re]").forEach(b=>b.addEventListener("click",()=>{const it=st.esimimg[b.dataset.eiRe];const n=prompt("輸入 eSIM 截圖名稱",it.name||"");if(n&&n.trim()){commit("esimimg",{...it,name:n.trim().slice(0,40)});renderEsim()}}));
 box.querySelectorAll("[data-ei-del]").forEach(b=>b.addEventListener("click",()=>{if(confirm("確定刪除此張 eSIM QR 截圖？")){const it=st.esimimg[b.dataset.eiDel];if(it&&it.imgId){idb.del(it.imgId).catch(()=>{});if(auth)fbFetch(`tripimg/${FB_CODE}/${it.imgId}`,{method:"DELETE"}).catch(()=>{})}remove("esimimg",b.dataset.eiDel);renderEsim()}}));
}
/* ===== 私人機票／登機證 QR 碼 & 訂位代號（僅白名單登入可見） ===== */
let editCodeCol="esim";
function renderFlightQr(){
 const box=$("#flightBox"),bar=$("#flightBar"),addBtn=$("#addFlightCode");if(!box)return;
 if(!auth){
  if(bar)bar.hidden=true;if(addBtn)addBtn.hidden=true;
  box.innerHTML=`<div class="vjw-lock"><span>🔒 機票訂位代號與報到／登機證 QR 碼含個資，僅登入授權帳號後可檢視與上傳（不放公開網頁）。</span><button type="button" class="btn sm" id="flightGoLogin">前往登入</button></div>`;
  $("#flightGoLogin").addEventListener("click",()=>goPage("p5"));return;
 }
 if(bar)bar.hidden=false;if(addBtn)addBtn.hidden=false;
 const codes=live("flightcodes").sort((a,b)=>(a.created||a.u||0)-(b.created||b.u||0));
 const imgs=live("flights").sort((a,b)=>(a.created||a.u||0)-(b.created||b.u||0));
 if(!codes.length&&!imgs.length){
  box.innerHTML=`<div class="vjw-lock"><span>尚未上傳機票 QR 碼。可點右上角存樂桃訂位代號（PNR），或點下方上傳報到／登機證 QR 截圖，到機場免網路也能純白底全螢幕掃描！</span></div>`;
  return;
 }
 let html="";
 if(codes.length){
  html+=`<div class="esim-list">`+codes.map(c=>`<div class="esim-item" style="border-left-color:var(--coral)">
   <div class="esim-top"><div class="esim-name">${esc(c.name)}</div><button type="button" class="stop-edit-btn" data-fce="${c.id}">✏️ 編輯</button></div>
   <div class="esim-code-row"><div class="esim-code">${esc(c.code)}</div><button type="button" class="btn ghost sm" data-fc="${c.id}">📋 複製</button></div>
   ${c.note?`<div class="esim-note">${esc(c.note)}</div>`:""}
  </div>`).join("")+`</div>`;
 }
 if(imgs.length){
  html+=`<div class="pass-subhead">✈️ 已上傳的機票／登機證 QR 碼（點圖片可純白底全螢幕掃描）</div><div class="vjw-grid">`+imgs.map(v=>`<div class="vjw-card"><div class="vjw-name">${esc(v.name||"機票 QR")}</div>${imgTag({id:v.imgId})}<div class="vjw-acts"><button type="button" class="btn ghost sm" data-fl-re="${v.id}">改名</button><button type="button" class="btn danger sm" data-fl-del="${v.id}">刪除</button></div></div>`).join("")+`</div>`+(imgs.length>1?`<div class="drag-hint">💡 手機長按約 0.3 秒即可拖曳排序（電腦直接拖曳）</div>`:"");
 }
 box.innerHTML=html;hydrate(box,true);
 enableDragSort(box.querySelector(".vjw-grid"),".vjw-card",(f,t)=>reorderByIdx("flights",imgs,f,t,renderFlightQr));
 box.querySelectorAll("[data-fce]").forEach(b=>b.addEventListener("click",()=>openEsim(st.flightcodes[b.dataset.fce],"flightcodes")));
 box.querySelectorAll("[data-fc]").forEach(b=>b.addEventListener("click",async()=>{const it=st.flightcodes[b.dataset.fc];if(!it)return;try{await navigator.clipboard.writeText(it.code);b.textContent="已複製 ✓";setTimeout(()=>b.textContent="📋 複製",1500)}catch(err){prompt("長按複製代碼：",it.code)}}));
 box.querySelectorAll("[data-fl-re]").forEach(b=>b.addEventListener("click",()=>{const it=st.flights[b.dataset.flRe];const n=prompt("輸入機票 QR 名稱（例如：去程 MM922、回程 MM925）",it.name||"");if(n&&n.trim()){commit("flights",{...it,name:n.trim().slice(0,40)});renderFlightQr()}}));
 box.querySelectorAll("[data-fl-del]").forEach(b=>b.addEventListener("click",()=>{if(confirm("確定刪除此張機票 QR 碼？")){const it=st.flights[b.dataset.flDel];if(it&&it.imgId){idb.del(it.imgId).catch(()=>{});if(auth)fbFetch(`tripimg/${FB_CODE}/${it.imgId}`,{method:"DELETE"}).catch(()=>{})}remove("flights",b.dataset.flDel);renderFlightQr()}}));
}
if($("#addFlightCode"))$("#addFlightCode").addEventListener("click",()=>openEsim(null,"flightcodes"));
if($("#flightFile"))$("#flightFile").addEventListener("change",async e=>{
 const fs=[...e.target.files].slice(0,6);e.target.value="";if(!fs.length||!auth)return;
 $("#flightMsg").textContent="上傳與同步中…";let bad=0;const existing=live("flights").length;
 for(let i=0;i<fs.length;i++){
  try{const data=await compress(fs[i],0.94,1600);const imgId="flt_"+uid();await putImg(imgId,data);
   commit("flights",{id:uid(),name:`機票 QR ${existing+i+1}`,imgId,created:Date.now()+i})}
  catch(err){bad=1}}
 $("#flightMsg").textContent=bad?"部分圖片讀不到（HEIC 請改用 JPG）":"已同步至私人雲端！點 QR 碼可純白底全螢幕掃描";
 renderFlightQr();
});

function openEsim(c,col="esim"){editCodeCol=col;editEsimId=c?c.id:null;const isFlt=col==="flightcodes";$("#esimDlgTitle").textContent=c?(isFlt?"編輯機票訂位代號":"編輯 eSIM 代碼"):(isFlt?"新增機票訂位代號":"新增 eSIM 代碼");$("#esName").placeholder=isFlt?"例：去程樂桃 MM922、回程 MM925":"例：旅伴 1 eSIM、旅伴 2 eSIM";$("#esCode").placeholder=isFlt?"例：6 碼訂位代號（PNR）":"輸入啟用碼或確認編號";$("#esNote").placeholder=isFlt?"例：座位號、托運行李公斤數":"例：4 日吃到飽、落地再開漫遊";$("#esimMsg").textContent="";$("#esimDel").hidden=!c;$("#esName").value=c?c.name:"";$("#esCode").value=c?c.code:"";$("#esNote").value=c?c.note||"":"";$("#esimDlg").showModal()}
if($("#addEsim"))$("#addEsim").addEventListener("click",()=>openEsim(null,"esim"));
if($("#esimCancel"))$("#esimCancel").addEventListener("click",()=>$("#esimDlg").close());
if($("#esimDel"))$("#esimDel").addEventListener("click",()=>{if(editEsimId&&confirm("確定刪除此筆代碼？")){remove(editCodeCol,editEsimId);$("#esimDlg").close();if(editCodeCol==="flightcodes")renderFlightQr();else renderEsim()}});
if($("#esimForm"))$("#esimForm").addEventListener("submit",e=>{e.preventDefault();const name=$("#esName").value.trim(),code=$("#esCode").value.trim();if(!name||!code){$("#esimMsg").textContent="請填寫名稱與代碼";return}const prev=editEsimId&&st[editCodeCol][editEsimId];commit(editCodeCol,{id:editEsimId||uid(),name,code,note:$("#esNote").value.trim(),created:(prev&&prev.created)||Date.now()});$("#esimDlg").close();if(editCodeCol==="flightcodes")renderFlightQr();else renderEsim()});
if($("#esimImgFile"))$("#esimImgFile").addEventListener("change",async e=>{
 const fs=[...e.target.files].slice(0,6);e.target.value="";if(!fs.length||!auth)return;
 $("#esimImgMsg").textContent="上傳與同步中…";let bad=0;const existing=live("esimimg").length;
 for(let i=0;i<fs.length;i++){try{const data=await compress(fs[i],0.92,1600);const imgId="esimimg_"+uid();await putImg(imgId,data);commit("esimimg",{id:uid(),name:`eSIM QR ${existing+i+1}`,imgId,created:Date.now()+i})}catch(err){bad=1}}
 $("#esimImgMsg").textContent=bad?"部分圖片讀不到（HEIC 請改用 JPG）":"已同步至私人雲端！點圖片可全螢幕放大";renderEsim();
});

/* ===== 住宿 ===== */
function renderHotel(){$("#ciView").textContent=st.info.ci?st.info.ci:"14:00 後";$("#coView").textContent=st.info.co?st.info.co:"11:00 前";$("#hnView").innerHTML=st.info.note?esc(st.info.note):'<span class="muted">點右上角「✏️ 編輯」可填寫私人訂單編號（僅白名單帳號可見）</span>'}
if($("#hotelBigCard"))$("#hotelBigCard").addEventListener("click",()=>openBigCard("🚕 請載我到這間飯店（出示給司機看）","リッチモンドホテル那覇久茂地","〒900-0015 沖縄県那覇市久茂地2-23-12","里士滿酒店那霸久茂地｜ゆいレール 美栄橋站 步行 2–3 分"));
$("#editHotel").addEventListener("click",()=>{$("#hCi").value=st.info.ci||"14:00";$("#hCo").value=st.info.co||"11:00";$("#hNote").value=st.info.note||"";$("#hotelDlg").showModal()});
$("#hotelCancel").addEventListener("click",()=>$("#hotelDlg").close());
$("#hotelForm").addEventListener("submit",e=>{e.preventDefault();const ci=normTime($("#hCi").value),co=normTime($("#hCo").value);if(ci===null||co===null){alert("時間請輸入 24 小時制（00:00–23:59）");return}st.info={ci:ci||"",co:co||"",note:$("#hNote").value.trim(),u:Date.now()};save();put("info",st.info);renderHotel();$("#hotelDlg").close()});

/* ===== 日本即時時間 & 沖繩天氣預報（Open-Meteo 免費免 Key，離線快取） ===== */
function jpNow(){
 try{
  const dm=new URLSearchParams(location.search).get("demoNow");
  const m=dm&&/^(\d{2})\/(\d{2})[T ](\d{1,2}):(\d{2})$/.exec(dm.trim());
  if(m)return{y:TRIP_YEAR,mmdd:`${m[1]}/${m[2]}`,ymd:`${TRIP_YEAR}-${m[1]}-${m[2]}`,mins:+m[3]*60+ +m[4],demo:true};
 }catch(e){}
 const d=new Date(Date.now()+9*3600000);
 const y=d.getUTCFullYear(),m=String(d.getUTCMonth()+1).padStart(2,"0"),dd=String(d.getUTCDate()).padStart(2,"0");
 return{y,mmdd:`${m}/${dd}`,ymd:`${y}-${m}-${dd}`,mins:d.getUTCHours()*60+d.getUTCMinutes()};
}
const WX_LOCS={
 D1:{name:"那霸",lat:26.21,lon:127.68},D2:{name:"名護／美麗海",lat:26.69,lon:127.88},
 D3:{name:"恩納／美國村",lat:26.32,lon:127.76},D4:{name:"那霸",lat:26.21,lon:127.68}
};
const wxIco=c=>c===0?"☀️":c<=3?"⛅":c<=48?"🌫️":c<=67?"🌧️":c<=77?"❄️":c<=82?"🌦️":"⛈️";
let wxCache={};try{wxCache=JSON.parse(localStorage.getItem(KEY+"_wx")||"{}")}catch(e){}
async function loadWeather(dayId,dateStr){
 const loc=WX_LOCS[dayId]||WX_LOCS.D1;
 const targetYmd=`${TRIP_YEAR}-${dateStr.replace("/","-")}`;
 const cached=wxCache[dayId];
 if(cached&&cached.sunset&&Date.now()-(cached.ts||0)<3*3600000)return cached;
 if(!navigator.onLine)return cached||null;
 try{
  const url=`https://api.open-meteo.com/v1/forecast?latitude=${loc.lat}&longitude=${loc.lon}&daily=weathercode,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,precipitation_probability_max,windspeed_10m_max,sunset&forecast_days=16&timezone=Asia%2FTokyo`;
  const j=await (await fetch(url)).json();
  if(j&&j.daily&&j.daily.time){
   let idx=j.daily.time.indexOf(targetYmd),isLive=false;
   if(idx<0){idx=0;isLive=true}
   const ss=(j.daily.sunset&&j.daily.sunset[idx]||"").split("T")[1]||"";
   const rec={loc:loc.name,code:j.daily.weathercode[idx],hi:Math.round(j.daily.temperature_2m_max[idx]),lo:Math.round(j.daily.temperature_2m_min[idx]),fhi:Math.round((j.daily.apparent_temperature_max&&j.daily.apparent_temperature_max[idx])??j.daily.temperature_2m_max[idx]),flo:Math.round((j.daily.apparent_temperature_min&&j.daily.apparent_temperature_min[idx])??j.daily.temperature_2m_min[idx]),rain:j.daily.precipitation_probability_max[idx]||0,wind:Math.round((j.daily.windspeed_10m_max&&j.daily.windspeed_10m_max[idx])||0),sunset:ss,isLive,ts:Date.now()};
   wxCache[dayId]=rec;try{localStorage.setItem(KEY+"_wx",JSON.stringify(wxCache))}catch(e){}
   return rec;
  }
 }catch(e){}
 return cached||null;
}
function fmtWxLine(dayId){
 const w=wxCache[dayId];if(!w)return"";
 return `🌤️ 氣象（${w.loc}・${w.isLive?"近期實測參考":"當日預報"}）：氣溫 ${w.lo}–${w.hi}°C、體感 ${w.flo??w.lo}–${w.fhi??w.hi}°C、最大風速 ${w.wind||0}km/h、降雨率 ${w.rain}%${w.sunset?`、日落 ${w.sunset}`:""}`;
}
const startOf=t=>{const m=/^(\d{1,2}):(\d{2})/.exec(t||"");return m?m[1]*60+ +m[2]:9999};
function endOf(t,startM){const m=/\D+(\d{1,2}):(\d{2})/.exec(t||"");return m?m[1]*60+ +m[2]:(startM<9999?startM+60:9999)}

/* ===== 每日行程 ===== */
let cur=0,editing=null,dLinks=[],dImgs=[],pend={},backupOpen={},liveTargetId=null,liveDayIdx=-1;
const fmtDiff=m=>m>=60?`${Math.floor(m/60)} 小時${m%60?` ${m%60} 分`:""}`:`${m} 分`;
function getLiveState(){
 const jn=jpNow();
 const di=jn.y===TRIP_YEAR?DAYS.findIndex(x=>x.date===jn.mmdd):-1;
 if(di<0)return{di:-1,nowId:null,nowRem:0,nextId:null,nextDiff:0,jn};
 const d=DAYS[di];
 const stops=live("itin").filter(x=>x.day===d.id&&!x.backup).sort((a,b)=>startOf(a.t)-startOf(b.t));
 let nowId=null,nowRem=0,nextId=null,nextDiff=0;
 for(const s of stops){
  const sm=startOf(s.t),em=endOf(s.t,sm);
  if(!nowId&&sm<=jn.mins&&jn.mins<em){nowId=s.id;nowRem=em-jn.mins}
  else if(!nextId&&sm>jn.mins){nextId=s.id;nextDiff=sm-jn.mins}
 }
 return{di,nowId,nowRem,nextId,nextDiff,jn};
}
function jumpToNow(smooth=true){
 const ls=getLiveState();if(ls.di<0)return;
 cur=ls.di;goPage("p2");renderDays();
 const tid=ls.nowId||ls.nextId;
 if(tid)setTimeout(()=>{const el=$(`[data-stop-id="${tid}"]`);if(el){el.scrollIntoView({behavior:smooth?"smooth":"auto",block:"center"});el.classList.add("hl-flash");setTimeout(()=>el.classList.remove("hl-flash"),1800)}},90);
}
if($("#jumpNowBtn"))$("#jumpNowBtn").addEventListener("click",()=>jumpToNow(true));
function renderDays(){const d=DAYS[cur];const info=st.dayinfo[d.id]&&!st.dayinfo[d.id].deleted?st.dayinfo[d.id]:d;
 const ls=getLiveState(),jn=ls.jn,isToday=(ls.di===cur);
 liveDayIdx=ls.di;liveTargetId=ls.nowId||ls.nextId;
 if($("#jumpNowBtn"))$("#jumpNowBtn").hidden=(ls.di<0||!liveTargetId);
 $("#dayTabs").innerHTML=DAYS.map((x,i)=>`<button type="button" class="${i===cur?"active":""}" data-i="${i}" role="tab"><b>${x.id}${ls.di===i?" 📍":""}</b><span>${x.date}（${x.wd}）</span></button>`).join("");
 $("#dayTabs").querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{cur=+b.dataset.i;renderDays()}));
 const allStops=live("itin").filter(x=>x.day===d.id).sort((a,b)=>startOf(a.t)-startOf(b.t));
 const stops=allStops.filter(x=>!x.backup),backups=allStops.filter(x=>x.backup);
 const nowId=isToday?ls.nowId:null,nowRem=isToday?ls.nowRem:0,nextId=isToday?ls.nextId:null,nextDiff=isToday?ls.nextDiff:0;
 $("#daySummary").innerHTML=`<div class="day-summary-head"><h2>${d.id} · ${TRIP_YEAR}/${d.date}（${d.wd}）${isToday?` <span class="live-badge now">${jn.demo?"模擬今天":"今天"}</span>`:""}</h2><div class="day-head-r"><span id="wxTop"></span><button type="button" class="btn ghost sm" id="aiCheckBtn">🤖 AI 健檢</button><button type="button" class="btn ghost sm" id="editDay">✏️ 主題／住宿</button></div></div><div class="day-theme">${esc(info.theme)}</div><div class="day-stay">🛏️ ${esc(info.stay)}</div><div class="wx-row" id="wxRow"></div>`;
 $("#editDay").addEventListener("click",()=>{const i=st.dayinfo[d.id]||d;$("#dTheme").value=i.theme||"";$("#dStay").value=i.stay||"";$("#dayDlg").showModal()});
 if($("#aiCheckBtn"))$("#aiCheckBtn").addEventListener("click",openAiDlg);
 loadWeather(d.id,d.date).then(wx=>{
  const wt=$("#wxTop"),wr=$("#wxRow");if(!wt||DAYS[cur].id!==d.id||!wx)return;
  wt.innerHTML=`<span class="wx-pill" title="${wx.isLive?"當地即時天氣參考":"當日天氣預報"}">${wxIco(wx.code)} ${wx.loc} ${wx.hi}°/${wx.lo}°${wx.flo!=null?`（體感${wx.flo}°）`:""}${wx.wind?` · 🌬️${wx.wind}km/h`:""} · ☔${wx.rain}%${wx.sunset?` · 🌅${wx.sunset}`:""}</span>`;
  if(wr)wr.innerHTML=(wx.rain>=50&&backups.length)?`<button type="button" class="wx-rain" id="wxRainBtn">☔ 降雨機率 ${wx.rain}%・點我看雨天備案 (${backups.length})</button>`:"";
  if($("#wxRainBtn"))$("#wxRainBtn").addEventListener("click",()=>{const bx=$("#backupBox");if(bx){bx.open=true;backupOpen[d.id]=true;bx.scrollIntoView({behavior:"smooth",block:"start"})}});
 });
 const tl=$("#timeline");
 const stayText=info.stay||"";
 const isHotelStay=stayText&&!/回台|—/.test(stayText);
 const stayMapUrl=isHotelStay?(/里士滿|久茂地/.test(stayText)?"https://www.google.com/maps/search/?api=1&query=%E6%B2%96%E7%B8%84%E7%9C%8C%E9%82%A3%E8%A6%87%E5%B8%82%E4%B9%85%E8%8C%82%E5%9C%B02-23-12":`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(stayText)}`):"";
 const stayCard=`<div class="stop stay"><div class="stay-row"><div class="title" style="margin:0">🛏️ 今晚住宿：${esc(stayText)}</div>${stayMapUrl?`<div class="stop-acts"><a href="${esc(stayMapUrl)}" target="_blank" rel="noopener noreferrer" class="stop-edit-btn" style="text-decoration:none">📍 地圖導航</a><button type="button" class="stop-edit-btn" id="stayBigBtn" title="放大出示給司機看">🗣️ 給司機看</button></div>`:""}</div></div>`;
 tl.innerHTML=(stops.length?stops.map(s=>{
  const isN=s.id===nowId,isNx=s.id===nextId;
  const liveTag=isN?`<span class="live-badge now">🟢 進行中${nowRem>0?` · 剩 ${fmtDiff(nowRem)}`:""}</span>`:(isNx?`<span class="live-badge next">⏳ 還有 ${fmtDiff(nextDiff)}</span>`:"");
  return `<div class="stop ${s.move?"move":""} ${isN?"is-now":""} ${isNx?"is-next":""}" data-stop-id="${s.id}"><div class="stop-top"><div class="stop-top-l"><span class="time">${esc(s.t)}</span>${s.dur?`<span class="dur">⏱ ${esc(s.dur)}</span>`:""}${liveTag}</div><div class="stop-acts"><button type="button" class="stop-edit-btn" data-sai="${s.id}" title="針對這一站問 AI 踩雷點">🤖</button><button type="button" class="stop-edit-btn" data-sbc="${s.id}" title="放大出示給司機或店員看">🗣️</button><button type="button" class="stop-edit-btn" data-se="${s.id}" aria-label="編輯此站">✏️ 編輯</button></div></div><div class="title">${esc(s.title)}</div><div class="badges"><span class="mode">${ICON(s.mode)} ${esc(s.mode)}</span></div>${s.detail?`<div class="detail">${esc(s.detail)}</div>`:""}${s.note?`<div class="note">${esc(s.note)}</div>`:""}${(s.imgs||[]).length?`<div class="gallery">${s.imgs.map(imgTag).join("")}</div>`:""}${(s.links||[]).map(linkCard).join("")}</div>`;
 }).join(""):`<div class="stop muted">這天還沒有主行程。</div>`)+stayCard;
 hydrate(tl);
 tl.querySelectorAll("[data-se]").forEach(b=>b.addEventListener("click",()=>openStop(st.itin[b.dataset.se])));
 tl.querySelectorAll("[data-sbc]").forEach(b=>b.addEventListener("click",()=>{const s=st.itin[b.dataset.sbc];if(s)openBigCard("🗣️ 出示給司機／店員",s.title,s.detail||"",s.note||"")}));
 tl.querySelectorAll("[data-sai]").forEach(b=>b.addEventListener("click",()=>openAiDlg(b.dataset.sai)));
 if($("#stayBigBtn"))$("#stayBigBtn").addEventListener("click",()=>{
  if(/里士滿|久茂地/.test(stayText))openBigCard("🚕 請載我到這間飯店（出示給司機看）","リッチモンドホテル那覇久茂地","〒900-0015 沖縄県那覇市久茂地2-23-12","里士滿酒店那霸久茂地｜ゆいレール 美栄橋站 步行 2–3 分");
  else openBigCard("🚕 請載我到這間飯店（出示給司機看）",stayText,"","");
 });
 const bw=$("#backupWrap");
 if(bw){
  if(!backups.length){bw.innerHTML=""}
  else{
   bw.innerHTML=`<details class="card backup-box" id="backupBox" ${backupOpen[d.id]?"open":""}><summary><span class="b-left">🌂 當日備案 <span class="b-cnt">${backups.length} 項</span></span><span class="b-chev">▼</span></summary><div class="backup-list">${backups.map(s=>`<div class="bstop" data-stop-id="${s.id}"><div class="stop-top"><div class="stop-top-l"><span class="time">${esc(s.t)}</span>${s.dur?`<span class="dur">⏱ ${esc(s.dur)}</span>`:""}</div><div class="b-acts"><button type="button" class="stop-edit-btn" data-bp="${s.id}" title="移到主時間軸">⬆️ 轉主行程</button><button type="button" class="stop-edit-btn" data-se="${s.id}" aria-label="編輯備案">✏️</button></div></div><div class="title">${esc(s.title)}</div><div class="badges"><span class="mode">☂️ 備案</span><span class="mode">${ICON(s.mode)} ${esc(s.mode)}</span></div>${s.detail?`<div class="detail">${esc(s.detail)}</div>`:""}${s.note?`<div class="note">${esc(s.note)}</div>`:""}${(s.imgs||[]).length?`<div class="gallery">${s.imgs.map(imgTag).join("")}</div>`:""}${(s.links||[]).map(linkCard).join("")}</div>`).join("")}</div></details>`;
   const box=$("#backupBox");
   box.addEventListener("toggle",()=>{backupOpen[d.id]=box.open});
   hydrate(bw);
   bw.querySelectorAll("[data-se]").forEach(b=>b.addEventListener("click",()=>openStop(st.itin[b.dataset.se])));
   bw.querySelectorAll("[data-bp]").forEach(b=>b.addEventListener("click",()=>{const it=st.itin[b.dataset.bp];if(it){commit("itin",{...it,backup:false});renderDays()}}))}}}
$("#sMode").addEventListener("change",()=>{$("#sModeCustomWrap").hidden=$("#sMode").value!=="__custom"});
function renderAttach(){
 $("#sLinks").innerHTML=dLinks.map((L,i)=>`<div class="lrow">${linkCard(L)}<button type="button" class="x" data-lx="${i}" aria-label="移除">✕</button><input data-lt="${i}" value="${esc(L.title)}" maxlength="120" placeholder="自訂標題"></div>`).join("");
 $("#sLinks").querySelectorAll("[data-lx]").forEach(b=>b.addEventListener("click",()=>{dLinks.splice(+b.dataset.lx,1);renderAttach()}));
 $("#sLinks").querySelectorAll("[data-lt]").forEach(i=>i.addEventListener("change",()=>{dLinks[+i.dataset.lt].title=i.value.trim();renderAttach()}));
 $("#sImgs").innerHTML=dImgs.map((im,i)=>`<div class="thumb">${pend[im.id]?`<img src="${pend[im.id]}" alt="新圖片">`:imgTag(im)}<button type="button" class="x" data-ix="${i}" aria-label="移除">✕</button></div>`).join("")+(dImgs.length>1?`<div class="drag-hint" style="flex-basis:100%">💡 手機長按約 0.3 秒即可拖曳排序（電腦直接拖曳）</div>`:"");
 hydrate($("#sImgs"));$("#sImgs").querySelectorAll("[data-ix]").forEach(b=>b.addEventListener("click",()=>{dImgs.splice(+b.dataset.ix,1);renderAttach()}));
 enableDragSort($("#sImgs"),".thumb",(f,t)=>{const [m]=dImgs.splice(f,1);dImgs.splice(t,0,m);renderAttach()});}
$("#sLinkAdd").addEventListener("click",async()=>{const u=safeUrl($("#sLinkUrl").value.trim());
 if(!u){$("#sLinkMsg").textContent="請貼上 http 或 https 開頭的網址";return}if(dLinks.length>=10){$("#sLinkMsg").textContent="每站最多 10 個連結";return}
 $("#sLinkMsg").textContent="產生預覽中…";$("#sLinkAdd").disabled=true;const L=await preview(u);$("#sLinkAdd").disabled=false;
 $("#sLinkMsg").textContent=L.fail?"抓不到預覽，已先加入，可在下方自訂標題。":"";delete L.fail;dLinks.push(L);$("#sLinkUrl").value="";renderAttach()});
$("#sLinkUrl").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();$("#sLinkAdd").click()}});
$("#sImgFile").addEventListener("change",async e=>{const fs=[...e.target.files].slice(0,10);e.target.value="";
 if(dImgs.length+fs.length>30){$("#sImgMsg").textContent="每站最多 30 張圖片";return}$("#sImgMsg").textContent="處理圖片中…";let bad=0;
 for(const f of fs){try{const d=await compress(f);const id="img_"+uid();pend[id]=d;dImgs.push({id})}catch(x){bad=1}}
 $("#sImgMsg").textContent=bad?"有圖片讀不到（HEIC 請改用 JPG）":"";renderAttach()});
$("#sImgUrlAdd").addEventListener("click",()=>{const u=safeUrl($("#sImgUrl").value.trim());if(!u){$("#sImgMsg").textContent="請貼上 http 或 https 開頭的圖片網址";return}dImgs.push({id:"url_"+uid(),url:u});$("#sImgUrl").value="";$("#sImgMsg").textContent="";renderAttach()});
function openStop(s){editing=s?s.id:null;$("#stopDlgTitle").textContent=s?"編輯行程":"新增一站";$("#stopMsg").textContent="";$("#stopDel").hidden=!s;
 if($("#sDay")){$("#sDay").innerHTML=DAYS.map(x=>`<option value="${x.id}">${x.id} · ${x.date}（${x.wd}）</option>`).join("");$("#sDay").value=(s&&s.day)||DAYS[cur].id}
 const m=/^(\d{1,2}:\d{2})\D*(\d{1,2}:\d{2})?/.exec(s?s.t:"");const p=x=>x?x.padStart(5,"0"):"";
 $("#sStart").value=m?p(m[1]):"";$("#sEnd").value=m&&m[2]?p(m[2]):"";
 $("#sTitle").value=s?s.title:"";$("#sDur").value=s?s.dur:"";$("#sDetail").value=s?s.detail:"";$("#sNote").value=s?s.note:"";$("#sMove").checked=s?!!s.move:false;$("#sBackup").checked=s?!!s.backup:false;
 const mode=s?s.mode:"步行";if([...$("#sMode").options].some(o=>o.value===mode)){$("#sMode").value=mode;$("#sModeCustomWrap").hidden=true}else{$("#sMode").value="__custom";$("#sModeCustom").value=mode;$("#sModeCustomWrap").hidden=false}
 dLinks=JSON.parse(JSON.stringify((s&&s.links)||[]));dImgs=JSON.parse(JSON.stringify((s&&s.imgs)||[]));pend={};
 ["#sLinkMsg","#sImgMsg"].forEach(x=>$(x).textContent="");$("#sLinkUrl").value="";$("#sImgUrl").value="";renderAttach();$("#stopDlg").showModal()}
$("#addStop").addEventListener("click",()=>openStop(null));
$("#stopCancel").addEventListener("click",()=>$("#stopDlg").close());
$("#stopDel").addEventListener("click",()=>{if(editing){const it=st.itin[editing];$("#stopDlg").close();removeWithUndo("itin",editing,(it&&it.title)||"此站行程",renderDays)}});
$("#stopForm").addEventListener("submit",async e=>{e.preventDefault();const a=normTime($("#sStart").value),b=normTime($("#sEnd").value),title=$("#sTitle").value.trim();
 if(!a){$("#stopMsg").textContent="開始時間請輸入 24 小時制（00:00–23:59，例如 08:30）";return}
 if(b===null){$("#stopMsg").textContent="結束時間請輸入 24 小時制（00:00–23:59，例如 14:30）";return}
 if(!title){$("#stopMsg").textContent="請填行程名稱";return}
 if(b&&b<a){$("#stopMsg").textContent="結束時間不能早於開始時間";return}
 if($("#sLinkUrl").value.trim()){$("#stopMsg").textContent="網址欄還有內容，請先按「加入」或清空";return}
 $("#sStart").value=a;if(b)$("#sEnd").value=b;
 let mode=$("#sMode").value;if(mode==="__custom")mode=$("#sModeCustom").value.trim()||"其他";const id=editing||uid();
 await Promise.all(Object.entries(pend).filter(([k])=>dImgs.some(i=>i.id===k)).map(([k,v])=>putImg(k,v)));
 const prev=st.itin[id];if(prev&&prev.imgs)prev.imgs.forEach(i=>{if(!i.url&&!dImgs.some(n=>n.id===i.id)){idb.del(i.id).catch(()=>{});if(auth)fbFetch(`tripimg/${FB_CODE}/${i.id}`,{method:"DELETE"}).catch(()=>{})}});
 const targetDay=($("#sDay")&&$("#sDay").value)||DAYS[cur].id;
 const movedDay=targetDay!==DAYS[cur].id;
 const isBak=$("#sBackup").checked;if(isBak)backupOpen[targetDay]=true;
 commit("itin",{id,day:targetDay,t:b?`${a}–${b}`:`${a}–`,title,mode,dur:$("#sDur").value.trim(),detail:$("#sDetail").value.trim(),note:$("#sNote").value.trim(),move:$("#sMove").checked,backup:isBak,links:dLinks,imgs:dImgs});
 $("#stopDlg").close();
 if(movedDay){const ni=DAYS.findIndex(x=>x.id===targetDay);if(ni>=0)cur=ni;showToast(`已將「${title}」移至 ${targetDay}`)}
 renderDays()});
$("#dayCancel").addEventListener("click",()=>$("#dayDlg").close());
$("#dayForm").addEventListener("submit",e=>{e.preventDefault();commit("dayinfo",{id:DAYS[cur].id,theme:$("#dTheme").value.trim(),stay:$("#dStay").value.trim()||"—"});$("#dayDlg").close();renderDays()});

/* ===== 旅伴 ===== */
function renderPeople(){
 $("#n1").value=st.people[0]||"";$("#n2").value=st.people[1]||"";
 const sel=$("#ePayer"),v=sel.value;
 sel.innerHTML=st.people.map(p=>`<option value="${esc(p)}">${esc(p)}</option>`).join("")+'<option value="共同">共同</option><option value="__custom">自行輸入…</option>';
 if(v&&[...sel.options].some(o=>o.value===v))sel.value=v;
 $("#ePayerCustomWrap").hidden=sel.value!=="__custom"}
function updatePeople(a,b){
 const old=[st.people[0],st.people[1]],next=[a.trim()||"旅伴 1",b.trim()||"旅伴 2"];
 if(next[0]===next[1]){alert("兩位旅伴名稱不能完全相同");return false}
 st.people=next;
 live("exp").forEach(x=>{
  if(old[0]!==next[0]&&x.payer===old[0])commit("exp",{...x,payer:next[0]});
  else if(old[1]!==next[1]&&x.payer===old[1])commit("exp",{...x,payer:next[1]});
 });
 save();put("people",st.people);renderAll();return true}
$("#peopleForm").addEventListener("submit",e=>{e.preventDefault();updatePeople($("#n1").value,$("#n2").value)});
if($("#editPeopleBtn"))$("#editPeopleBtn").addEventListener("click",()=>{$("#pn1").value=st.people[0]||"";$("#pn2").value=st.people[1]||"";$("#peopleDlg").showModal()});
if($("#peopleCancel"))$("#peopleCancel").addEventListener("click",()=>$("#peopleDlg").close());
if($("#peopleDlgForm"))$("#peopleDlgForm").addEventListener("submit",e=>{e.preventDefault();if(updatePeople($("#pn1").value,$("#pn2").value))$("#peopleDlg").close()});

/* ===== 記帳 ===== */
function setCur(c){$("#eCur").value=c;document.querySelectorAll("#curSeg button").forEach(b=>b.classList.toggle("active",b.dataset.cur===c));updateAmtHint()}
function updateAmtHint(){
 const el=$("#amtHint");if(!el)return;
 const v=parseFloat($("#eAmt").value),c=$("#eCur").value,r=parseFloat(st.rate);
 if(!isFinite(v)||v<=0){el.textContent="";return}
 if(c==="TWD"){el.textContent=`台幣 NT$${Math.round(v).toLocaleString()} 直接入帳`;return}
 el.textContent=isFinite(r)&&r>0?`約折台幣 NT$${Math.round(v*r).toLocaleString()}（1 JPY = ${r}）`:"填下方匯率可即時換算台幣";
}
document.querySelectorAll("#curSeg button").forEach(b=>b.addEventListener("click",()=>setCur(b.dataset.cur)));
$("#eAmt").addEventListener("input",updateAmtHint);
$("#eCat").addEventListener("change",()=>{$("#eCatCustomWrap").hidden=$("#eCat").value!=="__custom"});
$("#ePayer").addEventListener("change",()=>{$("#ePayerCustomWrap").hidden=$("#ePayer").value!=="__custom"});
let editExp=null;
$("#expForm").addEventListener("submit",e=>{e.preventDefault();const amt=parseFloat($("#eAmt").value),item=$("#eItem").value.trim();let cat=$("#eCat").value;if(cat==="__custom")cat=$("#eCatCustom").value.trim();
 let payer=$("#ePayer").value;if(payer==="__custom")payer=$("#ePayerCustom").value.trim();
 if(!item){$("#expMsg").textContent="請輸入項目";return}if(!isFinite(amt)||amt<0||amt>1e9){$("#expMsg").textContent="請輸入 0 以上的有效金額";return}if(!cat){$("#expMsg").textContent="請輸入自訂分類";return}if(!payer){$("#expMsg").textContent="請輸入自訂付款人";return}
 commit("exp",{id:editExp||uid(),date:$("#eDate").value,item,cat,amt,cur:$("#eCur").value,payer});
 editExp=null;$("#eSubmit").textContent="新增";$("#expMsg").textContent="";$("#eItem").value="";$("#eAmt").value="";if($("#ePayer").value==="__custom")$("#ePayerCustom").value="";updateAmtHint();renderExp()});
$("#rate").addEventListener("input",()=>{st.rate=$("#rate").value;save();put("rate",st.rate);updateAmtHint();renderExp()});
if($("#rateFetchBtn"))$("#rateFetchBtn").addEventListener("click",async()=>{
 if(!navigator.onLine){showToast("📴 目前離線，沿用目前匯率");return}
 const b=$("#rateFetchBtn");b.disabled=true;b.textContent="更新中…";
 try{
  const r=await fetch("https://open.er-api.com/v6/latest/JPY");
  const j=await r.json();
  const twd=j&&j.rates&&j.rates.TWD;
  if(!twd)throw new Error("no rate");
  const v=Number(twd).toFixed(4);
  st.rate=v;$("#rate").value=v;save();put("rate",v);updateAmtHint();renderExp();
  showToast(`💱 已更新今日匯率：1 JPY = ${v} TWD`);
 }catch(e){showToast("⚠️ 匯率取得失敗，請稍後再試或手動輸入")}
 finally{b.disabled=false;b.textContent="🔄 即時匯率"}
});
const fmt=(n,c)=>(c==="JPY"?"¥":"NT$")+Math.round(n).toLocaleString();
let expCatFilter="ALL",calcTaxFree=false,settledMap={};
try{settledMap=JSON.parse(localStorage.getItem(KEY+"_settled")||"{}")}catch(e){}
function updateCalc(){
 const out=$("#calcOut");if(!out)return;
 const v=parseFloat($("#calcJpy").value);
 const r=parseFloat(st.rate)||0.215;
 if(!isFinite(v)||v<=0){out.textContent=`輸入日幣即時換算台幣（目前匯率 ${r}）`;return}
 const jpy=calcTaxFree?Math.round(v/1.1):Math.round(v);
 const twd=Math.round(jpy*r);
 out.textContent=`${calcTaxFree?`免稅 ¥${jpy.toLocaleString()} ≈ `:`¥${jpy.toLocaleString()} ≈ `}NT$${twd.toLocaleString()}`;
}
if($("#calcJpy"))$("#calcJpy").addEventListener("input",updateCalc);
document.querySelectorAll("#calcTaxSeg button").forEach(b=>b.addEventListener("click",()=>{
 calcTaxFree=b.dataset.tax==="1";
 document.querySelectorAll("#calcTaxSeg button").forEach(x=>x.classList.toggle("active",x===b));
 updateCalc();
}));
if($("#calcApply"))$("#calcApply").addEventListener("click",()=>{
 const v=parseFloat($("#calcJpy").value);if(!isFinite(v)||v<=0){showToast("請先輸入日幣金額");return}
 const jpy=calcTaxFree?Math.round(v/1.1):Math.round(v);
 setCur("JPY");$("#eAmt").value=jpy;updateAmtHint();
 $("#eItem").focus();$("#expForm").scrollIntoView({behavior:"smooth",block:"center"});
 showToast(`已帶入 ¥${jpy.toLocaleString()} 到記帳欄位`);
});
if($("#expCsvBtn"))$("#expCsvBtn").addEventListener("click",()=>{
 const list=live("exp").sort((a,b)=>a.date>b.date?1:a.date<b.date?-1:a.u-b.u);
 const rate=parseFloat(st.rate);const ok=isFinite(rate)&&rate>0;
 const q=s=>`"${String(s==null?"":s).replace(/"/g,'""')}"`;
 const rows=[["日期","項目","分類","幣別","原幣金額","折合台幣","付款人"].map(q).join(",")];
 list.forEach(x=>{const twd=x.cur==="TWD"?Math.round(x.amt):(ok?Math.round(x.amt*rate):"");rows.push([x.date,x.item,x.cat,x.cur,x.amt,twd,x.payer].map(q).join(","))});
 const a=document.createElement("a");a.href=URL.createObjectURL(new Blob(["\uFEFF"+rows.join("\r\n")],{type:"text/csv;charset=utf-8"}));
 a.download="okinawa2026_expenses.csv";document.body.appendChild(a);a.click();a.remove();
 showToast("已匯出 CSV（Excel 可直接開啟）");
});
function renderExp(){const list=live("exp").sort((a,b)=>a.date>b.date?1:a.date<b.date?-1:a.u-b.u);const rate=parseFloat(st.rate),ok=isFinite(rate)&&rate>0;
 if(document.activeElement!==$("#rate"))$("#rate").value=st.rate||"";
 updateCalc();
 const tot={JPY:0,TWD:0};list.forEach(x=>tot[x.cur]+=x.amt);
 $("#sumBox").innerHTML=`<div class="box">日圓合計<b>${fmt(tot.JPY,"JPY")}</b></div><div class="box">台幣合計<b>${fmt(tot.TWD,"TWD")}</b></div><div class="box hi">總計（折台幣）<b>${ok?fmt(tot.TWD+tot.JPY*rate,"TWD"):"請填匯率"}</b></div><div class="box">筆數<b>${list.length} 筆</b></div>`;
 const cats={};list.forEach(x=>{cats[x.cat]=cats[x.cat]||{JPY:0,TWD:0};cats[x.cat][x.cur]+=x.amt});
 $("#catTable").innerHTML="<tr><th>分類</th><th class='num'>JPY</th><th class='num'>TWD</th></tr>"+(Object.keys(cats).length?Object.entries(cats).map(([k,v])=>`<tr><td>${esc(k)}</td><td class="num">${fmt(v.JPY,"JPY")}</td><td class="num">${fmt(v.TWD,"TWD")}</td></tr>`).join(""):"<tr><td colspan='3' class='muted'>尚無資料</td></tr>");
 const ppl=st.people,paid={};ppl.forEach(p=>paid[p]=0);let shared=0,others={};
 const sb=$("#settleBox");
 if(tot.JPY>0&&!ok){
  $("#payerTable").innerHTML="<tr><td class='muted'>有日圓花費，請先填匯率。</td></tr>";
  if(sb)sb.innerHTML=`<div class="muted">請先填入上方匯率，即可自動算出結算轉帳金額。</div>`;
 }else{
  list.forEach(x=>{const v=x.cur==="TWD"?x.amt:x.amt*rate;if(paid[x.payer]!=null)paid[x.payer]+=v;else if(x.payer==="共同")shared+=v;else others[x.payer]=(others[x.payer]||0)+v});
  const each=Object.values(paid).reduce((a,b)=>a+b,0)/ppl.length;
  const otherRows=Object.entries(others).map(([k,v])=>`<tr><td colspan="4" class="muted">自訂付款人「${esc(k)}」已付 ${fmt(v,"TWD")}（不列入兩人平分）</td></tr>`).join("");
  $("#payerTable").innerHTML="<tr><th>付款人</th><th class='num'>已付</th><th class='num'>應付</th><th class='num'>差額</th></tr>"+ppl.map(p=>{const d=paid[p]-each;return `<tr><td>${esc(p)}</td><td class="num">${fmt(paid[p],"TWD")}</td><td class="num">${fmt(each,"TWD")}</td><td class="num">${d>=0?"應收":"應付"} ${fmt(Math.abs(d),"TWD")}</td></tr>`}).join("")+(shared?`<tr><td colspan="4" class="muted">「共同」付款 ${fmt(shared,"TWD")} 不列入分攤</td></tr>`:"")+otherRows;
  if(sb){
   const debtors=[],creditors=[];
   ppl.forEach(p=>{const diff=Math.round(paid[p]-each);if(diff<-5)debtors.push({p,amt:-diff});else if(diff>5)creditors.push({p,amt:diff})});
   debtors.sort((a,b)=>b.amt-a.amt);creditors.sort((a,b)=>b.amt-a.amt);
   const xfers=[];let i=0,j=0;
   while(i<debtors.length&&j<creditors.length){
    const m=Math.min(debtors[i].amt,creditors[j].amt);
    if(m>=5)xfers.push({from:debtors[i].p,to:creditors[j].p,amt:m});
    debtors[i].amt-=m;creditors[j].amt-=m;
    if(debtors[i].amt<5)i++;if(creditors[j].amt<5)j++;
   }
   if(!xfers.length)sb.innerHTML=`<div class="muted">🎉 目前個人代墊帳目已結清，無須轉帳！</div>`;
   else{
    sb.innerHTML=xfers.map(xf=>{
     const k=`${xf.from}->${xf.to}:${xf.amt}`,done=!!settledMap[k];
     const jpyHint=ok?`（約 ¥${Math.round(xf.amt/rate).toLocaleString()}）`:"";
     return `<div class="settle-item ${done?"done":""}"><span>💸 ${esc(xf.from)} ➜ ${esc(xf.to)}：<b>${fmt(xf.amt,"TWD")}</b>${jpyHint}</span><button type="button" class="btn ghost sm" data-sk="${esc(k)}">${done?"↩ 取消結清":"✓ 標記已結清"}</button></div>`;
    }).join("");
    sb.querySelectorAll("[data-sk]").forEach(b=>b.addEventListener("click",()=>{
     const k=b.dataset.sk;settledMap[k]=!settledMap[k];
     try{localStorage.setItem(KEY+"_settled",JSON.stringify(settledMap))}catch(e){}
     renderExp();
    }));
   }
  }
 }
 const catKeys=Object.keys(cats);
 if(expCatFilter!=="ALL"&&!catKeys.includes(expCatFilter))expCatFilter="ALL";
 if($("#expFilter")){
  $("#expFilter").innerHTML=catKeys.length?[`<button type="button" class="chip-btn ${expCatFilter==="ALL"?"active":""}" data-cf="ALL">全部 (${list.length})</button>`,...catKeys.map(c=>`<button type="button" class="chip-btn ${expCatFilter===c?"active":""}" data-cf="${esc(c)}">${esc(c)}</button>`)].join(""):"";
  $("#expFilter").querySelectorAll("[data-cf]").forEach(b=>b.addEventListener("click",()=>{expCatFilter=b.dataset.cf;renderExp()}));
 }
 const shown=expCatFilter==="ALL"?list:list.filter(x=>x.cat===expCatFilter);
 $("#expTable").innerHTML="<tr><th>日期</th><th>項目</th><th>分類</th><th class='num'>金額</th><th>付款</th><th></th></tr>"+(shown.length?shown.map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.item)}</td><td>${esc(x.cat)}</td><td class="num">${fmt(x.amt,x.cur)}</td><td>${esc(x.payer)}</td><td style="white-space:nowrap"><button type="button" class="btn ghost sm" data-ed="${x.id}">編輯</button> <button type="button" class="btn danger sm" data-del="${x.id}">刪除</button></td></tr>`).join(""):"<tr><td colspan='6' class='muted'>尚無花費</td></tr>");
 $("#expTable").querySelectorAll("[data-del]").forEach(b=>b.addEventListener("click",()=>{const x=st.exp[b.dataset.del];removeWithUndo("exp",b.dataset.del,(x&&x.item)||"花費",renderExp)}));
 $("#expTable").querySelectorAll("[data-ed]").forEach(b=>b.addEventListener("click",()=>{const x=st.exp[b.dataset.ed];editExp=x.id;$("#eDate").value=x.date;$("#eItem").value=x.item;
  const has=[...$("#eCat").options].some(o=>o.value===x.cat);$("#eCat").value=has?x.cat:"__custom";$("#eCatCustomWrap").hidden=has;if(!has)$("#eCatCustom").value=x.cat;
  const hasP=[...$("#ePayer").options].some(o=>o.value===x.payer&&o.value!=="__custom");$("#ePayer").value=hasP?x.payer:"__custom";$("#ePayerCustomWrap").hidden=hasP;if(!hasP)$("#ePayerCustom").value=x.payer;
  $("#eAmt").value=x.amt;setCur(x.cur);$("#eSubmit").textContent="儲存修改";$("#expForm").scrollIntoView({behavior:"smooth"})}))}

/* ===== 行李 ===== */
$("#packForm").addEventListener("submit",e=>{e.preventDefault();const n=$("#pName").value.trim();if(!n)return;commit("pack",{id:uid(),name:n,cat:$("#pCat").value,done:false});$("#pName").value="";renderPack()});
function renderPack(){const items=live("pack"),done=items.filter(i=>i.done).length;$("#packBar").style.width=items.length?done/items.length*100+"%":"0";$("#packStat").textContent=`已完成 ${done} / ${items.length} 項`;
 const cats={};items.forEach(i=>(cats[i.cat]=cats[i.cat]||[]).push(i));
 $("#packList").innerHTML=Object.keys(cats).length?Object.entries(cats).map(([c,a])=>`<h3>${esc(c)}</h3>`+a.sort((x,y)=>x.name.localeCompare(y.name)).map(i=>`<div class="item ${i.done?"done":""}"><input type="checkbox" id="ck_${i.id}" data-ck="${i.id}" ${i.done?"checked":""}><label class="name" for="ck_${i.id}">${esc(i.name)}</label><button type="button" class="btn ghost sm" data-pe="${i.id}">編輯</button><button type="button" class="btn danger sm" data-pd="${i.id}">刪除</button></div>`).join("")).join(""):"<p class='muted'>清單是空的。</p>";
 $("#packList").querySelectorAll("[data-ck]").forEach(c=>c.addEventListener("change",()=>{commit("pack",{...st.pack[c.dataset.ck],done:c.checked});renderPack()}));
 $("#packList").querySelectorAll("[data-pe]").forEach(b=>b.addEventListener("click",()=>{const it=st.pack[b.dataset.pe];const n=prompt("修改物品名稱",it.name);if(n&&n.trim()){commit("pack",{...it,name:n.trim().slice(0,60)});renderPack()}}));
 $("#packList").querySelectorAll("[data-pd]").forEach(b=>b.addEventListener("click",()=>{const it=st.pack[b.dataset.pd];removeWithUndo("pack",b.dataset.pd,(it&&it.name)||"行李項目",renderPack)}))}

/* ===== 伴手禮／藥妝採買清單（可附圖＋一鍵轉記帳） ===== */
let shopPendImg=null,editShopId=null;
document.querySelectorAll("#p4Seg button").forEach(b=>b.addEventListener("click",()=>{
 const sub=b.dataset.sub;
 document.querySelectorAll("#p4Seg button").forEach(x=>x.classList.toggle("active",x===b));
 if($("#packPane"))$("#packPane").hidden=sub!=="pack";
 if($("#shopPane"))$("#shopPane").hidden=sub!=="shop";
}));
if($("#shImgFile"))$("#shImgFile").addEventListener("change",async e=>{
 const f=e.target.files[0];e.target.value="";if(!f)return;
 $("#shImgHint").textContent="壓縮圖片中…";
 try{shopPendImg=await compress(f,0.78,1000);$("#shImgHint").textContent="✅ 已選好參考照片（儲存後同步）"}
 catch(err){shopPendImg=null;$("#shImgHint").textContent="圖片讀取失敗（HEIC 請轉 JPG）"}
});
if($("#shopForm"))$("#shopForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const name=$("#shName").value.trim();if(!name)return;
 const prev=editShopId&&st.shop[editShopId];
 let imgId=(prev&&prev.imgId)||"";
 if(shopPendImg){imgId="shop_"+uid();await putImg(imgId,shopPendImg);shopPendImg=null}
 const amtVal=parseFloat($("#shAmt").value);
 commit("shop",{id:editShopId||uid(),name,forWho:$("#shFor").value.trim(),cur:$("#shCur").value,amt:isFinite(amtVal)&&amtVal>0?amtVal:0,note:$("#shNote").value.trim(),imgId,done:prev?!!prev.done:false});
 editShopId=null;$("#shSubmit").textContent="＋ 加入採買清單";
 $("#shName").value="";$("#shFor").value="";$("#shAmt").value="";$("#shNote").value="";$("#shImgHint").textContent="";
 renderShop();showToast(`已加入「${name}」到採買清單`);
});
function renderShop(){
 const listEl=$("#shopList");if(!listEl)return;
 const items=live("shop").sort((a,b)=>(a.done===b.done?(b.u||0)-(a.u||0):(a.done?1:-1)));
 const done=items.filter(i=>i.done).length;
 if($("#shopBar"))$("#shopBar").style.width=items.length?done/items.length*100+"%":"0";
 if($("#shopStat"))$("#shopStat").textContent=`已買 ${done} / ${items.length} 項`;
 if(!items.length){listEl.innerHTML=`<p class="muted" style="margin:0">採買清單目前是空的。可先記錄親友託買或必買伴手禮，附參考照更不怕買錯！</p>`;return}
 listEl.innerHTML=items.map(i=>`<div class="shop-item ${i.done?"done":""}">
  <input type="checkbox" data-sck="${i.id}" ${i.done?"checked":""} aria-label="標記已買">
  ${i.imgId?`<img class="shop-thumb" data-img='${esc(JSON.stringify({id:i.imgId}))}' alt="${esc(i.name)}" loading="lazy">`:""}
  <div class="shop-body">
    <div class="shop-title">${esc(i.name)}</div>
    <div class="shop-meta">
      ${i.forWho?`<span class="tag">${esc(i.forWho)}</span>`:""}
      ${i.amt>0?`<span class="tag ok">預估 ${fmt(i.amt,i.cur||"JPY")}</span>`:""}
    </div>
    ${i.note?`<div class="shop-note">${esc(i.note)}</div>`:""}
    <div class="shop-acts">
      <button type="button" class="btn sm" data-s2e="${i.id}">💸 轉記帳</button>
      <button type="button" class="btn ghost sm" data-sed="${i.id}">編輯</button>
      <button type="button" class="btn danger sm" data-sdel="${i.id}">刪除</button>
    </div>
  </div>
 </div>`).join("");
 hydrate(listEl);
 listEl.querySelectorAll("[data-sck]").forEach(c=>c.addEventListener("change",()=>{commit("shop",{...st.shop[c.dataset.sck],done:c.checked});renderShop()}));
 listEl.querySelectorAll("[data-s2e]").forEach(b=>b.addEventListener("click",()=>{
  const it=st.shop[b.dataset.s2e];if(!it)return;
  commit("shop",{...it,done:true});renderShop();
  goPage("p3");
  $("#eItem").value=it.forWho?`${it.name}（${it.forWho}）`:it.name;
  if([...$("#eCat").options].some(o=>o.value==="伴手禮"))$("#eCat").value="伴手禮";
  setCur(it.cur||"JPY");
  $("#eAmt").value=it.amt>0?it.amt:"";updateAmtHint();
  setTimeout(()=>{$("#eAmt").focus();$("#expForm").scrollIntoView({behavior:"smooth",block:"center"})},80);
  showToast("已帶入記帳（並自動打勾已買），確認金額後按新增即可！");
 }));
 listEl.querySelectorAll("[data-sed]").forEach(b=>b.addEventListener("click",()=>{
  const it=st.shop[b.dataset.sed];if(!it)return;
  editShopId=it.id;shopPendImg=null;
  $("#shName").value=it.name;$("#shFor").value=it.forWho||"";$("#shCur").value=it.cur||"JPY";
  $("#shAmt").value=it.amt>0?it.amt:"";$("#shNote").value=it.note||"";
  $("#shImgHint").textContent=it.imgId?"已有參考圖（重選可覆蓋）":"";
  $("#shSubmit").textContent="儲存修改";$("#shopForm").scrollIntoView({behavior:"smooth",block:"center"});
 }));
 listEl.querySelectorAll("[data-sdel]").forEach(b=>b.addEventListener("click",()=>{
  const it=st.shop[b.dataset.sdel];removeWithUndo("shop",b.dataset.sdel,(it&&it.name)||"採買項目",renderShop);
 }));
}

/* ===== 一鍵匯出精美 PDF 行程表 ===== */
if($("#printPdfBtn"))$("#printPdfBtn").addEventListener("click",()=>{
 const ps=$("#printSheet");if(!ps)return;
 const daysHtml=DAYS.map(d=>{
  const info=st.dayinfo[d.id]&&!st.dayinfo[d.id].deleted?st.dayinfo[d.id]:d;
  const all=live("itin").filter(x=>x.day===d.id).sort((a,b)=>startOf(a.t)-startOf(b.t));
  const main=all.filter(x=>!x.backup),baks=all.filter(x=>x.backup);
  return `<div class="ps-day"><h2>${d.id} · ${TRIP_YEAR}/${d.date}（${d.wd}）｜${esc(info.theme)}</h2><div style="font-size:9pt;color:#0b6e99;margin-bottom:6px">🛏️ 住宿：${esc(info.stay)}</div>`+
   main.map(s=>`<div class="ps-stop ${s.move?"move":""}"><div class="ps-t">${esc(s.t)} ${s.dur?`(${esc(s.dur)}) `:""}｜${esc(s.title)} [${esc(s.mode)}]</div>${s.detail?`<div class="ps-d">${esc(s.detail)}</div>`:""}${s.note?`<div class="ps-n">💡 ${esc(s.note)}</div>`:""}</div>`).join("")+
   (baks.length?baks.map(s=>`<div class="ps-stop bak"><div class="ps-t">[備案] ${esc(s.t)}｜${esc(s.title)}</div>${s.detail?`<div class="ps-d">${esc(s.detail)}</div>`:""}</div>`).join(""):"")+`</div>`;
 }).join("");
 ps.innerHTML=`<h1>沖繩四天三夜旅遊手冊</h1><div class="ps-sub">2026/12/26（六）– 12/29（二）｜匯出時間：${new Date().toLocaleString("zh-TW",{hour12:false})}</div>`+
  `<h2>🛏️ 住宿與航班</h2><table><tr><th>項目</th><th>資訊</th></tr><tr><td>去程 / 回程</td><td>樂桃 MM922（12/26 09:45–12:25）／ MM925（12/29 13:35–14:20）</td></tr><tr><td>飯店</td><td>里士滿酒店那霸久茂地（リッチモンドホテル那覇久茂地）｜〒900-0015 沖縄県那覇市久茂地2-23-12</td></tr><tr><td>備註</td><td>${esc(st.info.note||"")}</td></tr></table>`+
  daysHtml;
 window.print();
});

/* ===== 共編設定（白名單登入）／匯出匯入 ===== */
const authMsgMap={INVALID_LOGIN_CREDENTIALS:"Email 或密碼不正確",EMAIL_NOT_FOUND:"Email 或密碼不正確",INVALID_PASSWORD:"Email 或密碼不正確",INVALID_EMAIL:"Email 格式不正確",USER_DISABLED:"此帳號已被停用"};
$("#syncForm").addEventListener("submit",async e=>{e.preventDefault();if(auth)return;
 const email=$("#authEmail").value.trim(),password=$("#authPass").value;
 if(!email||!password){$("#syncMsg").textContent="請輸入 Email 和密碼";return}
 $("#syncMsg").textContent="驗證登入中…";$("#authLoginBtn").disabled=true;
 try{
  const r=await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${FB_KEY}`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email,password,returnSecureToken:true})});
  const j=await r.json().catch(()=>({}));
  if(!r.ok||!j.idToken){const code=j.error&&j.error.message||"";$("#syncMsg").textContent=authMsgMap[code]||(/TOO_MANY_ATTEMPTS/.test(code)?"嘗試次數過多，請稍後再試":"登入失敗，請檢查 Email 與密碼");return}
  auth={email:j.email||email,uid:j.localId,idToken:j.idToken,refreshToken:j.refreshToken,exp:Date.now()+Math.max(60,(Number(j.expiresIn)||3600)-120)*1000};
  saveAuth();$("#authPass").value="";renderAuthUI();$("#syncMsg").textContent="同步資料中…";
  const ok=await pushAll();renderAll();if(ok){startPoll();$("#syncMsg").textContent=""}else{$("#syncMsg").textContent=""}
 }catch(err){$("#syncMsg").textContent="無法連線驗證伺服器，請檢查網路"}finally{$("#authLoginBtn").disabled=false}});
$("#syncNowBtn").addEventListener("click",async()=>{if(!auth)return;$("#syncMsg").textContent="同步中…";await pushAll();renderAll();$("#syncMsg").textContent=""});
$("#syncOff").addEventListener("click",()=>{auth=null;saveAuth();clearInterval(timer);$("#authPass").value="";$("#syncMsg").textContent="";renderAuthUI();setSync(false)});
$("#exportBtn").addEventListener("click",()=>{const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(st,null,2)],{type:"application/json"}));a.download="okinawa_trip_data.json";document.body.appendChild(a);a.click();a.remove()});
$("#importFile").addEventListener("change",async e=>{const f=e.target.files[0];if(!f)return;try{merge(JSON.parse(await f.text()));save();await pushAll();renderAll();alert("匯入完成")}catch(x){alert("檔案格式不正確")}e.target.value=""});

/* ===== AI 行程防踩雷健檢（A 一鍵複製 ＋ B 白名單免費額度直問，支援單站／當天／全部） ===== */
let aiScope="day",aiStopId=null,aiHist=[],aiDisplay=[],aiInitFiles=[],aiFollowFiles=[];
function renderMd(raw){
 const inline=s=>esc(s).replace(/\*\*(.+?)\*\*/g,"<strong>$1</strong>").replace(/`([^`]+)`/g,"<code>$1</code>");
 const lines=String(raw||"").replace(/\r\n/g,"\n").split("\n");
 let out="",inUl=false;
 const closeUl=()=>{if(inUl){out+="</ul>";inUl=false}};
 for(const rawLn of lines){
  const ln=rawLn.trim();
  if(!ln){closeUl();continue}
  if(/^#{1,4}\s+/.test(ln)){closeUl();out+=`<h4>${inline(ln.replace(/^#{1,4}\s+/,""))}</h4>`}
  else if(/^\d+\.\s+\*\*/.test(ln)){closeUl();out+=`<h4>${inline(ln)}</h4>`}
  else if(/^[-*•]\s+/.test(ln)){if(!inUl){out+="<ul>";inUl=true}out+=`<li>${inline(ln.replace(/^[-*•]\s+/,""))}</li>`}
  else{closeUl();out+=`<p>${inline(ln)}</p>`}
 }
 closeUl();return out;
}
function renderAiKeyUI(){
 const card=$("#aiKeyCard");if(!card)return;
 card.hidden=!auth;if(!auth)return;
 const has=!!(st.aikey&&st.aikey.trim());
 if($("#aiKeyInput")&&document.activeElement!==$("#aiKeyInput"))$("#aiKeyInput").value=has?st.aikey:"";
 if($("#aiKeyStat"))$("#aiKeyStat").textContent=has?"✅ 已設定免費 Gemini Key（已同步至私人雲端，可直接於行程頁使用 AI 健檢）":"尚未設定 Key（未設定時仍可使用「📋 一鍵複製問 AI」）";
 const hasTv=!!(st.tavilykey&&st.tavilykey.trim());
 if($("#tavilyKeyInput")&&document.activeElement!==$("#tavilyKeyInput"))$("#tavilyKeyInput").value=hasTv?st.tavilykey:"";
 if($("#tavilyKeyStat"))$("#tavilyKeyStat").textContent=hasTv?"✅ 已啟用 Tavily 免費即時聯網搜尋（已同步至私人雲端，AI 會自動上網查證）":"尚未設定（選填；填寫後 AI 提問可即時聯網查最新營業與班次）";
}
if($("#tavilyKeySave"))$("#tavilyKeySave").addEventListener("click",()=>{
 if(!auth)return;
 const k=$("#tavilyKeyInput").value.trim();
 if(!k||k.length<12){$("#tavilyKeyStat").textContent="請貼上有效的 Tavily Key（tvly-...）";return}
 st.tavilykey=k;save();put("tavilykey",k);renderAiKeyUI();showToast("已儲存 Tavily 免費聯網搜尋 Key ✓");
});
if($("#tavilyKeyClear"))$("#tavilyKeyClear").addEventListener("click",()=>{
 if(!auth)return;
 st.tavilykey="";save();put("tavilykey","");if($("#tavilyKeyInput"))$("#tavilyKeyInput").value="";renderAiKeyUI();showToast("已清除 Tavily Key");
});
if($("#aiKeySave"))$("#aiKeySave").addEventListener("click",()=>{
 if(!auth)return;
 const k=$("#aiKeyInput").value.trim();
 if(!k||k.length<20){$("#aiKeyStat").textContent="請貼上有效的 Google AI Studio Key";return}
 st.aikey=k;save();put("aikey",k);renderAiKeyUI();showToast("已儲存免費 Gemini Key ✓");
});
if($("#aiKeyClear"))$("#aiKeyClear").addEventListener("click",()=>{
 if(!auth)return;
 st.aikey="";save();put("aikey","");if($("#aiKeyInput"))$("#aiKeyInput").value="";renderAiKeyUI();showToast("已清除 Gemini Key");
});
function fmtStopLine(s){return `${s.t} ${s.title}（${s.mode}${s.dur?"/"+s.dur:""}）${s.detail?"｜"+s.detail.replace(/\n/g," "):""}${s.note?"｜備註："+s.note.replace(/\n/g," "):""}`}
function buildAiPrompt(scope,q){
 const fmtRule="嚴禁自我介紹或開場白，第一行直接從「1.」開始；不確定的距離、公車班次或營業時間嚴禁憑空猜測，若未查到請寫「待地圖或官網確認」。嚴格使用以下格式：\n1. **簡短標題**\n- **問題**：直接點出重點或矛盾處\n- **正解**：具體解法或建議（關鍵字與時間加粗）";
 const tripMeta="【航班與住宿總覽】\n- 航班：12/26 去程 MM922（09:45 桃園 T1 → 12:25 那霸）、12/29 回程 MM925（13:35 那霸 → 14:25 桃園 T1）\n- 連住 3 晚：里士滿酒店那霸久茂地（リッチモンドホテル那覇久茂地｜沖縄県那覇市久茂地2-23-12｜ゆいレール 美栄橋站步行 2–3 分）";
 if(scope==="free"){
  const wxNow=fmtWxLine(DAYS[cur].id);
  return `請用繁體中文精準回答以下日本沖繩旅遊問題（若有附圖請仔細判讀圖片中的日文、價格、菜單或地圖資訊），嚴禁自我介紹、開場白或憑空猜測：${wxNow?`\n\n（APP 氣象參考：${wxNow}）`:""}\n\n${q||"請幫我翻譯並說明這張圖片的重點內容。"}`;
 }
 if(scope==="stop"&&aiStopId&&st.itin[aiStopId]){
  const target=st.itin[aiStopId];
  const d=DAYS.find(x=>x.id===target.day)||DAYS[cur];
  const stops=live("itin").filter(x=>x.day===d.id&&!x.backup).sort((a,b)=>startOf(a.t)-startOf(b.t));
  const idx=stops.findIndex(x=>x.id===aiStopId);
  const prev=idx>0?stops[idx-1]:null,next=idx>=0&&idx<stops.length-1?stops[idx+1]:null;
  const wxL=fmtWxLine(d.id);
  const ctx=(wxL?wxL+"\n":"")+(prev?`上一站：${fmtStopLine(prev)}\n`:"")+`【★ 本次重點檢查站點】${fmtStopLine(target)}\n`+(next?`下一站：${fmtStopLine(next)}`:"");
  if(q)return `請嚴格針對我的問題：「${q}」，比對以下 ${d.id}（${TRIP_YEAR}/${d.date} ${d.wd}）站點資料用繁體中文回答。不要偏題去講沒問的事。${fmtRule}\n\n${ctx}`;
  return `請針對「2026 沖繩 4 天 3 夜不自駕自助（12 月冬季、搭單軌、公車、計程車）」中 ${d.id}（${TRIP_YEAR}/${d.date} ${d.wd}）的【重點站點】做防踩雷檢查（公車不可刷 Suica、轉乘時間、現金、預約、公休、天候日落等），列出最關鍵的 3–5 點。${fmtRule}\n\n${ctx}`;
 }
 const targetDays=scope==="all"?DAYS:[DAYS[cur]];
 const body=tripMeta+"\n\n"+targetDays.map(d=>{
  const info=st.dayinfo[d.id]&&!st.dayinfo[d.id].deleted?st.dayinfo[d.id]:d;
  const allS=live("itin").filter(x=>x.day===d.id).sort((a,b)=>startOf(a.t)-startOf(b.t));
  const stops=allS.filter(x=>!x.backup),bks=allS.filter(x=>x.backup);
  const wxL=fmtWxLine(d.id);
  return `【${d.id} ${TRIP_YEAR}/${d.date}(${d.wd})｜${info.theme}｜宿：${info.stay}】`+(wxL?`\n${wxL}`:"")+"\n"+stops.map(s=>`- ${fmtStopLine(s)}`).join("\n")+(bks.length?"\n☂️ 當日備案：\n"+bks.map(s=>`  * ${fmtStopLine(s)}`).join("\n"):"");
 }).join("\n\n");
 if(q)return `請嚴格針對我的問題：「${q}」，逐項比對以下「2026 沖繩 4 天 3 夜不自駕自助」行程、航班、住宿、備案與即時氣象資料用繁體中文回答。只針對我的問題精準檢查，不要偏題。${fmtRule}\n\n${body}`;
 return `請檢查以下「2026 沖繩 4 天 3 夜不自駕自助（12 月冬季、搭單軌、公車、計程車）」最新行程、航班、住宿、備案與即時氣象的踩雷點（公車不可刷 Suica、末班車、現金限定景點、預約、公休日、叫車、日落與雨備建議等），用繁體中文輸出。${fmtRule}\n\n${body}`;
}
function updateAiFab(){
 const fab=$("#aiFab");if(!fab)return;
 const active=aiHist.length>0;
 fab.classList.toggle("has-chat",active);
 fab.textContent=active?`🤖 繼續對話 (${Math.ceil(aiHist.length/2)})`:"🤖 AI 助手";
}
function renderAiMediaPrev(boxId,arr){
 const box=$(boxId);if(!box)return;
 if(!arr.length){box.hidden=true;box.innerHTML="";return}
 box.hidden=false;
 box.innerHTML=arr.map((it,i)=>`<div class="ai-chip">${it.kind==="video"?`<span>🎬 短片</span>`:`<img src="${it.data}" alt="附圖">`}<button type="button" data-amx="${i}" aria-label="移除">✕</button></div>`).join("");
 box.querySelectorAll("[data-amx]").forEach(b=>b.addEventListener("click",()=>{arr.splice(+b.dataset.amx,1);renderAiMediaPrev(boxId,arr)}));
}
async function readAiFiles(fileList,arr,boxId){
 const fs=[...fileList];
 for(const f of fs){
  if(arr.length>=6){showToast("單次最多附加 6 個檔案");break}
  if(f.type&&f.type.startsWith("video/")){
   if(f.size>15*1024*1024){showToast("影片超過 15MB，建議拍 15 秒內短片或改截圖");continue}
   try{
    const data=await new Promise((res,rej)=>{const fr=new FileReader();fr.onload=()=>res(fr.result);fr.onerror=rej;fr.readAsDataURL(f)});
    arr.push({kind:"video",data,mime:f.type||"video/mp4"});
   }catch(err){showToast("影片讀取失敗")}
  }else{
   try{const data=await compress(f,0.78,1024);arr.push({kind:"image",data,mime:"image/jpeg"})}
   catch(err){showToast("圖片讀取失敗（HEIC 請轉 JPG）")}
  }
 }
 renderAiMediaPrev(boxId,arr);
}
if($("#aiImgFile"))$("#aiImgFile").addEventListener("change",async e=>{const fs=e.target.files;await readAiFiles(fs,aiInitFiles,"#aiImgPrev");e.target.value=""});
if($("#aiFollowImgFile"))$("#aiFollowImgFile").addEventListener("change",async e=>{const fs=e.target.files;await readAiFiles(fs,aiFollowFiles,"#aiFollowImgPrev");e.target.value=""});
function syncAiScopeUI(){
 const hasStop=!!(aiStopId&&st.itin[aiStopId]);
 if($("#aiScopeStop"))$("#aiScopeStop").hidden=!hasStop;
 if($("#aiScopeSeg"))$("#aiScopeSeg").style.gridTemplateColumns=hasStop?"repeat(4,1fr)":"repeat(3,1fr)";
 document.querySelectorAll("#aiScopeSeg button").forEach(x=>x.classList.toggle("active",x.dataset.scope===aiScope));
 const tg=$("#aiTarget");
 if(tg){
  if(aiScope==="stop"&&hasStop){const s=st.itin[aiStopId];tg.hidden=false;tg.textContent=`🎯 鎖定單站：${s.t} ${s.title}（自動附前後站轉乘資訊）`}
  else tg.hidden=true;
 }
}
let aiAbort=null;
function resetAiChat(){
 if(aiAbort){try{aiAbort.abort()}catch(e){}aiAbort=null}
 aiHist=[];aiDisplay=[];aiInitFiles=[];aiFollowFiles=[];
 renderAiMediaPrev("#aiImgPrev",aiInitFiles);renderAiMediaPrev("#aiFollowImgPrev",aiFollowFiles);
 if($("#aiOut")){$("#aiOut").hidden=true;$("#aiOut").innerHTML=""}
 if($("#aiFollowWrap"))$("#aiFollowWrap").hidden=true;
 if($("#aiFollowIn"))$("#aiFollowIn").value="";
 if($("#aiRunBtn"))$("#aiRunBtn").textContent="✨ APP 內免費 AI";
 updateAiFab();
}
function openAiDlg(stopId,resume=false){
 if(!$("#aiDlg"))return;
 if(!resume){
  const newStop=(typeof stopId==="string"&&st.itin[stopId])?stopId:null;
  if(newStop&&newStop!==aiStopId){resetAiChat();aiStopId=newStop;aiScope="stop"}
  else if(!aiHist.length){aiStopId=newStop;aiScope=newStop?"stop":"day"}
 }
 syncAiScopeUI();
 const hasB=!!(auth&&st.aikey&&st.aikey.trim());
 const hasWeb=!!(auth&&st.tavilykey&&st.tavilykey.trim());
 if($("#aiRunBtn"))$("#aiRunBtn").hidden=!hasB;
 if($("#aiModelRow"))$("#aiModelRow").hidden=!hasB;
 if($("#aiWebBtn")){$("#aiWebBtn").hidden=!hasWeb;syncAiWebBtn()}
 if($("#aiHint"))$("#aiHint").textContent=hasB?(hasWeb?"🌐 已啟用 Tavily 即時聯網查證＋APP 真實氣象／體感／日落／航班／飯店與備案！":"✅ 已自動整合 APP 真實氣象／體感／日落／航班／飯店與備案｜📡 免費 API 為未聯網推理，可於「共編」選填 Tavily 免費 Key 開啟即時聯網。"):(auth?"💡 尚未填寫免費 Key：可用「📋 一鍵複製」；或至「共編」填未綁卡免費 Key 啟用 APP 內直問。":"💡 未登入白名單僅提供「📋 一鍵複製」；登入白名單並設免費 Key 即可直接問。");
 $("#aiDlg").showModal();
}
if($("#aiFab"))$("#aiFab").addEventListener("click",()=>openAiDlg(null,true));
if($("#aiMinBtn"))$("#aiMinBtn").addEventListener("click",()=>{$("#aiDlg").close();updateAiFab()});
if($("#aiResetBtn"))$("#aiResetBtn").addEventListener("click",()=>{resetAiChat();aiStopId=null;aiScope="day";syncAiScopeUI();showToast("已開啟新對話")});
function renderAiThread(loadingMsg,streamText,streamModel){
 const out=$("#aiOut");if(!out)return;
 out.hidden=false;
 let html=aiDisplay.map(m=>{
  if(m.role==="user"){
   const med=(m.files&&m.files.length)?`<div class="ai-q-media">`+m.files.map(f=>f.kind==="video"?`<video src="${f.data}" muted playsinline controls></video>`:`<img src="${f.data}" alt="附圖">`).join("")+`</div>`:"";
   return `<div class="ai-q-bubble">🙋 ${esc(m.text)}${med}</div>`;
  }
  const srcs=(m.srcs&&m.srcs.length)?`<div class="ai-src"><span>🔎 即時聯網查證：</span>`+m.srcs.map(s=>`<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title||host(s.url))} ↗</a>`).join("")+(m.model?`<span style="margin-left:auto">⚡ ${esc(m.model)}</span>`:"")+`</div>`:(m.model?`<div class="ai-src"><span>📡 未聯網推理（含 APP 氣象）</span><span style="margin-left:auto">⚡ ${esc(m.model)}</span></div>`:"");
  return `<div class="ai-a-block">${renderMd(m.text)}${srcs}</div>`;
 }).join("");
 if(streamText)html+=`<div class="ai-a-block">${renderMd(streamText)}<div class="ai-src"><span>⚡ ${esc(streamModel||"")} 輸出中…</span></div></div>`;
 else if(loadingMsg)html+=`<p class="muted" style="margin-top:8px">${esc(loadingMsg)}</p>`;
 out.innerHTML=html;
 out.scrollTop=out.scrollHeight;
}
function makeParts(text,files){
 const parts=[{text}];
 (files||[]).forEach(f=>{
  if(f&&f.data&&f.data.includes(",")){
   const [meta,b64]=f.data.split(",");
   const mime=f.mime||((/data:([^;]+)/.exec(meta)||[])[1])||"image/jpeg";
   parts.push({inlineData:{mimeType:mime,data:b64}});
  }
 });
 return parts;
}
const AI_MODELS_BASE=[
 {id:"gemini-helium",label:"👑 Gemini Helium（最新最強主力・20次/天）"},
 {id:"gemini-4-hydrogen",label:"🧠 Gemini 4 Hydrogen（高階主力・20次/天）"},
 {id:"gemini-3.8-flash",label:"⚡ Gemini 3.8 Flash（主力・20次/天）"},
 {id:"gemini-3.6-flash",label:"⚡ Gemini 3.6 Flash（主力・20次/天）"},
 {id:"gemini-3-flash-preview",label:"⚡ Gemini 3 Flash（主力・20次/天）"},
 {id:"gemini-3.5-flash-lite",label:"🪶 Gemini 3.5 Flash Lite（輕量・500次/天）"},
 {id:"gemini-3.1-flash-lite",label:"🪶 Gemini 3.1 Flash Lite（輕量・500次/天）"}
];
const AI_MODEL_KEY=KEY+"_aimodel";
const AI_EXTRA_KEY=KEY+"_aiextra";
const AI_THINK_KEY=KEY+"_aithink";
const AI_WEB_KEY=KEY+"_aiweb";
let aiThinkLevel=(localStorage.getItem(AI_THINK_KEY)==="HIGH")?"HIGH":"MEDIUM";
let aiWebOn=localStorage.getItem(AI_WEB_KEY)!=="0";
function syncAiWebBtn(){
 const b=$("#aiWebBtn");if(!b)return;
 b.textContent=aiWebOn?"🌐 聯網":"📡 離線";
 b.classList.toggle("ghost",!aiWebOn);
}
if($("#aiWebBtn"))$("#aiWebBtn").addEventListener("click",()=>{
 aiWebOn=!aiWebOn;try{localStorage.setItem(AI_WEB_KEY,aiWebOn?"1":"0")}catch(e){}
 syncAiWebBtn();
 showToast(aiWebOn?"🌐 已開啟 Tavily 即時聯網查證":"📡 已暫停聯網（不消耗搜尋額度）");
});
async function tavilySearch(query){
 if(!auth||!st.tavilykey||!st.tavilykey.trim()||!navigator.onLine||!aiWebOn||!query)return{text:"",srcs:[]};
 try{
  const r=await fetch("https://api.tavily.com/search",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({api_key:st.tavilykey.trim(),query:query.slice(0,380),search_depth:"basic",max_results:5,include_answer:false})});
  const j=await r.json().catch(()=>({}));
  if(!r.ok||!Array.isArray(j.results))return{text:"",srcs:[]};
  const srcs=[],lines=[];
  j.results.forEach((it,i)=>{
   const u=safeUrl(it.url);if(!u)return;
   srcs.push({url:u,title:(it.title||host(u)).slice(0,36)});
   lines.push(`[${i+1}] ${it.title||""} (${u})\n${(it.content||"").slice(0,360)}`);
  });
  return{text:lines.length?`\n\n【🌐 即時網路查證結果（請優先以此最新事實為準，勿再寫待確認）】\n${lines.join("\n\n")}`:"",srcs};
 }catch(e){return{text:"",srcs:[]}}
}
function buildSearchQuery(scope,q){
 const base="日本沖繩 那霸 2026";
 if(q)return `${base} ${q}`;
 if(scope==="stop"&&aiStopId&&st.itin[aiStopId])return `${base} ${st.itin[aiStopId].title} 營業時間 公休 交通 注意事項`;
 const d=DAYS[cur];
 const names=live("itin").filter(x=>x.day===d.id&&!x.backup).slice(0,3).map(x=>x.title).join(" ");
 return `${base} ${d.theme} ${names} 營業時間 公休 交通`;
}
function syncAiThinkBtn(){
 const b=$("#aiThinkBtn");if(!b)return;
 const hi=aiThinkLevel==="HIGH";
 b.textContent=hi?"🧠 深度":"⚡ 一般";
 b.classList.toggle("ghost",!hi);
}
syncAiThinkBtn();
if($("#aiThinkBtn"))$("#aiThinkBtn").addEventListener("click",()=>{
 aiThinkLevel=aiThinkLevel==="HIGH"?"MEDIUM":"HIGH";
 try{localStorage.setItem(AI_THINK_KEY,aiThinkLevel)}catch(e){}
 syncAiThinkBtn();
 showToast(aiThinkLevel==="HIGH"?"🧠 已切換為「深度思考（HIGH）」：最細膩、需稍等":"⚡ 已切換為「一般思考（MEDIUM）」：速度快又夠聰明");
});
let aiExtraModels=[];
try{aiExtraModels=JSON.parse(localStorage.getItem(AI_EXTRA_KEY)||"[]")||[]}catch(e){aiExtraModels=[]}
function renderAiModelSel(){
 const sel=$("#aiModelSel");if(!sel)return;
 const saved=localStorage.getItem(AI_MODEL_KEY)||"auto";
 let html=`<option value="auto">✨ 自動最強接力（由強到弱自動切換・推薦）</option>`;
 html+=`<optgroup label="🏆 內建免費模型（由強到弱）">`+AI_MODELS_BASE.map(m=>`<option value="${esc(m.id)}">${esc(m.label)}</option>`).join("")+`</optgroup>`;
 if(aiExtraModels.length)html+=`<optgroup label="🆕 Google 偵測到的新模型">`+aiExtraModels.map(m=>`<option value="${esc(m.id)}">🆕 ${esc(m.label||m.id)}</option>`).join("")+`</optgroup>`;
 sel.innerHTML=html;
 sel.value=[...sel.options].some(o=>o.value===saved)?saved:"auto";
}
renderAiModelSel();
if($("#aiModelSel"))$("#aiModelSel").addEventListener("change",e=>{try{localStorage.setItem(AI_MODEL_KEY,e.target.value)}catch(err){}});
async function discoverGeminiModels(silent=false){
 if(!auth||!st.aikey||!st.aikey.trim())return[];
 const btn=$("#aiModelRefresh");
 if(btn&&!silent){btn.disabled=true;btn.textContent="檢查中…"}
 try{
  const r=await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(st.aikey.trim())}`);
  const j=await r.json().catch(()=>({}));
  if(!r.ok||!Array.isArray(j.models))throw new Error((j.error&&j.error.message)||r.status);
  const baseIds=new Set(AI_MODELS_BASE.map(m=>m.id));
  const skip=/(tts|image|imagen|video|veo|lyria|genie|live|transcribe|embedding|robotics|decision|omni|aqa|vision|banana|gemma|learnlm|computer-use|deep-research|pro-exp|2\.0-flash|1\.5|1\.0)/i;
  const found=j.models.filter(m=>{
   const id=(m.name||"").replace(/^models\//,"");
   const methods=m.supportedGenerationMethods||[];
   return /^gemini-/i.test(id)&&methods.includes("generateContent")&&!skip.test(id)&&!baseIds.has(id);
  }).map(m=>{const id=(m.name||"").replace(/^models\//,"");return{id,label:m.displayName||id}});
  found.sort((a,b)=>b.id.localeCompare(a.id,undefined,{numeric:true}));
  aiExtraModels=found;
  try{localStorage.setItem(AI_EXTRA_KEY,JSON.stringify(found))}catch(e){}
  renderAiModelSel();
  if(!silent)showToast(found.length?`🆕 偵測到 ${found.length} 個可用新模型，已加入選單！`:"✅ 目前內建 8 個已是最新可用模型");
  return found.map(x=>x.id);
 }catch(e){
  if(!silent)showToast("⚠️ 無法取得最新模型清單，請稍後再試");
  return[];
 }finally{
  if(btn&&!silent){btn.disabled=false;btn.textContent="🔄 新模型"}
 }
}
if($("#aiModelRefresh"))$("#aiModelRefresh").addEventListener("click",()=>discoverGeminiModels(false));
async function callGemini(contents,onStatus,onStream){
 const picked=($("#aiModelSel")&&$("#aiModelSel").value)||"auto";
 const baseIds=AI_MODELS_BASE.map(m=>m.id);
 const extraIds=aiExtraModels.map(m=>m.id);
 let models;
 if(picked==="auto")models=[...baseIds,...extraIds];
 else{
  const idx=baseIds.indexOf(picked);
  models=idx>=0?[...baseIds.slice(idx),...extraIds]:[picked,...baseIds];
 }
 if(aiAbort){try{aiAbort.abort()}catch(e){}}
 const userCtrl=new AbortController();aiAbort=userCtrl;
 const fetchStream=async(url,body,ms=90000)=>{
  const tc=new AbortController();
  const onUserAbort=()=>tc.abort();
  userCtrl.signal.addEventListener("abort",onUserAbort,{once:true});
  let tid=setTimeout(()=>tc.abort(),ms);
  const bump=()=>{clearTimeout(tid);tid=setTimeout(()=>tc.abort(),ms)};
  try{
   const res=await fetch(url,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),signal:tc.signal});
   bump();
   return{res,tc,bump,cleanup:()=>{clearTimeout(tid);userCtrl.signal.removeEventListener("abort",onUserAbort)}};
  }catch(e){clearTimeout(tid);userCtrl.signal.removeEventListener("abort",onUserAbort);throw e}
 };
 let lastRes=null,lastErr="",all404=true,saw429=false,tried=[],retryNoSearch=[],result=null,timedOutModel="";
 const tryList=async(list,useSearch)=>{
  for(const m of list){
   if(userCtrl.signal.aborted)return false;
   if(onStatus)onStatus(`⏳ 正在由 ${m} 思考${useSearch?"（含 Google 查證）":""}…（點「🔄 新對話」可取消）`);
   const url=`https://generativelanguage.googleapis.com/v1beta/models/${m}:streamGenerateContent?alt=sse&key=${encodeURIComponent(st.aikey.trim())}`;
   const tCfg={thinkingConfig:{thinkingLevel:aiThinkLevel,includeThoughts:true}};
   const reqBody=s=>s?{contents,tools:[{google_search:{}}],generationConfig:tCfg}:{contents,generationConfig:tCfg};
   let conn=null;
   try{
    conn=await fetchStream(url,reqBody(useSearch),90000);
    if(conn.res.status===400||conn.res.status===403){
     conn.cleanup();
     if(useSearch){
      if(onStatus)onStatus(`⏳ ${m} 改以純文字模式分析中…`);
      conn=await fetchStream(url,reqBody(false),90000);
     }
     if(conn.res.status===400){
      conn.cleanup();
      conn=await fetchStream(url,{contents},90000);
     }
    }
    lastRes=conn.res;
    if(!conn.res.ok){
     const j=await conn.res.json().catch(()=>({}));
     lastErr=(j.error&&j.error.message)||"";
     conn.cleanup();
     if(conn.res.status!==404)all404=false;
     if(conn.res.status===429){saw429=true;if(useSearch&&/search|ground|tool|billing/i.test(lastErr))retryNoSearch.push(m)}
     tried.push(`${m}(${conn.res.status})`);
     if(conn.res.status!==404&&conn.res.status!==429&&conn.res.status!==403&&conn.res.status!==503)return false;
     continue;
    }
    all404=false;
    const reader=conn.res.body&&conn.res.body.getReader?conn.res.body.getReader():null;
    const dec=new TextDecoder();
    const tStart=Date.now();
    let buf="",ans="",seen=new Set(),srcs=[],lastPaint=0;
    const handleLine=line=>{
     if(!line.startsWith("data:"))return;
     const p=line.slice(5).trim();if(!p||p==="[DONE]")return;
     let obj;try{obj=JSON.parse(p)}catch(e){return}
     const cand=obj.candidates&&obj.candidates[0];if(!cand)return;
     let gotThought=false;
     (cand.content&&cand.content.parts||[]).forEach(pt=>{
      if(pt.thought)gotThought=true;
      else if(pt.text)ans+=pt.text;
     });
     const chunks=(cand.groundingMetadata&&cand.groundingMetadata.groundingChunks)||[];
     chunks.forEach(c=>{const u=c&&c.web&&safeUrl(c.web.uri);if(u&&!seen.has(u)&&srcs.length<5){seen.add(u);srcs.push({url:u,title:(c.web.title||host(u)).slice(0,36)})}});
     const now=Date.now();
     if(ans&&onStream&&now-lastPaint>80){lastPaint=now;onStream(ans,m)}
     else if(!ans&&gotThought&&onStatus&&now-lastPaint>400){lastPaint=now;onStatus(`🧠 ${m} 正在深度推理中（已思考 ${Math.max(1,Math.round((now-tStart)/1000))} 秒）…`)}
    };
    if(reader){
     while(true){
      const{done,value}=await reader.read();
      if(done)break;
      conn.bump();
      buf+=dec.decode(value,{stream:true});
      const lines=buf.split(/\r?\n/);buf=lines.pop()||"";
      lines.forEach(handleLine);
     }
     if(buf)handleLine(buf);
    }else{
     (await conn.res.text()).split(/\r?\n/).forEach(handleLine);
    }
    conn.cleanup();
    result={ans:ans||"未收到回應，請稍後再試。",srcs,model:m};
    return true;
   }catch(err){
    if(conn)conn.cleanup();
    if(userCtrl.signal.aborted)return false;
    timedOutModel=m;return false;
   }
  }
  return false;
 };
 try{
  let ok=await tryList(models,true);
  if(!ok&&!userCtrl.signal.aborted&&!timedOutModel&&retryNoSearch.length)ok=await tryList(retryNoSearch,false);
  if(!ok&&!userCtrl.signal.aborted&&!timedOutModel&&all404){
   const fresh=(await discoverGeminiModels(true)).filter(id=>!models.includes(id));
   if(fresh.length)ok=await tryList(fresh,true);
  }
  if(userCtrl.signal.aborted)return{err:"🛑 已取消本次查詢。"};
  if(ok&&result)return result;
  if(timedOutModel)return{err:`⚠️ ${timedOutModel} 思考超過 90 秒未回應，已停止以免浪費其他模型額度。可重試，或改選較快的「⚡ Gemini 3 Flash」／「🪶 Gemini 3.5 Flash Lite」。`};
  if(saw429)return{err:`⚠️ 免費額度暫時達上限（不會產生任何費用，已嘗試：${tried.slice(-3).join(" → ")}）。請稍候 1 分鐘再試，或點「📋 一鍵複製」貼到 Gemini／ChatGPT App！`};
  return{err:`⚠️ 呼叫失敗（${lastRes?lastRes.status:"網路"}｜${tried.slice(-3).join(" → ")}）：${lastErr||"請改選其他模型或稍後再試"}`};
 }finally{if(aiAbort===userCtrl)aiAbort=null}
}
document.querySelectorAll("#aiScopeSeg button").forEach(b=>b.addEventListener("click",()=>{
 aiScope=b.dataset.scope;syncAiScopeUI();
}));
if($("#aiCopyBtn"))$("#aiCopyBtn").addEventListener("click",async()=>{
 const txt=buildAiPrompt(aiScope,$("#aiQ").value.trim());
 try{await navigator.clipboard.writeText(txt);showToast("📋 已複製行程提問！直接貼到 Gemini／ChatGPT 即可")}
 catch(e){prompt("長按複製以下內容：",txt)}
});
if($("#aiRunBtn"))$("#aiRunBtn").addEventListener("click",async()=>{
 if(!auth||!st.aikey||!st.aikey.trim())return;
 if(!navigator.onLine){showToast("📴 目前離線，請改用「一鍵複製」或連網後再試");return}
 const btn=$("#aiRunBtn"),fWrap=$("#aiFollowWrap");
 btn.disabled=true;btn.textContent="AI 分析中…";
 const qText=$("#aiQ").value.trim(),filesSnap=[...aiInitFiles];
 aiHist=[];aiDisplay=[];if(fWrap)fWrap.hidden=true;
 if(qText||filesSnap.length)aiDisplay.push({role:"user",text:qText||`（已附加 ${filesSnap.length} 個檔案）`,files:filesSnap});
 renderAiThread("🌤️ 正在同步各日氣象預報…");
 if(navigator.onLine)await Promise.all(DAYS.map(d=>loadWeather(d.id,d.date).catch(()=>null)));
 let webRes={text:"",srcs:[]};
 if(auth&&st.tavilykey&&st.tavilykey.trim()&&aiWebOn&&navigator.onLine){
  renderAiThread("🌐 正在透過 Tavily 即時上網查證最新資訊…");
  webRes=await tavilySearch(buildSearchQuery(aiScope,qText));
 }
 const promptTxt=buildAiPrompt(aiScope,qText)+webRes.text;
 try{
  const nextContents=[{role:"user",parts:makeParts(promptTxt,filesSnap)}];
  const res=await callGemini(nextContents,msg=>renderAiThread(msg),(txt,m)=>renderAiThread("",txt,m));
  if(res.err){aiDisplay.push({role:"model",text:res.err});renderAiThread()}
  else{
   const mergedSrcs=[...webRes.srcs,...(res.srcs||[])].filter((s,i,a)=>a.findIndex(x=>x.url===s.url)===i).slice(0,6);
   aiHist=[...nextContents,{role:"model",parts:[{text:res.ans}]}];
   aiDisplay.push({role:"model",text:res.ans,srcs:mergedSrcs,model:res.model});
   aiInitFiles=[];renderAiMediaPrev("#aiImgPrev",aiInitFiles);
   renderAiThread();updateAiFab();
   if(fWrap)fWrap.hidden=false;
  }
 }catch(e){aiDisplay.push({role:"model",text:"⚠️ 連線失敗，請檢查網路或改用「📋 一鍵複製」。"});renderAiThread()}
 finally{btn.disabled=false;btn.textContent="✨ 重新詢問"}
});
async function sendAiFollow(){
 if(!auth||!st.aikey||!st.aikey.trim()||!aiHist.length)return;
 const inp=$("#aiFollowIn"),btn=$("#aiFollowBtn");
 const q=inp.value.trim(),filesSnap=[...aiFollowFiles];
 if(!q&&!filesSnap.length)return;
 if(!navigator.onLine){showToast("📴 目前離線，無法繼續追問");return}
 inp.value="";aiFollowFiles=[];renderAiMediaPrev("#aiFollowImgPrev",aiFollowFiles);
 inp.disabled=true;btn.disabled=true;btn.textContent="思考中…";
 aiDisplay.push({role:"user",text:q||`（附檔追問 ${filesSnap.length} 個）`,files:filesSnap});
 renderAiThread("⏳ AI 正在查證並思考回覆…");
 try{
  let webRes={text:"",srcs:[]};
  if(q&&auth&&st.tavilykey&&st.tavilykey.trim()&&aiWebOn&&navigator.onLine){
   renderAiThread("🌐 正在透過 Tavily 即時上網查證追問內容…");
   webRes=await tavilySearch(`日本沖繩 ${q}`);
  }
  const nextContents=[...aiHist,{role:"user",parts:makeParts((q||"請幫我看附加的圖片／影片並回答重點。")+webRes.text,filesSnap)}];
  const res=await callGemini(nextContents,msg=>renderAiThread(msg),(txt,m)=>renderAiThread("",txt,m));
  if(res.err){aiDisplay.push({role:"model",text:res.err});renderAiThread()}
  else{
   const mergedSrcs=[...webRes.srcs,...(res.srcs||[])].filter((s,i,a)=>a.findIndex(x=>x.url===s.url)===i).slice(0,6);
   aiHist=[...nextContents,{role:"model",parts:[{text:res.ans}]}];
   aiDisplay.push({role:"model",text:res.ans,srcs:mergedSrcs,model:res.model});
   renderAiThread();updateAiFab();
  }
 }catch(e){aiDisplay.push({role:"model",text:"⚠️ 連線失敗，請稍後再試。"});renderAiThread()}
 finally{inp.disabled=false;btn.disabled=false;btn.textContent="追問";inp.focus()}
}
if($("#aiFollowBtn"))$("#aiFollowBtn").addEventListener("click",sendAiFollow);
if($("#aiFollowIn"))$("#aiFollowIn").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();sendAiFollow()}});

/* ===== 全手冊快速搜尋 ===== */
function runSearch(q){
 const box=$("#searchList"),meta=$("#searchMeta");if(!box)return;
 const kw=String(q||"").trim().toLowerCase();
 if(!kw){meta.textContent="輸入關鍵字即時搜尋全部 4 天行程、備案與住宿";box.innerHTML="";return}
 const res=[];
 live("itin").forEach(s=>{
  const hay=`${s.day} ${s.t} ${s.title} ${s.mode} ${s.detail} ${s.note}`.toLowerCase();
  if(hay.includes(kw))res.push({type:"stop",day:s.day,id:s.id,backup:!!s.backup,meta:`${s.day} · ${s.t}${s.backup?" · 備案":""}`,title:s.title,sub:s.detail||s.note||""});
 });
 const hHay=`里士滿酒店那霸久茂地 リッチモンドホテル那覇久茂地 久茂地 美栄橋 ${st.info.note||""}`.toLowerCase();
 if(hHay.includes(kw))res.push({type:"hotel",meta:"🛏️ 住宿",title:"里士滿酒店那霸久茂地",sub:"〒900-0015 沖縄県那覇市久茂地2-23-12"});
 meta.textContent=`找到 ${res.length} 筆符合「${q.trim()}」的結果`;
 box.innerHTML=res.length?res.slice(0,40).map((r,i)=>`<button type="button" class="search-item" data-sr="${i}"><div class="search-meta">${esc(r.meta)}</div><div class="search-title">${esc(r.title)}</div>${r.sub?`<div class="search-sub">${esc(r.sub)}</div>`:""}</button>`).join(""):`<div class="muted">找不到符合的項目，換個關鍵字試試看。</div>`;
 box.querySelectorAll("[data-sr]").forEach(b=>b.addEventListener("click",()=>{
  const r=res[+b.dataset.sr];$("#searchDlg").close();
  if(r.type==="stop"){
   const di=DAYS.findIndex(x=>x.id===r.day);if(di>=0)cur=di;
   if(r.backup)backupOpen[r.day]=true;
   goPage("p2");renderDays();
   setTimeout(()=>{const el=$(`[data-stop-id="${r.id}"]`);if(el){el.scrollIntoView({behavior:"smooth",block:"center"});el.classList.add("hl-flash");setTimeout(()=>el.classList.remove("hl-flash"),1800)}},80);
  }else if(r.type==="hotel"){
   goPage("p1");setTimeout(()=>{const el=$("#hotelCard");if(el){el.scrollIntoView({behavior:"smooth",block:"center"});el.classList.add("hl-flash");setTimeout(()=>el.classList.remove("hl-flash"),1800)}},80);
  }
 }));
}
if($("#searchBtn"))$("#searchBtn").addEventListener("click",()=>{$("#searchDlg").showModal();$("#qInput").focus();runSearch($("#qInput").value)});
if($("#searchClose"))$("#searchClose").addEventListener("click",()=>$("#searchDlg").close());
if($("#qInput"))$("#qInput").addEventListener("input",e=>runSearch(e.target.value));

/* ===== 出發前「一鍵全離線預載」 ===== */
function initOfflineStat(){
 try{
  const info=JSON.parse(localStorage.getItem(KEY+"_offline")||"null");
  if(info&&$("#offlineStat")){$("#offlineStat").textContent=`✅ 上次預載：${info.time}（已存 ${info.ok} / ${info.total} 項，可完全離線使用）`;$("#offlineBar").style.width="100%";$("#offlinePct").textContent="100%"}
 }catch(e){}
}
initOfflineStat();
if($("#offlineBtn"))$("#offlineBtn").addEventListener("click",async()=>{
 const btn=$("#offlineBtn"),bar=$("#offlineBar"),pct=$("#offlinePct"),stat=$("#offlineStat");
 btn.disabled=true;stat.textContent="正在整理所有圖片與檔案清單…";
 const urls=new Set(["./","./index.html","./data.js?v=52","./app.js?v=52","./manifest.webmanifest","./icon-192.png","./icon-512.png","./apple-touch-icon.png"]);
 live("itin").forEach(s=>(s.imgs||[]).forEach(im=>{if(im.url&&!/^https?:\/\//i.test(im.url))urls.add(im.url)}));
 const cloudImgs=[];
 if(auth){
  ["vjw","flights","esimimg","shop"].forEach(c=>live(c).forEach(x=>{if(x.imgId)cloudImgs.push({id:x.imgId})}));
  live("itin").forEach(s=>(s.imgs||[]).forEach(im=>{if(im.id&&!im.url)cloudImgs.push(im)}));
 }
 const list=[...urls],total=list.length+cloudImgs.length;let done=0,ok=0;
 const upd=()=>{const p=total?Math.round(done/total*100):100;bar.style.width=p+"%";pct.textContent=p+"%";stat.textContent=`預載中… ${done} / ${total} 項（${p}%）`};
 upd();
 let cache=null;try{if("caches" in window)cache=await caches.open(OFFLINE_CACHE)}catch(e){}
 for(let i=0;i<list.length;i+=6){
  await Promise.all(list.slice(i,i+6).map(async u=>{
   try{const r=await fetch(u);if(r.ok){if(cache)await cache.put(u,r.clone());ok++}}catch(e){}
   done++;upd();
  }));
 }
 for(let i=0;i<cloudImgs.length;i+=4){
  await Promise.all(cloudImgs.slice(i,i+4).map(async im=>{
   try{const d=await getImg(im);if(d)ok++}catch(e){}
   done++;upd();
  }));
 }
 const tStr=new Date().toLocaleString("zh-TW",{month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false});
 try{localStorage.setItem(KEY+"_offline",JSON.stringify({time:tStr,ok,total}))}catch(e){}
 stat.textContent=`✅ 100% 離線就緒！（已預載 ${ok} / ${total} 項，下飛機沒網路也能秒開）`;
 btn.disabled=false;showToast("✈️ 全離線預載完成！");
});
if($("#offlineClearBtn"))$("#offlineClearBtn").addEventListener("click",async()=>{
 if(!confirm("確定清除本機離線圖片快取？（你的行程文字、記帳與雲端資料完全不受影響，之後有網路仍可隨時重新載入）"))return;
 try{if("caches" in window){const ks=await caches.keys();await Promise.all(ks.map(k=>caches.delete(k)))}}catch(e){}
 try{localStorage.removeItem(KEY+"_offline")}catch(e){}
 if($("#offlineBar"))$("#offlineBar").style.width="0%";
 if($("#offlinePct"))$("#offlinePct").textContent="0%";
 if($("#offlineStat"))$("#offlineStat").textContent="已清除離線快取（下次有網路可隨時再預載）";
 showToast("🗑️ 已清除離線快取，釋放空間完成");
});

function renderAll(){renderPeople();renderVjw();renderFlightQr();renderEsim();renderHotel();if(!document.querySelector("dialog[open]"))renderDays();renderExp();renderPack();renderShop()}
renderAuthUI();renderAll();setSync(!!auth);if(auth){pull();startPoll()}
if(getLiveState().di>=0)jumpToNow(false);
setInterval(()=>{if(!document.querySelector("dialog[open]")&&$("#p2").classList.contains("active"))renderDays()},60000);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&!document.querySelector("dialog[open]"))renderDays()});
window.addEventListener("offline",()=>setSync(false,"📴 目前離線中，變更會暫存本機"));
window.addEventListener("online",()=>{if(auth){setSync(false,"",true);pushAll().then(ok=>{renderAll();if(ok)showToast("☁️ 網路已恢復，已自動同步資料")})}});
const SEEN_KEY=KEY+"_seenVer";
let updateNeedsReload=false;
async function checkVersionUpdates(forceReloadBanner=false){
 const bar=$("#updateBar");if(!bar)return;
 let seen=Number(localStorage.getItem(SEEN_KEY)||0);
 if(!seen){seen=localStorage.getItem(KEY)?APP_VER-1:APP_VER;try{localStorage.setItem(SEEN_KEY,String(seen))}catch(e){}}
 try{
  const r=await fetch("./version.json?t="+Date.now(),{cache:"no-cache"});
  if(!r.ok)return;
  const j=await r.json();
  const latest=Number(j.v)||APP_VER;
  const log=Array.isArray(j.log)?j.log:[];
  if(forceReloadBanner||latest>APP_VER){
   updateNeedsReload=true;
   const missed=log.filter(x=>Number(x.v)>Math.min(seen,APP_VER));
   const cTxt=missed.length>1?`（累積 ${missed.length} 個版本）`:"";
   if($("#updateTitle"))$("#updateTitle").textContent=`✨ 偵測到新版本 v${latest}${cTxt}`;
   if($("#updateNotes"))$("#updateNotes").textContent=missed.length?missed.map(x=>`• v${x.v}：${x.notes}`).join("\n"):(j.notes||"");
   if($("#updateReloadBtn"))$("#updateReloadBtn").hidden=false;
   bar.hidden=false;
  }else if(APP_VER>seen){
   updateNeedsReload=false;
   const missed=log.filter(x=>Number(x.v)>seen&&Number(x.v)<=APP_VER);
   const cTxt=missed.length>1?`（累積 ${missed.length} 個版本）`:"";
   if($("#updateTitle"))$("#updateTitle").textContent=`✨ 已更新至最新版本 v${APP_VER}${cTxt}`;
   if($("#updateNotes"))$("#updateNotes").textContent=missed.length?missed.map(x=>`• v${x.v}：${x.notes}`).join("\n"):(j.notes||"");
   if($("#updateReloadBtn"))$("#updateReloadBtn").hidden=true;
   bar.hidden=false;
  }
 }catch(e){}
}
if($("#updateReloadBtn"))$("#updateReloadBtn").addEventListener("click",()=>{try{localStorage.setItem(SEEN_KEY,String(APP_VER))}catch(e){}location.reload()});
if($("#updateLaterBtn"))$("#updateLaterBtn").addEventListener("click",()=>{if(!updateNeedsReload)try{localStorage.setItem(SEEN_KEY,String(APP_VER))}catch(e){}$("#updateBar").hidden=true});
checkVersionUpdates(false);
if("serviceWorker" in navigator&&location.protocol==="https:"){
 const hadCtrl=!!navigator.serviceWorker.controller;
 navigator.serviceWorker.addEventListener("controllerchange",()=>{if(hadCtrl)checkVersionUpdates(true)});
 navigator.serviceWorker.register("sw.js?v=52").then(reg=>{
  reg.addEventListener("updatefound",()=>{
   const nw=reg.installing;if(!nw)return;
   nw.addEventListener("statechange",()=>{if(nw.state==="installed"&&navigator.serviceWorker.controller)checkVersionUpdates(true)});
  });
  document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="visible"&&navigator.onLine){reg.update().catch(()=>{});checkVersionUpdates(false)}});
 }).catch(()=>{});
}
})();
