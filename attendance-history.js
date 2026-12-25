import {collection,query,where,orderBy,limit,Timestamp,getDocsFromServer,doc,runTransaction,serverTimestamp,getDocFromServer} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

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
export const displayDate=key=>{const p=String(key||"").split("-");return p.length===3?p[2]+"/"+p[1]+"/"+p[0]:p.length===2?p[1]+"/"+p[0]:key};
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const ms=v=>v instanceof Date?v.getTime():typeof v?.toMillis==="function"?v.toMillis():Number.isFinite(v)?v:null;

// Cancel only the exact selected shift; preserve immutable punch timestamps for audit.
export async function cancelShift(db,slot,id,expected,managerUid){
  if(!/^0[1-6]$/.test(slot)||!id||!managerUid)throw Error("INVALID_SHIFT");
  const stateRef=doc(db,"attendanceClock",slot),ref=doc(db,"attendanceClock",slot,"shifts",id);
  return runTransaction(db,async tx=>{
    const [snap,state]=await Promise.all([tx.get(ref),tx.get(stateRef)]);
    if(!snap.exists()||!state.exists())throw Error("SHIFT_CHANGED");
    const d=snap.data(),c=state.data();
    if(d.voidedAt||ms(d.checkIn)!==expected.inMs||ms(d.checkOut)!==expected.outMs)throw Error("SHIFT_CHANGED");
    if(d.checkOut==null){
      if(c.openShiftId!==id||c.lastShiftId!==id||c.phase!=="in")throw Error("SHIFT_CHANGED");
      tx.update(stateRef,{openShiftId:null,phase:"out",updatedAt:serverTimestamp()});
    }
    tx.update(ref,{voidedAt:serverTimestamp(),voidedBy:managerUid});
  });
}
const timefmt=new Intl.DateTimeFormat("en-GB",{timeZone:"Asia/Vientiane",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"});
export const timeText=v=>v==null?"—":timefmt.format(new Date(v));
const timestampText=v=>v==null?"":displayDate(localDay(v))+" "+timeText(v);
const shortDate=(v,day)=>v==null?"—":timeText(v)+(localDay(v)!==day?" ("+displayDate(localDay(v)).slice(0,5)+")":"");
export const hoursText=n=>{const s=Math.floor(Math.max(0,n)/1000);return String(Math.floor(s/3600)).padStart(2,"0")+":"+String(Math.floor(s/60)%60).padStart(2,"0")+":"+String(s%60).padStart(2,"0")};
export function makeReports(staff,period,asOf=Date.now()){
  const reports=period.dates.map((date,i)=>{
    const start=period.start+i*DAY,end=start+DAY;
    const people=staff.map(p=>{
      const shifts=(p.shifts||[]).filter(s=>
        !s.voidedAt&&Number.isFinite(s.inMs)&&s.inMs<end&&
        (s.outMs==null?Math.min(asOf,end)>Math.max(s.inMs,start):Number.isFinite(s.outMs)&&s.outMs>s.inMs&&s.outMs>start)
      ).sort((a,b)=>a.inMs-b.inMs).map(s=>({...s,duration:s.outMs==null?0:Math.max(0,Math.min(s.outMs,end)-Math.max(s.inMs,start)),lunch:s.outMs==null?0:Math.max(0,Math.min(s.outMs,start+13*HOUR)-Math.max(s.inMs,start+12*HOUR))}));
      return {slot:p.slot,name:p.name,color:p.color,shifts,total:shifts.reduce((sum,s)=>sum+s.duration,0),lunch:Math.min(HOUR,shifts.reduce((sum,s)=>sum+s.lunch,0)),pending:shifts.filter(s=>s.outMs==null).length};
    });
    return {date,people,total:people.reduce((sum,p)=>sum+p.total,0),lunch:people.reduce((sum,p)=>sum+p.lunch,0),pending:people.reduce((sum,p)=>sum+p.pending,0)};
  });
  const summary=staff.map(p=>{const days=reports.map(r=>({date:r.date,...r.people.find(x=>x.slot===p.slot)}));return {slot:p.slot,name:p.name,color:p.color,days,workedDays:days.filter(d=>d.total>0).length,total:days.reduce((s,d)=>s+d.total,0),lunch:days.reduce((s,d)=>s+d.lunch,0),pending:days.filter(d=>d.pending).length}});
  return {period,reports,summary,total:reports.reduce((s,d)=>s+d.total,0),lunch:reports.reduce((s,d)=>s+d.lunch,0),pending:summary.reduce((s,p)=>s+p.pending,0)};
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
    const shifts=[...unique].map(([id,d])=>({id,inMs:ms(d.checkIn),outMs:ms(d.checkOut),voidedAt:ms(d.voidedAt)})).filter(d=>!d.voidedAt && d.inMs!=null && d.inMs<period.end && (d.outMs==null||d.outMs>period.start));
    return {...p,shifts};
  }));
}
const lunchOf=(p,deduct)=>deduct?Math.min(p.total??p.duration,p.lunch||0):0;
const totals=(p,deduct)=>[hoursText(p.total),hoursText(lunchOf(p,deduct)),hoursText(p.total-lunchOf(p,deduct)),+((p.total-lunchOf(p,deduct))/HOUR).toFixed(4)];
export function excelRows(result,deduct=false,rates=null){
  const manager=rates!==null,rateHeaders=manager?["ຄ່າແຮງ/ຊມ (ກີບ)","ຄ່າແຮງລວມ (ກີບ)"]:[];
  const wage=p=>manager?[Number.isSafeInteger(rates[p.slot])?rates[p.slot]:"",payAmount(p,deduct,rates[p.slot])??""]:[];
  const summary=[["ລຳດັບ","ຊື່ພະນັກງານ","ມື້ເຮັດວຽກ","ເວລາເຕັມ","ຫັກພັກທ່ຽງ","ເວລາສຸດທິ","ຊົ່ວໂມງສຸດທິ","ມື້ບໍ່ຄົບ",...rateHeaders],...result.summary.map(p=>[p.slot,p.name,p.workedDays,...totals(p,deduct),p.pending,...wage(p)])];
  const daily=[["ວັນທີ","ລຳດັບ","ຊື່ພະນັກງານ","ຈຳນວນຮອບ","ເວລາເຕັມ","ຫັກພັກທ່ຽງ","ເວລາສຸດທິ","ຊົ່ວໂມງສຸດທິ","ຮອບບໍ່ຄົບ",...rateHeaders]];
  const punches=[["ວັນທີ","ລຳດັບ","ຊື່ພະນັກງານ","ຮອບ","ເວລາເຂົ້າ","ເວລາອອກ","ເວລາເຕັມ","ຫັກພັກທ່ຽງ","ເວລາສຸດທິ","ຊົ່ວໂມງສຸດທິ","ສະຖານະ"]];
  for(const day of result.reports)for(const p of day.people){
    daily.push([displayDate(day.date),p.slot,p.name,p.shifts.length,...totals(p,deduct),p.pending,...wage(p)]);
    p.shifts.forEach((s,i)=>punches.push([displayDate(day.date),p.slot,p.name,i+1,timestampText(s.inMs),timestampText(s.outMs),...(s.outMs==null?["","","",""]:totals({total:s.duration,lunch:s.lunch},deduct)),s.outMs==null?"ຍັງບໍ່ອອກງານ":"ຄົບຮອບ"]));
  }
  const sumPay=manager?result.summary.map(p=>payAmount(p,deduct,rates[p.slot])):[];
  const totalRow=["","ລວມ",result.summary.reduce((s,p)=>s+p.workedDays,0),...totals(result,deduct),result.pending,...(manager?["",sumPay.every(v=>v!==null)?sumPay.reduce((s,v)=>s+v,0):""]:[])];
  return {summary,daily,punches,totalRow};
}
const xlStyleXML=()=>{
  const font=(size,bold,color)=>'<font>'+(bold?'<b/>':'')+'<sz val="'+size+'"/><color rgb="FF'+color+'"/><name val="Phetsarath OT"/><family val="2"/></font>';
  const fill=c=>'<fill><patternFill patternType="solid"><fgColor rgb="FF'+c+'"/><bgColor indexed="64"/></patternFill></fill>';
  const xf=(fontId,fillId,fmt=0,borderId=1,align="center")=>'<xf numFmtId="'+fmt+'" fontId="'+fontId+'" fillId="'+fillId+'" borderId="'+borderId+'" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="'+align+'" vertical="center" wrapText="1"/></xf>';
  return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="4">'+font(11,false,"3A2930")+font(17,true,"FFFFFF")+font(11,true,"FFFFFF")+font(11,true,"681626")+'</fonts><fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>'+fill("681626")+fill("FAE9EF")+fill("FFFFFF")+fill("F8F1F4")+'</fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFE8D8DF"/></left><right style="thin"><color rgb="FFE8D8DF"/></right><top style="thin"><color rgb="FFE8D8DF"/></top><bottom style="thin"><color rgb="FFE8D8DF"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="13"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'+xf(1,2,0,0,"left")+xf(3,3,0,0,"left")+xf(2,2)+xf(0,4)+xf(0,5)+xf(3,3)+xf(0,4,3)+xf(0,5,3)+xf(0,4,2)+xf(0,5,2)+xf(3,3,3)+xf(3,3,2)+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
};
export function buildAttendanceExcel(XLSX,result,deduct,rates=null){
  const wb=XLSX.utils.book_new(),rows=excelRows(result,deduct,rates),manager=rates!==null;
  const wins=[
    ["ສະຫຼຸບ",rows.summary,[10,24,16,18,18,18,18,15,...(manager?[23,24]:[])],["G"],manager?["I","J"]:[],rows.totalRow],
    ["ລາຍວັນ",rows.daily,[14,10,24,15,18,18,18,18,15,...(manager?[23,24]:[])],["H"],manager?["J","K"]:[],null],
    ["ເວລາແຕ່ລະຮອບ",rows.punches,[14,10,24,10,24,24,18,18,18,18,22],["J"],[],null]
  ],meta=[];
  for(const [name,data,widths,decimalCols,moneyCols,total] of wins){
    const lastCol=XLSX.utils.encode_col(data[0].length-1);
    const subtitle=displayDate(result.period.key)+" · "+(deduct?"ຫັກພັກທ່ຽງ 12:00–13:00":"ບໍ່ຫັກພັກທ່ຽງ")+(manager?" · ຄ່າແຮງຈາກອັດຕາປັດຈຸບັນ":"");
    const matrix=[["SL-MOBILE  |  "+name], [subtitle], [], ...data];
    if(total)matrix.push(total);
    const ws=XLSX.utils.aoa_to_sheet(matrix);ws["!cols"]=widths.map(wch=>({wch}));
    ws["!rows"]=matrix.map((_,i)=>({hpt:i===0?32:i===1?23:i===2?8:i===3?34:25}));
    ws["!merges"]=[{s:{r:0,c:0},e:{r:0,c:data[0].length-1}},{s:{r:1,c:0},e:{r:1,c:data[0].length-1}}];
    ws["!autofilter"]={ref:"A4:"+lastCol+(data.length+3)};
    XLSX.utils.book_append_sheet(wb,ws,name);
    meta.push({decimalCols,moneyCols,totalRow:total?matrix.length:null});
  }
  const zip=XLSX.CFB.read(new Uint8Array(XLSX.write(wb,{bookType:"xlsx",type:"array"})),{type:"array"});
  const encoder=new TextEncoder(),decoder=new TextDecoder();
  const mutate=(path,fn)=>{const entry=XLSX.CFB.find(zip,path);if(!entry)throw Error("XLSX_STYLE_ENTRY");const bytes=encoder.encode(fn(decoder.decode(entry.content)));entry.content=bytes;entry.size=bytes.length};
  mutate("/xl/styles.xml",()=>xlStyleXML());
  for(let i=0;i<meta.length;i++){
    const m=meta[i];
    mutate("/xl/worksheets/sheet"+(i+1)+".xml",xml=>xml.replace(/<sheetViews>.*?<\/sheetViews>/s,'<sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A5" sqref="A5"/></sheetView></sheetViews>').replace(/<c\b([^>]*?\br="([A-Z]+)(\d+)"[^>]*?)>/g,(_,attrs,col,row)=>{
      const r=Number(row),isTotal=r===m.totalRow,odd=r%2===1;let style=r===1?1:r===2?2:r===4?3:isTotal?6:odd?4:5;
      if(r>4){if(m.moneyCols.includes(col))style=isTotal?11:odd?7:8;else if(m.decimalCols.includes(col))style=isTotal?12:odd?9:10}
      return '<c'+attrs.replace(/\s+s="\d+"/g,"")+' s="'+style+'">';
    }));
  }
  const bytes=XLSX.CFB.write(zip,{fileType:"zip",type:"array",compression:true});return bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
}
function writeBook(XLSX,result,deduct,rates=null){
  const bytes=buildAttendanceExcel(XLSX,result,deduct,rates),url=URL.createObjectURL(new Blob([bytes],{type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"}));
  const a=document.createElement("a");a.href=url;a.download="SL-Mobile-Attendance-"+result.period.key+".xlsx";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
const shiftsMarkup=(p,date,canReset=false)=>p.shifts.length?p.shifts.map((s,i)=>'<div class="att-history-shift"><small>ຮອບ '+(i+1)+'</small><span><b class="att-in">'+esc(shortDate(s.inMs,date))+'</b><span class="att-time-arrow">→</span><b class="att-out">'+esc(shortDate(s.outMs,date))+'</b></span><strong>'+ (s.outMs==null?'ລໍອອກງານ':hoursText(s.duration))+'</strong>'+ (canReset?'<button type="button" class="btn g att-reset-shift" style="grid-column:1/-1;color:#a21736;border-color:#a21736;justify-self:end" data-reset-slot="'+esc(p.slot)+'" data-reset-id="'+esc(s.id)+'">↺ ຍົກເລີກລາຍການ</button>':'')+'</div>').join(""):'<p class="att-no-punch">ຍັງບໍ່ມີບັນທຶກ</p>';
const safeColor=c=>/^#[0-9a-fA-F]{6}$/.test(c||"")?c:"#97314a";
const shortHours=n=>hoursText(n).slice(0,-3);
const money=n=>Math.round(n).toLocaleString("en-US").replaceAll(",",".");
export function currentDisplay(p,date,asOf=Date.now()){
  if(date!==localDay(asOf))return {total:p.total,lunch:p.lunch,estimated:false};
  const start=periodBounds("day",date).start,end=start+DAY;
  let total=p.total,lunch=p.lunch,estimated=false;
  for(const s of p.shifts||[])if(s.outMs==null){
    const a=Math.max(start,s.inMs),z=Math.min(end,asOf);if(z<=a)continue;
    total+=z-a;lunch+=Math.max(0,Math.min(z,start+13*HOUR)-Math.max(a,start+12*HOUR));estimated=true;
  }
  return {total,lunch:Math.min(HOUR,lunch),estimated};
}
const netText=(p,deduct)=>deduct?'<small>ເຕັມ '+shortHours(p.total)+' · ຫັກ '+shortHours(lunchOf(p,true))+'</small>':"";
export const payAmount=(p,deduct,rate)=>Number.isSafeInteger(rate)&&rate>=0?Math.round((p.total-lunchOf(p,deduct))/HOUR*rate):null;
const payText=(p,deduct,rates)=>{if(rates===null)return "";const pay=payAmount(p,deduct,rates?.[p.slot]);return '<div class="att-pay-line"><b>'+(pay===null?'ຍັງບໍ່ຕັ້ງຄ່າແຮງ':money(pay)+' ກີບ')+'</b><small>'+(pay===null?'':money(rates[p.slot])+' ກີບ / ຊມ · ອັດຕາປັດຈຸບັນ')+'</small></div>'};
const personHead=(p,sub,deduct,shown)=>'<div class="att-person-head"><span class="att-slot" style="background:'+safeColor(p.color)+';color:#fff">'+esc(p.slot)+'</span><div><b>'+esc(p.name)+'</b><small>'+esc(sub)+'</small></div><div class="att-person-total"><strong>'+shortHours(shown.total-lunchOf(shown,deduct))+'</strong><small>ຊມ : ນທ</small></div><span class="att-chevron" aria-hidden="true">⌄</span></div>';
function renderDay(result,deduct,canReset,rates){
  const day=result.reports[0];
  return day.people.map(p=>{
    const shown=currentDisplay(p,day.date),status=p.pending?'ຍັງບໍ່ອອກງານ':p.shifts.length?'ອອກງານແລ້ວ':'ຍັງບໍ່ເຂົ້າງານ';
    return '<details data-detail-key="d-'+day.date+'-'+p.slot+'" class="att-history-person"><summary>'+personHead(p,status,deduct,shown)+payText(p,deduct,canReset?rates:null)+'</summary><div class="att-shift-details">'+netText(shown,deduct)+(shown.estimated?'<small>ເວລາປະຈຸບັນໂດຍປະມານ; ຄ່າແຮງນັບຮອບທີ່ອອກງານແລ້ວ.</small>':'')+shiftsMarkup(p,day.date,canReset)+'</div></details>';
  }).join("");
}
function renderMonth(result,deduct,canReset,rates){
  return result.summary.map(p=>'<details data-detail-key="m-'+result.period.key+'-'+p.slot+'" class="att-history-person"><summary>'+personHead(p,p.workedDays+" ມື້ເຮັດວຽກ"+(p.pending?" · "+p.pending+" ມື້ບໍ່ຄົບ":""),deduct,p)+payText(p,deduct,canReset?rates:null)+'</summary><div class="att-month-days">'+p.days.filter(day=>day.shifts.length).map(day=>'<details data-detail-key="md-'+day.date+'-'+p.slot+'" class="att-month-day"><summary><header><b>'+displayDate(day.date)+'</b><strong>'+shortHours(day.total-lunchOf(day,deduct))+' ຊມ</strong><span>⌄</span></header></summary>'+netText(day,deduct)+payText({...day,slot:p.slot},deduct,canReset?rates:null)+shiftsMarkup(day,day.date,canReset)+'</details>').join("")+'</div></details>').join("");
}

// Manager-only overview: descending net time, tied ranks, and live estimated time for today's open shifts.
export function rankAttendance(result,deduct=false,asOf=Date.now()){
  const isDay=result.period.mode==="day";
  const source=isDay?result.reports[0].people:result.summary;
  const entries=source.map(p=>{const shown=isDay?currentDisplay(p,result.period.key,asOf):p;return{slot:p.slot,name:p.name,color:p.color,ms:Math.max(0,shown.total-lunchOf(shown,deduct)),estimated:!!shown.estimated}}).sort((x,y)=>y.ms-x.ms||String(x.slot).localeCompare(String(y.slot)));
  let last=null,rank=0;return entries.map((x,i)=>{if(last!==x.ms)rank=i+1;last=x.ms;return{...x,rank}});
}
function rankingMarkup(result,deduct){
  const list=rankAttendance(result,deduct),max=list[0]?.ms||0;
  return '<section class="att-ranking-card" aria-label="ຈັດອັນດັບຊົ່ວໂມງ"><header><h3>ອັນດັບຊົ່ວໂມງເຮັດວຽກ</h3><small>'+(deduct?'ຫັກພັກທ່ຽງແລ້ວ':'ເວລາເຕັມ')+'</small></header><ol>'+list.map(x=>'<li class="att-rank-row"><span class="att-rank-number" style="--rank-color:'+safeColor(x.color)+'">'+x.rank+'</span><div class="att-rank-person"><b>'+esc(x.name)+'</b><div class="att-rank-track"><i style="width:'+(max?Math.min(100,100*x.ms/max).toFixed(3):0)+'%;background:'+safeColor(x.color)+'"></i></div></div><strong>'+shortHours(x.ms)+' <small>ຊມ</small>'+(x.estimated?'<small class="att-rank-est">≈</small>':'')+'</strong></li>').join("")+'</ol>'+(list.some(x=>x.estimated)?'<small class="att-rank-note">≈ ລວມເວລາປະມານຂອງຄົນທີ່ຍັງບໍ່ອອກງານ</small>':'')+'</section>';
}
export function mountHistory(root, db, people, loadExcel, managerUid=null){
  root.innerHTML='<section class="att-history'+(managerUid?' att-history-manager':'')+'"><header class="att-history-heading"><h3>ປະຫວັດການລົງເວລາ</h3><button type="button" class="btn g" id="att-hist-reload">↻</button></header><div class="att-period-tabs"><button type="button" data-period="day" aria-pressed="true">ລາຍວັນ</button><button type="button" data-period="month" aria-pressed="false">ລາຍເດືອນ</button></div><div class="att-period-control"><button type="button" id="att-prev" aria-label="ກ່ອນໜ້າ">‹</button><div id="att-day-wrap" class="att-date-field"><span id="att-day-label"></span><input id="att-day" type="date" aria-label="ວັນທີ"></div><div id="att-month-wrap" class="att-date-field" hidden><span id="att-month-label"></span><input id="att-month" type="month" aria-label="ເດືອນ"></div><button type="button" id="att-next" aria-label="ຖັດໄປ">›</button></div><div class="att-history-tools"><button type="button" class="btn g" id="att-today">ມື້ນີ້</button><details class="att-extra-tools"><summary>ຕົວເລືອກ ⌄</summary><button type="button" class="btn att-export" id="att-export" disabled>↓ ດາວໂຫຼດ Excel</button></details></div><button type="button" id="att-lunch-toggle" class="att-lunch" aria-pressed="false">☐ ຫັກພັກທ່ຽງ 1 ຊົ່ວໂມງ (12:00–13:00)</button><div id="att-history-total"></div><p id="att-history-sync" role="status"></p>'+(managerUid?'<div id="att-history-rank"></div>':'')+'<div id="att-history-list" aria-live="polite"></div></section>';
  const q=s=>root.querySelector(s),day=q("#att-day"),month=q("#att-month"),next=q("#att-next"),out=q("#att-history-list"),total=q("#att-history-total"),exportBtn=q("#att-export"),lunch=q("#att-lunch-toggle");
  const today=()=>localDay();let mode="day",result=null,request=0,deduct=false,resetting=false,rates=null,active=true;const periodCache=new Map();
  day.value=today();month.value=today().slice(0,7);
  function sync(){
    day.max=today();month.max=today().slice(0,7);q("#att-day-wrap").hidden=mode!=="day";q("#att-month-wrap").hidden=mode!=="month";
    q("#att-day-label").textContent=displayDate(day.value);q("#att-month-label").textContent=displayDate(month.value);
    next.disabled=(mode==="day"?day.value>=day.max:month.value>=month.max);
    root.querySelectorAll("[data-period]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.period===mode)));
  }
  function render(){
    lunch.setAttribute("aria-pressed",String(deduct));lunch.textContent=(deduct?"✓":"☐")+" ຫັກພັກທ່ຽງ 1 ຊົ່ວໂມງ (12:00–13:00)";
    if(!result)return;
    const shown=mode==="day"?result.reports[0].people.map(p=>currentDisplay(p,result.period.key)).reduce((o,p)=>({total:o.total+p.total,lunch:o.lunch+p.lunch,estimated:o.estimated||p.estimated}),{total:0,lunch:0,estimated:false}):result;
    const open=new Set([...out.querySelectorAll("details[open][data-detail-key]")].map(x=>x.dataset.detailKey));
    total.innerHTML='<div class="att-total-card"><div><small>'+esc(displayDate(result.period.key))+' · '+(deduct?'ຫັກພັກທ່ຽງແລ້ວ':'ເວລາເຕັມ')+'</small><strong>'+shortHours(shown.total-lunchOf(shown,deduct))+'</strong><small>ຊົ່ວໂມງ : ນາທີ'+(shown.estimated?' · ໂດຍປະມານ':'')+'</small></div>'+(managerUid?'<span>'+result.summary.filter(x=>x.total>0||x.pending>0).length+' / '+people.length+' ຄົນ</span>':'')+'</div>';
    if(managerUid)q("#att-history-rank").innerHTML=rankingMarkup(result,deduct);
    out.innerHTML=mode==="day"?renderDay(result,deduct,!!managerUid,rates):renderMonth(result,deduct,!!managerUid,rates);
    out.querySelectorAll("details[data-detail-key]").forEach(x=>{x.open=open.has(x.dataset.detailKey)});
    if(exportBtn.disabled)out.querySelectorAll(".att-reset-shift").forEach(x=>x.disabled=true);
  }
  async function refresh(){
    if(!db)return;
    const key=mode==="day"?day.value:month.value,token=++request;
    const cacheKey=mode+":"+key,notice=q("#att-history-sync");
    result=periodCache.get(cacheKey)||null;exportBtn.disabled=true;sync();
    if(result){render();notice.textContent="ກຳລັງອັບເດດຂໍ້ມູນ…"}
    else{total.innerHTML="";if(managerUid)q("#att-history-rank").innerHTML="";out.textContent="ກຳລັງໂຫຼດ…";notice.textContent=""}
    try{
      const p=periodBounds(mode,key),staff=await listPeriod(db,people,p);
      if(token!==request||!root.isConnected)return;
      result=makeReports(staff,p);periodCache.set(cacheKey,result);
      if(periodCache.size>12)periodCache.delete(periodCache.keys().next().value);
      exportBtn.disabled=false;render();notice.textContent="";
    }catch(e){if(token===request&&root.isConnected){if(result)notice.textContent="ອັບເດດບໍ່ໄດ້ · ຂໍ້ມູນກ່ອນໜ້າ · ກົດ ↻ ລອງໃໝ່";else out.textContent="ໂຫຼດປະຫວັດບໍ່ໄດ້ · ກົດ ↻ ລອງໃໝ່"}}
  }
  if(managerUid)out.onclick=async e=>{
    const btn=e.target.closest("button.att-reset-shift");
    if(!btn||!out.contains(btn)||!result||exportBtn.disabled||resetting)return;
    const p=result.summary.find(x=>x.slot===btn.dataset.resetSlot);
    const s=p?.days.flatMap(x=>x.shifts).find(x=>x.id===btn.dataset.resetId);
    if(!p||!s)return;
    if(!window.confirm("ຍົກເລີກການລົງເວລາຂອງ "+p.name+"?\nເຂົ້າ: "+timestampText(s.inMs)+"\nອອກ: "+(s.outMs==null?"ຍັງບໍ່ອອກ":timestampText(s.outMs))+"\nລາຍການນີ້ຈະບໍ່ນັບໃນລາຍງານ."))return;
    resetting=true;btn.disabled=true;exportBtn.disabled=true;
    try{await cancelShift(db,p.slot,s.id,s,managerUid);periodCache.clear();if(root.isConnected)await refresh()}
    catch{if(root.isConnected){window.alert("ຍົກເລີກບໍ່ສຳເລັດ · ກວດກາລາຍການແລ້ວລອງໃໝ່");periodCache.clear();await refresh()}}
    finally{resetting=false}
  };
  lunch.onclick=()=>{deduct=!deduct;render()};
  root.querySelectorAll("[data-period]").forEach(b=>b.onclick=()=>{
    const n=b.dataset.period;if(n===mode)return;
    if(n==="month")month.value=day.value.slice(0,7);else day.value=month.value===today().slice(0,7)?today():month.value+"-01";
    mode=n;refresh();
  });
  day.onchange=()=>{if(day.value)refresh()};month.onchange=()=>{if(month.value)refresh()};
  function move(n){
    try{const p=periodBounds(mode,mode==="day"?day.value:month.value);const k=localDay(n<0?p.start-DAY:p.end);
      if(mode==="day"){if(k<=today()){day.value=k;refresh()}}else if(k.slice(0,7)<=today().slice(0,7)){month.value=k.slice(0,7);refresh()}
    }catch{}
  }
  q("#att-prev").onclick=()=>move(-1);next.onclick=()=>move(1);q("#att-today").onclick=()=>{day.value=today();month.value=today().slice(0,7);refresh()};
  q("#att-hist-reload").onclick=refresh;
  exportBtn.onclick=async()=>{if(!result||typeof loadExcel!=="function")return;const snapshot=result,selectedDeduct=deduct,selectedRates=managerUid&&rates?{...rates}:null;exportBtn.disabled=true;try{const X=await loadExcel();if(result===snapshot&&root.isConnected)writeBook(X,snapshot,selectedDeduct,selectedRates)}catch(e){window.alert("ດາວໂຫຼດ Excel ບໍ່ສຳເລັດ")}finally{if(result===snapshot&&root.isConnected)exportBtn.disabled=false}};
  if(managerUid)getDocFromServer(doc(db,"attendanceSettings","rates")).then(s=>{if(active&&root.isConnected){rates=s.exists()?s.data():{};render()}}).catch(()=>{if(active&&root.isConnected){rates=null;q("#att-history-sync").textContent="ໂຫຼດຄ່າແຮງບໍ່ໄດ້";render()}});
  const liveTimer=setInterval(()=>{if(active&&root.isConnected&&result?.period.mode==="day"&&result.period.key===today()&&result.pending&&!resetting)render()},60000);
  refresh();return {refresh,clear:()=>{active=false;clearInterval(liveTimer);request++;result=null;rates=null;periodCache.clear();root.innerHTML=""}};
}

