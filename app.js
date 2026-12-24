(function(){
const $=s=>document.querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const ICON=m=>/飛機/.test(m)?"✈️":/單軌/.test(m)?"🚝":/計程車/.test(m)?"🚕":/巴士/.test(m)?"🚌":/購物/.test(m)?"🛍️":/用餐/.test(m)?"🍜":/參觀/.test(m)?"🎫":"🚶";
const COLS=["exp","pack","itin","dayinfo","vjw"];
const KEY="okinawa2026_v2";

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
 if(r.info&&newer(r.info,st.info))st.info=r.info;if(r.people)st.people=r.people;if(r.rate!=null)st.rate=r.rate}
async function pull(){if(!auth)return false;try{const r=await fbFetch(`trips/${FB_CODE}`);if(!r.ok){if(!authErr(r))setSync(false,"目前無法連線雲端，先使用本機資料");return false}merge(await r.json());save();renderAll();setSync(true);return true}catch(e){if(!authErr(null,e))setSync(false,"目前無法連線雲端，先使用本機資料");return false}}
async function pushAll(){if(!auth)return false;try{const g=await fbFetch(`trips/${FB_CODE}`);if(!g.ok){if(!authErr(g))setSync(false,"讀取雲端失敗，請稍後再試");return false}merge(await g.json());save();
 const p={people:st.people,rate:st.rate,info:st.info};COLS.forEach(k=>p[k]=st[k]);
 const r=await fbFetch(`trips/${FB_CODE}`,{method:"PATCH",body:JSON.stringify(p)});if(!r.ok){if(!authErr(r))setSync(false,"上傳失敗，請檢查網路連線");return false}setSync(true);return true}catch(e){if(!authErr(null,e))setSync(false,"上傳失敗，請檢查網路連線");return false}}
function renderAuthUI(){const on=!!auth;
 $("#authEmail").disabled=on;$("#authPass").disabled=on;if(on)$("#authEmail").value=auth.email||"";
 $("#authLoginBtn").hidden=on;$("#syncNowBtn").hidden=!on;$("#syncOff").hidden=!on;
 if($("#vjwBox"))renderVjw()}
function setSync(ok,msg){const el=$("#syncState"),bn=$("#syncBanner"),chip=$("#syncChip"),ct=$("#syncChipText");
 if(!auth){el.className="sync";el.textContent=msg||"目前為「本機模式」：資料只存在這台裝置。登入授權帳號即可同步。";bn.style.display=msg?"block":"none";bn.textContent=msg||"";if(chip){chip.classList.remove("on");ct.textContent="本機"}return}
 el.className="sync"+(ok?" on":"");el.textContent=ok?`🔒 已登入雲端（${auth.email}），約每 8 秒自動同步。`:msg;bn.style.display=ok?"none":"block";bn.textContent=ok?"":msg;if(chip){chip.classList.toggle("on",!!ok);ct.textContent=ok?"已同步":"待連線"}}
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
function hydrate(el,qrMode=false){el.querySelectorAll("img[data-img]").forEach(async i=>{const s=await getImg(JSON.parse(i.dataset.img));if(s)i.src=s;else i.alt="圖片尚未同步";
 i.onerror=()=>{i.style.display="none"};i.onclick=()=>{if(i.src){$("#imgView").classList.toggle("qr",!!qrMode);$("#imgViewImg").src=i.src;$("#imgView").showModal()}}})}
$("#imgViewClose").addEventListener("click",()=>$("#imgView").close());
$("#imgView").addEventListener("click",e=>{if(e.target.id!=="imgViewClose")$("#imgView").close()});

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
 document.querySelectorAll("section.page").forEach(p=>p.classList.toggle("active",p.id===id));window.scrollTo({top:0})};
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

/* ===== 私人 VJW 入境 QR 碼（僅白名單登入可見） ===== */
function renderVjw(){
 const box=$("#vjwBox"),bar=$("#vjwBar");if(!box)return;
 if(!auth){bar.hidden=true;box.innerHTML=`<div class="vjw-lock"><span>🔒 VJW QR 碼含護照與入境個資，僅登入授權帳號後可檢視與上傳（不放公開網頁）。</span><button type="button" class="btn sm" id="vjwGoLogin">前往登入</button></div>`;
  $("#vjwGoLogin").addEventListener("click",()=>goPage("p5"));return}
 bar.hidden=false;
 const list=live("vjw").sort((a,b)=>(a.created||a.u||0)-(b.created||b.u||0));
 if(!list.length){box.innerHTML=`<div class="vjw-lock"><span>尚未上傳 VJW 截圖。點下方按鈕從手機相簿選取 2 張 QR 碼，就會加密同步至你們兩人的私人雲端，下飛機無網路也能離線放大掃描！</span></div>`;return}
 box.innerHTML=`<div class="vjw-grid">`+list.map(v=>`<div class="vjw-card"><div class="vjw-name">${esc(v.name||"VJW QR")}</div>${imgTag({id:v.imgId})}<div class="vjw-acts"><button type="button" class="btn ghost sm" data-ve="${v.id}">改名</button><button type="button" class="btn danger sm" data-vd="${v.id}">刪除</button></div></div>`).join("")+`</div>`;
 hydrate(box,true);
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

/* ===== 住宿 ===== */
function renderHotel(){$("#ciView").textContent=st.info.ci?st.info.ci:"14:00 後";$("#coView").textContent=st.info.co?st.info.co:"11:00 前";$("#hnView").innerHTML=st.info.note?esc(st.info.note):'<span class="muted">點右上角「✏️ 編輯」可填寫私人訂單編號（僅白名單帳號可見）</span>'}
$("#editHotel").addEventListener("click",()=>{$("#hCi").value=st.info.ci||"14:00";$("#hCo").value=st.info.co||"11:00";$("#hNote").value=st.info.note||"";$("#hotelDlg").showModal()});
$("#hotelCancel").addEventListener("click",()=>$("#hotelDlg").close());
$("#hotelForm").addEventListener("submit",e=>{e.preventDefault();const ci=normTime($("#hCi").value),co=normTime($("#hCo").value);if(ci===null||co===null){alert("時間請輸入 24 小時制（00:00–23:59）");return}st.info={ci:ci||"",co:co||"",note:$("#hNote").value.trim(),u:Date.now()};save();put("info",st.info);renderHotel();$("#hotelDlg").close()});

/* ===== 每日行程 ===== */
let cur=0,editing=null,dLinks=[],dImgs=[],pend={},backupOpen={};
const startOf=t=>{const m=/^(\d{1,2}):(\d{2})/.exec(t||"");return m?m[1]*60+ +m[2]:9999};
function renderDays(){const d=DAYS[cur];const info=st.dayinfo[d.id]&&!st.dayinfo[d.id].deleted?st.dayinfo[d.id]:d;
 $("#dayTabs").innerHTML=DAYS.map((x,i)=>`<button type="button" class="${i===cur?"active":""}" data-i="${i}" role="tab"><b>${x.id}</b><span>${x.date}（${x.wd}）</span></button>`).join("");
 $("#dayTabs").querySelectorAll("button").forEach(b=>b.addEventListener("click",()=>{cur=+b.dataset.i;renderDays()}));
 $("#daySummary").innerHTML=`<div class="day-summary-head"><h2>${d.id} · 2026/${d.date}（${d.wd}）</h2><button type="button" class="btn ghost sm" id="editDay">✏️ 主題／住宿</button></div><div class="day-theme">${esc(info.theme)}</div><div class="day-stay">🏨 ${esc(info.stay)}</div>`;
 $("#editDay").addEventListener("click",()=>{const i=st.dayinfo[d.id]||d;$("#dTheme").value=i.theme||"";$("#dStay").value=i.stay||"";$("#dayDlg").showModal()});
 const allStops=live("itin").filter(x=>x.day===d.id).sort((a,b)=>startOf(a.t)-startOf(b.t));
 const stops=allStops.filter(x=>!x.backup),backups=allStops.filter(x=>x.backup);
 const tl=$("#timeline");
 tl.innerHTML=(stops.length?stops.map(s=>`<div class="stop ${s.move?"move":""}"><div class="stop-top"><div class="stop-top-l"><span class="time">${esc(s.t)}</span>${s.dur?`<span class="dur">⏱ ${esc(s.dur)}</span>`:""}</div><button type="button" class="stop-edit-btn" data-se="${s.id}" aria-label="編輯此站">✏️ 編輯</button></div><div class="title">${esc(s.title)}</div><div class="badges"><span class="mode">${ICON(s.mode)} ${esc(s.mode)}</span></div>${s.detail?`<div class="detail">${esc(s.detail)}</div>`:""}${s.note?`<div class="note">${esc(s.note)}</div>`:""}${(s.imgs||[]).length?`<div class="gallery">${s.imgs.map(imgTag).join("")}</div>`:""}${(s.links||[]).map(linkCard).join("")}</div>`).join(""):`<div class="stop muted">這天還沒有主行程。</div>`)+`<div class="stop stay"><div class="title" style="margin:0">🏨 今晚住宿：${esc(info.stay)}</div></div>`;
 hydrate(tl);
 tl.querySelectorAll("[data-se]").forEach(b=>b.addEventListener("click",()=>openStop(st.itin[b.dataset.se])));
 const bw=$("#backupWrap");
 if(bw){
  if(!backups.length){bw.innerHTML=""}
  else{
   bw.innerHTML=`<details class="card backup-box" id="backupBox" ${backupOpen[d.id]?"open":""}><summary><span class="b-left">🌂 當日備案 <span class="b-cnt">${backups.length} 項</span></span><span class="b-chev">▼</span></summary><div class="backup-list">${backups.map(s=>`<div class="bstop"><div class="stop-top"><div class="stop-top-l"><span class="time">${esc(s.t)}</span>${s.dur?`<span class="dur">⏱ ${esc(s.dur)}</span>`:""}</div><div class="b-acts"><button type="button" class="stop-edit-btn" data-bp="${s.id}" title="移到主時間軸">⬆️ 轉主行程</button><button type="button" class="stop-edit-btn" data-se="${s.id}" aria-label="編輯備案">✏️</button></div></div><div class="title">${esc(s.title)}</div><div class="badges"><span class="mode">☂️ 備案</span><span class="mode">${ICON(s.mode)} ${esc(s.mode)}</span></div>${s.detail?`<div class="detail">${esc(s.detail)}</div>`:""}${s.note?`<div class="note">${esc(s.note)}</div>`:""}${(s.imgs||[]).length?`<div class="gallery">${s.imgs.map(imgTag).join("")}</div>`:""}${(s.links||[]).map(linkCard).join("")}</div>`).join("")}</div></details>`;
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
 $("#sImgs").innerHTML=dImgs.map((im,i)=>`<div class="thumb">${pend[im.id]?`<img src="${pend[im.id]}" alt="新圖片">`:imgTag(im)}<button type="button" data-ix="${i}" aria-label="移除">✕</button></div>`).join("");
 hydrate($("#sImgs"));$("#sImgs").querySelectorAll("[data-ix]").forEach(b=>b.addEventListener("click",()=>{dImgs.splice(+b.dataset.ix,1);renderAttach()}))}
$("#sLinkAdd").addEventListener("click",async()=>{const u=safeUrl($("#sLinkUrl").value.trim());
 if(!u){$("#sLinkMsg").textContent="請貼上 http 或 https 開頭的網址";return}if(dLinks.length>=10){$("#sLinkMsg").textContent="每站最多 10 個連結";return}
 $("#sLinkMsg").textContent="產生預覽中…";$("#sLinkAdd").disabled=true;const L=await preview(u);$("#sLinkAdd").disabled=false;
 $("#sLinkMsg").textContent=L.fail?"抓不到預覽，已先加入，可在下方自訂標題。":"";delete L.fail;dLinks.push(L);$("#sLinkUrl").value="";renderAttach()});
$("#sLinkUrl").addEventListener("keydown",e=>{if(e.key==="Enter"){e.preventDefault();$("#sLinkAdd").click()}});
$("#sImgFile").addEventListener("change",async e=>{const fs=[...e.target.files].slice(0,10);e.target.value="";
 if(dImgs.length+fs.length>12){$("#sImgMsg").textContent="每站最多 12 張圖片";return}$("#sImgMsg").textContent="處理圖片中…";let bad=0;
 for(const f of fs){try{const d=await compress(f);const id="img_"+uid();pend[id]=d;dImgs.push({id})}catch(x){bad=1}}
 $("#sImgMsg").textContent=bad?"有圖片讀不到（HEIC 請改用 JPG）":"";renderAttach()});
$("#sImgUrlAdd").addEventListener("click",()=>{const u=safeUrl($("#sImgUrl").value.trim());if(!u){$("#sImgMsg").textContent="請貼上 http 或 https 開頭的圖片網址";return}dImgs.push({id:"url_"+uid(),url:u});$("#sImgUrl").value="";$("#sImgMsg").textContent="";renderAttach()});
function openStop(s){editing=s?s.id:null;$("#stopDlgTitle").textContent=s?"編輯行程":"新增一站";$("#stopMsg").textContent="";$("#stopDel").hidden=!s;
 const m=/^(\d{1,2}:\d{2})\D*(\d{1,2}:\d{2})?/.exec(s?s.t:"");const p=x=>x?x.padStart(5,"0"):"";
 $("#sStart").value=m?p(m[1]):"";$("#sEnd").value=m&&m[2]?p(m[2]):"";
 $("#sTitle").value=s?s.title:"";$("#sDur").value=s?s.dur:"";$("#sDetail").value=s?s.detail:"";$("#sNote").value=s?s.note:"";$("#sMove").checked=s?!!s.move:false;$("#sBackup").checked=s?!!s.backup:false;
 const mode=s?s.mode:"步行";if([...$("#sMode").options].some(o=>o.value===mode)){$("#sMode").value=mode;$("#sModeCustomWrap").hidden=true}else{$("#sMode").value="__custom";$("#sModeCustom").value=mode;$("#sModeCustomWrap").hidden=false}
 dLinks=JSON.parse(JSON.stringify((s&&s.links)||[]));dImgs=JSON.parse(JSON.stringify((s&&s.imgs)||[]));pend={};
 ["#sLinkMsg","#sImgMsg"].forEach(x=>$(x).textContent="");$("#sLinkUrl").value="";$("#sImgUrl").value="";renderAttach();$("#stopDlg").showModal()}
$("#addStop").addEventListener("click",()=>openStop(null));
$("#stopCancel").addEventListener("click",()=>$("#stopDlg").close());
$("#stopDel").addEventListener("click",()=>{if(editing&&confirm("確定刪除這一站？")){remove("itin",editing);$("#stopDlg").close();renderDays()}});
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
 const isBak=$("#sBackup").checked;if(isBak)backupOpen[DAYS[cur].id]=true;
 commit("itin",{id,day:DAYS[cur].id,t:b?`${a}–${b}`:`${a}–`,title,mode,dur:$("#sDur").value.trim(),detail:$("#sDetail").value.trim(),note:$("#sNote").value.trim(),move:$("#sMove").checked,backup:isBak,links:dLinks,imgs:dImgs});
 $("#stopDlg").close();renderDays()});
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
$("#eCat").addEventListener("change",()=>{$("#eCatCustomWrap").hidden=$("#eCat").value!=="__custom"});
$("#ePayer").addEventListener("change",()=>{$("#ePayerCustomWrap").hidden=$("#ePayer").value!=="__custom"});
let editExp=null;
$("#expForm").addEventListener("submit",e=>{e.preventDefault();const amt=parseFloat($("#eAmt").value),item=$("#eItem").value.trim();let cat=$("#eCat").value;if(cat==="__custom")cat=$("#eCatCustom").value.trim();
 let payer=$("#ePayer").value;if(payer==="__custom")payer=$("#ePayerCustom").value.trim();
 if(!item){$("#expMsg").textContent="請輸入項目";return}if(!isFinite(amt)||amt<0||amt>1e9){$("#expMsg").textContent="請輸入 0 以上的有效金額";return}if(!cat){$("#expMsg").textContent="請輸入自訂分類";return}if(!payer){$("#expMsg").textContent="請輸入自訂付款人";return}
 commit("exp",{id:editExp||uid(),date:$("#eDate").value,item,cat,amt,cur:$("#eCur").value,payer});
 editExp=null;$("#eSubmit").textContent="新增";$("#expMsg").textContent="";$("#eItem").value="";$("#eAmt").value="";if($("#ePayer").value==="__custom")$("#ePayerCustom").value="";renderExp()});
$("#rate").addEventListener("input",()=>{st.rate=$("#rate").value;save();put("rate",st.rate);renderExp()});
const fmt=(n,c)=>(c==="JPY"?"¥":"NT$")+Math.round(n).toLocaleString();
function renderExp(){const list=live("exp").sort((a,b)=>a.date>b.date?1:a.date<b.date?-1:a.u-b.u);const rate=parseFloat(st.rate),ok=isFinite(rate)&&rate>0;
 if(document.activeElement!==$("#rate"))$("#rate").value=st.rate||"";
 const tot={JPY:0,TWD:0};list.forEach(x=>tot[x.cur]+=x.amt);
 $("#sumBox").innerHTML=`<div class="box">日圓合計<b>${fmt(tot.JPY,"JPY")}</b></div><div class="box">台幣合計<b>${fmt(tot.TWD,"TWD")}</b></div><div class="box hi">總計（折台幣）<b>${ok?fmt(tot.TWD+tot.JPY*rate,"TWD"):"請填匯率"}</b></div><div class="box">筆數<b>${list.length} 筆</b></div>`;
 const cats={};list.forEach(x=>{cats[x.cat]=cats[x.cat]||{JPY:0,TWD:0};cats[x.cat][x.cur]+=x.amt});
 $("#catTable").innerHTML="<tr><th>分類</th><th class='num'>JPY</th><th class='num'>TWD</th></tr>"+(Object.keys(cats).length?Object.entries(cats).map(([k,v])=>`<tr><td>${esc(k)}</td><td class="num">${fmt(v.JPY,"JPY")}</td><td class="num">${fmt(v.TWD,"TWD")}</td></tr>`).join(""):"<tr><td colspan='3' class='muted'>尚無資料</td></tr>");
 const ppl=st.people,paid={};ppl.forEach(p=>paid[p]=0);let shared=0,others={};
 if(tot.JPY>0&&!ok)$("#payerTable").innerHTML="<tr><td class='muted'>有日圓花費，請先填匯率。</td></tr>";
 else{list.forEach(x=>{const v=x.cur==="TWD"?x.amt:x.amt*rate;if(paid[x.payer]!=null)paid[x.payer]+=v;else if(x.payer==="共同")shared+=v;else others[x.payer]=(others[x.payer]||0)+v});const each=Object.values(paid).reduce((a,b)=>a+b,0)/ppl.length;
  const otherRows=Object.entries(others).map(([k,v])=>`<tr><td colspan="4" class="muted">自訂付款人「${esc(k)}」已付 ${fmt(v,"TWD")}（不列入兩人平分）</td></tr>`).join("");
  $("#payerTable").innerHTML="<tr><th>付款人</th><th class='num'>已付</th><th class='num'>應付</th><th class='num'>差額</th></tr>"+ppl.map(p=>{const d=paid[p]-each;return `<tr><td>${esc(p)}</td><td class="num">${fmt(paid[p],"TWD")}</td><td class="num">${fmt(each,"TWD")}</td><td class="num">${d>=0?"應收":"應付"} ${fmt(Math.abs(d),"TWD")}</td></tr>`}).join("")+(shared?`<tr><td colspan="4" class="muted">「共同」付款 ${fmt(shared,"TWD")} 不列入分攤</td></tr>`:"")+otherRows}
 $("#expTable").innerHTML="<tr><th>日期</th><th>項目</th><th>分類</th><th class='num'>金額</th><th>付款</th><th></th></tr>"+(list.length?list.map(x=>`<tr><td>${esc(x.date)}</td><td>${esc(x.item)}</td><td>${esc(x.cat)}</td><td class="num">${fmt(x.amt,x.cur)}</td><td>${esc(x.payer)}</td><td style="white-space:nowrap"><button type="button" class="btn ghost sm" data-ed="${x.id}">編輯</button> <button type="button" class="btn danger sm" data-del="${x.id}">刪除</button></td></tr>`).join(""):"<tr><td colspan='6' class='muted'>尚無花費</td></tr>");
 $("#expTable").querySelectorAll("[data-del]").forEach(b=>b.addEventListener("click",()=>{if(confirm("確定刪除？")){remove("exp",b.dataset.del);renderExp()}}));
 $("#expTable").querySelectorAll("[data-ed]").forEach(b=>b.addEventListener("click",()=>{const x=st.exp[b.dataset.ed];editExp=x.id;$("#eDate").value=x.date;$("#eItem").value=x.item;
  const has=[...$("#eCat").options].some(o=>o.value===x.cat);$("#eCat").value=has?x.cat:"__custom";$("#eCatCustomWrap").hidden=has;if(!has)$("#eCatCustom").value=x.cat;
  const hasP=[...$("#ePayer").options].some(o=>o.value===x.payer&&o.value!=="__custom");$("#ePayer").value=hasP?x.payer:"__custom";$("#ePayerCustomWrap").hidden=hasP;if(!hasP)$("#ePayerCustom").value=x.payer;
  $("#eAmt").value=x.amt;$("#eCur").value=x.cur;$("#eSubmit").textContent="儲存修改";$("#expForm").scrollIntoView({behavior:"smooth"})}))}

/* ===== 行李 ===== */
$("#packForm").addEventListener("submit",e=>{e.preventDefault();const n=$("#pName").value.trim();if(!n)return;commit("pack",{id:uid(),name:n,cat:$("#pCat").value,done:false});$("#pName").value="";renderPack()});
function renderPack(){const items=live("pack"),done=items.filter(i=>i.done).length;$("#packBar").style.width=items.length?done/items.length*100+"%":"0";$("#packStat").textContent=`已完成 ${done} / ${items.length} 項`;
 const cats={};items.forEach(i=>(cats[i.cat]=cats[i.cat]||[]).push(i));
 $("#packList").innerHTML=Object.keys(cats).length?Object.entries(cats).map(([c,a])=>`<h3>${esc(c)}</h3>`+a.sort((x,y)=>x.name.localeCompare(y.name)).map(i=>`<div class="item ${i.done?"done":""}"><input type="checkbox" id="ck_${i.id}" data-ck="${i.id}" ${i.done?"checked":""}><label class="name" for="ck_${i.id}">${esc(i.name)}</label><button type="button" class="btn ghost sm" data-pe="${i.id}">編輯</button><button type="button" class="btn danger sm" data-pd="${i.id}">刪除</button></div>`).join("")).join(""):"<p class='muted'>清單是空的。</p>";
 $("#packList").querySelectorAll("[data-ck]").forEach(c=>c.addEventListener("change",()=>{commit("pack",{...st.pack[c.dataset.ck],done:c.checked});renderPack()}));
 $("#packList").querySelectorAll("[data-pe]").forEach(b=>b.addEventListener("click",()=>{const it=st.pack[b.dataset.pe];const n=prompt("修改物品名稱",it.name);if(n&&n.trim()){commit("pack",{...it,name:n.trim().slice(0,60)});renderPack()}}));
 $("#packList").querySelectorAll("[data-pd]").forEach(b=>b.addEventListener("click",()=>{if(confirm("確定刪除？")){remove("pack",b.dataset.pd);renderPack()}}))}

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

function renderAll(){renderPeople();renderVjw();renderHotel();if(!document.querySelector("dialog[open]"))renderDays();renderExp();renderPack()}
renderAuthUI();renderAll();setSync(!!auth);if(auth){pull();startPoll()}
window.addEventListener("online",()=>{if(auth)pushAll().then(renderAll)});
if("serviceWorker" in navigator&&location.protocol==="https:")navigator.serviceWorker.register("sw.js").catch(()=>{});
})();