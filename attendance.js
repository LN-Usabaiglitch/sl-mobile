import {initializeApp,getApps} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {initializeAuth,inMemoryPersistence,signInWithEmailAndPassword,signOut,updatePassword} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {getFirestore,doc,collection,runTransaction,serverTimestamp,getDocFromServer} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {firebaseConfig} from "./firebase-config.js?v=20261106h";
import {roster,isPin,nextClock,laoTime} from "./attendance-model.js?v=20261225a";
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
export function mountAttendance(container,shopDb,names={}) {
  container.innerHTML='<section class="card sl-attendance"><header><h2>ເຂົ້າງານ / ອອກງານ</h2><p>ກົດປຸ່ມເຂົ້າງານ ຫຼື ອອກງານ ເພື່ອລົງເວລາ</p></header><div class="att-actions"><button type="button" data-act="in" aria-pressed="false"><span>↳</span>ເຂົ້າງານ</button><button type="button" data-act="out" aria-pressed="false"><span>↗</span>ອອກງານ</button></div><form id="att-confirm" hidden><h3 id="att-action-name"></h3><label for="att-person">ເລືອກຊື່ພະນັກງານ</label><select id="att-person" required>'+opt(names)+'</select><div id="att-pin-step" hidden><label for="att-pin">ລະຫັດ 6 ຕົວເລກ</label><div class="att-pin-wrap"><div class="att-pin-cells" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span></span></div><input id="att-pin" type="password" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="off" aria-label="ລະຫັດ 6 ຕົວເລກ" required disabled></div><button type="submit" class="btn att-confirm-btn" disabled>ຢືນຢັນ</button></div><button type="button" class="btn g" id="att-cancel">ຍົກເລີກ</button></form><div id="att-feedback" role="status"></div><hr><div class="att-summary-title"><h3>ສະຫຼຸບການລົງເວລາລ່າສຸດ</h3><button type="button" id="att-refresh" class="btn g">↻ ໂຫຼດໃໝ່</button></div><div id="att-summary"></div></section>';
  const q=s=>container.querySelector(s);
  const select=q("#att-person"), form=q("#att-confirm"), pin=q("#att-pin"), pinStep=q("#att-pin-step"), confirm=q(".att-confirm-btn"), feedback=q("#att-feedback"), buttons=[...container.querySelectorAll("[data-act]")];
  let action=null,submitting=false;
  const cells=[...container.querySelectorAll(".att-pin-cells span")];
  const paintPin=()=>{pin.value=pin.value.replace(/\D/g,"").slice(0,6);cells.forEach((cell,i)=>{cell.textContent=i<pin.value.length?"•":"";cell.classList.toggle("att-filled",i<pin.value.length);cell.classList.toggle("att-current",i===pin.value.length)});confirm.disabled=submitting||!action||!select.value||!isPin(pin.value)};
  pin.addEventListener("input",paintPin);paintPin();
  const resetForm=()=>{action=null;select.value="";pin.value="";pin.disabled=true;pinStep.hidden=true;form.hidden=true;buttons.forEach(b=>b.setAttribute("aria-pressed","false"));paintPin()};
  select.onchange=()=>{pin.value="";pinStep.hidden=!select.value;pin.disabled=!select.value;paintPin();setFeedback(feedback,"");if(select.value)pin.focus()};
  buttons.forEach(b=>b.onclick=()=>{if(submitting)return;resetForm();action=b.dataset.act;b.setAttribute("aria-pressed","true");form.hidden=false;q("#att-action-name").textContent=action==="in"?"ເຂົ້າງານ":"ອອກງານ";setFeedback(feedback,"");select.focus()});
  q("#att-cancel").onclick=()=>{if(!submitting)resetForm()};
  form.onsubmit=async e=>{
    e.preventDefault(); if(submitting||!action||!select.value||!isPin(pin.value))return;
    submitting=true; const p=select.value,a=action,x=pin.value;pin.value="";paintPin();
    select.disabled=true;pin.disabled=true;buttons.forEach(b=>b.disabled=true);q("#att-cancel").disabled=true;
    try{
      const result=await punch(p,x,a);
      setFeedback(feedback,(a==="in"?"ລົງເວລາເຂົ້າງານແລ້ວ":"ລົງເວລາອອກງານແລ້ວ")+(result.time?" · "+result.time:""),true);
      resetForm(); await renderSummary();
    } catch(e){setFeedback(feedback,msg(e))}
    finally{submitting=false;select.disabled=false;pin.disabled=!select.value;buttons.forEach(b=>b.disabled=false);q("#att-cancel").disabled=false;paintPin()}
  };
  let fetching=false;
  async function renderSummary(){
    if(fetching||!shopDb)return;fetching=true;
    const out=q("#att-summary"); if(!out)return;
    out.textContent="ກຳລັງໂຫຼດ…";
    try {
      const rows=await Promise.all(roster.map(async p=>{
        const snap=await getDocFromServer(clock(shopDb,p.slot));
        const s=snap.exists()?snap.data():null;
        let sh=null;
        if(s?.lastShiftId){const ref=await getDocFromServer(shift(shopDb,p.slot,s.lastShiftId));sh=ref.data()}
        return '<div class="att-row"><b>'+p.slot+'</b><div><b>'+esc(nameOf(p,names))+'</b><small>ເຂົ້າ: '+esc(laoTime(sh?.checkIn))+'<br>ອອກ: '+esc(laoTime(sh?.checkOut))+'</small></div><span class="att-badge '+(s?.openShiftId?'att-on':'')+'">'+(s?.openShiftId?'ເຂົ້າງານ':s?'ອອກງານ':'ຍັງບໍ່ມີເວລາ')+'</span></div>'
      }));
      out.innerHTML=rows.join("");
    }catch(e){out.textContent="ໂຫຼດລາຍການບໍ່ໄດ້ · ກົດໂຫຼດໃໝ່"}finally{fetching=false}
  }
  q("#att-refresh").onclick=renderSummary;renderSummary();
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
