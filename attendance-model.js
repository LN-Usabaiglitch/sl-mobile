// Front-end logic only; authentication and rules are required for actual use.
export const roster = Object.freeze(Array.from({length:10},(_,i)=>{
  const slot=String(i+1).padStart(2,'0');
  return Object.freeze({slot,name:'ພະນັກງານ '+slot,email:'employee'+slot+'@sl-attendance.invalid'});
}));
export const isPin = pin => /^\d{6}$/.test(pin);
export function nextClock(state, action, newShiftId) {
  if(action==='in') {
    if(state?.openShiftId) throw new Error('ALREADY_IN');
    return {openShiftId:newShiftId, action:'in', shiftId:newShiftId};
  }
  if(action==='out') {
    if(!state?.openShiftId) throw new Error('NOT_IN');
    return {openShiftId:null, action:'out', shiftId:state.openShiftId};
  }
  throw new Error('INVALID_ACTION');
}
export const laoTime = stamp => stamp==null?'—':new Intl.DateTimeFormat('lo-LA',{timeZone:'Asia/Vientiane',hour:'2-digit',minute:'2-digit',second:'2-digit',day:'2-digit',month:'2-digit',year:'numeric',hourCycle:'h23'}).format(stamp instanceof Date?stamp:stamp.toDate());
