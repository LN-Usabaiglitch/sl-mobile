import {initializeApp,getApps} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {initializeAuth,inMemoryPersistence,signInWithEmailAndPassword,signOut,updatePassword} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {getFirestore,doc,collection,runTransaction,serverTimestamp,getDocFromServer} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {firebaseConfig} from "./firebase-config.js?v=20261106h";
import {roster,isPin,nextClock,laoTime} from "./attendance-model.js?v=20261225a";
import {mountHistory,timeText} from "./attendance-history.js?v=20261225e";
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
const msg=e=>({"ALREADY_IN":"ລົງເວລາເຂົ້າງານແລ້ວ","NOT_IN":"ຍັງບໍ່ໄດ້ລົງເວລາເຂົ້າງານ","INVALID_PIN":"ກະລຸນາໃສ່ລະຫັດ 6 ຕົວເລກ","auth/invalid-credential":"ລະຫັດບໍ່ຖືກຕ້ອງ","auth/wrong-password":"ລະຫັດບໍ່ຖືກຕ້ອງ","auth/too-many-requests":"ລອງຫຼາຍເກີນໄປ ກະລຸນາລໍຖ້າ","permission-denied":"ບໍ່ມີສິດລົງເວລາ","unavailable":"ບໍ່ມີການເຊື່ອມຕໍ່; ກະລຸນາລອງໃໝ່"})[e?.code||e?.message]||"ບໍ່ສຳເລັດ ກວດກາອິນເຕີເນັດ ແລ້ວລອງໃໝ່";
async function signed(slot,pin,fn) {
  if(busy) throw Error("BUSY");
  const p=slotOf(slot);
  if(!p||!isPin(pin)) throw Error("INVALID_PIN");
  busy=true;
  try {
    await signOut(auth);
    const {user}=await signInWithEmailAndPassword(auth,p.email,pin);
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
    // Transaction has committed; don't falsely report failure if the confirmation read fails.
    try {
      const d=(await getDocFromServer(shift(db,slot,shiftId))).data();
      return {committed:true,time:laoTime(action==="in"?d?.checkIn:d?.checkOut)};
    } catch {return {committed:true,time:null}}
  });
}
async function changePin(slot,pin,fresh) {
  if(!isPin(fresh)||fresh===pin) throw Error("INVALID_PIN");
  return signed(slot,pin,async user=>updatePassword(user,fresh));
}
function setFeedback(el,text,ok=false){el.textContent=text;el.dataset.ok=String(ok)}
export function mountAttendance(container,shopDb,names={},loadExcel) {
  const people=roster.map(p=>({slot:p.slot,name:nameOf(p,names)}));
  container.innerHTML='<section class="card sl-attendance"><header class="att-clock"><div class="att-clock-top"><span>SL-MOBILE · ລົງເວລາ</span><span>UTC+7</span></div><div id="att-live-time"></div><div id="att-live-date"></div><p>ເວລາລົງບັນທຶກໃຊ້ເວລາເຊີບເວີ</p></header><div class="att-actions"><button type="button" data-act="in" aria-pressed="false"><span>↳</span>ເຂົ້າງານ</button><button type="button" data-act="out" aria-pressed="false"><span>↗</span>ອອກງານ</button></div><dialog id="att-dialog" aria-labelledby="att-action-name"><form id="att-confirm" hidden><h3 id="att-action-name"></h3><div id="att-name-step"><p>ເລືອກຊື່ພະນັກງານ</p><div class="att-name-grid">'+people.map(p=>'<button type="button" data-slot="'+p.slot+'"><span>'+p.slot+'</span><b>'+esc(p.name)+'</b></button>').join("")+'</div></div><div id="att-pin-step" hidden><div class="att-selected"><b id="att-selected-name"></b><button type="button" id="att-other-name" class="btn g">ເລືອກຊື່ໃໝ່</button></div><label for="att-pin">ລະຫັດ 6 ຕົວເລກ</label><div class="att-pin-wrap"><div class="att-pin-cells" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span></div><input id="att-pin" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="off" aria-label="ລະຫັດ 6 ຕົວເລກ" required disabled></div><button type="submit" class="btn att-confirm-btn" disabled>ຢືນຢັນ</button></div><div id="att-modal-feedback" role="status"></div><button type="button" class="btn g" id="att-cancel">ຍົກເລີກ</button></form></dialog><div id="att-feedback" role="status"></div><hr><div id="att-history"></div></section>';
  const q=s=>container.querySelector(s);
  const dialog=q("#att-dialog"),modalFeedback=q("#att-modal-feedback"),form=q("#att-confirm"),nameStep=q("#att-name-step"),pin=q("#att-pin"),pinStep=q("#att-pin-step"),confirm=q(".att-confirm-btn"),feedback=q("#att-feedback"),buttons=[...container.querySelectorAll("[data-act]")],namesButtons=[...container.querySelectorAll("[data-slot]")];
  let action=null,selected="",submitting=false;
  const dateFmt=new Intl.DateTimeFormat("lo-LA",{timeZone:"Asia/Vientiane",weekday:"long",day:"numeric",month:"long",year:"numeric"});
  const tick=()=>{if(!container.isConnected)return false;let now=Date.now();q("#att-live-time").textContent=timeText(now);q("#att-live-date").textContent=dateFmt.format(new Date(now));return true};
  tick();const timer=setInterval(()=>{if(!tick())clearInterval(timer)},1000);
  const cells=[...container.querySelectorAll(".att-pin-cells span")];
  const paintPin=()=>{pin.value=pin.value.replace(/\D/g,"").slice(0,6);cells.forEach((cell,i)=>{cell.textContent=i<pin.value.length?"•":"";cell.classList.toggle("att-filled",i<pin.value.length);cell.classList.toggle("att-current",i===pin.value.length)});confirm.disabled=submitting||!action||!selected||!isPin(pin.value)};
  pin.addEventListener("input",paintPin);
  const resetName=()=>{selected="";pin.value="";pin.disabled=true;nameStep.hidden=false;pinStep.hidden=true;paintPin()};
  const resetForm=()=>{action=null;resetName();form.hidden=true;if(dialog.open){if(typeof dialog.close==="function")dialog.close();else dialog.removeAttribute("open")}setFeedback(modalFeedback,"");buttons.forEach(b=>b.setAttribute("aria-pressed","false"));paintPin()};
  paintPin();
  buttons.forEach(b=>b.onclick=()=>{if(submitting)return;resetForm();action=b.dataset.act;b.setAttribute("aria-pressed","true");form.hidden=false;q("#att-action-name").textContent=action==="in"?"ເຂົ້າງານ":"ອອກງານ";setFeedback(feedback,"");if(typeof dialog.showModal==="function")dialog.showModal();else dialog.setAttribute("open","")});
  namesButtons.forEach(b=>b.onclick=()=>{if(!action||submitting)return;selected=b.dataset.slot;q("#att-selected-name").textContent=people.find(p=>p.slot===selected)?.name||selected;nameStep.hidden=true;pinStep.hidden=false;pin.disabled=false;pin.value="";paintPin();setFeedback(modalFeedback,"");pin.focus({preventScroll:false})});
  q("#att-other-name").onclick=()=>{if(!submitting){resetName();setFeedback(modalFeedback,"")}};q("#att-cancel").onclick=()=>{if(!submitting)resetForm()};dialog.addEventListener("cancel",e=>{e.preventDefault();if(!submitting)resetForm()});
  const history=mountHistory(q("#att-history"),shopDb,people,loadExcel);
  form.onsubmit=async e=>{
    e.preventDefault();if(submitting||!action||!selected||!isPin(pin.value))return;
    submitting=true;const p=selected,a=action,x=pin.value;pin.value="";paintPin();pin.disabled=true;buttons.forEach(b=>b.disabled=true);q("#att-cancel").disabled=true;q("#att-other-name").disabled=true;
    try{const result=await punch(p,x,a);setFeedback(feedback,(a==="in"?"ລົງເວລາເຂົ້າງານແລ້ວ":"ລົງເວລາອອກງານແລ້ວ")+(result.time?" · "+result.time:""),true);resetForm();if(container.isConnected)history.refresh()}catch(e){setFeedback(modalFeedback,msg(e))}
    finally{submitting=false;pin.disabled=!selected;buttons.forEach(b=>b.disabled=false);q("#att-cancel").disabled=false;q("#att-other-name").disabled=false;paintPin()}
  };
}
export function mountPinSettings(container,names={}) {
  container.innerHTML='<section class="card sl-attendance"><h2>ປ່ຽນລະຫັດລົງເວລາ</h2><p>ເລືອກຊື່ ໃສ່ລະຫັດເກົ່າ ແລະຕັ້ງລະຫັດໃໝ່ 6 ຕົວເລກ.</p><form><label>ພະນັກງານ<select name="slot" required>'+opt(names)+'</select></label><label>ລະຫັດເກົ່າ<input name="old" type="password" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" autocomplete="off" required></label><label>ລະຫັດໃໝ່<input name="next" type="password" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" autocomplete="new-password" required></label><label>ຢືນຢັນລະຫັດໃໝ່<input name="again" type="password" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" autocomplete="new-password" required></label><button type="submit" class="btn">ບັນທຶກ</button><div role="status"></div></form></section>';
  const form=container.querySelector('form'), out=form.querySelector('[role=status]'), button=form.querySelector('button');
  form.onsubmit=async e=>{e.preventDefault();if(button.disabled)return;const d=new FormData(form);if(d.get('next')!==d.get('again')){setFeedback(out,"ລະຫັດໃໝ່ບໍ່ກົງກັນ");return}button.disabled=true;
    for(const n of ['old','next','again'])form.elements[n].value="";
    try{await changePin(d.get('slot'),d.get('old'),d.get('next'));setFeedback(out,"ປ່ຽນລະຫັດສຳເລັດ",true);form.reset()}
    catch(e){setFeedback(out,msg(e))}finally{button.disabled=false}
  };
}
