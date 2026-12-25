import {collection,query,where,orderBy,limit,Timestamp,getDocsFromServer} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const HOUR=3600000,DAY=24*HOUR,OFFSET=7*HOUR;
export const localDay=(ms=Date.now())=>new Date(ms+OFFSET).toISOString().slice(0,10);
export function periodBounds(mode,key){
  const m=/^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(key);
  if(!m||!["day","month"].includes(mode)||(mode==="day"&&!m[3]))throw Error("INVALID_DATE");
  const y=+m[1], mo=+m[2], d=mode==="month"?1:+m[3];
  if(mo<1||mo>12||d<1||d>31)throw Error("INVALID_DATE");
  const start=Date.UTC(y,mo-1,d)-OFFSET;
  if(localDay(start)!==m[1]+"-"+m[2]+"-"+String(d).padStart(2,"0"))throw Error("INVALID_DATE");
  const end=mode==="month"?Date.UTC(y,mo,1)-OFFSET:start+DAY;
  return {start,end,key,mode,dates:Array.from({length:Math.round((end-start)/DAY)},(_,i)=>localDay(start+i*DAY))};
}
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const ms=v=>v instanceof Date?v.getTime():typeof v?.toMillis==="function"?v.toMillis():Number.isFinite(v)?v:null;
const timefmt=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Vientiane",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
export const timeText=v=>v==null?"—":timefmt.format(new Date(v));
const timestampText=v=>v==null?"":localDay(v)+" "+timeText(v);
const shortDate=(v,day)=>v==null?"—":timeText(v)+(localDay(v)!==day?" ("+localDay(v).slice(5).replace("-","/")+")":"");
export const hoursText=n=>{const s=Math.floor(Math.max(0,n)/1000);return String(Math.floor(s/3600)).padStart(2,"0")+":"+String(Math.floor(s/60)%60).padStart(2,"0")+":"+String(s%60).padStart(2,"0")};
export function makeReports(staff,period,asOf=Date.now()){
  const reports=period.dates.map((date,i)=>{
    const start=period.start+i*DAY,end=start+DAY;
    const people=staff.map(p=>{
      const shifts=(p.shifts||[]).filter(s=>
        Number.isFinite(s.inMs)&&s.inMs<end&&
        (s.outMs==null?Math.min(asOf,end)>Math.max(s.inMs,start):Number.isFinite(s.outMs)&&s.outMs>s.inMs&&s.outMs>start)
      ).sort((a,b)=>a.inMs-b.inMs).map(s=>({...s,duration:s.outMs==null?0:Math.max(0,Math.min(s.outMs,end)-Math.max(s.inMs,start))}));
      return {slot:p.slot,name:p.name,shifts,total:shifts.reduce((sum,s)=>sum+s.duration,0),pending:shifts.filter(s=>s.outMs==null).length};
    });
    return {date,people,total:people.reduce((sum,p)=>sum+p.total,0),pending:people.reduce((sum,p)=>sum+p.pending,0)};
  });
  const summary=staff.map(p=>{const days=reports.map(r=>({date:r.date,...r.people.find(x=>x.slot===p.slot)}));return {slot:p.slot,name:p.name,days,workedDays:days.filter(d=>d.total>0).length,total:days.reduce((s,d)=>s+d.total,0),pending:days.filter(d=>d.pending).length}});
  return {period,reports,summary,total:reports.reduce((s,d)=>s+d.total,0),pending:summary.reduce((s,p)=>s+p.pending,0)};
}
async function listPeriod(db,people,period){
  const from=Timestamp.fromMillis(period.start),to=Timestamp.fromMillis(period.end);
  return Promise.all(people.map(async p=>{
    const ref=collection(db,"attendanceClock",p.slot,"shifts");
    const [inside,prior]=await Promise.all([
      getDocsFromServer(query(ref,where("checkIn",">=",from),where("checkIn","<",to),orderBy("checkIn","asc"))),
      getDocsFromServer(query(ref,where("checkIn","<",from),orderBy("checkIn","desc"),limit(1)))
    ]);
    const unique=new Map([...inside.docs,...prior.docs].map(d=>[d.id,d.data()]));
    const shifts=[...unique].map(([id,d])=>({id,inMs:ms(d.checkIn),outMs:ms(d.checkOut)})).filter(d=>d.inMs!=null && d.inMs<period.end && (d.outMs==null||d.outMs>period.start));
    return {...p,shifts};
  }));
}
export function excelRows(result){
  const summary=[["ລຳດັບ","ຊື່ພະນັກງານ","ຈຳນວນມື້ມີຊົ່ວໂມງ","ເວລາລວມ (ຊມ:ນທ:ວິ)","ຊົ່ວໂມງລວມ","ມື້ທີ່ຍັງບໍ່ອອກງານ"],...result.summary.map(p=>[p.slot,p.name,p.workedDays,hoursText(p.total),+(p.total/HOUR).toFixed(4),p.pending])];
  const daily=[["ວັນທີ","ລຳດັບ","ຊື່ພະນັກງານ","ຈຳນວນຮອບ","ເວລາລວມ (ຊມ:ນທ:ວິ)","ຊົ່ວໂມງລວມ","ຮອບຍັງບໍ່ອອກງານ"]];
  const punches=[["ວັນທີສະຫຼຸບ","ລຳດັບ","ຊື່ພະນັກງານ","ຮອບ","ເວລາເຂົ້າຈິງ","ເວລາອອກຈິງ","ເວລາເຮັດວຽກໃນມື້ (ຊມ:ນທ:ວິ)","ຊົ່ວໂມງໃນມື້","ສະຖານະ"]];
  for(const day of result.reports)for(const p of day.people){
    daily.push([day.date,p.slot,p.name,p.shifts.length,hoursText(p.total),+(p.total/HOUR).toFixed(4),p.pending]);
    p.shifts.forEach((s,i)=>punches.push([day.date,p.slot,p.name,i+1,timestampText(s.inMs),timestampText(s.outMs),s.outMs==null?"":hoursText(s.duration),s.outMs==null?"":+(s.duration/HOUR).toFixed(4),s.outMs==null?"ຍັງບໍ່ອອກງານ":"ຄົບຮອບ"]));
  }
  return {summary,daily,punches};
}
function writeBook(XLSX,result){
  const wb=XLSX.utils.book_new(),rows=excelRows(result);
  for(const [name,data,widths] of [
    ["ສະຫຼຸບ",rows.summary,[10,24,23,25,17,26]],
    ["ລາຍວັນ",rows.daily,[14,10,24,15,25,17,25]],
    ["ເວລາແຕ່ລະຮອບ",rows.punches,[14,10,24,10,24,24,30,20,22]]
  ]){
    const ws=XLSX.utils.aoa_to_sheet(data);
    ws["!cols"]=widths.map(wch=>({wch}));ws["!autofilter"]={ref:"A1:"+XLSX.utils.encode_col(data[0].length-1)+data.length};
    XLSX.utils.book_append_sheet(wb,ws,name);
  }
  XLSX.writeFile(wb,"SL-Mobile-Attendance-"+result.period.key+".xlsx");
}
const shiftsMarkup=(p,date)=>p.shifts.length?p.shifts.map((s,i)=>'<div class="att-history-shift"><small>ຮອບ '+(i+1)+'</small><span><b class="att-in">'+esc(shortDate(s.inMs,date))+'</b><span class="att-time-arrow">→</span><b class="att-out">'+esc(shortDate(s.outMs,date))+'</b></span><strong>'+ (s.outMs==null?'ລໍອອກງານ':hoursText(s.duration))+'</strong></div>').join(""):'<p class="att-no-punch">ຍັງບໍ່ມີບັນທຶກ</p>';
const personHead=(p,sub,extra="")=>'<div class="att-person-head"><span class="att-slot">'+esc(p.slot)+'</span><div><b>'+esc(p.name)+'</b><small>'+esc(sub)+'</small></div><div class="att-person-total"><strong>'+hoursText(p.total)+'</strong><small>ຊມ : ນທ : ວິ</small>'+extra+'</div></div>';
function renderDay(result){
  const day=result.reports[0];
  return day.people.map(p=>'<section class="att-history-person">'+personHead(p,p.shifts.length+" ຮອບ",p.pending?'<span class="att-incomplete">ຍັງບໍ່ອອກ</span>':"")+shiftsMarkup(p,day.date)+'</section>').join("");
}
function renderMonth(result){
  return result.summary.map(p=>'<details class="att-history-person"><summary>'+personHead(p,p.workedDays+" ມື້ມີເວລາເຮັດວຽກ",p.pending?'<span class="att-incomplete">'+p.pending+' ມື້ບໍ່ຄົບ</span>':"")+'</summary><div class="att-month-days">'+p.days.map(day=>'<section class="att-month-day"><header><b>'+day.date+'</b><strong>'+hoursText(day.total)+'</strong></header>'+shiftsMarkup(day,day.date)+'</section>').join("")+'</div></details>').join("");
}
export function mountHistory(root, db, people, loadExcel){
  root.innerHTML='<section class="att-history"><header class="att-history-heading"><h3>ປະຫວັດການລົງເວລາ</h3><button type="button" class="btn g" id="att-hist-reload">↻</button></header><div class="att-period-tabs"><button type="button" data-period="day" aria-pressed="true">ລາຍວັນ</button><button type="button" data-period="month" aria-pressed="false">ລາຍເດືອນ</button></div><div class="att-period-control"><button type="button" id="att-prev" aria-label="ກ່ອນໜ້າ">‹</button><input id="att-day" type="date" aria-label="ວັນທີ"><input id="att-month" type="month" aria-label="ເດືອນ" hidden><button type="button" id="att-next" aria-label="ຖັດໄປ">›</button></div><div class="att-history-tools"><button type="button" class="btn g" id="att-today">ມື້ນີ້</button><button type="button" class="btn att-export" id="att-export" disabled>↓ ດາວໂຫຼດ Excel</button></div><p class="att-history-note">ລວມສະເພາະຮອບທີ່ເຂົ້າ–ອອກຄົບ. ເວລາພັກບໍ່ນັບ.</p><div id="att-history-total"></div><div id="att-history-list" aria-live="polite"></div></section>';
  const q=s=>root.querySelector(s),day=q("#att-day"),month=q("#att-month"),next=q("#att-next"),out=q("#att-history-list"),total=q("#att-history-total"),exportBtn=q("#att-export");
  const today=()=>localDay();let mode="day",result=null,request=0;
  day.value=today();month.value=today().slice(0,7);
  function sync(){
    day.max=today();month.max=today().slice(0,7);day.hidden=mode!=="day";month.hidden=mode!=="month";next.disabled=(mode==="day"?day.value>=day.max:month.value>=month.max);
    root.querySelectorAll("[data-period]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.period===mode)));
  }
  async function refresh(){
    if(!db)return;
    const key=mode==="day"?day.value:month.value,token=++request;
    result=null;exportBtn.disabled=true;sync();total.innerHTML="";out.textContent="ກຳລັງໂຫຼດ…";
    try{
      const p=periodBounds(mode,key),staff=await listPeriod(db,people,p);
      if(token!==request||!root.isConnected)return;
      result=makeReports(staff,p);
      total.innerHTML='<div class="att-total-card"><div><small>'+esc(key)+' · ເວລາລວມ</small><strong>'+hoursText(result.total)+'</strong><small>ຊົ່ວໂມງ : ນາທີ : ວິນາທີ</small></div><span>'+result.summary.filter(x=>x.total>0||x.pending>0).length+' / '+people.length+' ຄົນ</span></div>';
      out.innerHTML=mode==="day"?renderDay(result):renderMonth(result);exportBtn.disabled=false;
    }catch(e){if(token===request)out.textContent="ໂຫຼດປະຫວັດບໍ່ໄດ້ · ກົດ ↻ ລອງໃໝ່"}
  }
  root.querySelectorAll("[data-period]").forEach(b=>b.onclick=()=>{
    const n=b.dataset.period;if(n===mode)return;
    if(n==="month")month.value=day.value.slice(0,7);else day.value=month.value===today().slice(0,7)?today():month.value+"-01";
    mode=n;refresh();
  });
  day.onchange=()=>{if(day.value)refresh()};month.onchange=()=>{if(month.value)refresh()};
  function move(n){
    try{const p=periodBounds(mode,mode==="day"?day.value:month.value);
      const k=localDay(n<0?p.start-DAY:p.end);
      if(mode==="day"){if(k<=today()){day.value=k;refresh()}}
      else if(k.slice(0,7)<=today().slice(0,7)){month.value=k.slice(0,7);refresh()}
    }catch{}
  }
  q("#att-prev").onclick=()=>move(-1);next.onclick=()=>move(1);q("#att-today").onclick=()=>{day.value=today();month.value=today().slice(0,7);refresh()};
  q("#att-hist-reload").onclick=refresh;
  exportBtn.onclick=async()=>{if(!result||typeof loadExcel!=="function")return;const snapshot=result;exportBtn.disabled=true;try{const X=await loadExcel();writeBook(X,snapshot)}catch(e){window.alert("ດາວໂຫຼດ Excel ບໍ່ສຳເລັດ")}finally{if(result===snapshot)exportBtn.disabled=false}};
  refresh();return {refresh};
}
