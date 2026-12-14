import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut,updatePassword,reauthenticateWithCredential,EmailAuthProvider,verifyBeforeUpdateEmail} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {getFirestore,initializeFirestore,persistentLocalCache,persistentMultipleTabManager,collection,doc,onSnapshot,setDoc,updateDoc,deleteDoc,runTransaction,getDocs} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {firebaseConfig} from "./firebase-config.js?v=20261106h";
import {printDoc,patInner,patSvg,isIOS} from "./print.js?v=20261106h";

const fapp=initializeApp(firebaseConfig),auth=getAuth(fapp),fdb=(()=>{try{return initializeFirestore(fapp,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})})}catch(e){return getFirestore(fapp)}})();
const SH=doc(fdb,"settings","shop"),J=id=>doc(fdb,"jobs",id);

// ---- ค่าเริ่มต้น (ພາສາລາວ) ----
const T={"รับเครื่องแล้ว":"ລໍຖ້າດຳເນີນການ","รอตรวจสอบ":"ລໍຖ້າດຳເນີນການ","กำลังดำเนินการ":"ກຳລັງດຳເນີນການ","กำลังซ่อม":"ກຳລັງສ້ອມ","รออะไหล่":"ລໍຖ້າອາໄຫຼ່","ซ่อมเสร็จแล้ว":"ສ້ອມແລ້ວ","พร้อมให้ลูกค้ามารับเครื่อง":"ພ້ອມໃຫ້ລູກຄ້າມາຮັບ","ลูกค้ามารับเครื่องแล้ว":"ລູກຄ້າມາຮັບແລ້ວ","ยกเลิกงาน":"ຍົກເລີກ"};
T["ຊ່ອມແລ້ວ"]="ສ້ອມແລ້ວ";T["ກຳລັງຊ່ອມ"]="ກຳລັງສ້ອມ";
const tn=n=>T[n]||n;
const dr=n=>n==="ລູກຄ້າມາຮັບແລ້ວ"?1:n==="ພ້ອມໃຫ້ລູກຄ້າມາຮັບ"?2:0;
const DS=[["ລໍຖ້າດຳເນີນການ","#7a8394"],["ກຳລັງດຳເນີນການ","#d4a017"],["ກຳລັງສ້ອມ","#e0781f"],["ລໍຖ້າອາໄຫຼ່","#d35400"],["ສ້ອມແລ້ວ","#1f9d6b"],["ພ້ອມໃຫ້ລູກຄ້າມາຮັບ","#17a34a"],["ລູກຄ້າມາຮັບແລ້ວ","#1d4aa3"],["ຍົກເລີກ","#c0392b"]].map(a=>({n:a[0],c:a[1],r:dr(a[0])}));
const DONE=["ສ້ອມແລ້ວ","ພ້ອມໃຫ້ລູກຄ້າມາຮັບ","ລູກຄ້າມາຮັບແລ້ວ"];
const DEFCOLORS=[["ດຳ","#111111"],["ຂາວ","#ffffff"],["ເງິນ","#c0c4cc"],["ທອງ","#d4af37"],["ຟ້າ","#3b82f6"],["ແດງ","#dc2626"],["ຊົມພູ","#f472b6"]].map(a=>({n:a[0],c:a[1]}));
const DOM=["@gmail.com","@icloud.com","@outlook.com","@hotmail.com","@yahoo.com"];
const DEF={name:"SL-Mobile",phone:"020 5655 8855",fb:"SL-mobile",addr:"",email:"",logo:"",statuses:DS,sticker:"50x30",
 brands:["iPhone","Samsung","Oppo","Vivo","Xiaomi","Redmi","Huawei","Honor","Realme","OnePlus","Infinix","Tecno","Itel","Google Pixel","Nokia","Motorola","Sony","Asus"],
 issues:["ປ່ຽນໜ້າຈໍ","ກວດເຊັກທັງໝົດ","ກວດເຊັກລຳໂພງ","ປ່ຽນແບັດເຕີຣີ","ຕັ້ງ ID / ອີເມວ","ປ່ຽນຝາຫຼັງ","ປ່ຽນຊ່ອງສາກ","ລົງໂປຣແກຣມ / ອັບເດດ","ກູ້ຂໍ້ມູນ"],
 conds:["ສະພາບດີ","ໜ້າຈໍແຕກ","ຝາຫຼັງແຕກ","ຕົວເຄື່ອງມີຮອຍ / ບຸບ","ເປີດບໍ່ຕິດ","ຕົກນ້ຳ"],
 staff:[],colors:DEFCOLORS,prefix:"SL",
 foundL:["ປົກກະຕິດີ ຕາມທີ່ລູກຄ້າແຈ້ງ","ສະແກນນິ້ວມືຂາດ","ເມນບອດມີບັນຫາ","ແບັດເຕີຣີເສື່ອມ","ມີນ້ຳເຂົ້າ / ຂຶ້ນສະນິມ","ສາຍແພຂາດ","ຊ່ອງສາກເສຍ","ລຳໂພງ / ໄມ ເສຍ"],
 afterL:["ທົດສອບແລ້ວ ໃຊ້ງານໄດ້ປົກກະຕິ","ປ່ຽນໜ້າຈໍແລ້ວ","ປ່ຽນແບັດເຕີຣີແລ້ວ","ສະແກນນິ້ວມືໃຊ້ໄດ້","ລຳໂພງ / ໄມ ໃຊ້ໄດ້","ທຳຄວາມສະອາດແລ້ວ"]};
const STATUS_BUCKETS=["active","complete","ready","picked","cancelled"];
function normS(d){const s={...DEF,...d},seen=new Set();s.prefix=/^[A-Za-z]{1,6}$/.test(s.prefix||"")?s.prefix.toUpperCase():"SL";s.colors=(s.colors&&s.colors.length?s.colors:DEFCOLORS);s.statuses=(s.statuses||DS).map(x=>({n:tn(x.n),c:x.c,...(/^#[0-9a-f]{6}$/i.test(x.ink||"")?{ink:x.ink.toLowerCase()}:{}),r:x.r!==undefined?+x.r:(x.d?1:dr(tn(x.n))),...(STATUS_BUCKETS.includes(x.bucket)?{bucket:x.bucket}:{})})).filter(x=>!seen.has(x.n)&&seen.add(x.n));return s}
const LBL={code:"ເລກງານ",pattern:"ລວດລາຍ",phone:"ເບີໂທ",cname:"ຊື່",addr:"ທີ່ຢູ່",cnote:"ໝາຍເຫດລູກຄ້າ",brand:"ຍີ່ຫໍ້",model:"ລຸ້ນ",color:"ສີ",lock:"ລະຫັດປົດລັອກ",issues:"ອາການ/ບໍລິການ",conds:"ສະພາບເຄື່ອງ",by:"ຜູ້ຮັບ",note:"ໝາຍເຫດ"};

let rawJobs=[],loaded=false,dirty=false,workDirty=false,dsel=new Set(),so="sink",jobs=[],S=normS({}),view="jobs",cur=null,q="",fs="",unsubs=[];
const $=s=>document.querySelector(s),esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fd=d=>{const x=new Date(d);return isNaN(x)?"":x.toLocaleDateString("en-GB")},ft=d=>{const x=new Date(d);return isNaN(x)?"":x.toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"})};
const sc=n=>(S.statuses.find(s=>s.n===n)||{c:"#7a8394"}).c;
function toast(t){const e=$("#toast");e.textContent=t;e.style.display="block";clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display="none",3000)}
async function save(fn){try{await fn();return true}catch(e){qerr(e,"ບໍ່ສຳເລັດ: ");return false}}
const lsGet=k=>{try{return localStorage.getItem(k)||""}catch(e){return""}},lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};

// ---- หน้าสถานะสำหรับลูกค้า (QR) ----
const tok=()=>{const a=new Uint8Array(12);crypto.getRandomValues(a);return[...a].map(x=>(x%36).toString(36)).join("")};
async function syncPub(j){
  let t=j.pub;if(!t){t=tok();await updateDoc(J(j.id),{pub:t})}
  const is=(j.issues&&j.issues.length?j.issues:[j.issue]).filter(Boolean);
  await setDoc(doc(fdb,"public",t),{code:j.code,status:j.status,color:sc(j.status),ready:["ພ້ອມໃຫ້ລູກຄ້າມາຮັບ","ສ້ອມແລ້ວ"].includes(j.status),date:j.date,dev:[j.brand,j.model].filter(Boolean).join(" "),issues:is,hist:(j.hist||[]).map(h=>({s:tn(h.s),t:h.t})),conds:(j.conds&&j.conds.length?j.conds:[j.cond]).filter(Boolean),s2:j.step2||null,s3:j.step3||null,shop:S.name,phone:S.phone,fb:S.fb});
  return t;
}
const syncQ=async j=>{try{return await syncPub(j)}catch(e){toast("ອັບເດດໜ້າສະຖານະບໍ່ໄດ້: "+(e.code||e.message));return j.pub||null}};

// ---- เตือนโควตา ----
const DAYLIM=50000,dk=()=>"rd-"+new Date().toISOString().slice(0,10),readsToday=()=>parseInt(lsGet(dk()))||0;
function banner(h,bg){let b=$("#bn");if(!b){b=document.createElement("div");b.id="bn";$("#app").insertBefore(b,$("#m"))}b.style.cssText="background:"+bg+";padding:10px 14px;text-align:center;font-weight:700";b.innerHTML=h}
const consoleUrl="https://console.firebase.google.com/project/"+firebaseConfig.projectId+"/overview";
function quota(){banner(`⚠️ ໂควตาฟรີຂອງ Firebase ເຕັມແລ້ວ — ຕ້ອງອັບເກຣດເປັນແຜນ Blaze ເພື່ອໃຊ້ງານຕໍ່<br><a href="${consoleUrl}" target="_blank">ເປີດ Firebase Console → Usage and billing → Modify plan</a>`,"#ffd6d1")}
function cnt(n){const v=readsToday()+n;lsSet(dk(),String(v));if(v>=DAYLIM*0.7)banner(`⚠️ ການອ່ານຂໍ້ມູນວັນນີ້ໃກ້ເຕັມໂควตາฟรີແລ້ວ (ປະມານ ${v.toLocaleString()} / ${DAYLIM.toLocaleString()}) ຄວນກຽມອັບເກຣດເປັນ Blaze<br><a href="${consoleUrl}" target="_blank">ເປີດ Firebase Console</a>`,"#fff4d1")}
function qerr(e,pre){if(e.code==="resource-exhausted")quota();else toast(pre+(e.code||e.message))}

// ---- Auth ----
$("#lf").onsubmit=async e=>{e.preventDefault();$("#lerr").textContent="";try{await signInWithEmailAndPassword(auth,$("#le").value.trim(),$("#lp").value)}catch(x){$("#lerr").textContent="ອີເມວ ຫຼື ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ"}};
onAuthStateChanged(auth,u=>{
  const bt=document.getElementById("boot");if(bt)bt.style.display="none";
  const buildTag=document.getElementById("login-build");if(buildTag)buildTag.textContent="NEW 14.12.2026 N";
  unsubs.forEach(f=>f());unsubs=[];
  repairSignedIn=!!u;shopReady=false;loaded=false;monthlySourceReady=false;rawJobs=[];jobs=[];S=normS({});monthlyShown="";
  if(!u){$("#app").style.display="none";$("#login").style.display="flex";refreshMonthlyGate();return}
  $("#login").style.display="none";$("#app").style.display="flex";refreshMonthlyGate();
  unsubs.push(onSnapshot(SH,s=>{cnt(1);S=normS(s.exists()?s.data():{});shopReady=true;build();refresh();refreshMonthlyGate()},e=>qerr(e,"ອ່ານການຕັ້ງຄ່າບໍ່ໄດ້: ")));
  unsubs.push(onSnapshot(collection(fdb,"jobs"),{includeMetadataChanges:true},s=>{loaded=true;monthlySourceReady=!s.metadata.fromCache;cnt(s.docChanges().length);rawJobs=s.docs.map(d=>({...d.data(),id:d.id}));build();refresh();refreshMonthlyGate()},e=>qerr(e,"ອ່ານຂໍ້ມູນບໍ່ໄດ້ (ກວດ Rules/UID): ")));
});
function navDraw(){
  const it=[["jobs","▤","ງານທັງໝົດ"],["dash","▥","ພາບລວມ"],["xls","↓","Excel"],["set","⚙","ຕັ້ງຄ່າ"]],on=(view==="form"||view==="det")?"jobs":view;
  $("#repairMast").innerHTML=`<div class="repair-mark" aria-hidden="true"><img src="sl-mobile-logo.jpeg" alt="" width="38" height="38"></div><div class="repair-mast-name"><strong>${esc(S.name)}</strong><small>ຈັດການງານສ້ອມ</small></div><button class="repair-logout" onclick="logout()">ອອກລະບົບ</button>`;
  $("#nav").innerHTML=`<h1>${esc(S.name)}</h1><small class="build-tag">NEW 14.12.2026 N</small>`+
    it.map(([k,icon,label])=>`<button class="${on===k?"on":""}" ${on===k?'aria-current="page"':""} onclick="${k==="jobs"?"chooseRepairGroup('')":"go('"+k+"')"}"><span class="repair-nav-glyph" aria-hidden="true">${icon}</span> <span>${label}</span></button>`).join("")+`<span class="sp"></span><button class="repair-desktop-logout" onclick="logout()">ອອກລະບົບ</button>`;
}
function draw(){const draft=view==="det"&&workDirty&&$("#ns")&&$("#tc")?[$("#ns").value,$("#tc").value]:null;navDraw();({dash:vDash,jobs:vJobs,form:vForm,det:vDet,set:vSet,xls:vXls})[view]();if(draft&&$("#ns")&&$("#tc")){for(const [id,v] of [["ns",draft[0]],["tc",draft[1]]]){const el=$("#"+id);if(![...el.options].some(o=>o.value===v))el.add(new Option(v,v));el.value=v}syncZoneChoice()}}
function refresh(){
  navDraw();
  if(view==="form")return;
  if(view==="xls"){xCnt();return}
  if(view==="set"&&$("#newStatusPanel")&&!$("#newStatusPanel").hidden)return;
  if(view==="det"&&(dirty||workDirty||zoneSaving))return;
  if(view==="jobs"&&($("#tb")||$("#repairTiles"))){rows();return}
  const a=document.activeElement;
  if(view==="det"&&a&&$("#m").contains(a)&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName))return;
  draw();
}
const numOf=j=>parseInt((j.code||"").replace(/\D/g,""))||0;
function build(){jobs=rawJobs.map(r=>{const x={...r};x.status=tn(x.status);const n=numOf(r);if(n)x.code=S.prefix+"-"+String(n).padStart(5,"0");return x}).sort((a,b)=>numOf(b)-numOf(a))}
const go=(v,id)=>{dirty=false;workDirty=false;detailEdits.clear();view=v;cur=id||null;draw();scrollTo(0,0)};
const logout=()=>signOut(auth);
const stat=s=>{repairGroup="all";fs=s;q="";go("jobs")};

// ---- งานทั้งหมด (รายชื่อลูกค้า) ----
function filt(){
  const t=q.trim().toLowerCase(),dg=t.replace(/\s/g,"");
  return jobs.filter(j=>{
    if(fs&&j.status!==fs)return false;if(!t)return true;
    if(/^\d+$/.test(dg)){const n=parseInt(dg,10),cn=parseInt((j.code||"").replace(/\D/g,""),10);return(j.phone||"").includes(dg)||(n>0&&cn===n)}
    return[j.code,j.cname,j.phone,j.brand,j.model].join(" ").toLowerCase().includes(t)});
}
const jrow=j=>`<div class="jr" onclick="go('det','${j.id}')"><div class="cd">${esc(j.code)}</div><div class="nm"><b>${esc(j.cname)}</b><small>${esc(j.phone)}${j.brand||j.model?" · "+esc(((j.brand||"")+" "+(j.model||"")).trim()):""}${j.tech?" · 🔧"+esc(j.tech):""}</small></div>${repairBadge(j.status)}</div>`;
function sortJ(L){const rk=n=>{const t=S.statuses.find(x=>x.n===n);return t&&t.r?21-t.r:0},cd=(a,b)=>numOf(b)-numOf(a);
  if(so==="old")return[...L].sort((a,b)=>-cd(a,b));if(so==="new")return[...L].sort(cd);
  if(so==="status"){const ix=n=>{const i=S.statuses.findIndex(x=>x.n===n);return i<0?99:i};return[...L].sort((a,b)=>ix(a.status)-ix(b.status)||cd(a,b))}
  return[...L].sort((a,b)=>rk(a.status)-rk(b.status)||cd(a,b))}
// The four tiles count repair jobs (one device per job), not unique customers.
const RPICK="ລູກຄ້າມາຮັບແລ້ວ",RCANCEL="ຍົກເລີກ";
const rKey=s=>String(s??"").normalize("NFC").replace(/[\s·.,:;()\/—–-]+/g,"");
const PICKED_KEYS=new Set([RPICK,"ລູກຄ້າມາຮັບເຄື່ອງແລ້ວ","ລູກຄ້າຮັບແລ້ວ","ลูกค้ามารับแล้ว","ลูกค้ารับเครื่องแล้ว","ลูกค้ามารับเครื่องแล้ว"].map(rKey));
const COMPLETE_KEYS=new Set(["ສ້ອມແລ້ວ","ສ້ອມສຳເລັດ","ສ້ອມສຳເລັດແລ້ວ","ແປງແລ້ວ","ແປງສຳເລັດ","ແປງສຳເລັດແລ້ວ","แปงแล้ว","แปลงแล้ว","ซ่อมเสร็จ","ซ่อมเสร็จแล้ว","ซ่อมสำเร็จ"].map(rKey));
const READY_KEYS=new Set([
  ...["ພ້ອມໃຫ້ລູກຄ້າມາຮັບ","ພ້ອມໃຫ້ລູກຄ້າມາຮັບເຄື່ອງ","ພ້ອມຮັບເຄື່ອງ","ພ້ອມຮັບ",
      "พร้อมให้ลูกค้ามารับ","พร้อมให้ลูกค้ามารับเครื่อง","พร้อมรับเครื่อง","พร้อมรับ"].flatMap(a=>
      ["","ແລ້ວ","ແຈ້ງແລ້ວ","ແລ້ວແຈ້ງແລ້ວ","ແຈ້ງລູກຄ້າແລ້ວ","ແລ້ວແຈ້ງລູກຄ້າແລ້ວ","แล้ว","แจ้งแล้ว","แล้วแจ้งแล้ว","แจ้งลูกค้าแล้ว","แล้วแจ้งลูกค้าแล้ว"].map(b=>a+b)),
  "ແຈ້ງລູກຄ້າໃຫ້ມາຮັບແລ້ວ","แจ้งลูกค้าให้มารับแล้ว","แจ้งลูกค้ามารับเครื่องแล้ว",
  "ໂທບໍ່ຮັບ","ໂທບໍ່ຮັບສາຍ","ໂທແລ້ວບໍ່ຮັບ","ໂທແລ້ວບໍ່ຮັບສາຍ","ລູກຄ້າບໍ່ຮັບສາຍ","โทรไม่รับ","โทรไม่รับสาย","โทรแล้วไม่รับ","โทรแล้วไม่รับสาย","ลูกค้าไม่รับสาย"
].map(rKey));
const RG={
  all:{title:"ງານທັງໝົດ",note:"ລາຍຊື່ລູກຄ້າທຸກງານ",color:"#315abb"},
  active:{title:"ຍັງບໍ່ສຳເລັດ",note:"ກຳລັງສ້ອມ · ລໍອາໄຫຼ່ · ລໍລູກຄ້າຕອບ · ສ້ອມບໍ່ໄດ້",color:"#986016"},
  complete:{title:"ສ້ອມແລ້ວ",note:"ລໍລູກຄ້າມາຮັບ · ຍັງບໍ່ໄດ້ໝາຍວ່າພ້ອມຮັບ",color:"#89631b"},
  ready:{title:"ພ້ອມໃຫ້ລູກຄ້າມາຮັບ",note:"ລວມເຄື່ອງທີ່ແຈ້ງແລ້ວ",color:"#0c7862"},
  picked:{title:"ລູກຄ້າຮັບແລ້ວ",note:"ສົ່ງຄືນເຄື່ອງແລ້ວ",color:"#6149a4"}
};
// Only the known final statuses leave the unfinished group; shop-specific
// waiting, customer-response and unrepairable labels stay unchanged and visible.
function defaultStatusGroup(status){
  const k=rKey(tn(String(status??"").trim()));
  return PICKED_KEYS.has(k)?"picked":READY_KEYS.has(k)?"ready":COMPLETE_KEYS.has(k)?"complete":k===rKey(RCANCEL)?"cancelled":"active";
}
function rStatusGroup(status){
  const key=rKey(tn(String(status??"").trim()));
  const configured=S.statuses.find(x=>x.bucket&&rKey(x.n)===key)?.bucket;
  return configured||defaultStatusGroup(status);
}
const rClass=j=>rStatusGroup(j.status);
const inRGroup=(j,g)=>g==="all"||rClass(j)===g;
const dLao=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Vientiane",day:"2-digit",month:"2-digit",year:"numeric"});
const pLao=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Vientiane",year:"numeric",month:"2-digit"});
const validDate=v=>typeof v==="string"&&v.trim()&&Number.isFinite(Date.parse(v));
const fmtLao=v=>validDate(v)?dLao.format(new Date(v)):"";
const toLaoMonth=(now=new Date())=>{const p=Object.fromEntries(pLao.formatToParts(now).map(x=>[x.type,x.value]));return p.year+"-"+p.month};
const previousLaoMonth=(now=new Date())=>{const [y,m]=toLaoMonth(now).split("-").map(Number);return m===1?`${y-1}-12`:`${y}-${String(m-1).padStart(2,"0")}`};
const latestStatusDate=(j,test)=>(Array.isArray(j.hist)?j.hist:[]).filter(h=>h&&test(tn(h.s))&&validDate(h.t)).map(h=>h.t)
  .sort((a,b)=>Date.parse(b)-Date.parse(a))[0]||"";
function rMoment(j,g){
  if(g==="picked"){const d=latestStatusDate(j,s=>rStatusGroup(s)==="picked");if(d)return[d,"ວັນຮັບຄືນ"];}
  if(g==="ready"){const d=latestStatusDate(j,s=>rStatusGroup(s)==="ready");if(d)return[d,"ວັນພ້ອມຮັບ"];}
  if(g==="complete"){const d=latestStatusDate(j,s=>rStatusGroup(s)==="complete");if(d)return[d,"ວັນສ້ອມສຳເລັດ"];}
  return[j.date,"ວັນຮັບເຂົ້າ"];
}
const millis=v=>validDate(v)?Date.parse(v):Number.NEGATIVE_INFINITY;
let repairGroup="",repairSort="new";
function repairSummaryCounts(){
  const out={all:0,active:0,complete:0,ready:0,picked:0,cancelled:0};for(const j of jobs){out.all++;out[rClass(j)]++;}return out;
}
function rSummary(){
  const counts=repairSummaryCounts();
  return ["active","complete","ready","picked","all"].map(k=>{const x=RG[k];return `<button class="repair-tile" style="--tile:${x.color}" data-group="${k}" onclick="chooseRepairGroup(this.dataset.group)">
    <span class="repair-glyph" aria-hidden="true">${{active:"◷",complete:"✓",ready:"→",picked:"↗",all:"▤"}[k]}</span><span class="repair-tile-head"><strong>${loaded?counts[k]:"–"}</strong><span>ເຄື່ອງ</span></span>
    <b>${x.title}</b><small>${x.note}</small><span class="repair-arrow" aria-hidden="true">›</span></button>`;}).join("");
}
const REPAIR_COLORS=["#7351a1","#206f84","#8d4a26","#a43769","#355da4","#54701d","#9d2942","#056655","#604412","#554291","#036486","#83516d"];
const isStatusColor=c=>typeof c==="string"&&/^#[0-9a-f]{6}$/i.test(c);
const statusHash=n=>Array.from(String(n??"")).reduce((a,ch)=>(a*33+ch.codePointAt(0))>>>0,5381);
function freeStatusColor(used,offset=0){
  for(let i=0;i<REPAIR_COLORS.length;i++){
    const c=REPAIR_COLORS[(offset+i)%REPAIR_COLORS.length];if(!used.has(c))return c;
  }
  for(let i=0;;i++){
    const c=statusDarkColor("#"+((0x267868+(offset+i)*0x217571)&0xffffff).toString(16).padStart(6,"0"));
    if(!used.has(c))return c;
  }
}
const statusWhite="#ffffff",statusBase="#46556b";
function statusLuminance(color){
  const [r,g,b]=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);
  return .2126*r+.7152*g+.0722*b;
}
function statusContrast(bg,ink){
  const a=statusLuminance(bg),b=statusLuminance(ink);
  return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
}
function statusDarkColor(color){
  let c=isStatusColor(color)?color.toLowerCase():statusBase;
  while(statusContrast(c,statusWhite)<4.5){
    c="#"+[1,3,5].map(i=>Math.floor(parseInt(c.slice(i,i+2),16)*.95).toString(16).padStart(2,"0")).join("");
  }
  return c;
}
function statusReadableInk(bg,ink){
  return isStatusColor(ink)&&statusContrast(bg,ink)>=4.5?ink:statusWhite;
}
let badgeShop,badgeJobs,badgeColors,badgeInks;
function currentBadgeColors(){
  if(badgeShop===S&&badgeJobs===jobs)return badgeColors;
  const colors=new Map(),used=new Set();
  for(const {n,c} of S.statuses){
    if(isStatusColor(c)){const bg=statusDarkColor(c);if(!used.has(bg)){colors.set(n,bg);used.add(bg);}}
  }
  const names=[...new Set([...S.statuses.map(x=>x.n),...jobs.map(j=>j.status)].filter(Boolean))].sort();
  for(const n of names)if(!colors.has(n)){const c=freeStatusColor(used,statusHash(n));colors.set(n,c);used.add(c);}
  badgeShop=S;badgeJobs=jobs;badgeColors=colors;badgeInks=new Map(S.statuses.map(s=>[s.n,statusReadableInk(colors.get(s.n)||statusBase,s.ink)]));return colors;
}
function repairBadge(status){
  const color=currentBadgeColors().get(status)||statusBase;
  return `<span class="badge" style="background:${color};color:${badgeInks.get(status)||statusWhite}">${esc(status||"—")}</span>`;
}
function newStatusColor(){
  const used=new Set([...currentBadgeColors().values(),...Array.from(document.querySelectorAll('#status-settings-list input[type="color"]'),input=>input.value.toLowerCase())]);
  return freeStatusColor(used);
}
function repairRow(j){
  const [v,caption]=rMoment(j,repairGroup);const date=fmtLao(v);
  return `<button type="button" class="repair-row" data-bucket="${rClass(j)}" data-job="${esc(j.id)}" onclick="go('det',this.dataset.job)">
    <span class="repair-meta"><b>${esc(j.code)}</b><small>${date?caption+" "+date:"ບໍ່ມີວັນທີ"}</small></span>
    <span class="repair-person"><b>${esc(j.cname||"—")}</b><small>${[j.brand,j.model].filter(Boolean).map(esc).join(" ")}</small></span>
    <span class="repair-status">${repairBadge(j.status)} <span aria-hidden="true">›</span></span></button>`;
}
function rows(){
  const tiles=$("#repairTiles");if(tiles){tiles.innerHTML=rSummary();const c=repairSummaryCounts().cancelled, note=$("#repairCancelled");note.hidden=!loaded||!c;note.textContent=c+" ເຄື່ອງທີ່ຍົກເລີກ ລວມຢູ່ໃນ «ງານທັງໝົດ»";return}
  const e=$("#tb");if(!e)return;
  const results=filt().filter(j=>inRGroup(j,repairGroup)).sort((a,b)=>{
    const d=millis(rMoment(b,repairGroup)[0])-millis(rMoment(a,repairGroup)[0]);
    if(!Number.isFinite(d)&&d)return d;
    return (repairSort==="old"?-d:d)||numOf(b)-numOf(a);
  });
  $("#repairResultCount").textContent=loaded?results.length+" ເຄື່ອງ":"";
  e.innerHTML=results.map(repairRow).join("")||`<p class="repair-empty">${loaded?"ບໍ່ພົບລາຍການ":"ກຳລັງໂຫຼດຂໍ້ມູນ…"}</p>`;
}
function chooseRepairGroup(k){
  repairGroup=Object.hasOwn(RG,k)?k:"";q="";fs="";repairSort="new";go("jobs");
  $("#repairHeading")?.focus({preventScroll:true});
}
function vJobs(){
  const add=`<button class="btn big repair-new" onclick="go('form')">+ ຮັບເຄື່ອງໃໝ່</button>`;
  const overlay=repairGroup&&RG[repairGroup];
  $("#m").innerHTML='<div class="repair-view">'+(overlay?`<section class="card repair-section">
    <button class="btn g repair-back" onclick="chooseRepairGroup('')">← ກັບໄປໜ້າສະຫຼຸບ</button>
    <header class="repair-title"><h2 id="repairHeading" tabindex="-1">${overlay.title}</h2><strong id="repairResultCount" aria-live="polite"></strong></header>
    <input id="qi" aria-label="ຄົ້ນຫາງານ" placeholder="ຄົ້ນຫາ: ຊື່ / ເບີໂທ / ລະຫັດ" value="${esc(q)}" oninput="setq(this.value)">
    <div class="repair-filters"><select aria-label="ສະຖານະ" onchange="setfs(this.value)"><option value="">ທຸກສະຖານະ</option>${[...new Set([...S.statuses.map(s=>s.n),...jobs.map(j=>j.status)].filter(n=>n&&inRGroup({status:n},repairGroup)))].map(n=>`<option ${fs===n?"selected":""}>${esc(n)}</option>`).join("")}</select>
    <select aria-label="ຈັດລຽງວັນທີ" onchange="setso(this.value)"><option value="new">ວັນທີໃໝ່ກ່ອນ</option><option value="old" ${repairSort==="old"?"selected":""}>ວັນທີເກົ່າກ່ອນ</option></select></div>
    <div id="tb"></div></section>`:
    `<section class="card repair-section"><div class="repair-kicker">SL-MOBILE · ວຽກສ້ອມ</div>
    <h2 id="repairHeading" tabindex="-1">ສະຫຼຸບງານທັງໝົດ</h2><p>ແຕະບັດເພື່ອເບິ່ງລາຍຊື່ ແລະ ລາຍລະອຽດແຕ່ລະເຄື່ອງ</p>
    <div id="repairTiles" class="repair-tiles"></div><small id="repairCancelled" hidden></small></section>`)+add+"</div>";
  rows();
}
const setq=v=>{q=v;rows()},setfs=v=>{fs=v;rows()},setso=v=>{repairSort=v==="old"?"old":"new";rows()};

// Monthly gate: one successful export per shop; only a period marker is saved to settings.
let repairSignedIn=false,shopReady=false,monthlySourceReady=false,monthlyBusy=false,monthlyShown="";
const firstGateMonth="2027-01";
const monthNeeded=()=>toLaoMonth()<firstGateMonth?"":previousLaoMonth();
const monthLabel=p=>p.split("-").reverse().join("/");
const monthJobs=p=>jobs.filter(j=>validDate(j.date)&&toLaoMonth(new Date(j.date))===p)
  .sort((a,b)=>Date.parse(b.date)-Date.parse(a.date)||numOf(b)-numOf(a));
function refreshMonthlyGate(){
  const app=$("#app"),el=$("#monthlyGate"),period=monthNeeded();
  const needs=!!(repairSignedIn&&period&&(!shopReady||S.monthlyReportPeriod!==period));
  app.inert=needs;el.hidden=!needs;
  if(!needs){monthlyShown="";return;}
  if(monthlyShown!==period){
    monthlyShown=period;
    el.innerHTML=`<section class="card month-card"><div class="month-symbol" aria-hidden="true">↓</div><div class="repair-kicker">SL-MOBILE · ລາຍງານປະຈຳເດືອນ</div>
    <h2 id="monthTitle" tabindex="-1">ສະຫຼຸບເດືອນ ${monthLabel(period)}</h2>
    <p>ດາວໂຫຼດໄຟລ໌ Excel ຂອງເດືອນກ່ອນ ແລ້ວລະບົບຈະເປີດໃຫ້ໃຊ້ງານຕໍ່ອັດຕະໂນມັດ.</p>
    <div class="month-count"><b id="monthJobCount">–</b><span>ເຄື່ອງທີ່ຮັບເຂົ້າ</span></div>
    <button id="monthDownload" class="btn big" type="button" onclick="downloadPreviousMonth()">↓ ດາວໂຫຼດ Excel</button>
    <p id="monthInfo" role="status"></p><button class="btn g" onclick="logout()">ອອກຈາກລະບົບ</button></section>`;
    $("#monthTitle").focus();
  }
  const b=$("#monthDownload");b.disabled=!shopReady||!monthlySourceReady||monthlyBusy;
  $("#monthJobCount").textContent=loaded?monthJobs(period).length:"–";
  if(!shopReady||!monthlySourceReady)$("#monthInfo").textContent="ກຳລັງໂຫຼດຂໍ້ມູນ…";
  else if(!b.disabled&&$("#monthInfo").textContent==="ກຳລັງໂຫຼດຂໍ້ມູນ…")$("#monthInfo").textContent="";
}
async function downloadPreviousMonth(){
  const period=monthNeeded(),info=$("#monthInfo");
  if(!period||!shopReady||!monthlySourceReady||monthlyBusy||S.monthlyReportPeriod===period||!info)return;
  if(typeof XLSX==="undefined"){info.textContent="ໂຫຼດ Excel ບໍ່ໄດ້ · ກວດອິນເຕີເນັດແລ້ວລອງໃໝ່";return;}
  monthlyBusy=true;refreshMonthlyGate();info.textContent="";
  try{
    const L=monthJobs(period),book=XLSX.utils.book_new(),header=["ລະຫັດງານ","ວັນຮັບເຂົ້າ","ຊື່ລູກຄ້າ","ຍີ່ຫໍ້ / ລຸ້ນ","ສະຖານະ","ວັນສ້ອມສຳເລັດ","ວັນຮັບຄືນ"];
    const items=L.map(j=>[j.code,fmtLao(j.date),j.cname,[j.brand,j.model].filter(Boolean).join(" "),j.status,
      fmtLao(latestStatusDate(j,s=>rStatusGroup(s)==="complete")||latestStatusDate(j,s=>rStatusGroup(s)==="ready")),fmtLao(latestStatusDate(j,s=>rStatusGroup(s)==="picked"))].map(x=>x??""));
    const counts=[["ລາຍງານປະຈຳເດືອນ",period],["ງານທັງໝົດ",L.length],
      ...["active","complete","ready","picked","cancelled"].map(k=>[RG[k]?.title||RCANCEL,L.filter(j=>rClass(j)===k).length])];
    const data=XLSX.utils.aoa_to_sheet([header,...items]);data["!cols"]=[14,14,27,26,32,16,16].map(wch=>({wch}));
    if(L.length)data["!autofilter"]={ref:"A1:G"+(L.length+1)};
    const sum=XLSX.utils.aoa_to_sheet(counts);sum["!cols"]=[{wch:36},{wch:16}];
    XLSX.utils.book_append_sheet(book,sum,"ສະຫຼຸບ");XLSX.utils.book_append_sheet(book,data,"ລາຍການງານ");
    XLSX.writeFile(book,"SL-Mobile_"+period+".xlsx");
    info.textContent="ເລີ່ມດາວໂຫຼດ Excel ແລ້ວ…";
    try{await setDoc(SH,{monthlyReportPeriod:period},{merge:true});}
    catch(e){info.textContent="ເລີ່ມດາວໂຫຼດແລ້ວ ແຕ່ຢືນຢັນບໍ່ໄດ້ · ກວດອິນເຕີເນັດແລ້ວລອງໃໝ່";return;}
    S.monthlyReportPeriod=period;refreshMonthlyGate();toast("ເລີ່ມດາວໂຫຼດ Excel ແລ້ວ · ໃຊ້ງານຕໍ່ໄດ້");
  }catch(e){info.textContent="ສ້າງ Excel ບໍ່ສຳເລັດ · ລອງໃໝ່";}
  finally{monthlyBusy=false;refreshMonthlyGate();}
}
setInterval(refreshMonthlyGate,30000);
addEventListener("focus",refreshMonthlyGate);
document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshMonthlyGate();});

// ---- ภาพรวม ----
let dashMonth="",dashLegacy=false;
function dashMonths(month){
  const [y,m]=month.split("-").map(Number);
  return Array.from({length:6},(_,i)=>{
    const d=new Date(Date.UTC(y,m-1+i-5,1));
    return d.getUTCFullYear()+"-"+String(d.getUTCMonth()+1).padStart(2,"0");
  });
}
function dashPhones(rows){
  const phones=new Set();let skipped=0;
  for(const j of rows){
    const digits=String(j.phone??"").replace(/\D/g,"").replace(/^00856(?=\d{8,})|^856(?=\d{8,})|^0(?=\d{8,})/,"");
    if(digits.length>=7)phones.add(digits);else skipped++;
  }
  return {unique:phones.size,skipped};
}
function dashServices(rows){
  const count=new Map();
  for(const j of rows){
    const old=String(j.issue??"").trim();
    const labels=Array.isArray(j.issues)&&j.issues.length?j.issues:S.issues.includes(old)?[old]:old.split(/[,،]/);
    const distinct=new Map();
    for(const label of labels){const v=String(label??"").trim(),key=choiceNorm(v);if(key&&!distinct.has(key))distinct.set(key,v);}
    for(const [key,label] of distinct){const e=count.get(key)||{label,n:0};e.n++;count.set(key,e);}
  }
  return [...count.values()].sort((a,b)=>b.n-a.n||a.label.localeCompare(b.label,"lo"));
}
function changeDashMonth(v){if(!/^\d{4}-(0[1-9]|1[0-2])$/.test(v))return;dashMonth=v;vDash();}
function setDashLegacy(v){dashLegacy=!!v;}
function dashMonthly(){
  const now=toLaoMonth(),selected=dashMonth||now,calendar=dashMonths(now),periods=calendar.includes(selected)?calendar:dashMonths(selected);
  // One pass over the jobs gives every bar its received-month count.
  const monthCount=Object.fromEntries(periods.map(p=>[p,0]));const rows=[];
  for(const j of jobs){if(!validDate(j.date))continue;const p=toLaoMonth(new Date(j.date));if(Object.hasOwn(monthCount,p))monthCount[p]++;if(p===selected)rows.push(j);}
  const max=Math.max(1,...Object.values(monthCount)),people=dashPhones(rows),top=dashServices(rows).slice(0,5);
  return `<section class="card repair-month-dash"><div class="repair-kicker">SL-MOBILE · ພາບລວມ</div>
    <div class="dash-topline"><div><h2>ສະຫຼຸບລາຍເດືອນ</h2><small>ນັບຕາມວັນຮັບເຄື່ອງ · ເວລາລາວ</small></div><div class="dash-month-picker"><span aria-hidden="true">${monthLabel(selected)} ▾</span><input type="month" aria-label="ເລືອກເດືອນ" id="repairDashMonth" value="${selected}" onchange="changeDashMonth(this.value)"></div></div>
    <div class="dash-chart" aria-label="ຈຳນວນງານຮັບເຂົ້າ 6 ເດືອນ">
    ${periods.map(p=>`<button type="button" data-month="${p}" aria-pressed="${p===selected}" aria-label="${monthLabel(p)} · ${monthCount[p]} ງານ" onclick="changeDashMonth(this.dataset.month)">
      <span class="dash-bar-count">${loaded?monthCount[p]:"–"}</span><span class="dash-bar-space" aria-hidden="true"><i style="height:${Math.round(100*monthCount[p]/max)}%"></i></span><small>${p.slice(5)}/${p.slice(2,4)}</small></button>`).join("")}</div>
    <div class="dash-kpis">
      <div><strong id="dashJobCount">${loaded?rows.length:"–"}</strong><small>ງານຮັບເຂົ້າ</small></div>
      <div><strong id="dashCustomerCount">${loaded?people.unique:"–"}</strong><small>ລູກຄ້າ (ນັບຕາມເບີໂທ)</small></div>
    </div>
    ${loaded&&people.skipped?`<small class="detail-empty">ບໍ່ລວມ ${people.skipped} ງານທີ່ບໍ່ມີເບີໂທຊັດເຈນໃນຍອດລູກຄ້າ</small>`:""}
    <h3>ບໍລິການຍອດນິຍົມ</h3>
    ${top.length?`<ol class="dash-services">${top.map(({label,n},i)=>`<li><b>${i+1}</b><span>${esc(label)}</span><strong>${n} ງານ</strong></li>`).join("")}</ol>`:`<p class="detail-empty">${loaded?"ບໍ່ມີບໍລິການໃນເດືອນນີ້":"ກຳລັງໂຫຼດຂໍ້ມູນ…"}</p>`}
    </section>`;
}
function vDash(){
  const c=S.statuses.map(x=>[x.n,currentBadgeColors().get(x.n)||statusBase,jobs.filter(j=>j.status===x.n).length]),all=dsel.size===S.statuses.length&&dsel.size>0;
  const L=sortJ(all?jobs:jobs.filter(j=>dsel.has(j.status)));
  $("#m").innerHTML=`<button class="btn big" onclick="go('form')">+ ຮັບເຄື່ອງໃໝ່</button>${dashMonthly()}<details class="card detail-fold" ontoggle="setDashLegacy(this.open)" ${dashLegacy?"open":""}><summary><b>ພາບລວມຕາມສະຖານະ</b><span>ເບິ່ງ</span></summary><div class="detail-fold-content"><div class="grid"><div class="stat${all?" on":""}" style="border-left-color:#12306b" onclick="dall()"><b>${jobs.length}</b><span>ທັງໝົດ</span></div>${c.map(x=>`<div class="stat${dsel.has(x[0])?" on":""}" style="border-left-color:${x[1]}" data-s="${esc(x[0])}" onclick="dtg(this.dataset.s)"><b>${x[2]}</b><span>${repairBadge(x[0])}</span></div>`).join("")}</div>
<div class="card" style="margin-top:12px">${dsel.size?`<b>${L.length} ງານ</b>`+L.slice(0,200).map(jrow).join(""):'<span style="color:var(--mu)">ແຕະບັດສະຖານະ (ເລືອກໄດ້ຫຼາຍອັນ) ເພື່ອເບິ່ງລາຍຊື່ງານ — ແຕະ "ທັງໝົດ" ເພື່ອເບິ່ງທຸກງານ</span>'}</div></div></details>`;
}
const dtg=n=>{dsel.has(n)?dsel.delete(n):dsel.add(n);vDash()},dall=()=>{if(dsel.size===S.statuses.length)dsel.clear();else S.statuses.forEach(x=>dsel.add(x.n));vDash()};

// ---- ฟอร์มรับเครื่อง ----
function chips(id,list,sel,multi,col){
  const all=[...list,...sel.filter(v=>!list.includes(v))];
  return`<div class="chips" id="${id}" data-m="${multi?1:0}">${all.map(v=>`<button type="button" class="chip${col?" sw":""}${sel.includes(v)?" on":""}" data-v="${esc(v)}" onclick="tg(this)">${col?`<i style="background:${esc((S.colors.find(c=>c.n===v)||{c:"#ccc"}).c)}"></i>`:""}${esc(v)}</button>`).join("")||'<span style="color:var(--mu);font-size:13px">ຍັງບໍ່ມີ — ກົດ ＋ ເພື່ອເພີ່ມ</span>'}</div>`}
const pl=(k,t)=>`<label>${t} <a class="pl" onclick="qt('${k}')">＋</a></label><div class="inl qr" id="qr_${k}" style="display:none"><input id="qa_${k}" placeholder="ຊື່ໃໝ່..." onkeydown="if(event.key==='Enter'){event.preventDefault();qa('${k}')}"><button type="button" class="btn" onclick="qa('${k}')">ເພີ່ມ</button></div>`;
function tg(b){const p=b.parentElement;if(p.dataset.m==="1")b.classList.toggle("on");else{const was=b.classList.contains("on");p.querySelectorAll(".chip").forEach(x=>x.classList.remove("on"));if(!was)b.classList.add("on")}
  const i=$("#search_"+p.id);if(i){if(i.value.trim()&&choiceMatch(b.dataset.v,i.value))i.value="";filterChoices(p.id)}
}
const getSel=id=>[...document.querySelectorAll("#"+id+" .chip.on")].map(b=>b.dataset.v);
// Searchable multi-select: keep selected items visible and preserve configured order.
const choiceKeys={g_issues:"issues",g_conds:"conds",g_s2:"foundL",g_s3:"afterL"};
const choiceNorm=v=>String(v||"").normalize("NFKC").toLowerCase().replace(/[\s\p{P}]+/gu,"");
function choiceMatch(v,q){const a=choiceNorm(v),b=choiceNorm(q);return !b||a.includes(b)}
// Job entries and reusable presets are intentionally independent.
function chosenMarkup(id,items){return items.map(v=>`<button type="button" class="chip on" data-v="${esc(v)}" onclick="removeChosen('${id}',this)" title="ລົບອອກຈາກງານນີ້">${esc(v)} ×</button>`).join("")||'<small class="choice-hint">ຍັງບໍ່ໄດ້ເລືອກ</small>'}
function chosenItems(id){return [...document.querySelectorAll("#chosen_"+id+" .chip")].map(b=>b.dataset.v)}
function presetMarkup(id,list,selected=[]){return list.map(v=>`<button type="button" class="chip${selected.includes(v)?" on":""}" aria-pressed="${selected.includes(v)}" data-v="${esc(v)}" onclick="pickPreset('${id}',this)">${esc(v)}</button>`).join("")||'<small class="choice-hint">ຍັງບໍ່ມີຕົວເລືອກ</small>'}
function manageMarkup(id,list){return list.map(v=>`<div class="preset-row"><span>${esc(v)}</span><button type="button" class="btn r" data-v="${esc(v)}" onclick="deletePreset('${id}',this)">ລົບ</button></div>`).join("")||'<small class="choice-hint">ຍັງບໍ່ມີຕົວເລືອກ</small>'}
function choiceBox(id,k,title,sel){
  return `<section class="choice-box"><label for="search_${id}">${title}</label><div class="choice-search"><input id="search_${id}" type="text" autocomplete="off" placeholder="ພິມອາການ ຫຼື ຄົ້ນຫາ..." aria-label="${esc(title)}" oninput="filterChoices('${id}')" onkeydown="if(event.key==='Enter'&&!event.isComposing)event.preventDefault()"><small class="choice-hint" id="hint_${id}" aria-live="polite">ພິມແລ້ວກົດບັນທຶກໄດ້ເລີຍ — ສະເພາະງານນີ້</small></div><label>ຕົວເລືອກປະຈຳ (ກົດເລືອກ)</label><div class="chips" id="${id}">${presetMarkup(id,S[k],sel)}</div><label>ລາຍການທີ່ເລືອກສຳລັບງານນີ້</label><div class="chips" id="chosen_${id}">${chosenMarkup(id,sel)}</div><details class="preset-manager"><summary>⚙ ຈັດການຕົວເລືອກປະຈຳ (+ / ລົບ)</summary><small class="choice-hint">ເພີ່ມ ຫຼື ລົບສະເພາະຕົວເລືອກ — ບໍ່ປ່ຽນງານລູກຄ້າ</small><div class="inl"><input id="preset_${id}" placeholder="ຊື່ຕົວເລືອກໃໝ່..." onkeydown="if(event.key==='Enter'&&!event.isComposing){event.preventDefault();addPreset('${id}')} "><button type="button" class="btn" onclick="addPreset('${id}')">+ ບັນທຶກ</button></div><div id="manage_${id}" class="preset-list">${manageMarkup(id,S[k])}</div></details></section>`;
}
function filterChoices(id){
  const i=$("#search_"+id),g=$("#"+id);if(!i||!g)return;
  const q=i.value.trim(),selected=chosenItems(id);let matches=0;
  for(const b of g.querySelectorAll(".chip")){
    const hit=choiceMatch(b.dataset.v,q);if(hit)matches++;
    b.hidden=!!q&&!hit;b.classList.toggle("on",selected.includes(b.dataset.v));b.setAttribute("aria-pressed",String(selected.includes(b.dataset.v)));
  }
  $("#hint_"+id).textContent=q?(matches?"ພົບ "+matches+" ລາຍການ — ກົດເລືອກ ຫຼື ບັນທຶກຂໍ້ຄວາມທີ່ພິມ":"ບໍ່ພົບຕົວເລືອກ — ບັນທຶກຂໍ້ຄວາມທີ່ພິມໄດ້ເລີຍ"):"ພິມແລ້ວກົດບັນທຶກໄດ້ເລີຍ — ສະເພາະງານນີ້";
}
function setChosen(id,items){$("#chosen_"+id).innerHTML=chosenMarkup(id,items);filterChoices(id);if(view==="det")dz()}
function pickPreset(id,b){const v=b.dataset.v,a=chosenItems(id),i=$("#search_"+id);if(!a.includes(v)&&i.value.trim()&&choiceMatch(v,i.value))i.value="";setChosen(id,a.includes(v)?a.filter(x=>x!==v):[...a,v])}
function removeChosen(id,b){setChosen(id,chosenItems(id).filter(x=>x!==b.dataset.v))}
function readChoices(id){const a=chosenItems(id),v=$("#search_"+id)?.value.trim();return v&&!a.includes(v)?[...a,v]:a}
async function changePreset(id,v,remove){
  const k=choiceKeys[id],g=$("#"+id);if(!k||!g||!v)return false;
  if(view==="det")dz();
  let list;
  if(!await save(()=>runTransaction(fdb,async tx=>{const snap=await tx.get(SH),old=normS(snap.exists()?snap.data():{})[k];list=remove?old.filter(x=>x!==v):old.includes(v)?old:[...old,v];tx.set(SH,{[k]:list},{merge:true})})))return false;
  S[k]=list;
  if($("#"+id)===g){g.innerHTML=presetMarkup(id,list);$("#manage_"+id).innerHTML=manageMarkup(id,list);filterChoices(id)}
  toast(remove?"ລົບຕົວເລືອກແລ້ວ":"ບັນທຶກຕົວເລືອກແລ້ວ");return true;
}
async function addPreset(id){const i=$("#preset_"+id),v=i?.value.trim();if(!v)return;if(await changePreset(id,v,false)&&i.value.trim()===v)i.value=""}
async function deletePreset(id,b){const v=b.dataset.v;if(confirm("ລົບຕົວເລືອກ "+v+" ? ງານເກົ່າຈະບໍ່ປ່ຽນ"))await changePreset(id,v,true)}
function opts(list,val,ph){const all=[...list,...(val&&!list.includes(val)?[val]:[])];return`<option value="">${ph}</option>`+all.map(v=>`<option ${v===val?"selected":""}>${esc(v)}</option>`).join("")}
const PC=[17,50,83];let pat=[],picCache={},saving=false;const P={1:{p:[],g:[]},2:{p:[],g:[]},3:{p:[],g:[]}};
function vForm(){
  const j=cur?jobs.find(x=>x.id===cur):{},v=k=>esc(j[k]||"");
  const is=j.issues||(j.issue?[j.issue]:[]),cs=j.conds||(j.cond?[j.cond]:[]),by=cur?(j.by||""):lsGet("lastBy");
  const st=cur?j.status:((S.statuses.find(s=>s.n==="ລໍຖ້າດຳເນີນການ")||S.statuses[0]).n);
  const num=cur?(parseInt((j.code||"").replace(/\D/g,""))||""):(jobs.reduce((a,x)=>Math.max(a,parseInt((x.code||"").replace(/\D/g,""))||0),0)+1);
  pat=[...(j.pattern||[])];P[1]={p:[],g:[]};
  $("#m").innerHTML=`<h2>${cur?"ແກ້ໄຂງານ "+esc(j.code):"ຮັບເຄື່ອງໃໝ່"}</h2><div class="card"><datalist id="dl">${[...new Map(jobs.map(x=>[x.phone,x])).values()].map(x=>`<option value="${esc(x.phone)}">${esc(x.cname)}</option>`).join("")}</datalist>
<label>ເລກງານ (ແກ້ໄຂໄດ້)</label><div class="inl"><span style="align-self:center;font-weight:700">${esc(S.prefix)}-</span><input id="f_code" inputmode="numeric" value="${num}" oninput="this.value=this.value.replace(/\D/g,'')"></div>
<hr><b>ລູກຄ້າ</b><div class="two"><div><label>ເບີໂທ * (ຕົວເລກເທົ່ານັ້ນ)</label><input id="f_phone" list="dl" inputmode="numeric" value="${v("phone")}" oninput="this.value=this.value.replace(/\D/g,'')" onchange="fill(this.value)"></div><div><label>ຊື່ລູກຄ້າ *</label><input id="f_cname" value="${v("cname")}"></div></div>
<label>ທີ່ຢູ່ (ບໍ່ບັງຄັບ)</label><input id="f_addr" value="${v("addr")}"><label>ໝາຍເຫດລູກຄ້າ</label><input id="f_cnote" value="${v("cnote")}">
<hr><b>ໂທລະສັບ</b><div class="two"><div>${pl("brands","ຍີ່ຫໍ້")}<select id="f_brand">${opts(S.brands,j.brand||"","— ເລືອກຍີ່ຫໍ້ —")}</select></div><div><label>ລຸ້ນ</label><input id="f_model" value="${v("model")}"></div></div>
<label>ສີ <a class="pl" onclick="qt('colors')">＋</a></label><div class="inl qr" id="qr_colors" style="display:none"><input type="color" id="qa_cc" value="#808080" style="max-width:60px;padding:2px"><input id="qa_colors" placeholder="ຊື່ສີ ເຊັ່ນ ຂຽວ" onkeydown="if(event.key==='Enter'){event.preventDefault();qac()}"><button type="button" class="btn" onclick="qac()">ເພີ່ມ</button></div>${chips("g_color",S.colors.map(c=>c.n),j.color?[j.color]:[],false,true)}
<label>ລະຫັດປົດລັອກໜ້າຈໍ (ຕົວເລກ / ຕົວອັກສອນ)</label><input id="f_lock" value="${v("lock")}">
<label>ຫຼື ລວດລາຍປົດລັອກ (ແຕ້ມໃສ່ກະດານນີ້)</label><div class="row" style="align-items:flex-end;flex-wrap:nowrap"><svg id="pad" viewBox="0 0 100 100" style="width:170px;height:170px;flex:none;min-width:0;touch-action:none;background:#f3f5f9;border:1px solid var(--bd);border-radius:12px"></svg><button type="button" class="btn g" style="flex:none" onclick="padClear()">ລ້າງ</button></div>
${choiceBox("g_issues","issues","ອາການເສຍ / ງານທີ່ໃຫ້ເຮັດ * (ເລືອກໄດ້ຫຼາຍອັນ)",is)}
${choiceBox("g_conds","conds","ສະພາບເຄື່ອງກ່ອນຮັບ",cs)}
<hr><div class="two"><div>${pl("staff","ຜູ້ຮັບເຄື່ອງ")}<select id="f_by">${opts(S.staff,by,S.staff.length?"— ເລືອກ —":"(ກົດ ＋ ເພື່ອເພີ່ມຊື່)")}</select></div><div><label>ສະຖານະ</label><select id="f_status">${S.statuses.map(s=>`<option ${st===s.n?"selected":""}>${esc(s.n)}</option>`).join("")}</select></div></div>
<label>ໝາຍເຫດເພີ່ມເຕີມ</label><textarea id="f_note">${v("note")}</textarea>
<hr><b>ຮູບສະພາບເຄື່ອງ (ຂັ້ນຕອນສຸດທ້າຍ)</b><div class="row" style="margin-top:6px"><button type="button" class="btn g" onclick="document.getElementById('cam').click()">📷 ຖ່າຍຮູບ</button><button type="button" class="btn g" onclick="document.getElementById('gal').click()">🖼 ເລືອກຮູບຈາກເຄື່ອງ</button></div>
<input type="file" id="cam" accept="image/*" capture="environment" style="display:none" onchange="addPics(this.files);this.value=''"><input type="file" id="gal" accept="image/*" multiple style="display:none" onchange="addPics(this.files);this.value=''">
<div class="chips" id="pics" style="gap:8px;margin-top:8px"></div>
<div class="row" style="margin-top:14px"><button class="btn" style="padding:13px;font-size:16px" onclick="saveJob()">✅ ຢືນຢັນ ບັນທຶກ</button><button class="btn g" onclick="${cur?`go('det','${cur}')`:`go('jobs')`}">ຍົກເລີກ</button></div></div>`;
  drawPad();setupPad();drawPics();if(cur)loadPics(cur);
}
// ลวดลายปลดล็อก
const drawPad=()=>{const p=$("#pad");if(p)p.innerHTML=patInner(pat,true)};
function setupPad(){const p=$("#pad");let down=false;
  const hit=e=>{const r=p.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*100,y=(e.clientY-r.top)/r.height*100;for(let i=1;i<=9;i++)if(Math.hypot(x-PC[(i-1)%3],y-PC[Math.floor((i-1)/3)])<14)return i;return 0};
  const add=i=>{if(!i||pat.includes(i))return;const l=pat[pat.length-1];if(l){const r1=Math.floor((l-1)/3),c1=(l-1)%3,r2=Math.floor((i-1)/3),c2=(i-1)%3;if((r1-r2)%2===0&&(c1-c2)%2===0&&!(r1===r2&&c1===c2)){const m=((r1+r2)/2)*3+(c1+c2)/2+1;if(!pat.includes(m))pat.push(m)}}pat.push(i);drawPad()};
  p.onpointerdown=e=>{e.preventDefault();p.setPointerCapture(e.pointerId);pat=[];down=true;drawPad();add(hit(e))};
  p.onpointermove=e=>{if(down)add(hit(e))};p.onpointerup=p.onpointercancel=()=>{down=false};}
const padClear=()=>{pat=[];drawPad()};
// รูปภาพ
function resize(f){return new Promise((ok,no)=>{const u=URL.createObjectURL(f),im=new Image();im.onload=()=>{const k=Math.min(1,960/Math.max(im.width,im.height)),c=document.createElement("canvas");c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext("2d").drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);let q=.62,d=c.toDataURL("image/jpeg",q);while(d.length>520000&&q>.3){q-=.1;d=c.toDataURL("image/jpeg",q)}ok(d)};im.onerror=()=>{URL.revokeObjectURL(u);no(new Error("img"))};im.src=u})}
async function addPics(fs,st=1){const a=P[st].p;for(const f of fs){if(a.length>=6){toast("ສູງສຸດ 6 ຮູບຕໍ່ຂັ້ນຕອນ");break}try{a.push({d:await resize(f)})}catch(e){toast("ອ່ານຮູບບໍ່ໄດ້")}}drawPics(st)}
function drawPics(st=1){const e=$("#pics"+(st>1?st:""));if(e)e.innerHTML=P[st].p.map((p,i)=>`<div class="ph"><img src="${p.d}"><b onclick="rmPic(${i},${st})">×</b></div>`).join("")}
function rmPic(i,st=1){const p=P[st].p[i];if(p.id)P[st].g.push(p.id);P[st].p.splice(i,1);drawPics(st)}
const phLoad=async id=>{if(!picCache[id]){const s=await getDocs(collection(fdb,"jobs",id,"photos"));picCache[id]=s.docs.map(d=>({id:d.id,d:d.data().d,t:d.data().t||"",s:d.data().s||1})).sort((a,b)=>a.t.localeCompare(b.t));cnt(s.size)}return picCache[id]};
async function loadPics(id){try{const L=await phLoad(id);if(view==="form"&&cur===id){P[1].p=[...L.filter(p=>p.s===1).map(p=>({id:p.id,d:p.d})),...P[1].p.filter(x=>!x.id)];drawPics(1)}}catch(e){}}
async function showPics(id){try{const L=await phLoad(id);if(view!=="det"||cur!==id)return;const a=L.filter(p=>p.s===1);
  if(a.length&&$("#phc")){$("#phc").hidden=false;$("#phl").innerHTML=a.map(p=>`<div class="ph"><img src="${p.d}" onclick="viewPic('${p.id}')"></div>`).join("")}
  for(const n of[2,3]){if(!$("#pics"+n))continue;P[n]={p:L.filter(p=>p.s===n).map(p=>({id:p.id,d:p.d})),g:[]};drawPics(n)}}catch(e){}}
function viewPic(pid){const p=(picCache[cur]||[]).find(x=>x.id===pid);if(!p)return;const d=document.createElement("div");d.style.cssText="position:fixed;inset:0;background:rgba(0,0,0,.88);z-index:30;display:flex;align-items:center;justify-content:center";d.onclick=()=>d.remove();d.innerHTML=`<img src="${p.d}" style="max-width:96vw;max-height:96vh">`;document.body.appendChild(d)}
async function savePics(id,st=1){const o=P[st];for(const g of o.g)await deleteDoc(doc(fdb,"jobs",id,"photos",g));for(const p of o.p.filter(x=>!x.id))await setDoc(doc(collection(fdb,"jobs",id,"photos")),{d:p.d,t:new Date().toISOString(),s:st});o.g=[];delete picCache[id]}
// ขั้นตอน 2 / 3
const dz=(part)=>{dirty=true;if(part)detailEdits.add(part)};
function stepCard(j,n){
  const k=n===2?"foundL":"afterL",t=n===2?"ຜົນກວດຫຼັງແກະເຄື່ອງ":"ສະພາບຫຼັງສ້ອມ",d=j["step"+n]||{};
  return `<section class="card detail-section"><h2>ຂັ້ນຕອນ ${n}: ${t}</h2><div id="detail-step${n}-current">${detailStepRecap(d)}</div>
  <details class="detail-inline-edit" id="detail-step${n}-edit" data-detail-fold><summary id="detail-step${n}-toggle">${detailStepLabel(n,d)}</summary>
  <div class="detail-editor" oninput="dz('step${n}')" onclick="dz('step${n}')">
${choiceBox("g_s"+n,k,"ຕິກລາຍການ",d.items||[])}
<label>ໝາຍເຫດ (ລູກຄ້າເຫັນຂໍ້ຄວາມນີ້ໃນໜ້າສະຖານະ)</label><textarea id="sn${n}">${esc(d.note||"")}</textarea>
<label>ຮູບ</label><div class="row"><button type="button" class="btn g" onclick="document.getElementById('cam${n}').click()">📷 ຖ່າຍຮູບ</button><button type="button" class="btn g" onclick="document.getElementById('gal${n}').click()">🖼 ເລືອກຮູບ</button></div>
<input type="file" id="cam${n}" accept="image/*" capture="environment" style="display:none" onchange="addPics(this.files,${n});this.value=''"><input type="file" id="gal${n}" accept="image/*" multiple style="display:none" onchange="addPics(this.files,${n});this.value=''">
<div class="chips" id="pics${n}" style="gap:8px;margin-top:8px"></div>
<button class="btn" data-job="${esc(j.id)}" onclick="saveStep(this.dataset.job,${n})">ບັນທຶກຂັ້ນຕອນ ${n}</button></div></details></section>`;
}
async function saveStep(id,n){const j=jobs.find(x=>x.id===id);if(!j)return;
  const st={items:readChoices("g_s"+n),note:$("#sn"+n).value.trim(),t:new Date().toISOString()};
  if(await save(async()=>{await updateDoc(J(id),{["step"+n]:st,log:[...(j.log||[]),{t:st.t,f:["ຂັ້ນຕອນ "+n]}]});await savePics(id,n)})){await syncQ({...j,["step"+n]:st});finishDetailEdit("step"+n,id,{["step"+n]:st});toast("ບັນທຶກຂັ້ນຕອນ "+n+" ແລ້ວ")}}
// เพิ่มรายการในหน้ารับเครื่อง
const QA={foundL:["chip","g_s2"],afterL:["chip","g_s3"],brands:["sel","f_brand"],staff:["sel","f_by"],issues:["chip","g_issues"],conds:["chip","g_conds"]};
function qt(k){const r=$("#qr_"+k);r.style.display=r.style.display==="none"?"flex":"none";if(r.style.display==="flex")$("#qa_"+k).focus()}
async function qa(k){
  const i=$("#qa_"+k),v=i.value.trim();if(!v)return;
  if(!S[k].includes(v)){if(!await save(()=>setDoc(SH,{...S,[k]:[...S[k],v]})))return;if(!S[k].includes(v))S[k]=[...S[k],v]}
  i.value="";const[t,id]=QA[k],el=$("#"+id);
  if(t==="sel"){if(![...el.options].some(o=>o.value===v))el.add(new Option(v,v));el.value=v}
  else{const ex=[...el.querySelectorAll(".chip")].find(b=>b.dataset.v===v);if(ex)ex.classList.add("on");else{const h=el.querySelector("span");if(h)h.remove();el.insertAdjacentHTML("beforeend",`<button type="button" class="chip on" data-v="${esc(v)}" onclick="tg(this)">${esc(v)}</button>`)}}
  if($("#search_"+id)){ $("#search_"+id).value="";filterChoices(id)}
}
async function qac(){const n=$("#qa_colors").value.trim(),c=$("#qa_cc").value;if(!n)return;
  if(!S.colors.some(x=>x.n===n)){const a=[...S.colors,{n,c}];if(!await save(()=>setDoc(SH,{...S,colors:a})))return;if(!S.colors.some(x=>x.n===n))S.colors=a}
  $("#qa_colors").value="";const el=$("#g_color");el.querySelectorAll(".chip").forEach(b=>b.classList.remove("on"));
  const ex=[...el.querySelectorAll(".chip")].find(b=>b.dataset.v===n);if(ex)ex.classList.add("on");else el.insertAdjacentHTML("beforeend",`<button type="button" class="chip sw on" data-v="${esc(n)}" onclick="tg(this)"><i style="background:${esc(c)}"></i>${esc(n)}</button>`)}
const fill=p=>{const o=jobs.find(x=>x.phone===p);if(o&&!$("#f_cname").value){$("#f_cname").value=o.cname||"";$("#f_addr").value=o.addr||""}};
async function saveJob(){
  if(saving)return;
  const o={};["phone","cname","addr","cnote","brand","model","lock","by","status","note"].forEach(k=>o[k]=$("#f_"+k).value.trim());
  o.phone=o.phone.replace(/\D/g,"");o.color=getSel("g_color")[0]||"";
  o.issues=readChoices("g_issues");o.issue=o.issues.join(", ");o.conds=readChoices("g_conds");o.cond=o.conds.join(", ");o.pattern=[...pat];
  if(!o.phone||!o.cname||!o.issues.length){toast("ກະລຸນາໃສ່ເບີໂທ, ຊື່ ແລະ ເລືອກອາການເສຍ");return}
  const n=parseInt($("#f_code").value,10);if(!n||n<1){toast("ກະລຸນາໃສ່ເລກງານ");return}
  o.code=S.prefix+"-"+String(n).padStart(5,"0");
  if(jobs.some(x=>numOf(x)===n&&x.id!==cur)){toast("ເລກງານ "+o.code+" ມີແລ້ວ");return}
  if(o.by)lsSet("lastBy",o.by);
  saving=true;
  try{
    const now=new Date().toISOString(),s=x=>Array.isArray(x)?x.join("|"):String(x||"");
    if(cur){const j=jobs.find(x=>x.id===cur),h=[...(j.hist||[])];if(o.status!==j.status)h.push({s:o.status,t:now});
      const ch=Object.keys(o).filter(k=>!["status","issue","cond"].includes(k)).filter(k=>s(j[k])!==s(o[k])).map(k=>LBL[k]||k);
      const log=ch.length?[...(j.log||[]),{t:now,f:ch}]:(j.log||[]);
      if(await save(async()=>{await updateDoc(J(cur),{...o,hist:h,log});await savePics(cur)})){await syncQ({...j,...o,hist:h});toast("ບັນທຶກແລ້ວ");go("det",cur)}}
    else{const ref=doc(collection(fdb,"jobs")),hist=[{s:o.status,t:now}];
      if(await save(async()=>{await setDoc(ref,{...o,date:now,hist,log:[],acct:[]});await savePics(ref.id)})){await syncQ({...o,id:ref.id,date:now,hist});toast("ບັນທຶກແລ້ວ "+o.code);go("det",ref.id);askTech(ref.id)}}
  }finally{saving=false}
}
// มอบหมายช่าง
function closeMd(){const m=$("#md");if(m)m.remove()}
function askTech(id){closeMd();const md=document.createElement("div");md.id="md";md.style.cssText="position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:20;display:flex;align-items:center;justify-content:center;padding:14px";
  md.innerHTML=`<div class="card" style="width:min(420px,100%);max-height:90vh;overflow:auto;margin:0"><b style="font-size:18px">ເຄື່ອງນີ້ໃຫ້ໃຜເຮັດ?</b><div class="chips" style="margin-top:10px;gap:8px">${S.staff.map(n=>`<button class="chip sw" data-v="${esc(n)}" onclick="setTech('${id}',this.dataset.v)">🔧 ${esc(n)}</button>`).join("")||'<span style="color:var(--mu)">ຍັງບໍ່ມີຊື່ — ເພີ່ມດ້ານລຸ່ມ</span>'}</div>
<div class="inl" style="margin-top:12px"><input id="mt_n" placeholder="＋ ເພີ່ມຊື່ໃໝ່" onkeydown="if(event.key==='Enter')mtAdd('${id}')"><button class="btn g" onclick="mtAdd('${id}')">ເພີ່ມ</button></div>
<button class="btn g" style="width:100%;margin-top:12px" onclick="closeMd()">ບໍ່ມອບໃຫ້ໃຜ / ປິດ</button></div>`;document.body.appendChild(md)}
async function setTech(id,n){const j=jobs.find(x=>x.id===id);if(!j){closeMd();return}
  if(await save(()=>updateDoc(J(id),{tech:n,log:[...(j.log||[]),{t:new Date().toISOString(),f:[n?"ມອບໃຫ້ "+n:"ຍົກເລີກການມອບໝາຍ"]}]}))){closeMd();toast(n?"ມອບໃຫ້ "+n+" ແລ້ວ":"ຍົກເລີກແລ້ວ")}}
async function mtAdd(id){const i=$("#mt_n"),v=i.value.trim();if(!v)return;if(!S.staff.includes(v)){if(!await save(()=>setDoc(SH,{...S,staff:[...S.staff,v]})))return}setTech(id,v)}
const chTech=id=>setTech(id,$("#tc").value);
// ---- รายละเอียดงาน ----
const doneDate=j=>{const h=[...(j.hist||[])].reverse().find(x=>DONE.includes(tn(x.s)));return h?h.t:""};
const workHistory=j=>[...(j.hist||[]).map(h=>[h.t,"ສະຖານະ → "+tn(h.s)]),...(j.log||[]).map(l=>[l.t,"ແກ້ໄຂ: "+l.f.join(", ")])].sort((a,b)=>b[0].localeCompare(a[0])).map(h=>`${fd(h[0])} ${ft(h[0])} — ${esc(h[1])}`).join("<br>");
const detailEdits=new Set();
const detailItems=(items,old)=>(Array.isArray(items)&&items.length?items:[old]).filter(Boolean);
const detailValues=(items,empty="ຍັງບໍ່ມີລາຍການ")=>items.length
  ?`<div class="detail-values">${items.map(i=>`<span>${esc(i)}</span>`).join("")}</div>`
  :`<p class="detail-empty">${empty}</p>`;
const detailStepLabel=(n,d)=>d?.t||d?.items?.length||d?.note?"ແກ້ໄຂ":"ເພີ່ມຂໍ້ມູນ";
const detailStepRecap=d=>d?.items?.length||d?.note||d?.t
  ?detailValues(detailItems(d.items),"ບໍ່ມີລາຍການເລືອກ")+(d.note?`<p class="detail-note">${esc(d.note)}</p>`:"")+(d.t?`<small class="detail-empty">ບັນທຶກ ${fd(d.t)} ${ft(d.t)}</small>`:"")
  :'<small class="detail-empty">ຍັງບໍ່ໄດ້ເພີ່ມ</small>';
const detailEye=`<svg class="detail-eye" viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"/><circle cx="12" cy="12" r="2.5"/></svg>`;
const detailFold=(id,title,inner)=>`<details class="card detail-fold" id="${id}" data-detail-fold><summary><b>${title}</b><span>${detailEye} ເບິ່ງ</span></summary><div class="detail-fold-content">${inner}</div></details>`;
function finishDetailEdit(part,id,patch){
  if(view!=="det"||cur!==id)return;
  const d=$("#detail-"+part+"-edit");
  if(d)d.open=false;
  if(part==="svc")$("#detail-svc-current").innerHTML=detailValues(patch.issues);
  else{
    const n=Number(part.slice(4)),step=patch[part];
    $("#detail-"+part+"-current").innerHTML=detailStepRecap(step);
    $("#detail-"+part+"-toggle").textContent=detailStepLabel(n,step);
  }
  detailEdits.delete(part);dirty=detailEdits.size>0;
}
let zoneSaving=false;
const zoneName=k=>k==="cancelled"?"ສະເພາະງານທັງໝົດ":RG[k]?.title||"";
function zoneChoices(current){
  const all=[...new Set([...S.statuses.map(x=>x.n),current].filter(Boolean))];
  return STATUS_BUCKETS.map(k=>{
    const names=all.filter(n=>rStatusGroup(n)===k);if(!names.length)return "";
    return `<section class="zone-option-group"><h3>${zoneName(k)} <small>${names.length}</small></h3>
    <div class="zone-option-list">${names.map(n=>`<button type="button" class="zone-status-option" aria-pressed="${n===current}" data-status="${esc(n)}" onclick="chooseWorkStatus(this.dataset.status)">${repairBadge(n)}${n===current?'<span aria-hidden="true">✓</span>':""}</button>`).join("")}</div></section>`;
  }).join("");
}
function workStatusPicker(j){
  const current=j.status,target=S.statuses.some(x=>x.n===current)?current:S.statuses[0]?.n;
  return `<div class="zone-picker"><span class="zone-picker-label">ສະຖານະ</span>
    <select id="ns" hidden tabindex="-1" aria-hidden="true">${opts(S.statuses.map(x=>x.n),current,"— ເລືອກ —")}</select>
    <details id="detail-zone-picker" data-detail-fold><summary id="zoneWorkSwitch"><span id="zonePickedLabel">${repairBadge(current)}</span><span class="zone-open-label">ເລືອກສະຖານະ <b aria-hidden="true">▾</b></span></summary>
      <div class="zone-panel">
        <div id="zoneWorkGroups">${zoneChoices(current)}</div>
        <details id="detail-zone-settings" data-detail-fold><summary>⚙ ຕັ້ງຄ່າໂຊນ</summary>
          <div class="zone-settings-fields"><label for="zoneSettingsStatus">ສະຖານະ</label>
          <select id="zoneSettingsStatus" onchange="syncZoneSetting()">${opts(S.statuses.map(x=>x.n),target,"— ເລືອກ —")}</select>
          <label for="zoneSettingsBucket">ເລືອກໂຊນໃໝ່</label>
          <select id="zoneSettingsBucket">${statusBucketOptions(rStatusGroup(target))}</select>
          <button type="button" class="btn g" id="zoneSettingsSave" onclick="saveStatusZone()" ${target?"":"disabled"}>ບັນທຶກໂຊນ</button>
          <small>ປ່ຽນບລັອກຂອງສະຖານະນີ້ · ບໍ່ປ່ຽນສະຖານະຂອງງານນີ້</small></div>
        </details>
      </div>
    </details></div>`;
}
function syncZoneChoice(){
  const current=$("#ns")?.value;if(current===undefined)return;
  $("#zonePickedLabel").innerHTML=repairBadge(current);
  $("#zoneWorkGroups").innerHTML=zoneChoices(current);
}
function chooseWorkStatus(v){
  const ns=$("#ns");if(!ns||![...ns.options].some(x=>x.value===v))return;
  ns.value=v;markWork();syncZoneChoice();
  const target=$("#zoneSettingsStatus");if(target&&[...target.options].some(o=>o.value===v)){target.value=v;syncZoneSetting();}
  $("#detail-zone-picker").open=false;$("#zoneWorkSwitch").focus({preventScroll:true});
}
function syncZoneSetting(){
  const st=$("#zoneSettingsStatus")?.value;if(st&&$("#zoneSettingsBucket"))$("#zoneSettingsBucket").value=rStatusGroup(st);
  if($("#zoneSettingsSave"))$("#zoneSettingsSave").disabled=!st||zoneSaving;
}
async function saveStatusZone(){
  const n=$("#zoneSettingsStatus")?.value,bucket=$("#zoneSettingsBucket")?.value,button=$("#zoneSettingsSave");
  if(zoneSaving||!n||!STATUS_BUCKETS.includes(bucket)||!button)return;
  if(rStatusGroup(n)===bucket){toast("ບໍ່ມີການປ່ຽນໂຊນ");return;}
  zoneSaving=true;button.disabled=true;const id=cur;let next;
  try{
    const ok=await save(()=>runTransaction(fdb,async tx=>{
      const snap=await tx.get(SH),source=snap.exists()?snap.data()?.statuses:null;
      const list=Array.isArray(source)?source:S.statuses;
      let found=false;
      next=list.map(s=>{if(rKey(tn(s.n))!==rKey(n))return s;found=true;return{...s,bucket};});
      if(!found)throw Error("ບໍ່ພົບສະຖານະ");
      tx.set(SH,{statuses:next},{merge:true});
    }));
    if(!ok||!next)return;
    S=normS({...S,statuses:next});
    if(view==="det"&&cur===id){syncZoneChoice();}
    toast("ບັນທຶກໂຊນຂອງສະຖານະແລ້ວ");
  }finally{zoneSaving=false;if($("#zoneSettingsSave")===button)syncZoneSetting();}
}

function vDet(){
  const j=jobs.find(x=>x.id===cur);if(!j){$("#m").innerHTML="ກຳລັງໂຫຼດ… <button class='btn g' onclick=\"go('jobs')\">ກັບ</button>";return}
  const previous=$("#detail-view");
  const open=previous?.dataset.job===j.id?Array.from(previous.querySelectorAll("[data-detail-fold][open]"),x=>x.id):[];
  const L=(a,b)=>b?`<div><label>${a}</label>${esc(b)}</div>`:"",a0=(j.acct||[])[0]||{},device=[j.brand,j.model,j.color].filter(Boolean).join(" ");
  const issues=detailItems(j.issues,j.issue),cs=detailItems(j.conds,j.cond).join(", ");
  const u=a0.u||"",dm=DOM.find(d=>u.toLowerCase().endsWith(d)),un=dm?u.slice(0,-dm.length):u,dsel=dm||(u?"":DOM[0]),id=esc(j.id);
  const extras=`<div class="two">${L("ສະພາບເຄື່ອງ",cs)}${L("ວັນທີ / ເວລາຮັບ",[fd(j.date),ft(j.date)].filter(Boolean).join(" "))}${L("ຜູ້ຮັບເຄື່ອງ",j.by)}${L("ທີ່ຢູ່",j.addr)}${L("ໝາຍເຫດລູກຄ້າ",j.cnote)}${L("ໝາຍເຫດ",j.note)}${L("IMEI",j.imei)}
  ${j.lock||(j.pattern&&j.pattern.length)?`<div><label>ລະຫັດປົດລັອກ</label>${esc(j.lock||"")}${j.pattern&&j.pattern.length?`<div>${patSvg(j.pattern,110,true)}</div>`:""}</div>`:""}</div>
  <div id="phc" hidden><b>ຮູບກ່ອນຮັບ (ຂັ້ນຕອນ 1)</b><div class="chips" id="phl"></div></div>`;
  const share=`<div class="row"><button class="btn g" data-job="${id}" onclick="showQr(this.dataset.job)">ສະແດງ QR</button><button class="btn g" data-job="${id}" onclick="sendLink(this.dataset.job,'copy')">ສຳເນົາລິ້ງ</button><button class="btn" style="background:#128c4a" data-job="${id}" onclick="sendLink(this.dataset.job,'wa')">WhatsApp</button></div>`;
  const printing=`<div class="row"><button class="btn g" data-job="${id}" onclick="pr('stk',this.dataset.job)">ສະຕິກເກີ (30x40)</button><button class="btn g" data-job="${id}" onclick="pr('rec',this.dataset.job)">ໃບຮັບເຄື່ອງ</button><button class="btn g" data-job="${id}" onclick="pr('acc',this.dataset.job)">ໃບຂໍ້ມູນລູກຄ້າ</button></div>`;
  const accounts=`<label for="a_u">ອີເມວ</label><div class="inl"><input id="a_u" value="${esc(un)}" placeholder="ຊື່ອີເມວ"><select id="a_d">${DOM.map(d=>`<option ${d===dsel?"selected":""}>${d}</option>`).join("")}<option value="" ${dsel===""?"selected":""}>(ພິມເອງທັງໝົດ)</option></select></div>
  <label for="a_p">ລະຫັດຜ່ານ (ບໍ່ບັນທຶກ · ໃຊ້ພິມເທົ່ານັ້ນ)</label><input id="a_p" autocomplete="off" type="password">
  <div class="row" style="margin-top:8px"><button class="btn g" data-job="${id}" onclick="saveAcct(this.dataset.job)">ບັນທຶກອີເມວ</button><button class="btn" data-job="${id}" onclick="pr('acc',this.dataset.job)">ພິມໃບຂໍ້ມູນ</button></div>`;
  $("#m").innerHTML=`<article id="detail-view" data-job="${id}">
    <button class="btn g detail-return" onclick="go('jobs')">← ກັບໄປລາຍການ</button>
    <section class="card detail-work">
      <div class="detail-heading"><h2>ສະຖານະ / ມອບໝາຍຊ່າງ</h2><span id="work_header_status">${repairBadge(j.status)}</span></div>
      <div id="work_header_tech" class="detail-empty">${j.tech?`🔧 ຊ່າງ: <b>${esc(j.tech)}</b>`:""}</div>
      <div class="two">${workStatusPicker(j)}
      <div><label for="tc">ຊ່າງຜູ້ເຮັດ</label><select id="tc" onchange="markWork()">${opts(S.staff,j.tech||"","— ບໍ່ມອບໝາຍ —")}</select></div></div>
      <button class="btn detail-work-save" id="work_save" data-job="${id}" onclick="chSt(this.dataset.job)">ບັນທຶກສະຖານະ / ຊ່າງ</button>
    </section>
    <section class="card detail-customer">
      <div class="detail-heading"><div><span class="detail-kicker">ຊື່ລູກຄ້າ</span><h1 class="cn">${esc(j.cname||"—")}</h1></div>
      <button class="btn g detail-action" data-job="${id}" onclick="qEdit(this.dataset.job)">ແກ້ໄຂ</button></div>
      <div class="detail-lines">${L("ລະຫັດງານ",j.code)}${L("ເບີໂທ",j.phone)}${L("ຍີ່ຫໍ້ / ລຸ້ນ / ສີ",device)}</div>
    </section>
    <section class="card detail-section">
      <h2>ອາການ / ບໍລິການ</h2>
      <div id="detail-svc-current">${detailValues(issues)}</div>
      <details class="detail-inline-edit" id="detail-svc-edit" data-detail-fold><summary>ແກ້ໄຂ</summary>
      <div id="svc" class="detail-editor" oninput="dz('svc')" onclick="dz('svc')">${choiceBox("g_issues","issues","ເລືອກບໍລິການ",issues)}
      <button class="btn" data-job="${id}" onclick="saveSvc(this.dataset.job)">ບັນທຶກບໍລິການ</button></div></details>
    </section>
    <div id="stp">${stepCard(j,2)}${stepCard(j,3)}</div>
    ${detailFold("detail-device","ຂໍ້ມູນເຄື່ອງເພີ່ມຕື່ມ",extras)}
    ${detailFold("detail-history","ປະຫວັດການປ່ຽນແປງ",`<div id="work_history">${workHistory(j)||'<small class="detail-empty">ຍັງບໍ່ມີປະຫວັດ</small>'}</div>`)}
    ${detailFold("detail-share","ສົ່ງສະຖານະໃຫ້ລູກຄ້າ",share)}
    ${detailFold("detail-prints","ພິມເອກະສານ",printing)}
    ${detailFold("detail-accounts","ຂໍ້ມູນສຳລັບໃບລູກຄ້າ",accounts)}
    ${detailFold("detail-manage","ຈັດການງານເພີ່ມຕື່ມ",`<div class="row"><button class="btn g" data-job="${id}" onclick="go('form',this.dataset.job)">ແກ້ໄຂທັງໝົດ</button><button class="btn r" data-job="${id}" onclick="delJob(this.dataset.job)">ລົບ</button></div>`)}
  </article>`;
  for(const key of open){const d=document.getElementById(key);if(d)d.open=true;}
  P[2]={p:[],g:[]};P[3]={p:[],g:[]};showPics(j.id);
}
const em=()=>{const u=$("#a_u").value.trim(),d=$("#a_d").value;return!u?"":u.includes("@")?u:u+d};
const ppGet=k=>{try{return JSON.parse(lsGet("pp-"+k))||{}}catch(e){return{}}};
let pvx=null;
const PV={stk:[30,40,30,40,3],rec:[110,70,210,297,.85],acc:[210,297,210,297,.45]};
async function pr(k,id){const j=jobs.find(x=>x.id===id),x={done:doneDate(j)};
  if(k==="acc"){x.pw=$("#a_p")?.value||"";x.email=em()}else{const t=await syncQ(j);if(t)x.url=new URL("status.html?t="+t,location.href).href}
  x.opt=ppGet(k);x.preview=pv=>showPv(pv);pvx={k,j,x};printDoc(k,j,S,toast,x)}
function showPv(pv){
  pvx.html=pv.html;pvx.htmlBar=pv.htmlBar;const k=pvx.k,[vw,vh,pw,ph,z]=PV[k],o=pvx.x.opt,px=n=>Math.round(n*3.7795*z);
  let m=$("#pv");
  if(m&&m.dataset.k===k){$("#pvi").srcdoc=pv.html;return}
  closePv();m=document.createElement("div");m.id="pv";m.dataset.k=k;m.style.cssText="position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:25;display:flex;align-items:center;justify-content:center;padding:10px";
  m.innerHTML=`<div class="card" style="width:min(580px,100%);max-height:96vh;overflow:auto;margin:0"><b>ຕົວຢ່າງກ່ອນພິມ</b> <small style="color:var(--mu)">ຂະໜາດກະດາດ ${esc(pv.page)}</small>
<div style="margin:8px 0;background:#e9edf3;border-radius:8px;overflow:auto;padding:8px"><div style="width:${px(vw)}px;height:${px(vh)}px;overflow:hidden;background:#fff;box-shadow:0 0 0 1px #c9d3e6"><iframe id="pvi" style="border:0;width:${pw}mm;height:${ph}mm;transform:scale(${z});transform-origin:0 0;background:#fff"></iframe></div></div>
<div class="row"><div><label>ຂະໜາດ %</label><input type="number" id="pp_s" value="${o.s||100}" step="5" min="50" max="150" onchange="ppSet()"></div><div><label>ຍ້າຍຂວາ (mm)</label><input type="number" id="pp_x" value="${o.dx||0}" step="1" min="-30" max="30" onchange="ppSet()"></div><div><label>ຍ້າຍລົງ (mm)</label><input type="number" id="pp_y" value="${o.dy||0}" step="1" min="-30" max="30" onchange="ppSet()"></div></div>
<p style="color:var(--mu);font-size:12px;margin:8px 0">ກົດ 🖨 ພິມ → ເລືອກເຄື່ອງພິມ ແລະ ຂະໜາດກະດາດໃນໜ້າຕ່າງພິມ (ຕັ້ງຂະໜາດເລີ່ມຕົ້ນໃຫ້ແລ້ວ). ຖ້າພິມເລື່ອນ ໃຫ້ປັບ ຂະໜາດ / ຍ້າຍ ແລ້ວພິມໃໝ່. ຄ່າທີ່ປັບຈະຖືກຈື່ໄວ້</p>
${k==="stk"?`<div style="margin:6px 0;padding:10px;border:1px solid var(--bd);border-radius:10px"><b>ເຄື່ອງພິມ Bluetooth?</b><div style="color:var(--mu);font-size:12px">ເຄື່ອງພິມ Bluetooth ຈະບໍ່ປາກົດໃນໜ້າຕ່າງພິມຂອງ iPhone. ໃຊ້ຮູບນີ້ (ຈັດວາງສວຍຄືເກົ່າ) ເຂົ້າແອັບເຄື່ອງພິມ: ກົດ "ສຳເນົາຮູບ" ແລ້ວໄປວາງໃນແອັບ, ຫຼື "ແບ່ງປັນ" → Save Image ແລ້ວເລືອກຮູບຈາກອັລບັ້ມ. ຕັ້ງຂະໜາດຟລາກ 30×40 mm</div><div class="row" style="margin-top:6px;align-items:center"><img id="stkimg" style="width:90px;flex:none;min-width:0;border:1px solid var(--bd)"><div style="flex:1;display:flex;flex-direction:column;gap:6px;min-width:170px"><button class="btn" onclick="stkCopyT()">📋 ສຳເນົາຂໍ້ຄວາມ (ແລ້ວໄປວາງ)</button><button class="btn g" onclick="stkShare()">📤 ແບ່ງປັນ (ເລືອກ Save Image / ແອັບ)</button><button class="btn g" onclick="stkCopy()">🖼 ສຳເນົາເປັນຮູບ</button><button class="btn g" onclick="stkSave()">💾 ບັນທຶກເປັນໄຟລ໌</button></div></div></div>`:""}<div class="row"><button class="btn" style="padding:13px;font-size:16px" onclick="pvPrint()">🖨 ພິມ</button><button class="btn g" onclick="ppReset()">ຣີເຊັດ</button><button class="btn g" onclick="closePv()">ປິດ</button></div></div>`;
  document.body.appendChild(m);$("#pvi").srcdoc=pv.html;
  if(k==="stk"){const j=pvx.j;stkCanvas(j).toBlob(b=>{pvx.blob=b;const im=$("#stkimg");if(im&&b)im.src=URL.createObjectURL(b)},"image/png")}}
// สติกเกอร์เป็นรูป PNG สำหรับเครื่องพิมพ์บลูทูธ (ส่งเข้าแอปของเครื่องพิมพ์)
function stkCanvas(j){
  const W=480,H=640,c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d"),pad=18,w=W-2*pad;
  const F=(px,b)=>`${b?"700 ":""}${px}px 'Phetsarath OT','Noto Sans Lao','Lao Sangam MN',sans-serif`;
  const ch=t=>window.Intl&&Intl.Segmenter?[...new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(t)].map(x=>x.segment):[...t];
  const ell=(t,mw)=>{t=String(t||"");if(g.measureText(t).width<=mw)return t;let a=ch(t);while(a.length&&g.measureText(a.join("")+"…").width>mw)a.pop();return a.join("")+"…"};
  g.fillStyle="#fff";g.fillRect(0,0,W,H);g.fillStyle="#000";g.textBaseline="top";
  g.font=F(44,1);g.textAlign="right";g.fillText(j.code||"",W-pad,12);const cw=g.measureText(j.code||"").width;
  g.textAlign="left";g.font=F(46,1);g.fillText(ell(j.cname,w-cw-14),pad,12);
  const line=(a,b,y)=>{g.font=F(30,0);g.fillText(a,pad,y);const lw=g.measureText(a+" ").width;g.font=F(32,1);g.fillText(ell(b,w-lw),pad+lw,y)};
  line("ເບີ:",j.phone,76);line("ລຸ້ນ / ສີ:",[j.brand,j.model,j.color].filter(Boolean).join(" "),116);
  const hasP=j.pattern&&j.pattern.length>0;line("ລະຫັດ:",j.lock||"",156);
  let yh=204;
  if(hasP){const bx=W-pad-104,by=150,k=104/100,pt=i=>[bx+[17,50,83][(i-1)%3]*k,by+[17,50,83][Math.floor((i-1)/3)]*k];
    g.strokeStyle="#000";g.lineWidth=5;g.lineJoin="round";g.lineCap="round";if(j.pattern.length>1){g.beginPath();j.pattern.forEach((i,n)=>{const[x,y]=pt(i);n?g.lineTo(x,y):g.moveTo(x,y)});g.stroke()}
    for(let i=1;i<=9;i++){const[x,y]=pt(i),n=j.pattern.indexOf(i);g.beginPath();g.arc(x,y,n===0?11:n>0?7:5,0,7);g.fillStyle=n>=0?"#000":"#888";g.fill()}
    g.fillStyle="#000";yh=262}
  g.fillRect(pad,yh,w,3);g.textAlign="center";g.font=F(28,0);g.fillText("ອາການ",W/2,yh+8);g.textAlign="left";
  const sv=((j.issues&&j.issues.length?j.issues:[j.issue]).filter(Boolean)).join(", ");g.font=F(38,1);
  let y=yh+50,line2="";const lines=[];for(const x of ch(sv)){if(g.measureText(line2+x).width>w){lines.push(line2);line2=x}else line2+=x}if(line2)lines.push(line2);
  for(const l of lines){if(y>H-140){break}g.fillText(l,pad,y);y+=48}
  g.textAlign="center";g.font=F(40,1);g.fillText("ເບີຮ້ານ "+S.phone,W/2,H-108);g.font=F(28,0);g.fillText(fd(j.date)+" "+ft(j.date),W/2,H-52);
  return c}
async function stkShare(){if(!pvx||!pvx.blob){toast("ກຳລັງກຽມຮູບ… ລອງໃໝ່");return}
  const f=new File([pvx.blob],"sticker-"+pvx.j.code+".png",{type:"image/png"});
  if(navigator.canShare&&navigator.canShare({files:[f]})){try{await navigator.share({files:[f],title:pvx.j.code});return}catch(e){if(e&&e.name==="AbortError")return}}
  const a=document.createElement("a");a.href=URL.createObjectURL(pvx.blob);a.download=f.name;a.click();toast("ບັນທຶກຮູບແລ້ວ ເປີດໃນແອັບເຄື່ອງພິມ")}
function stkText(j){const l=(a,b)=>b?a+" "+b+"\n":"",sv=((j.issues&&j.issues.length?j.issues:[j.issue]).filter(Boolean)).join(", ");
  return j.cname+"  "+j.code+"\n"+l("ເບີ:",j.phone)+l("ລຸ້ນ / ສີ:",[j.brand,j.model,j.color].filter(Boolean).join(" "))+l("ລະຫັດ:",j.lock)+(j.pattern&&j.pattern.length?"ລວດລາຍ: "+j.pattern.join("-")+"\n":"")+"ອາການ: "+sv+"\nເບີຮ້ານ "+S.phone+"\n"+fd(j.date)+" "+ft(j.date)}
async function stkCopyT(){if(!pvx)return;const t=stkText(pvx.j);try{await navigator.clipboard.writeText(t);toast("ສຳເນົາຂໍ້ຄວາມແລ້ວ — ໄປວາງໃນແອັບເຄື່ອງພິມ")}catch(e){prompt("ສຳເນົາຂໍ້ຄວາມນີ້:",t)}}
async function stkCopy(){if(!pvx||!pvx.blob){toast("ກຳລັງກຽມຮູບ… ລອງໃໝ່");return}
  try{await navigator.clipboard.write([new ClipboardItem({"image/png":pvx.blob})]);toast("ສຳເນົາຮູບແລ້ວ — ໄປວາງໃນແອັບເຄື່ອງພິມ")}catch(e){toast("ສຳເນົາບໍ່ໄດ້ — ໃຊ້ແບ່ງປັນ ຫຼື ບັນທຶກແທນ")}}
function stkSave(){if(!pvx||!pvx.blob){toast("ກຳລັງກຽມຮູບ… ລອງໃໝ່");return}const a=document.createElement("a");a.href=URL.createObjectURL(pvx.blob);a.download="sticker-"+pvx.j.code+".png";document.body.appendChild(a);a.click();a.remove();toast("ບັນທຶກໄຟລ໌ແລ້ວ (ໃນແອັບ Files)")}
function ppSet(){if(!pvx)return;const o={s:+$("#pp_s").value||100,dx:+$("#pp_x").value||0,dy:+$("#pp_y").value||0};lsSet("pp-"+pvx.k,JSON.stringify(o));pvx.x.opt=o;printDoc(pvx.k,pvx.j,S,toast,pvx.x)}
function ppReset(){if(!pvx)return;lsSet("pp-"+pvx.k,"{}");pvx.x.opt={};["pp_s","pp_x","pp_y"].forEach((i,n)=>$("#"+i).value=n?0:100);printDoc(pvx.k,pvx.j,S,toast,pvx.x)}
function closePv(){const m=$("#pv");if(m)m.remove()}
function pvPrint(){if(!pvx)return;
  if(isIOS){const w=window.open("","_blank");if(w){w.document.open();w.document.write(pvx.htmlBar);w.document.close();setTimeout(()=>{try{w.focus();w.print()}catch(e){}},900)}else toast("ເປີດແທັບໃໝ່ບໍ່ໄດ້ — ອະນຸຍາດ pop-up")}
  else{const f=$("#pvi").contentWindow;f.focus();f.print()}}
async function showQr(id){const j=jobs.find(x=>x.id===id),t=await syncQ(j);if(!t)return;const url=new URL("status.html?t="+t,location.href).href;let svg="";
  try{const q=qrcode(0,"M");q.addData(url);q.make();svg=q.createSvgTag({cellSize:6,margin:2,scalable:true}).replace("<svg ",'<svg style="width:100%;height:100%" ')}catch(e){}
  const m=document.createElement("div");m.style.cssText="position:fixed;inset:0;background:rgba(0,0,0,.55);z-index:25;display:flex;align-items:center;justify-content:center;padding:14px";m.onclick=e=>{if(e.target===m)m.remove()};
  m.innerHTML=`<div class="card" style="width:min(340px,100%);text-align:center;margin:0"><b>QR ຕິດຕາມເຄື່ອງຂອງທ່ານ</b><div style="width:250px;height:250px;margin:10px auto;background:#fff">${svg}</div><div style="font-size:11px;word-break:break-all;color:var(--mu)">${esc(url)}</div><div class="row" style="margin-top:10px"><button class="btn g" onclick="navigator.clipboard&&navigator.clipboard.writeText('${url}').then(()=>toast('ສຳເນົາລິ້ງແລ້ວ'))">ສຳເນົາລິ້ງ</button><button class="btn" onclick="this.closest('.card').parentElement.remove()">ປິດ</button></div></div>`;document.body.appendChild(m)}
async function saveSvc(id){const j=jobs.find(x=>x.id===id);if(!j)return;const items=readChoices("g_issues");if(!items.length){toast("ເລືອກຢ່າງໜ້ອຍ 1 ບໍລິການ");return}
  const t=new Date().toISOString();
  if(await save(()=>updateDoc(J(id),{issues:items,issue:items.join(", "),log:[...(j.log||[]),{t,f:["ບໍລິການ: "+items.join(", ")]}]}))){await syncQ({...j,issues:items,issue:items.join(", ")});finishDetailEdit("svc",id,{issues:items});toast("ບັນທຶກບໍລິການແລ້ວ")}}
async function sendLink(id,mode){
  const j=jobs.find(x=>x.id===id),t=await syncQ(j);if(!t)return;
  const url=new URL("status.html?t="+t,location.href).href,msg=`ສະບາຍດີ ${j.cname}\nກວດສະຖານະເຄື່ອງຂອງທ່ານ (${j.code}) ໄດ້ທີ່ນີ້:\n${url}\n— ${S.name}`;
  if(mode==="wa"){let n=String(j.phone||"").replace(/\D/g,"").replace(/^0+/,"");if(!n.startsWith("856")){if(n.length===8)n="20"+n;n="856"+n}open("https://wa.me/"+n+"?text="+encodeURIComponent(msg),"_blank")}
  else{try{await navigator.clipboard.writeText(msg);toast("ສຳເນົາແລ້ວ ນຳໄປວາງສົ່ງລູກຄ້າໄດ້ເລີຍ")}catch(e){prompt("ສຳເນົາຂໍ້ຄວາມນີ້:",msg)}}
}
const markWork=()=>{workDirty=true};
function workPatch(j,s,tech,t){
  const p={};
  if(s!==j.status){p.status=s;p.hist=[...(j.hist||[]),{s,t}]}
  if(tech!==(j.tech||"")){p.tech=tech;p.log=[...(j.log||[]),{t,f:[tech?"ມອບໃຫ້ "+tech:"ຍົກເລີກການມອບໝາຍ"]}]}
  return p;
}
async function chSt(id){
  const j=jobs.find(x=>x.id===id),ns=$("#ns"),tc=$("#tc"),bt=$("#work_save");if(!j||!ns||!tc||!bt||bt.disabled)return;
  const s=ns.value,tech=tc.value;if(!s){toast("ກະລຸນາເລືອກສະຖານະ");return}
  const patch=workPatch(j,s,tech,new Date().toISOString());
  if(!Object.keys(patch).length){workDirty=false;toast("ບໍ່ມີການປ່ຽນແປງ");return}
  workDirty=true;ns.disabled=tc.disabled=bt.disabled=true;
  try{
    if(!await save(()=>updateDoc(J(id),patch)))return;
    const updated={...j,...patch};
    let publicError=false;if("status" in patch){try{await syncPub(updated)}catch(e){publicError=true}}
    if(view==="det"&&cur===id){
      workDirty=false;
      // Update the saved display without erasing unsaved service/step inputs.
      const header=$("#work_header_status"),technician=$("#work_header_tech"),history=$("#work_history");
      if(header)header.innerHTML=repairBadge(updated.status);
      if(technician)technician.innerHTML=updated.tech?`🔧 ຊ່າງ: <b>${esc(updated.tech)}</b>`:"";
      if(history)history.innerHTML=workHistory(updated);
    }
    toast(publicError?"ບັນທຶກງານແລ້ວ ແຕ່ໜ້າສະຖານະລູກຄ້າອັບເດດບໍ່ໄດ້":"ອັບເດດສະຖານະ / ຊ່າງແລ້ວ");
  }finally{ns.disabled=tc.disabled=bt.disabled=false}
}
async function saveAcct(id){if(await save(()=>updateDoc(J(id),{acct:[{u:em(),d:new Date().toISOString()}]})))toast("ບັນທຶກແລ້ວ")}
async function delJob(id){const j=jobs.find(x=>x.id===id);if(confirm("ລົບງານນີ້ຖາວອນ?")&&await save(async()=>{try{const ps=await getDocs(collection(fdb,"jobs",id,"photos"));for(const d of ps.docs)await deleteDoc(d.ref)}catch(e){}await deleteDoc(J(id));if(j&&j.pub)await deleteDoc(doc(fdb,"public",j.pub))}))go("jobs")}

// ---- ດາວໂຫຼດ Excel ----
function vXls(){
  const d=new Date(),mo=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");
  $("#m").innerHTML=`<h2>ດາວໂຫຼດຂໍ້ມູນເປັນ Excel</h2><div class="card"><label>ເລືອກເດືອນ</label><input type="month" id="x_m" value="${mo}" oninput="xCnt()">
<p style="color:var(--mu);font-size:13px">ເລືອກແຕ່ເດືອນກໍພໍ — ລະບົບຈະລວມຕັ້ງແຕ່ວັນທີ 1 ຮອດວັນສຸດທ້າຍຂອງເດືອນ (ນັບຕາມວັນທີຮັບເຄື່ອງ)</p>
<details><summary style="cursor:pointer;color:var(--pr2)">ຢາກເລືອກວັນທີເອງ (ບໍ່ບັງຄັບ)</summary><div class="two"><div><label>ຈາກວັນທີ</label><input type="date" id="x_f" oninput="xCnt()"></div><div><label>ຮອດວັນທີ</label><input type="date" id="x_t" oninput="xCnt()"></div></div></details>
<div id="x_n" style="margin:14px 0 10px;font-weight:700"></div><button class="btn big" onclick="xDl()">📥 ດາວໂຫຼດ Excel</button>
<small style="color:var(--mu)">ໄຟລ໌ມີ 3 ແຜ່ນ: ງານທັງໝົດ, ສະຫຼຸບ, ປະຫວັດສະຖານະ. ມີລະຫັດປົດລັອກເຄື່ອງລູກຄ້າ ເກັບໄວ້ບ່ອນປອດໄພ</small></div>`;xCnt();
}
function xRange(){
  const m=$("#x_m").value,f=$("#x_f").value,t=$("#x_t").value;
  const som=d=>new Date(d.getFullYear(),d.getMonth(),1),eom=d=>new Date(d.getFullYear(),d.getMonth()+1,0,23,59,59,999);
  let a=f?new Date(f+"T00:00:00"):null,b=t?new Date(t+"T23:59:59.999"):null;
  if(a||b){if(!a)a=som(b);if(!b)b=eom(a)}else if(m){a=new Date(+m.slice(0,4),+m.slice(5,7)-1,1);b=eom(a)}else return null;
  return[a,b];
}
const xJobs=()=>{const r=xRange();return r?jobs.filter(j=>{const d=new Date(j.date);return d>=r[0]&&d<=r[1]}).sort((a,b)=>(a.date||"").localeCompare(b.date||"")):[]};
const xCnt=()=>{const e=$("#x_n");if(e)e.textContent="ພົບ "+xJobs().length+" ງານ"};
function xDl(){
  if(typeof XLSX==="undefined"){toast("ໂຫຼດເຄື່ອງມື Excel ບໍ່ໄດ້ ກວດອິນເຕີເນັດ");return}
  const L=xJobs(),r=xRange();if(!L.length){toast("ບໍ່ມີຂໍ້ມູນໃນຊ່ວງນີ້");return}
  const dt=d=>{const x=new Date(d);return isNaN(x)?"":x.toLocaleDateString("en-GB")},tm=d=>{const x=new Date(d);return isNaN(x)?"":x.toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"})};
  const ymd=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
  const ls=(a,x)=>(a&&a.length?a:[x]).filter(Boolean);
  const H=["ລະຫັດງານ","ວັນທີຮັບ","ເວລາຮັບ","ຊື່ລູກຄ້າ","ເບີໂທ","ທີ່ຢູ່","ຍີ່ຫໍ້","ລຸ້ນ","ສີ","ລະຫັດປົດລັອກ","ລວດລາຍປົດລັອກ","ອາການ / ບໍລິການ","ສະພາບເຄື່ອງ","ຜູ້ຮັບເຄື່ອງ","ຊ່າງ","ສະຖານະ","ວັນທີສຳເລັດ","ອີເມວລູກຄ້າ","ໝາຍເຫດລູກຄ້າ","ໝາຍເຫດ","ຜົນກວດຫຼັງແກະເຄື່ອງ","ສະພາບຫຼັງສ້ອມສຳເລັດ"];
  const W=[12,12,8,20,14,22,12,16,10,14,14,28,26,14,14,22,12,26,22,22,32,32];
  const row=j=>{const dn=doneDate(j);return[j.code,dt(j.date),tm(j.date),j.cname,j.phone,j.addr,j.brand,j.model,j.color,j.lock,(j.pattern||[]).join("-"),ls(j.issues,j.issue).join(", "),ls(j.conds,j.cond).join(", "),j.by,j.tech,j.status,dn?dt(dn):"",(j.acct&&j.acct[0]&&j.acct[0].u)||"",j.cnote,j.note,[...(j.step2?.items||[]),j.step2?.note||""].filter(Boolean).join(", "),[...(j.step3?.items||[]),j.step3?.note||""].filter(Boolean).join(", ")].map(x=>x??"")};
  const cn=a=>{const m={};a.forEach(k=>{k=k||"—";m[k]=(m[k]||0)+1});return Object.entries(m).sort((a,b)=>b[1]-a[1])};
  const sec=(t,a)=>[[],[t],...a.map(x=>[x[0],x[1]])];
  const sum=[["ສະຫຼຸບຂໍ້ມູນ SL-Mobile"],["ຊ່ວງວັນທີ",dt(r[0])+" ຮອດ "+dt(r[1])],["ຈຳນວນງານທັງໝົດ",L.length],
    ...sec("ແຍກຕາມສະຖານະ",cn(L.map(j=>j.status))),...sec("ແຍກຕາມຊ່າງ",cn(L.map(j=>j.tech||"ບໍ່ໄດ້ມອບໝາຍ"))),
    ...sec("ແຍກຕາມອາການ / ບໍລິການ",cn(L.flatMap(j=>ls(j.issues,j.issue)))),...sec("ແຍກຕາມຍີ່ຫໍ້",cn(L.map(j=>j.brand)))];
  const hist=[["ລະຫັດງານ","ຊື່ລູກຄ້າ","ວັນທີ","ເວລາ","ສະຖານະ"],...L.flatMap(j=>(j.hist||[]).map(h=>[j.code,j.cname,dt(h.t),tm(h.t),tn(h.s)]))];
  const wb=XLSX.utils.book_new(),w1=XLSX.utils.aoa_to_sheet([H,...L.map(row)]),w2=XLSX.utils.aoa_to_sheet(sum),w3=XLSX.utils.aoa_to_sheet(hist);
  w1["!cols"]=W.map(x=>({wch:x}));w1["!autofilter"]={ref:"A1:"+XLSX.utils.encode_col(H.length-1)+(L.length+1)};
  w2["!cols"]=[{wch:30},{wch:22}];w3["!cols"]=[{wch:12},{wch:20},{wch:12},{wch:8},{wch:24}];
  XLSX.utils.book_append_sheet(wb,w1,"ງານທັງໝົດ");XLSX.utils.book_append_sheet(wb,w2,"ສະຫຼຸບ");XLSX.utils.book_append_sheet(wb,w3,"ປະຫວັດສະຖານະ");
  const m=$("#x_m").value,custom=$("#x_f").value||$("#x_t").value;
  XLSX.writeFile(wb,"sl-mobile_"+(custom||!m?ymd(r[0])+"_"+ymd(r[1]):m)+".xlsx");toast("ດາວໂຫຼດແລ້ວ "+L.length+" ງານ");
}

// ---- ຕັ້ງຄ່າ ----
function lst(key,title,col){const lab=v=>typeof v==="string"?v:v.n;
  if(Object.values(choiceKeys).includes(key))return orderedList(key,title);
  return`<div class="card"><b>${title}</b><div class="chips">${S[key].map((v,i)=>`<span class="chip x">${col?`<i style="background:${esc(v.c)}"></i>`:""}${esc(lab(v))} <b onclick="topL('${key}',${i})" style="color:#1d4aa3" title="ຍ້າຍຂຶ້ນເທິງສຸດ">⬆</b><b onclick="delL('${key}',${i})">×</b></span>`).join("")||'<span style="color:var(--mu)">ຍັງບໍ່ມີ</span>'}</div><div class="inl" style="margin-top:8px">${col?`<input type="color" id="n_${key}_c" value="#808080" style="max-width:60px;padding:2px">`:""}<input id="n_${key}" placeholder="ເພີ່ມລາຍການໃໝ່..." onkeydown="if(event.key==='Enter')addL('${key}')"><button class="btn" onclick="addL('${key}')">+ ເພີ່ມ</button></div></div>`}
function orderedList(k,title){
  const a=S[k];return `<div class="card"><b>${title}</b><small class="choice-hint">ລຳດັບ 1 ຈະສະແດງກ່ອນ — ກົດລູກສອນເພື່ອຈັດລຳດັບ</small><div class="choice-order">${a.map((v,i)=>`<div class="choice-order-row"><span class="choice-index">${i+1}</span><span class="choice-name">${esc(v)}</span><div class="choice-actions"><button class="btn g" title="ຂຶ້ນເທິງສຸດ" aria-label="ຂຶ້ນເທິງສຸດ" ${i===0?"disabled":""} onclick="moveL('${k}',${i},0)">⇈</button><button class="btn g" aria-label="ຂຶ້ນ" ${i===0?"disabled":""} onclick="moveL('${k}',${i},${i-1})">↑</button><button class="btn g" aria-label="ລົງ" ${i===a.length-1?"disabled":""} onclick="moveL('${k}',${i},${i+1})">↓</button><button class="btn g" title="ລົງລຸ່ມສຸດ" aria-label="ລົງລຸ່ມສຸດ" ${i===a.length-1?"disabled":""} onclick="moveL('${k}',${i},${a.length-1})">⇊</button><button class="btn r" aria-label="ລົບ" onclick="delL('${k}',${i})">×</button></div></div>`).join("")||'<small>ຍັງບໍ່ມີ</small>'}</div><div class="inl" style="margin-top:8px"><input id="n_${k}" placeholder="ເພີ່ມລາຍການໃໝ່..." onkeydown="if(event.key==='Enter')addL('${k}')"><button class="btn" onclick="addL('${k}')">+ ເພີ່ມ</button></div></div>`;
}
function moveL(k,i,to){const a=[...S[k]];if(i<0||i>=a.length||to<0||to>=a.length||i===to)return;const [v]=a.splice(i,1);a.splice(to,0,v);return pushS({[k]:a})}
const statusBucketOptions=(selected,blank=false)=>(blank?'<option value="">— ເລືອກບລັອກ —</option>':"")+STATUS_BUCKETS.map(k=>`<option value="${k}" ${k===selected?"selected":""}>${k==="cancelled"?"ສະແດງສະເພາະງານທັງໝົດ":RG[k].title}</option>`).join("");
const statusInkError="ສີຕົວໜັງສືອ່ານຍາກເກີນໄປ. ລອງເລືອກສີອ່ອນກວ່ານີ້.";
function statusColorFields(bgId,inkId,bg,ink,previewId){
  return `<div class="status-color-pair" data-status-colors oninput="previewStatusColors(this)">
    <label for="${bgId}">ສີພື້ນ<input id="${bgId}" type="color" data-status-bg value="${bg}"></label>
    <label for="${inkId}">ສີຕົວໜັງສື<input id="${inkId}" type="color" data-status-ink value="${ink}"></label>
    <span class="badge status-swatch" id="${previewId}" style="background:${bg};color:${ink}">ຕົວຢ່າງ</span>
    <small class="status-color-message" role="status" hidden>${statusInkError}</small>
  </div>`;
}
function previewStatusColors(el){
  const bg=statusDarkColor(el.querySelector("[data-status-bg]").value),ink=el.querySelector("[data-status-ink]").value,ok=statusContrast(bg,ink)>=4.5;
  const preview=el.querySelector(".status-swatch");
  preview.style.backgroundColor=bg;preview.style.color=ok?ink:statusWhite;
  el.querySelector(".status-color-message").hidden=ok;
  return ok;
}
function validateStatusColors(root){
  let ok=true;
  for(const el of root.querySelectorAll("[data-status-colors]"))if(!previewStatusColors(el)){
    if(ok)el.querySelector("[data-status-ink]").focus();
    ok=false;
  }
  if(!ok)toast(statusInkError);
  return ok;
}
function statusSettingsMarkup(){
  return `<section class="card job-status-settings"><h2>ສະຖານະງານ / ບລັອກ</h2><p>ເລືອກສີພື້ນ, ສີຕົວໜັງສື ແລະ ບລັອກຂອງແຕ່ລະສະຖານະ. ຖ້າເລືອກສີພື້ນອ່ອນ ລະບົບຈະປັບໃຫ້ເຂັ້ມຂຶ້ນ.</p>
  <div id="status-settings-list">${S.statuses.map((s,i)=>`<div class="job-status-setting">
    <label class="job-status-name" for="st_n${i}">ຊື່ສະຖານະ<input id="st_n${i}" value="${esc(s.n)}"></label>
    ${statusColorFields("st_c"+i,"st_ink"+i,currentBadgeColors().get(s.n)||statusBase,badgeInks.get(s.n)||statusWhite,"st_p"+i)}
    <label class="job-status-block" for="st_b${i}">ສະແດງໃນບລັອກ<select id="st_b${i}">${statusBucketOptions(s.bucket||defaultStatusGroup(s.n))}</select></label>
    <details class="job-status-optional"><summary>ລຳດັບ / ລົບ</summary><div class="row">
      <select aria-label="ລຳດັບ" id="st_r${i}">${Array.from({length:21},(_,k)=>`<option value="${k}" ${(s.r||0)===k?"selected":""}>${k===0?"ປົກກະຕິ":k===1?"ລຸ່ມສຸດ":"ລຸ່ມອັນດັບ "+k}</option>`).join("")}</select>
      <button class="btn g" onclick="mvSt(${i},-1)">↑</button><button class="btn g" onclick="mvSt(${i},1)">↓</button><button class="btn r" onclick="delSt(${i})">ລົບ</button>
    </div></details></div>`).join("")}</div>
  <div class="row"><button class="btn g" onclick="addSt()">+ ເພີ່ມສະຖານະ</button><button class="btn" id="saveStatuses" onclick="saveSt()">ບັນທຶກສະຖານະ</button></div>
  <div id="newStatusPanel" hidden><h3>ສະຖານະໃໝ່</h3>
    <label for="newStName">ຊື່ສະຖານະ</label><input id="newStName" placeholder="ເຊັ່ນ: ເຄື່ອງມີບັນຫາ">
    ${statusColorFields("newStColor","newStInk",statusBase,statusWhite,"newStPreview")}
    <label for="newStBucket">ສະແດງໃນບລັອກ</label><select id="newStBucket" required onchange="newStatusReady()">${statusBucketOptions("",true)}</select>
    <p class="detail-empty">ຕ້ອງເລືອກບລັອກກ່ອນບັນທຶກ.</p>
    <div class="row"><button class="btn" id="saveNewStatus" onclick="saveNewSt()" disabled>ບັນທຶກສະຖານະໃໝ່</button><button class="btn g" onclick="cancelNewSt()">ຍົກເລີກ</button></div>
  </div></section>`;
}
function addSt(){const panel=$("#newStatusPanel");panel.hidden=false;$("#newStColor").value=newStatusColor();$("#newStInk").value=statusWhite;previewStatusColors(panel.querySelector("[data-status-colors]"));$("#saveStatuses").disabled=true;$("#newStName").focus();panel.scrollIntoView({block:"nearest"});}
function newStatusReady(){$("#saveNewStatus").disabled=!STATUS_BUCKETS.includes($("#newStBucket").value);}
function cancelNewSt(){$("#newStName").value="";$("#newStColor").value=statusBase;$("#newStInk").value=statusWhite;$("#newStBucket").value="";newStatusReady();$("#newStatusPanel").hidden=true;$("#saveStatuses").disabled=false;}
async function saveNewSt(){
  const input=$("#newStName"),bucket=$("#newStBucket").value,n=input.value.trim();if(!STATUS_BUCKETS.includes(bucket))return;
  if(!n){toast("ພິມຊື່ສະຖານະກ່ອນ");input.focus();return;}
  if(!validateStatusColors($("#newStatusPanel"))||!validateStatusColors($("#status-settings-list")))return;
  const statuses=rd();if(statuses.some(s=>rKey(s.n)===rKey(n))){toast("ມີສະຖານະນີ້ແລ້ວ");return;}
  const button=$("#saveNewStatus");button.disabled=true;
  const next=[...statuses,{n,c:statusDarkColor($("#newStColor").value),ink:$("#newStInk").value,r:0,bucket}];
  if(await save(()=>setDoc(SH,{statuses:next},{merge:true}))){toast("ບັນທຶກແລ້ວ");if(view==="set"){S=normS({...S,statuses:next});draw();}}
  else if($("#saveNewStatus")===button)newStatusReady();
}

function makeSettingsCompact(expanded){
  const root=$("#m"), cards=Array.from(root.children).filter(x=>x.classList.contains("card")&&x.id!=="slSettingsInstall");
  const list=document.createElement("div");list.id="settingSections";
  for(const [i,card] of cards.entries()){
    const heading=card.firstElementChild;
    const title=heading&&/^(B|H[234])$/.test(heading.tagName)?heading.textContent.trim():"ຕັ້ງຄ່າ";
    const key=String(i)+":"+title,fold=document.createElement("details"),sum=document.createElement("summary"),content=document.createElement("div");
    fold.className=card.className+" settings-section";fold.dataset.setting=key;fold.open=expanded.has(key);sum.textContent=title;
    if(heading&&/^(B|H[234])$/.test(heading.tagName))heading.remove();
    while(card.firstChild)content.appendChild(card.firstChild);
    fold.append(sum,content);list.appendChild(fold);card.remove();
  }
  root.appendChild(list);
}
function vSet(){
  const expanded=new Set(Array.from(document.querySelectorAll('#settingSections details.settings-section[open]'),el=>el.dataset.setting));

  $("#m").innerHTML=`<h2>ຕັ້ງຄ່າ</h2><section class="card" id="slSettingsInstall">
  <h3>ຕິດຕັ້ງແອັບ SL-Mobile</h3>
  <button class="btn" id="slSettingsInstallAction" type="button" onclick="window.SLInstall?.fromSettings()">ຕິດຕັ້ງແອັບ</button>
  <p id="slInstallStatus" role="status" aria-live="polite" hidden></p>
  </section><div class="card"><b>ຄຳນຳໜ້າລະຫັດງານ</b><div class="inl" style="margin-top:6px"><input id="s_prefix" value="${esc(S.prefix)}" maxlength="6" oninput="this.value=this.value.replace(/[^A-Za-z]/g,'').toUpperCase();document.getElementById('pf_pv').textContent=(this.value||'..')+'-00001'"><button class="btn" onclick="savePrefix()">ບັນທຶກ</button></div><small style="color:var(--mu)">ຕົວຢ່າງ: <b id="pf_pv">${esc(S.prefix)}-00001</b> — ປ່ຽນແລ້ວ ງານເກົ່າທັງໝົດປ່ຽນຕາມ ເລກລຳດັບຄືເກົ່າ (ປ່ຽນສະເພາະການສະແດງ ບໍ່ແກ້ຂໍ້ມູນເກົ່າ)</small></div><div class="card"><b>ການໃຊ້ໂควตาฟรີ (ປະມານ)</b><div>ອ່ານຂໍ້ມູນວັນນີ້ໃນເຄື່ອງນີ້: <b>${readsToday().toLocaleString()}</b> / ${DAYLIM.toLocaleString()}</div><small style="color:var(--mu)">ນັບສະເພາະເຄື່ອງນີ້ ຕົວເລກຈິງເບິ່ງໄດ້ທີ່ Firebase Console → Firestore → Usage</small></div>${lst("brands","ຍີ່ຫໍ້ໂທລະສັບ")}${lst("issues","ອາການເສຍ / ບໍລິການ")}${lst("conds","ສະພາບເຄື່ອງກ່ອນຮັບ")}${lst("colors","ສີເຄື່ອງ",true)}${lst("foundL","ຜົນກວດຫຼັງແກະເຄື່ອງ (ຂັ້ນຕອນ 2)")}${lst("afterL","ສະພາບຫຼັງສ້ອມສຳເລັດ (ຂັ້ນຕອນ 3)")}${lst("staff","ພະນັກງານ (ຜູ້ຮັບເຄື່ອງ / ຊ່າງ)")}
${statusSettingsMarkup()}
<div class="card"><b>ຂໍ້ມູນຮ້ານ</b><div class="two"><div><label>ຊື່ຮ້ານ</label><input id="s_name" value="${esc(S.name)}"></div><div><label>ເບີໂທ</label><input id="s_phone" value="${esc(S.phone)}"></div><div><label>Facebook</label><input id="s_fb" value="${esc(S.fb)}"></div><div><label>ອີເມວ</label><input id="s_email" value="${esc(S.email)}"></div></div><label>ທີ່ຢູ່</label><input id="s_addr" value="${esc(S.addr)}"><label>ໂລໂກ້ (ຊື່ໄຟລ໌ທີ່ອັບໂຫຼດໄວ້ໃນ GitHub ເຊັ່ນ logo.png)</label><input id="s_logo" value="${esc(S.logo)}"><div class="row" style="margin-top:10px"><button class="btn" onclick="saveShop()">ບັນທຶກ</button></div></div>
<div class="card"><b>ບັນຊີເຂົ້າລະບົບ</b><label>ລະຫັດຜ່ານປັດຈຸບັນ</label><input id="c_old" type="password"><div class="two"><div><label>ລະຫັດຜ່ານໃໝ່ (6 ຕົວຂຶ້ນໄປ)</label><input id="c_np" type="password"></div><div><label>ອີເມວໃໝ່ (ລະບົບຈະສົ່ງລິ້ງຢືນຢັນ)</label><input id="c_ne" type="email"></div></div><div class="row" style="margin-top:8px"><button class="btn" onclick="chPw()">ປ່ຽນລະຫັດຜ່ານ</button><button class="btn" onclick="chEm()">ປ່ຽນອີເມວ</button></div></div>
<div class="card"><b>ສຳຮອງ / ກູ້ຄືນຂໍ້ມູນ</b><div class="row" style="margin-top:8px"><button class="btn" onclick="backup()">ດາວໂຫຼດໄຟລ໌ສຳຮອງ (JSON)</button><input type="file" accept=".json" onchange="restore(this.files[0])"></div><p style="color:#667085;font-size:12px">ໄຟລ໌ສຳຮອງມີລະຫັດປົດລັອກເຄື່ອງລູກຄ້າ ເກັບໄວ້ບ່ອນປອດໄພ</p></div>`;
  makeSettingsCompact(expanded);
  if(window.SLInstall)window.SLInstall.render();
}
async function pushS(p){if(await save(()=>setDoc(SH,p,{merge:true})))toast("ບັນທຶກແລ້ວ")}
async function addL(k){const i=$("#n_"+k),v=i.value.trim();if(!v)return;let it=v;if(k==="colors"){if(S.colors.some(x=>x.n===v))return;it={n:v,c:$("#n_colors_c").value}}else if(S[k].includes(v))return;i.value="";await pushS({[k]:[...S[k],it]});setTimeout(()=>$("#n_"+k)?.focus(),60)}
const delL=(k,i)=>{const x=S[k][i];if(confirm("ລົບ \""+(typeof x==="string"?x:x.n)+"\" ?"))pushS({[k]:S[k].filter((_,y)=>y!==i)})};
const topL=(k,i)=>{const a=[...S[k]],[x]=a.splice(i,1);a.unshift(x);pushS({[k]:a})};
const rd=()=>S.statuses.map((s,i)=>({n:$("#st_n"+i)?.value.trim()||s.n,c:statusDarkColor($("#st_c"+i)?.value||s.c),ink:statusReadableInk(statusDarkColor($("#st_c"+i)?.value||s.c),$("#st_ink"+i)?.value||s.ink),r:$("#st_r"+i)?+$("#st_r"+i).value:(s.r||0),bucket:$("#st_b"+i)?.value||s.bucket||defaultStatusGroup(s.n)}));
async function saveShop(){const o={};["name","phone","fb","email","addr","logo"].forEach(k=>o[k]=$("#s_"+k).value.trim());pushS(o)}
const saveSt=()=>{if(validateStatusColors($("#status-settings-list")))pushS({statuses:rd()});};
const delSt=i=>{if(confirm("ລົບສະຖານະນີ້?")){const a=rd();a.splice(i,1);pushS({statuses:a})}};
const mvSt=(i,d)=>{const a=rd(),k=i+d;if(k<0||k>=a.length)return;[a[i],a[k]]=[a[k],a[i]];pushS({statuses:a})};
async function reauth(){const u=auth.currentUser,p=$("#c_old").value;if(!p){toast("ໃສ່ລະຫັດຜ່ານປັດຈຸບັນ");return null}try{await reauthenticateWithCredential(u,EmailAuthProvider.credential(u.email,p));return u}catch(e){toast("ລະຫັດຜ່ານປັດຈຸບັນບໍ່ຖືກຕ້ອງ");return null}}
async function chPw(){const n=$("#c_np").value;if(n.length<6){toast("ລະຫັດຜ່ານໃໝ່ຕ້ອງ 6 ຕົວຂຶ້ນໄປ");return}const u=await reauth();if(u&&await save(()=>updatePassword(u,n)))toast("ປ່ຽນລະຫັດຜ່ານແລ້ວ")}
async function chEm(){const n=$("#c_ne").value.trim();if(!n){toast("ໃສ່ອີເມວໃໝ່");return}const u=await reauth();if(u&&await save(()=>verifyBeforeUpdateEmail(u,n)))toast("ສົ່ງລິ້ງຢືນຢັນໄປອີເມວໃໝ່ແລ້ວ")}
function backup(){const b=new Blob([JSON.stringify({settings:S,jobs},null,1)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="sl-mobile-backup-"+new Date().toISOString().slice(0,10)+".json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
async function restore(f){if(!f||!confirm("ການກູ້ຄືນຈະຂຽນທັບງານທີ່ມີລະຫັດດຽວກັນ ດຳເນີນການຕໍ່?"))return;try{const d=JSON.parse(await f.text());for(const j of d.jobs||[]){const{id,...r}=j;await setDoc(J(id),r)}if(d.settings)await setDoc(SH,d.settings);toast("ກູ້ຄືນແລ້ວ "+(d.jobs||[]).length+" ງານ")}catch(e){toast("ກູ້ຄືນບໍ່ສຳເລັດ: "+(e.code||e.message))}}
// ແກ້ໄຂດ່ວນ (ໜ້າຕ່າງປ໊ອບອັບ) + ຄຳນຳໜ້າ
function qEdit(id){const j=jobs.find(x=>x.id===id);if(!j)return;closeMd();const m=document.createElement("div");m.id="md";m.style.cssText="position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:20;display:flex;align-items:center;justify-content:center;padding:14px";
  m.innerHTML=`<div class="card" style="width:min(420px,100%);max-height:92vh;overflow:auto;margin:0"><b style="font-size:18px">ແກ້ໄຂຂໍ້ມູນລູກຄ້າ</b>
<label>ເລກງານ</label><div class="inl"><span style="align-self:center;font-weight:700">${esc(S.prefix)}-</span><input id="q_code" inputmode="numeric" value="${numOf(j)}" oninput="this.value=this.value.replace(/\\D/g,'')"></div>
<label>ຊື່ລູກຄ້າ</label><input id="q_cname" value="${esc(j.cname)}"><label>ເບີໂທ</label><input id="q_phone" inputmode="numeric" value="${esc(j.phone)}" oninput="this.value=this.value.replace(/\\D/g,'')">
<label>ທີ່ຢູ່</label><input id="q_addr" value="${esc(j.addr||"")}"><label>ໝາຍເຫດລູກຄ້າ</label><input id="q_cnote" value="${esc(j.cnote||"")}">
<div class="row" style="margin-top:12px"><button class="btn" onclick="saveQuick('${j.id}')">ບັນທຶກ</button><button class="btn g" onclick="closeMd()">ຍົກເລີກ</button></div></div>`;document.body.appendChild(m)}
async function saveQuick(id){const j=jobs.find(x=>x.id===id);if(!j)return;
  const n=parseInt($("#q_code").value,10),o={cname:$("#q_cname").value.trim(),phone:$("#q_phone").value.replace(/\D/g,""),addr:$("#q_addr").value.trim(),cnote:$("#q_cnote").value.trim()};
  if(!o.cname||!o.phone){toast("ກະລຸນາໃສ່ຊື່ ແລະ ເບີໂທ");return}if(!n||n<1){toast("ກະລຸນາໃສ່ເລກງານ");return}
  if(jobs.some(x=>numOf(x)===n&&x.id!==id)){toast("ເລກງານນີ້ມີແລ້ວ");return}
  o.code=S.prefix+"-"+String(n).padStart(5,"0");const ch=Object.keys(o).filter(k=>String(j[k]||"")!==String(o[k]||"")).map(k=>LBL[k]||k);
  if(!ch.length){closeMd();return}
  if(await save(()=>updateDoc(J(id),{...o,log:[...(j.log||[]),{t:new Date().toISOString(),f:ch}]}))){closeMd();await syncQ({...j,...o});toast("ບັນທຶກແລ້ວ")}}
function savePrefix(){const v=$("#s_prefix").value.trim().toUpperCase();if(!/^[A-Z]{1,6}$/.test(v)){toast("ໃຊ້ຕົວອັກສອນ A-Z 1-6 ຕົວ");return}if(v===S.prefix)return;if(confirm("ປ່ຽນຄຳນຳໜ້າເປັນ "+v+"-xxxxx ? ງານເກົ່າທັງໝົດຈະປ່ຽນຕາມ ເລກລຳດັບຄືເກົ່າ"))pushS({prefix:v})}
Object.assign(window,{previewStatusColors,chooseWorkStatus,syncZoneSetting,saveStatusZone,chooseRepairGroup,downloadPreviousMonth,changeDashMonth,setDashLegacy,newStatusReady,cancelNewSt,saveNewSt,filterChoices,pickPreset,removeChosen,addPreset,deletePreset,moveL,markWork,stkCopyT,stkCopy,stkSave,qEdit,saveQuick,savePrefix,stkShare,showQr,saveSvc,ppSet,ppReset,closePv,pvPrint,dz,saveStep,setso,dtg,dall,xCnt,xDl,qt,qa,qac,addPics,rmPic,viewPic,padClear,askTech,setTech,mtAdd,chTech,closeMd,topL,sendLink,go,logout,stat,setq,setfs,fill,tg,saveJob,pr,chSt,saveAcct,delJob,addL,delL,saveShop,saveSt,addSt,delSt,mvSt,chPw,chEm,backup,restore});
