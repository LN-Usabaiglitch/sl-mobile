import {initializeApp,getApps} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {initializeAuth,inMemoryPersistence,signInWithEmailAndPassword,signOut,updatePassword} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {getFirestore,doc,collection,runTransaction,serverTimestamp,getDocFromServer,getDocFromCache,onSnapshot,updateDoc,setDoc} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {firebaseConfig} from "./firebase-config.js?v=20261106h";
import {roster,isPin,nextClock,laoTime} from "./attendance-model.js?v=20261225g";
import {mountHistory,timeText,localDay,displayDate} from "./attendance-history.js?v=20261225m";
// Employee PINs use the four-digit UI; manager PINs remain six digits.
const isEmployeePin=pin=>/^\d{4}$/.test(pin)||isPin(pin);
const isNewEmployeePin=pin=>/^\d{4}$/.test(pin);
const employeePassword=pin=>isNewEmployeePin(pin)?"SL-attendance-v1:"+pin:pin;
const appName="SL-Attendance";
const app = getApps().find(a=>a.name===appName)||initializeApp(firebaseConfig,appName);
const auth = initializeAuth(app,{persistence:inMemoryPersistence});
const db = getFirestore(app);
let busy=false;
const slotOf=(slot)=>roster.find(p=>p.slot===slot);
const clock=(db,slot)=>doc(db,"attendanceClock",slot);
const shift=(db,slot,id)=>doc(db,"attendanceClock",slot,"shifts",id);
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const nameOf=(p,names)=>typeof names?.[p.slot]==="string"&&names[p.slot].trim()?names[p.slot].trim():p.name;
const opt=(names)=>'<option value="">— ເລືອກຊື່ —</option>'+roster.map(p=>'<option value="'+p.slot+'">'+p.slot+' · '+esc(nameOf(p,names))+'</option>').join('');
const msg=e=>({"ALREADY_IN":"ລົງເວລາເຂົ້າງານແລ້ວ","NOT_IN":"ຍັງບໍ່ໄດ້ລົງເວລາເຂົ້າງານ","INVALID_PIN":"ກະລຸນາກວດກາລະຫັດ PIN","auth/invalid-credential":"ລະຫັດບໍ່ຖືກຕ້ອງ","auth/wrong-password":"ລະຫັດບໍ່ຖືກຕ້ອງ","auth/too-many-requests":"ລອງຫຼາຍເກີນໄປ ກະລຸນາລໍຖ້າ","permission-denied":"ບໍ່ມີສິດລົງເວລາ","unavailable":"ບໍ່ມີການເຊື່ອມຕໍ່; ກະລຸນາລອງໃໝ່"})[e?.code||e?.message]||"ບໍ່ສຳເລັດ ກວດກາອິນເຕີເນັດ ແລ້ວລອງໃໝ່";
async function signed(slot,pin,fn) {
  if(busy) throw Error("BUSY");
  const p=slotOf(slot);
  if(!p||!isEmployeePin(pin)) throw Error("INVALID_PIN");
  busy=true;
  try {
    await signOut(auth);
    const {user}=await signInWithEmailAndPassword(auth,p.email,employeePassword(pin));
    return await fn(user);
  } finally {
    try{await signOut(auth)}catch{}finally{busy=false}
  }
}
async function punch(slot,pin,action) {
  return signed(slot,pin,async()=>{
    const stateRef=clock(db,slot);
    const id=doc(collection(stateRef,"shifts")).id;
    const shiftId=await runTransaction(db,async tx=>{
      const old=await tx.get(stateRef);
      const n=nextClock(old.exists()?old.data():null,action,id);
      const ref=shift(db,slot,n.shiftId);
      if(action==="in") tx.set(ref,{checkIn:serverTimestamp(),checkOut:null});
      else tx.update(ref,{checkOut:serverTimestamp()});
      tx.set(stateRef,{openShiftId:n.openShiftId,lastShiftId:n.shiftId,phase:action,updatedAt:serverTimestamp()});
      return n.shiftId;
    });
    // The transaction is already confirmed by the server; avoid a second network wait.
    try {
      const d=(await getDocFromCache(shift(db,slot,shiftId))).data();
      return {committed:true,time:laoTime(action==="in"?d?.checkIn:d?.checkOut)};
    } catch {return {committed:true,time:null}}
  });
}
async function changePin(slot,pin,fresh) {
  if(!isNewEmployeePin(fresh)||fresh===pin) throw Error("INVALID_PIN");
  return signed(slot,pin,async user=>updatePassword(user,employeePassword(fresh)));
}
function setFeedback(el,text,ok=false){el.textContent=text;el.dataset.ok=String(ok)}

const reviewAppName="SL-Attendance-Review";
const reviewApp=getApps().find(a=>a.name===reviewAppName)||initializeApp(firebaseConfig,reviewAppName);
const reviewAuth=initializeAuth(reviewApp,{persistence:inMemoryPersistence});
const reviewDb=getFirestore(reviewApp);
const managerEmail="manager@sl-attendance.invalid";
const managerUID="OVlRO2zqHVN8vSNWMNBzoD4qjif1";
let reviewEpoch=0,reviewBusy=false,reviewTimer=null,reviewCleanup=null;
export function lockReview(){
  reviewEpoch++;if(reviewTimer!==null){clearTimeout(reviewTimer);reviewTimer=null}
  if(reviewCleanup){try{reviewCleanup()}catch{}reviewCleanup=null}
  signOut(reviewAuth).catch(()=>{});
}
const rosterValues=values=>roster.map(p=>({...p,name:nameOf(p,values)}));
let rosterSession=null;
// Only names/colors are kept in memory for the signed-in shop session. No reports or PINs are prefetched.
export function clearRoster(){
  const old=rosterSession;rosterSession=null;
  if(old){old.stop?.();old.reject?.(Error("CANCELLED"));old.reject=null;old.value=null}
}
export function warmRoster(sourceDb){
  if(rosterSession?.db===sourceDb)return rosterSession.value?Promise.resolve(rosterSession.value):rosterSession.promise;
  clearRoster();
  const state={db:sourceDb,value:null,stop:null,resolve:null,reject:null,promise:null};
  rosterSession=state;
  state.promise=new Promise((resolve,reject)=>{state.resolve=resolve;state.reject=reject});
  state.promise.catch(()=>{});
  const fail=e=>{if(rosterSession!==state)return;state.reject?.(e);state.reject=null;state.value=null;state.stop?.();rosterSession=null};
  try{
    state.stop=onSnapshot(doc(sourceDb,"attendanceSettings","roster"),{includeMetadataChanges:true},snap=>{
      if(rosterSession!==state||snap.metadata.fromCache)return;
      if(!snap.exists()){fail(Error("NO_ROSTER"));return}
      state.value=rosterValues(snap.data());state.resolve?.(state.value);state.resolve=null;state.reject=null;
    },fail);
  }catch(e){fail(e)}
  return state.promise;
}
function cachedRoster(sourceDb){return rosterSession?.db===sourceDb?rosterSession.value:null}
async function readRoster(sourceDb){
  const snap=await getDocFromServer(doc(sourceDb,"attendanceSettings","roster"));
  if(!snap.exists())throw Error("NO_ROSTER");
  return rosterValues(snap.data());
}
async function authorizeReview(email,pin,epoch){
  if(reviewBusy)throw Error("BUSY");if(!(email===managerEmail?isPin(pin):isEmployeePin(pin)))throw Error("INVALID_PIN");
  reviewBusy=true;
  try{
    await signOut(reviewAuth);
    if(epoch!==reviewEpoch)throw Error("CANCELLED");
    const {user}=await signInWithEmailAndPassword(reviewAuth,email,email===managerEmail?pin:employeePassword(pin));
    if(epoch!==reviewEpoch||email===managerEmail&&user.uid!==managerUID){await signOut(reviewAuth);throw Error("CANCELLED")}
    return user;
  }finally{reviewBusy=false}
}
function safeStaffColor(color){return /^#[0-9a-fA-F]{6}$/.test(color||"")?color:"#97314a"}
const staffButtons=people=>people.map(p=>'<button type="button" data-slot="'+p.slot+'" style="--staff-color:'+safeStaffColor(p.color)+'"><span>'+p.slot+'</span><b>'+esc(p.name)+'</b></button>').join("");

// A complete PIN submits once; incomplete or nonnumeric input never calls the server.
function watchAutoPin(input,length,ready,submit,paint=()=>{},clearError=()=>{}){
  input.addEventListener("input",()=>{
    input.value=input.value.replace(/\D/g,"").slice(0,length);
    clearError();paint();
    if(input.value.length===length&&ready())submit();
  });
}
function pinLogin(root,{self,people,title,onGrant,onCancel}){
  const epoch=reviewEpoch,pinLength=self?4:6;
  root.innerHTML='<section class="att-protected card"><h3>'+esc(title)+'</h3><p>ຢືນຢັນ PIN '+pinLength+' ຕົວເລກກ່ອນເຂົ້າເບິ່ງ</p>'+(self?'<div class="att-name-grid" id="review-roster">'+staffButtons(people)+'</div>':"")+'<form id="review-form" '+(self?'hidden':'')+'><div id="review-name"></div><label for="review-pin">PIN '+pinLength+' ຕົວເລກ</label><input id="review-pin" type="password" inputmode="numeric" maxlength="'+pinLength+'" pattern="[0-9]{'+pinLength+'}" autocomplete="off" required><button class="btn att-confirm-btn att-auto-hidden" type="submit" hidden>ເຂົ້າເບິ່ງ</button><div role="status" id="review-feedback"></div></form><button type="button" class="btn g" id="review-cancel">ກັບຄືນ</button></section>';
  const form=root.querySelector("#review-form"),input=root.querySelector("#review-pin"),feedback=root.querySelector("#review-feedback"),button=form.querySelector("button");let selected=null,submitting=false;
  const clearReviewError=()=>{input.removeAttribute("aria-invalid");feedback.dataset.pinState="";setFeedback(feedback,"")};
  watchAutoPin(input,pinLength,()=>!submitting&&(!self||!!selected),()=>form.requestSubmit(),()=>{},clearReviewError);
  if(!self)input.focus({preventScroll:false});
  if(self)root.querySelectorAll("[data-slot]").forEach(b=>b.onclick=()=>{if(submitting)return;selected=people.find(p=>p.slot===b.dataset.slot);root.querySelector("#review-name").textContent=selected?.name||"";form.hidden=false;input.value="";clearReviewError();input.focus({preventScroll:false})});
  root.querySelector("#review-cancel").onclick=()=>{lockReview();onCancel?.()};
  form.onsubmit=async e=>{
    e.preventDefault();if(submitting||self&&!selected)return;const pin=input.value;if(pin.length!==pinLength||!/^\d+$/.test(pin))return;
    submitting=true;button.disabled=true;input.disabled=true;feedback.dataset.pinState="busy";setFeedback(feedback,"ກຳລັງກວດລະຫັດ…");
    try{await authorizeReview(self?selected.email:managerEmail,pin,epoch);if(epoch!==reviewEpoch||!root.isConnected){lockReview();return}await onGrant(selected,epoch)}
    catch(e){if(epoch===reviewEpoch){await signOut(reviewAuth).catch(()=>{});if(root.isConnected){input.value="";input.setAttribute("aria-invalid","true");feedback.dataset.pinState="error";setFeedback(feedback,msg(e))}}}
    finally{submitting=false;button.disabled=false;input.disabled=false;if(input.isConnected&&root.isConnected&&epoch===reviewEpoch){input.value="";input.focus({preventScroll:false})}}
  };
}
function showProtectedReport(root,mode,people,loadExcel,onCancel){
  lockReview();const self=mode==="self";
  const locked=()=>showProtectedReport(root,mode,people,loadExcel,onCancel);
  pinLogin(root,{self,people,title:self?"ສະຫຼຸບຊົ່ວໂມງຂອງຂ້ອຍ":"ສະຫຼຸບຜູ້ຈັດການ",onCancel,onGrant:async(selected,epoch)=>{
    if(epoch!==reviewEpoch)return;
    root.innerHTML='<section class="card att-report-unlocked"><header class="att-report-access"><b>'+esc(self?selected.name:"ຜູ້ຈັດການ · 6 ຄົນ")+'</b><button class="btn g" type="button" id="att-report-lock">🔒 ລັອກ</button></header><div id="att-protected-history"></div>'+(self?'<button class="btn g" type="button" id="att-self-pin">ປ່ຽນ PIN ຂອງຂ້ອຍ</button>':"")+'</section>';
    const history=mountHistory(root.querySelector("#att-protected-history"),reviewDb,self?[selected]:people,loadExcel,self?null:managerUID);
    reviewCleanup=()=>history.clear();
    root.querySelector("#att-report-lock").onclick=locked;
    const pinBtn=root.querySelector("#att-self-pin");if(pinBtn)pinBtn.onclick=()=>{lockReview();mountPinSettings(root,{},selected.slot,selected.name);const back=document.createElement("button");back.type="button";back.className="btn g";back.textContent="← ກັບຄືນ";back.onclick=locked;root.prepend(back)};
    reviewTimer=setTimeout(()=>{if(root.isConnected)locked();else lockReview()},5*60*1000);
  }});
}
export async function mountManagerSettings(root,shopDb,onBack){
  lockReview();
  root.textContent="ກຳລັງໂຫຼດ…";
  try{
    const people=cachedRoster(shopDb)||[];
    if(!root.isConnected)return;
    const locked=()=>mountManagerSettings(root,shopDb,onBack);
    pinLogin(root,{self:false,people,title:"ຕັ້ງຄ່າການລົງເວລາພະນັກງານ",onCancel:onBack,onGrant:async(_,epoch)=>{
      const [current,rateSnap]=await Promise.all([readRoster(reviewDb),getDocFromServer(doc(reviewDb,"attendanceSettings","rates")).catch(()=>null)]);if(epoch!==reviewEpoch||!root.isConnected)return;
      const rates=rateSnap?.exists()?rateSnap.data():{};
      root.innerHTML='<section class="card sl-attendance"><header class="att-report-access"><b>ຕັ້ງຄ່າຊື່ພະນັກງານ</b><button type="button" class="btn g" id="att-setting-lock">🔒 ລັອກ</button></header><p>6 ຄົນ · ປ່ຽນສະເພາະຊື່, ລະຫັດ ແລະລຳດັບບໍ່ປ່ຽນ</p><form id="att-manager-name-form">'+current.map(p=>'<label for="att-mgr-'+p.slot+'"><span class="att-slot" style="--staff-color:'+safeStaffColor(p.color)+'">'+p.slot+'</span></label><input id="att-mgr-'+p.slot+'" name="n'+p.slot+'" value="'+esc(p.name)+'" maxlength="40" required>').join("")+'<button class="btn" type="submit">ບັນທຶກຊື່</button><div role="status"></div></form><details class="att-history-person"><summary><b>ຕັ້ງຄ່າຄ່າແຮງຕໍ່ຊົ່ວໂມງ (ກີບ)</b> <span aria-hidden="true">⌄</span></summary><form id="att-manager-rate-form"><p>ເບິ່ງໄດ້ສະເພາະຜູ້ຈັດການ</p>'+current.map(p=>'<label>'+esc(p.name)+'<input type="number" inputmode="numeric" min="0" max="1000000000" step="1" name="r'+p.slot+'" value="'+(Number.isSafeInteger(rates[p.slot])?rates[p.slot]:"")+'" placeholder="ກີບ / ຊມ"></label>').join("")+'<button class="btn" type="submit">ບັນທຶກຄ່າແຮງ</button><div role="status"></div></form></details></section>';
      reviewCleanup=()=>{if(root.isConnected)root.innerHTML=""};
      root.querySelector("#att-setting-lock").onclick=locked;
      const form=root.querySelector("form"),button=form.querySelector("button"),out=form.querySelector("[role=status]");
      form.onsubmit=async e=>{
        e.preventDefault();if(button.disabled||epoch!==reviewEpoch)return;const data=new FormData(form),values={};
        for(const p of current){const n=String(data.get("n"+p.slot)||"").trim().normalize("NFC");if(!n||n.length>40){setFeedback(out,"ກະລຸນາໃສ່ຊື່ໃຫ້ຄົບ");return}values[p.slot]=n}
        button.disabled=true;try{await updateDoc(doc(reviewDb,"attendanceSettings","roster"),values);if(rosterSession?.db===shopDb)rosterSession.value=rosterValues(values);setFeedback(out,"ບັນທຶກຊື່ແລ້ວ",true)}catch(e){setFeedback(out,msg(e))}finally{button.disabled=false}
      };
      const rateForm=root.querySelector("#att-manager-rate-form"),rateBtn=rateForm.querySelector("button"),rateOut=rateForm.querySelector("[role=status]");if(!rateSnap){rateBtn.disabled=true;setFeedback(rateOut,"ໂຫຼດຄ່າແຮງບໍ່ໄດ້ · ກະລຸນາເຂົ້າໃໝ່")}
      rateForm.onsubmit=async e=>{
        e.preventDefault();if(rateBtn.disabled||epoch!==reviewEpoch)return;
        const data=new FormData(rateForm),values={};
        for(const p of current){const raw=String(data.get("r"+p.slot)||"").trim(),n=raw===""?null:Number(raw);if(n!==null&&(!Number.isSafeInteger(n)||n<0||n>1000000000)){setFeedback(rateOut,"ກະລຸນາໃສ່ຄ່າແຮງທີ່ຖືກຕ້ອງ");return}values[p.slot]=n}
        rateBtn.disabled=true;try{await setDoc(doc(reviewDb,"attendanceSettings","rates"),values);if(epoch===reviewEpoch)setFeedback(rateOut,"ບັນທຶກແລ້ວ",true)}catch(e){if(epoch===reviewEpoch)setFeedback(rateOut,msg(e))}finally{rateBtn.disabled=false}
      };
      reviewTimer=setTimeout(()=>{if(root.isConnected)locked();else lockReview()},5*60*1000);
    }});
  }catch(e){if(root.isConnected)root.textContent="ໂຫຼດການຕັ້ງຄ່າບໍ່ໄດ້"}
}

export async function mountAttendance(container,shopDb,names={},loadExcel,initialAction) {
  const people=cachedRoster(shopDb)||await warmRoster(shopDb);if(!container.isConnected)return;
  container.innerHTML='<div class="att-access-tabs"><button type="button" data-mode="work" aria-pressed="true">ລົງເວລາ</button><button type="button" data-mode="self" aria-pressed="false">ສະຫຼຸບຂອງຂ້ອຍ</button><button type="button" data-mode="manager" aria-pressed="false">ສະຫຼຸບຜູ້ຈັດການ</button></div><section class="card sl-attendance" id="att-work"><header class="att-clock"><div class="att-clock-top"><span>SL-MOBILE · ລົງເວລາ</span><span>UTC+7</span></div><div id="att-live-time"></div><div id="att-live-date"></div><p>ເວລາລົງບັນທຶກໃຊ້ເວລາເຊີບເວີ</p></header><div class="att-actions"><button type="button" data-act="in" aria-pressed="false"><span>↳</span>ເຂົ້າງານ</button><button type="button" data-act="out" aria-pressed="false"><span>↗</span>ອອກງານ</button></div><dialog id="att-dialog" aria-labelledby="att-action-name"><form id="att-confirm" hidden><h3 id="att-action-name"></h3><div id="att-name-step"><p>ເລືອກຊື່ພະນັກງານ</p><div class="att-name-grid">'+staffButtons(people)+'</div></div><div id="att-pin-step" hidden><div class="att-selected"><b id="att-selected-name"></b><button type="button" id="att-other-name" class="btn g">ເລືອກຊື່ໃໝ່</button></div><label for="att-pin">ລະຫັດ 4 ຕົວເລກ</label><div class="att-pin-wrap"><div class="att-pin-cells" aria-hidden="true" style="grid-template-columns:repeat(4,minmax(0,1fr))"><span></span><span></span><span></span><span></span><span hidden></span><span hidden></span></div><input id="att-pin" type="password" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" autocomplete="off" aria-label="ລະຫັດ 4 ຕົວເລກ" required disabled></div><button type="submit" class="btn att-confirm-btn att-auto-hidden" hidden disabled>ຢືນຢັນ</button></div><div id="att-modal-feedback" role="status"></div><button type="button" class="btn g" id="att-cancel">ຍົກເລີກ</button></form></dialog><div id="att-feedback" role="status"></div></section><div id="att-review-host" hidden></div>';
  const q=s=>container.querySelector(s);
  const dialog=q("#att-dialog"),modalFeedback=q("#att-modal-feedback"),form=q("#att-confirm"),nameStep=q("#att-name-step"),pin=q("#att-pin"),pinStep=q("#att-pin-step"),confirm=q(".att-confirm-btn"),feedback=q("#att-feedback"),buttons=[...container.querySelectorAll("[data-act]")],namesButtons=[...container.querySelectorAll("[data-slot]")];
  let action=null,selected="",submitting=false;
  const tick=()=>{if(!container.isConnected)return false;let now=Date.now();q("#att-live-time").textContent=timeText(now);q("#att-live-date").textContent=displayDate(localDay(now));return true};
  tick();const timer=setInterval(()=>{if(!tick())clearInterval(timer)},1000);
  const cells=[...container.querySelectorAll(".att-pin-cells span")];
  const clearPunchError=()=>{pin.removeAttribute("aria-invalid");dialog.classList.remove("att-pin-error");modalFeedback.dataset.pinState="";setFeedback(modalFeedback,"")};
  const paintPin=()=>{pin.value=pin.value.replace(/\D/g,"").slice(0,4);const count=4;cells[0].parentElement.style.gridTemplateColumns=`repeat(${count},minmax(0,1fr))`;cells.forEach((cell,i)=>{cell.hidden=i>=count;cell.textContent=i<pin.value.length?"•":"";cell.classList.toggle("att-filled",i<pin.value.length);cell.classList.toggle("att-current",i===pin.value.length)});confirm.disabled=submitting||!action||!selected||!isNewEmployeePin(pin.value)};
  watchAutoPin(pin,4,()=>!submitting&&!!action&&!!selected,()=>form.requestSubmit(),paintPin,clearPunchError);
  const resetName=()=>{selected="";clearPunchError();dialog.style.removeProperty("--staff-color");pin.value="";pin.disabled=true;nameStep.hidden=false;pinStep.hidden=true;paintPin()};
  const resetForm=()=>{action=null;resetName();form.hidden=true;if(dialog.open){if(typeof dialog.close==="function")dialog.close();else dialog.removeAttribute("open")}setFeedback(modalFeedback,"");buttons.forEach(b=>b.setAttribute("aria-pressed","false"));paintPin()};
  paintPin();
  buttons.forEach(b=>b.onclick=()=>{if(submitting)return;resetForm();action=b.dataset.act;b.setAttribute("aria-pressed","true");form.hidden=false;q("#att-action-name").textContent=action==="in"?"ເຂົ້າງານ":"ອອກງານ";setFeedback(feedback,"");if(typeof dialog.showModal==="function")dialog.showModal();else dialog.setAttribute("open","")});
  namesButtons.forEach(b=>b.onclick=()=>{if(!action||submitting)return;selected=b.dataset.slot;const person=people.find(p=>p.slot===selected);dialog.style.setProperty("--staff-color",safeStaffColor(person?.color));q("#att-selected-name").textContent=person?.name||selected;nameStep.hidden=true;pinStep.hidden=false;pin.disabled=false;pin.value="";paintPin();setFeedback(modalFeedback,"");pin.focus({preventScroll:false})});
  q("#att-other-name").onclick=()=>{if(!submitting){resetName();setFeedback(modalFeedback,"")}};q("#att-cancel").onclick=()=>{if(!submitting)resetForm()};dialog.addEventListener("cancel",e=>{e.preventDefault();if(!submitting)resetForm()});
  const work=q("#att-work"),review=q("#att-review-host");let currentMode="work";
  function chooseMode(mode){if(submitting||currentMode===mode)return;if(mode!=="work"&&!["self","manager"].includes(mode))return;lockReview();currentMode=mode;container.querySelectorAll("[data-mode]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.mode===mode)));work.hidden=mode!=="work";review.hidden=mode==="work";review.innerHTML="";if(mode!=="work")showProtectedReport(review,mode,people,loadExcel,()=>chooseMode("work"))}
  container.querySelectorAll("[data-mode]").forEach(b=>b.onclick=()=>chooseMode(b.dataset.mode));
  if(initialAction==="in"||initialAction==="out")buttons.find(b=>b.dataset.act===initialAction)?.click();
  form.onsubmit=async e=>{
    e.preventDefault();if(submitting||!action||!selected||!isNewEmployeePin(pin.value))return;
    submitting=true;const p=selected,a=action,x=pin.value;paintPin();modalFeedback.dataset.pinState="busy";confirm.textContent="ກຳລັງບັນທຶກ…";setFeedback(modalFeedback,"ກຳລັງຢືນຢັນກັບເຊີບເວີ…");pin.disabled=true;buttons.forEach(b=>b.disabled=true);q("#att-cancel").disabled=true;q("#att-other-name").disabled=true;
    try{const result=await punch(p,x,a);setFeedback(feedback,(a==="in"?"ລົງເວລາເຂົ້າງານແລ້ວ":"ລົງເວລາອອກງານແລ້ວ")+(result.time?" · "+result.time:""),true);resetForm()}catch(e){pin.value="";pin.setAttribute("aria-invalid","true");dialog.classList.add("att-pin-error");modalFeedback.dataset.pinState="error";setFeedback(modalFeedback,msg(e))}
    finally{submitting=false;confirm.textContent="ຢືນຢັນ";pin.disabled=!selected;buttons.forEach(b=>b.disabled=false);q("#att-cancel").disabled=false;q("#att-other-name").disabled=false;paintPin();if(selected&&pin.isConnected&&!pin.disabled)pin.focus({preventScroll:false})}
  };
}
export function mountPinSettings(container,names={},onlySlot=null,onlyName="") {
  const picker=onlySlot?'<b>'+esc(onlyName)+'</b><input type="hidden" name="slot" value="'+esc(onlySlot)+'">':'<label>ພະນັກງານ<select name="slot" required>'+opt(names)+'</select></label>';
  container.innerHTML='<section class="card sl-attendance"><h2>ປ່ຽນລະຫັດລົງເວລາ</h2><p>ເລືອກຊື່ ໃສ່ລະຫັດເກົ່າ ແລະຕັ້ງລະຫັດໃໝ່ 4 ຕົວເລກ.</p><form>'+picker+'<label>ລະຫັດເກົ່າ<input name="old" type="password" inputmode="numeric" maxlength="6" pattern="[0-9]{4}|[0-9]{6}" autocomplete="off" required></label><label>ລະຫັດໃໝ່<input name="next" type="password" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" autocomplete="new-password" required></label><label>ຢືນຢັນລະຫັດໃໝ່<input name="again" type="password" inputmode="numeric" maxlength="4" pattern="[0-9]{4}" autocomplete="new-password" required></label><button type="submit" class="btn">ບັນທຶກ</button><div role="status"></div></form></section>';
  const form=container.querySelector('form'), out=form.querySelector('[role=status]'), button=form.querySelector('button');
  form.onsubmit=async e=>{e.preventDefault();if(button.disabled)return;const d=new FormData(form);if(d.get('next')!==d.get('again')){setFeedback(out,"ລະຫັດໃໝ່ບໍ່ກົງກັນ");return}button.disabled=true;
    for(const n of ['old','next','again'])form.elements[n].value="";
    try{await changePin(d.get('slot'),d.get('old'),d.get('next'));setFeedback(out,"ປ່ຽນລະຫັດສຳເລັດ",true);form.reset()}
    catch(e){setFeedback(out,msg(e))}finally{button.disabled=false}
  };
}

