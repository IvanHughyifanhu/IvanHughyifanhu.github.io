'use strict';
const CONFIG={"owner": "IvanHughyifanhu", "ownerId": 199221372, "repository": "log-private", "branch": "main", "basePath": "/log/", "origin": "https://ivanhughyifanhu.github.io", "revision": "8a9ae29822836df412597ab16ccd50f02f29dae9", "authMode": "github-oauth-v1", "repositoryId": 1465610041, "clientId": "Iv23liGTfG85bzFWYTzV", "relay": "https://log-login-ivanhughyifanhu.netlify.app/.netlify/functions/github-login"};
// Pure data rules used by the prototype and its tests.
const SCHEMA = 'journal-events-v1';
const DAY = 86400000;
// Display old versions through the six current types without rewriting their immutable events.
const RECORD_TYPES=Object.freeze({deadline:'DDL',calendar:'日程',action:'行动',finance:'财务',note:'想法',excerpt:'摘抄'});
const RECORD_TYPE_ORDER=Object.freeze(Object.keys(RECORD_TYPES));
function recordType(data){const d=typeof data==='string'?{type:data}:data||{};return d.type==='artifact'?'note':d.type==='calendar'&&d.calendar?.kind==='deadline'?'deadline':d.type;}
function recordTypeLabel(data){return RECORD_TYPES[recordType(data)]||'想法';}
function recordTypeRank(data){const i=RECORD_TYPE_ORDER.indexOf(recordType(data));return i<0?RECORD_TYPE_ORDER.length:i;}
function isScheduledRecord(data){return ['calendar','deadline'].includes(recordType(data));}
// A deadline is a point. Legacy ranges retain their original fields in immutable events.
function deadlinePoint(data){return data.calendar?.endTime||data.calendar?.time||'';}
function recordCalendar(data){return recordType(data)==='deadline'?{kind:'deadline',time:deadlinePoint(data),endTime:'',location:''}:{...data.calendar,kind:'event',time:data.calendar?.time||''};}
function recordMarkedTime(data){return isScheduledRecord(data)?recordCalendar(data).time||'':'';}
function recordMarkedEndTime(data){return recordType(data)==='calendar'?recordCalendar(data).endTime||'':'';}
function parseIsoTimestamp(value){const t=Date.parse(value||'');return Number.isFinite(t)?t:null;}
function compareIsoAsc(a,b){const ta=parseIsoTimestamp(a),tb=parseIsoTimestamp(b);if(ta!==null&&tb!==null&&ta!==tb)return ta-tb;return String(a||'').localeCompare(String(b||''));}
function compareIsoDesc(a,b){return compareIsoAsc(b,a);}
const alphaCollator=new Intl.Collator('zh-CN-u-co-pinyin',{numeric:true,sensitivity:'base',ignorePunctuation:true});
function sortInitial(text){
  const first=[...String(text||'')].find(c=>/[\p{L}\p{N}]/u.test(c))||'';
  if(!first)return '';
  if(/^[a-z0-9]$/i.test(first))return first.toUpperCase();
  const boundaries=[...'阿芭擦搭蛾发噶哈击喀垃妈拿哦啪期然撒塌挖昔压匝'],letters='ABCDEFGHJKLMNOPQRSTWXYZ';
  for(let i=boundaries.length-1;i>=0;i--)if(alphaCollator.compare(first,boundaries[i])>=0)return letters[i];
  return first;
}
function compareAlphaAsc(a,b){
  const ta=String(a||'').trim(),tb=String(b||'').trim();
  if(!!ta!==!!tb)return ta?-1:1;
  return sortInitial(ta).localeCompare(sortInitial(tb),'en')||alphaCollator.compare(ta,tb);
}
function recordUpdatedAt(record){
  const times=(record.history||[]).map(e=>e?.at).filter(Boolean);
  if(!times.length)return record.createdAt||'';
  return times.reduce((latest,cur)=>compareIsoAsc(cur,latest)>0?cur:latest,times[0]);
}
function recordSortText(record,typeFilter=''){
  const matching=typeFilter?record.heads.filter(h=>recordType(h.data)===typeFilter):record.heads;
  const active=matching.length?matching:record.heads;
  return active[0]?.data?.text||record.rawText||'';
}
function compareMarkedSlotAsc(a,b,{untimedFirst=false}={}){
  const byDate=a.date.localeCompare(b.date);if(byDate)return byDate;
  if(a.time!==b.time){
    if(!a.time||!b.time)return untimedFirst?(a.time?1:-1):(a.time?-1:1);
    return a.time.localeCompare(b.time);
  }
  return (a.endTime||'').localeCompare(b.endTime||'');
}
function compareMarkedSlotDesc(a,b){
  const byDate=b.date.localeCompare(a.date);if(byDate)return byDate;
  if(a.time!==b.time){
    if(!a.time||!b.time)return a.time?-1:1;
    return b.time.localeCompare(a.time);
  }
  return (b.endTime||'').localeCompare(a.endTime||'');
}
function todayRecordRank(record,date=''){
  const matching=date?record.heads.filter(h=>h.data.date===date):record.heads;
  const active=matching.length?matching:record.heads;
  return Math.min(...active.map(h=>recordTypeRank(h.data)));
}
function sortTodayRecords(records,date=''){
  return [...records].sort((a,b)=>todayRecordRank(a,date)-todayRecordRank(b,date)||compareIsoDesc(a.createdAt,b.createdAt)||a.id.localeCompare(b.id));
}
function recordSortSlot(record,typeFilter='',ascending=false){
  const matching=typeFilter?record.heads.filter(h=>recordType(h.data)===typeFilter):record.heads;
  const active=matching.length?matching:record.heads;
  const slots=active.map(h=>({date:h.data.date,time:recordMarkedTime(h.data),endTime:recordMarkedEndTime(h.data)}));
  slots.sort(ascending?(a,b)=>compareMarkedSlotAsc(a,b,{untimedFirst:false}):compareMarkedSlotDesc);
  return slots[0];
}
function sortRecordsForList(records,typeFilter='',sortMode='default'){
  if(sortMode==='created-asc')return [...records].sort((a,b)=>compareIsoAsc(a.createdAt,b.createdAt)||a.id.localeCompare(b.id));
  if(sortMode==='created-desc')return [...records].sort((a,b)=>compareIsoDesc(a.createdAt,b.createdAt)||a.id.localeCompare(b.id));
  if(sortMode==='updated-asc')return [...records].sort((a,b)=>compareIsoAsc(recordUpdatedAt(a),recordUpdatedAt(b))||compareIsoAsc(a.createdAt,b.createdAt)||a.id.localeCompare(b.id));
  if(sortMode==='updated-desc')return [...records].sort((a,b)=>compareIsoDesc(recordUpdatedAt(a),recordUpdatedAt(b))||compareIsoDesc(a.createdAt,b.createdAt)||a.id.localeCompare(b.id));
  if(sortMode==='alpha-asc')return [...records].sort((a,b)=>compareAlphaAsc(recordSortText(a,typeFilter),recordSortText(b,typeFilter))||compareIsoDesc(a.createdAt,b.createdAt)||a.id.localeCompare(b.id));
  if(sortMode==='alpha-desc')return [...records].sort((a,b)=>compareAlphaAsc(recordSortText(b,typeFilter),recordSortText(a,typeFilter))||compareIsoDesc(a.createdAt,b.createdAt)||a.id.localeCompare(b.id));
  const ascending=sortMode==='time-asc'?true:sortMode==='time-desc'?false:typeFilter==='deadline';
  return records.map(record=>({record,slot:recordSortSlot(record,typeFilter,ascending)})).sort((a,b)=>{
    const bySlot=ascending?compareMarkedSlotAsc(a.slot,b.slot,{untimedFirst:false}):compareMarkedSlotDesc(a.slot,b.slot);
    if(bySlot)return bySlot;
    return (ascending?compareIsoAsc(a.record.createdAt,b.record.createdAt):compareIsoDesc(a.record.createdAt,b.record.createdAt))||a.record.id.localeCompare(b.record.id);
  }).map(x=>x.record);
}
function compareCalendarItems(x,y){
  const byDate=x.date.localeCompare(y.date);if(byDate)return byDate;
  const byType=recordTypeRank(x.recordType)-recordTypeRank(y.recordType);if(byType)return byType;
  const byTime=compareMarkedSlotAsc({date:x.date,time:x.time||'',endTime:x.endTime||''},{date:y.date,time:y.time||'',endTime:y.endTime||''},{untimedFirst:x.recordType==='calendar'});
  if(byTime)return byTime;
  return compareIsoAsc(x.createdAt,y.createdAt)||x.id.localeCompare(y.id);
}
function deadlineCalendarForEdit(original,time){return recordType(original)==='deadline'&&original.calendar&&deadlinePoint(original)===time?{...original.calendar,kind:'deadline'}:{kind:'deadline',time};}
// Monetary values are integer fen. Revisions replace the displayed head, never add to it.
function parseAmountMinor(value){
  const text=String(value).trim();if(!/^\d+(?:\.\d{1,2})?$/.test(text))throw new Error('金额请填写大于0的数字，最多两位小数');
  const [whole,fraction='']=text.split('.'),minor=Number(whole)*100+Number(fraction.padEnd(2,'0'));
  if(!Number.isSafeInteger(minor)||minor<=0)throw new Error('金额需大于0且在可记账范围内');return minor;
}
function moneyLabel(minor,sign='auto'){
  if(!Number.isSafeInteger(minor))throw new Error('金额超出可记账范围');
  const n=Math.abs(minor),digits=Math.floor(n/100).toLocaleString('en-US')+'.'+String(n%100).padStart(2,'0');
  return (minor<0||sign==='expense'?'-':minor>0||sign==='income'?'+':'')+digits;
}
function financeSignedMinor(finance){return finance.direction==='expense'?-finance.amountMinor:finance.amountMinor;}
function financeTone(minor){return minor>0?'income':minor<0?'expense':'neutral';}
function matchesRecordType(record,type){return !type||record.heads.some(h=>recordType(h.data)===type);}
function recordProjectIds(data={}){
  return [...new Set((Array.isArray(data.projectIds)?data.projectIds:[data.projectId]).filter(id=>typeof id==='string'&&id))];
}
function selectedProjectIds(selection){return [...new Set((Array.isArray(selection)?selection:typeof selection==='string'?[selection]:selection?.projectIds||[selection?.projectId]).filter(id=>typeof id==='string'&&id))];}
function recordInProject(data,selection){const ids=selectedProjectIds(selection);return !ids.length||ids.some(id=>recordProjectIds(data).includes(id));}
function recordMatchesRange(record,range){return record.heads.some(h=>(record.conflict||!h.data.archived)&&h.data.date>=range.start&&h.data.date<=range.end);}
function withRecordProjects(data,ids){const projectIds=[...new Set(ids.filter(id=>typeof id==='string'&&id))];return {...data,projectId:projectIds[0]||'',projectIds};}
function summarizeFinance(events,date,projectId=''){
  const range=typeof date==='string'?{start:date,end:date}:date;dayWindow(range.start);dayWindow(range.end);let incomeMinor=0,expenseMinor=0;
  for(const r of materialize(events)){if(r.conflict||r.data.archived||r.data.type!=='finance'||(r.data.date<range.start||r.data.date>range.end)||!recordInProject(r.data,projectId))continue;
    const f=r.data.finance;if(f.direction==='income')incomeMinor+=f.amountMinor;else expenseMinor+=f.amountMinor;
    if(!Number.isSafeInteger(incomeMinor)||!Number.isSafeInteger(expenseMinor))throw new Error('汇总金额超出可记账范围');
  }return {incomeMinor,expenseMinor,netMinor:incomeMinor-expenseMinor};
}
const WEEKDAY_EN=Object.freeze(['SUN','MON','TUE','WED','THU','FRI','SAT']);
function weekdayEn(date){
  const [t]=dayWindow(date);
  return WEEKDAY_EN[new Date(t+8*3600000).getUTCDay()];
}
function formatDotDate(date){
  if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date))return String(date||'');
  return `${date.replaceAll('-','.')} ${weekdayEn(date)}`;
}
function formatShortDate(date){
  if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date))return String(date||'');
  return `${date.split('-').map(Number).join('.')} ${weekdayEn(date)}`;
}
function formatSlashDate(date){
  if(!date||!/^\d{4}-\d{2}-\d{2}$/.test(date))return String(date||'');
  return `${date.replaceAll('-','/')} ${weekdayEn(date)}`;
}
function formatDateRange(start,end,{pad=false,collapseSame=false}={}){
  if(!start&&!end)return '未设日期';
  const fmt=pad?formatDotDate:formatShortDate;
  if(collapseSame&&start===end)return fmt(start);
  return `${fmt(start)}–${fmt(end)}`;
}
function dayWindow(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('日期格式无效');
  const start = Date.parse(date + 'T00:00:00+08:00');
  if (!Number.isFinite(start) || new Date(start + 8*3600000).toISOString().slice(0,10) !== date) throw new Error('日期不存在');
  return [start, start + DAY];
}
function mergeIntervals(intervals) {
  const sorted = intervals.filter(([a,b]) => b>a).map(x=>[...x]).sort((a,b)=>a[0]-b[0]);
  const merged=[];
  for (const [a,b] of sorted) {
    const last=merged.at(-1);
    if (last && a<=last[1]) last[1]=Math.max(last[1],b); else merged.push([a,b]);
  }
  return merged;
}
function summarizeRuns(runs,date) {
  const [ds,de]=dayWindow(date), intervals=[], perRun=[];
  // Count execution leaves, not their coordinating parent a second time.
  const parentIds=new Set(runs.map(r=>r.parentId).filter(Boolean));
  let uncertain=0, inputTokens=0, outputTokens=0;
  const seen=new Set();
  for (const run of runs) {
    if (seen.has(run.id)) continue;
    seen.add(run.id);
    if (parentIds.has(run.id)) continue;
    let pieces=[];
    for (const seg of run.segments || []) {
      const a=Date.parse(seg.start), b=Date.parse(seg.end || run.lastHeartbeat || '');
      if (!seg.end) uncertain++;
      if (!Number.isFinite(a)||!Number.isFinite(b)||b<a) continue;
      if (a<de && b>ds) pieces.push([Math.max(a,ds),Math.min(b,de)]);
    }
    pieces=mergeIntervals(pieces);
    // Token attribution requires timestamped usage events; never prorate a whole run.
    for (const u of run.usageEvents || []) {
      const t=Date.parse(u.at);
      if (t>=ds && t<de) {inputTokens+=u.inputTokens||0;outputTokens+=u.outputTokens||0;}
    }
    const ms=pieces.reduce((v,[a,b])=>v+b-a,0);
    if (!ms) continue;
    intervals.push(...pieces); perRun.push({id:run.id,name:run.name,ms,intervals:pieces});
  }
  const union=mergeIntervals(intervals), changes=[];
  intervals.forEach(([a,b])=>changes.push([a,1],[b,-1]));
  changes.sort((a,b)=>a[0]-b[0] || a[1]-b[1]);
  let current=0,peak=0;
  for (const [,n] of changes) {current+=n;peak=Math.max(peak,current);}
  return {taskHours:perRun.reduce((s,r)=>s+r.ms,0)/3600000,coverageHours:union.reduce((s,[a,b])=>s+b-a,0)/3600000,peak,inputTokens,outputTokens,uncertain,perRun};
}
function validateEvents(events) {
  if (!Array.isArray(events) || events.length>100000) throw new Error('记录数量或格式无效');
  const ids=new Map();
  for (const e of events) {
    if (!e || typeof e.id!=='string' || !e.id || typeof e.recordId!=='string' || !e.recordId || !Array.isArray(e.parents) || !['create','revise','archive','restore','resolve'].includes(e.op) || !Number.isFinite(Date.parse(e.at))) throw new Error('事件格式无效');
    if (ids.has(e.id)) throw new Error('备份内有重复事件编号');
    if (!e.data || typeof e.data.text!=='string' || !e.data.text.trim() || e.data.text.length>20000 || typeof e.data.archived!=='boolean' || typeof e.data.projectId!=='string' || (!Object.hasOwn(RECORD_TYPES,e.data.type)&&e.data.type!=='artifact')) throw new Error('内容格式无效');
    if(e.data.projectIds!==undefined&&(!Array.isArray(e.data.projectIds)||e.data.projectIds.some(id=>typeof id!=='string'||!id)||new Set(e.data.projectIds).size!==e.data.projectIds.length||e.data.projectId!==(e.data.projectIds[0]||'')))throw new Error('项目关联格式无效');
    dayWindow(e.data.date);
    if(e.data.type==='finance'){const f=e.data.finance;if(!f||!['income','expense'].includes(f.direction)||f.currency!=='CNY'||!Number.isSafeInteger(f.amountMinor)||f.amountMinor<=0)throw new Error('财务金额或收支类型无效');}
    if(e.data.calendar!==undefined){
      const c=e.data.calendar;
      if(!c||!['event','deadline'].includes(c.kind)||typeof c.time!=='string'||(c.time&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(c.time))||c.endTime!==undefined&&(typeof c.endTime!=='string'||c.endTime&&(!/^([01]\d|2[0-3]):[0-5]\d$/.test(c.endTime)||!c.time||c.endTime<=c.time))||c.location!==undefined&&(typeof c.location!=='string'||c.location.length>300))throw new Error('日程时间或地点格式无效');
    }
    ids.set(e.id,e);
  }
  const roots=new Map(),visiting=new Set(),visited=new Set();
  for (const e of events) {
    if (!e.parents.length) {
      if(e.op!=='create'||roots.has(e.recordId)) throw new Error('原始记录重复或缺少来源');
      roots.set(e.recordId,e.id);
    } else if(e.op==='create') throw new Error('原始记录不能有前序');
    for (const p of e.parents) if(!ids.has(p)||ids.get(p).recordId!==e.recordId) throw new Error('修改记录缺少同一记录的前序');
  }
  function visit(id) {if(visiting.has(id)) throw new Error('修改记录形成循环');if(visited.has(id))return;visiting.add(id);ids.get(id).parents.forEach(visit);visiting.delete(id);visited.add(id);}
  for (const e of events) {if(!roots.has(e.recordId)) throw new Error('缺少原文');visit(e.id);}
  return events;
}
function stableEventJSON(value){return JSON.stringify(value&&typeof value==='object'?Array.isArray(value)?value.map(v=>JSON.parse(stableEventJSON(v))):Object.fromEntries(Object.keys(value).sort().map(k=>[k,JSON.parse(stableEventJSON(value[k]))])):value);}
function mergeEvents(existing,incoming) {
  validateEvents(existing); validateEvents(incoming);
  const map=new Map(existing.map(e=>[e.id,e]));
  for(const e of incoming) {
    if(map.has(e.id) && stableEventJSON(map.get(e.id))!==stableEventJSON(e)) throw new Error('同一事件编号内容不同；保留本机数据，导入已停止');
    map.set(e.id,e);
  }
  return validateEvents([...map.values()]);
}
function materialize(events) {
  const groups=new Map();
  for(const e of events) {if(!groups.has(e.recordId))groups.set(e.recordId,[]);groups.get(e.recordId).push(e);}
  return [...groups.entries()].map(([id,list])=>{
    const used=new Set(list.flatMap(e=>e.parents));
    const heads=list.filter(e=>!used.has(e.id)).sort((a,b)=>a.id.localeCompare(b.id));
    const root=list.find(e=>e.op==='create');
    // Conflicting heads remain visible; no clock-based last-write-wins.
    return {id,heads,conflict:heads.length>1,rawText:root.data.text,createdAt:root.at,history:list, data:heads.length===1?heads[0].data:null};
  }).sort((a,b)=>b.createdAt.localeCompare(a.createdAt));
}
function makeBackup(events,projects,at=new Date().toISOString()) {
  validateEvents(events);
  return {schema:SCHEMA,exportedAt:at,timezone:'Asia/Shanghai',scope:'本机文字事件、项目名册及修改历史；运行日志另行存档',counts:{events:events.length,records:materialize(events).length,projects:projects.length},events,projects};
}
function readBackup(value) {
  if(value?.schema!==SCHEMA)throw new Error('不是兼容的手账备份');
  validateEvents(value.events);
  if(value.counts?.events!==value.events.length || value.counts?.records!==materialize(value.events).length)throw new Error('备份记录计数不一致');
  return value.events;
}
function coursesForDate(config,date) {
  const [t]=dayWindow(date), [first]=dayWindow(config.week_1_monday);
  const week=Math.floor((t-first)/DAY/7)+1, weekday=(new Date(t+8*3600000).getUTCDay()+6)%7;
  return config.courses.filter(c=>c.weeks[0]<=week&&week<=c.weeks[1]&&c.weekdays.includes(weekday));
}

function dateOffset(date,days){
  const [t]=dayWindow(date);
  return new Date(t+28800000+days*DAY).toISOString().slice(0,10);
}
function monthOffset(month,delta){
  dayWindow(month+'-01');
  const [y,m]=month.split('-').map(Number);
  return new Date(Date.UTC(y,m-1+delta,1)).toISOString().slice(0,7);
}
function calendarCells(month){
  const first=month+'-01',[t]=dayWindow(first),weekday=(new Date(t+28800000).getUTCDay()+6)%7;
  return Array.from({length:42},(_,i)=>dateOffset(first,i-weekday));
}
function overviewDateRange(month,scale='month',projects=[]){
  dayWindow(month+'-01');
  let start=month+'-01',end=dateOffset(monthOffset(month,1)+'-01',-1);
  if(scale==='quarter'){
    const [y,m]=month.split('-').map(Number),q=Math.floor((m-1)/3)*3+1;
    start=`${y}-${String(q).padStart(2,'0')}-01`;end=dateOffset(monthOffset(start.slice(0,7),3)+'-01',-1);
  }else if(scale==='year'){start=month.slice(0,4)+'-01-01';end=month.slice(0,4)+'-12-31';}
  else if(scale==='all'&&projects.length){
    const periods=projects.filter(p=>!p.archived).map(p=>p.period).filter(p=>p?.start&&p?.end);
    if(periods.length){start=periods.map(p=>p.start).sort()[0];end=periods.map(p=>p.end).sort().at(-1);}
  }
  return {start,end};
}
function selectionRange(date,unit='month'){
  dayWindow(date);
  if(unit==='day')return {start:date,end:date};
  if(!['month','quarter','year'].includes(unit))throw new Error('请选择日、月、季度或年');
  return overviewDateRange(date.slice(0,7),unit);
}
function shiftSelection(date,unit,delta){
  const range=selectionRange(date,unit);
  return unit==='day'?dateOffset(date,delta):monthOffset(range.start.slice(0,7),delta*(unit==='quarter'?3:unit==='year'?12:1))+'-01';
}
function calendarTimeLabel(calendar={}){
  return calendar.time?calendar.time+(calendar.endTime?'–'+calendar.endTime:''):calendar.kind==='deadline'?'DDL':'全天';
}
// All views, including the day page, consume this same read model.
function buildCalendarItems(config,events,start,end,projectId=''){
  projectId=selectedProjectIds(projectId);
  const [a]=dayWindow(start),[,b]=dayWindow(end);
  if(b<=a||b-a>367*DAY)throw new Error('查看范围需在一年以内');
  const items=[];
  for(const record of materialize(events))for(const head of record.heads){
    const d=head.data;if(d.archived||d.date<start||d.date>end||!recordInProject(d,projectId))continue;
    const type=recordType(d),scheduled=isScheduledRecord(d),kind=record.conflict?'conflict':type;
    const calendar=scheduled?recordCalendar(d):null,time=calendar?.time||'',endTime=type==='calendar'?calendar?.endTime||'':'';
    items.push({id:`record:${record.id}:${head.id}`,recordId:record.id,date:d.date,title:d.text,kind,finance:d.finance,source:'record',recordType:type,projectId:d.projectId,projectIds:recordProjectIds(d),time,endTime,timeLabel:scheduled?calendarTimeLabel(calendar):kind==='conflict'?'待合并':recordTypeLabel(d),location:calendar?.location||'',createdAt:record.createdAt,headAt:head.at,conflict:record.conflict});
  }
  return items.sort(compareCalendarItems);
}
function projectGanttRows(projects,events,range){
  const [a]=dayWindow(range.start),[,b]=dayWindow(range.end),duration=b-a;
  const records=materialize(events);
  return projects.flatMap(project=>{
    if(project.archived)return [];
    const linked=records.filter(r=>r.heads.some(h=>!h.data.archived&&recordInProject(h.data,project.id)&&h.data.date>=range.start&&h.data.date<=range.end));
    const milestones=linked.filter(r=>!r.conflict&&isScheduledRecord(r.data)).map(r=>{
      const [t]=dayWindow(r.data.date);
      return {recordId:r.id,date:r.data.date,title:r.data.text,kind:recordType(r.data),left:((t-a+DAY/2)/duration)*100};
    });
    if(!project.period)return [{project,records:linked.length,milestones,bar:null}];
    const [ps]=dayWindow(project.period.start),[,pe]=dayWindow(project.period.end),left=Math.max(ps,a),right=Math.min(pe,b);
    if(right<=left&&!linked.length)return [];
    return [{project,records:linked.length,milestones,bar:right>left?{left:(left-a)/duration*100,width:(right-left)/duration*100,clippedStart:ps<a,clippedEnd:pe>b}:null}];
  });
}

const PROJECT_TYPES=Object.freeze({life:'生活立德',work:'做事立功',voice:'发声立言'});
const LEGACY_WORK_PROJECT_TYPES=Object.freeze(['brand','clients','products','investment']);
function projectType(p){const raw=typeof p==='string'?p:p?.type;return LEGACY_WORK_PROJECT_TYPES.includes(raw)?'work':raw||'';}
function projectTypeLabel(p){return PROJECT_TYPES[projectType(p)]||'未设置类型';}
function projectChoiceLabel(p,full=true){return `（${projectTypeLabel(p)}）`+(full?p.headings.join(' ／ '):p.headings[0]);}
function sortProjects(list){const order=Object.keys(PROJECT_TYPES);return [...list].sort((a,b)=>{const ai=order.indexOf(projectType(a)),bi=order.indexOf(projectType(b)),an=a.headings.join(''),bn=b.headings.join('');return (ai<0?order.length:ai)-(bi<0?order.length:bi)||compareAlphaAsc(an,bn)||a.id.localeCompare(b.id);});}
function projectCreatedAt(p){
 if(p?.createdAt&&Number.isFinite(Date.parse(p.createdAt)))return p.createdAt;
 if(p?.sourceAsOf&&/^\d{4}-\d{2}-\d{2}$/.test(p.sourceAsOf))return p.sourceAsOf+'T00:00:00+08:00';
 return '';
}
function projectUpdatedAt(p){
 const created=projectCreatedAt(p),events=p?.logProject?.events||[];
 let latest=created;
 for(const e of events){
  if(!e?.at||!Number.isFinite(Date.parse(e.at)))continue;
  if(!latest||Date.parse(e.at)>Date.parse(latest))latest=e.at;
 }
 return latest;
}
function compareProjectTime(a,b,getter,descending=false){
 const sa=getter(a),sb=getter(b),ta=Date.parse(sa||''),tb=Date.parse(sb||'');
 const va=Number.isFinite(ta),vb=Number.isFinite(tb);
 if(va!==vb)return va?-1:1;
 if(va&&vb&&ta!==tb)return descending?tb-ta:ta-tb;
 const la=a.sourceLeaf||0,lb=b.sourceLeaf||0;
 if(la!==lb)return descending?lb-la:la-lb;
 return a.id.localeCompare(b.id);
}
function sortProjectsByStartDate(list,ascending=false){
 return [...list].sort((a,b)=>{
  const as=a.period?.start||'',bs=b.period?.start||'';
  if(!!as!==!!bs)return as?-1:1;
  const byStart=ascending?as.localeCompare(bs):bs.localeCompare(as);if(byStart)return byStart;
  return (a.sourceLeaf?0:1)-(b.sourceLeaf?0:1)||(a.sourceLeaf||0)-(b.sourceLeaf||0)||a.id.localeCompare(b.id);
 });
}
function sortProjectsForList(list,sortMode='default'){
 if(sortMode==='time-asc')return sortProjectsByStartDate(list,true);
 if(sortMode==='time-desc')return sortProjectsByStartDate(list,false);
 if(sortMode==='created-asc')return [...list].sort((a,b)=>compareProjectTime(a,b,projectCreatedAt,false));
 if(sortMode==='created-desc')return [...list].sort((a,b)=>compareProjectTime(a,b,projectCreatedAt,true));
 if(sortMode==='updated-asc')return [...list].sort((a,b)=>compareProjectTime(a,b,projectUpdatedAt,false)||compareProjectTime(a,b,projectCreatedAt,false));
 if(sortMode==='updated-desc')return [...list].sort((a,b)=>compareProjectTime(a,b,projectUpdatedAt,true)||compareProjectTime(a,b,projectCreatedAt,true));
 if(sortMode==='alpha-asc')return [...list].sort((a,b)=>compareAlphaAsc(a.headings.join(''),b.headings.join(''))||a.id.localeCompare(b.id));
 if(sortMode==='alpha-desc')return [...list].sort((a,b)=>compareAlphaAsc(b.headings.join(''),a.headings.join(''))||a.id.localeCompare(b.id));
 return sortProjectsByStartDate(list,false);
}
function projectPickerChoices(projects,selection,mode='record'){
 const ids=selectedProjectIds(selection),selected=new Set(ids),entries=sortProjects(projects.filter(p=>mode==='deleted'||!p.archived||mode==='record'&&selected.has(p.id)||mode==='overview'&&projectHasConflict(p)));
 return {entries,ids:mode==='record'?ids:ids.filter(id=>entries.some(p=>p.id===id))};
}
function recordProjectTemplates(records,projects,{excludeRecordId=''}={}){
 const activeProjects=new Set(projects.filter(p=>!p.archived).map(p=>p.id));
 const out=[];
 for(const r of records){
  if(!r||r.id===excludeRecordId)continue;
  const heads=(r.heads||[]).filter(h=>h?.data&&!h.data.archived);
  if(!heads.length)continue;
  const projectIds=[...new Set(heads.flatMap(h=>recordProjectIds(h.data)).filter(id=>activeProjects.has(id)))];
  if(!projectIds.length)continue;
  const d=heads[0].data;
  out.push({recordId:r.id,date:d.date,typeLabel:recordTypeLabel(d),text:d.text,projectIds,createdAt:r.createdAt||'',updatedAt:recordUpdatedAt(r)});
 }
 return out.sort((a,b)=>{
  const ta=Date.parse(a.updatedAt||''),tb=Date.parse(b.updatedAt||'');
  if(Number.isFinite(ta)&&Number.isFinite(tb)&&ta!==tb)return tb-ta;
  return String(b.updatedAt||'').localeCompare(String(a.updatedAt||''))||String(b.createdAt||'').localeCompare(String(a.createdAt||''))||a.recordId.localeCompare(b.recordId);
 });
}
function projectMatchesRange(p,range,records=[]){
 if(range.start==='0001-01-01'&&range.end==='9999-12-31')return true;
 if(p.period)return p.period.start<=range.end&&p.period.end>=range.start;
 const createdAt=Date.parse(p.createdAt),created=Number.isFinite(createdAt)?new Date(createdAt+28800000).toISOString().slice(0,10):'';
 return !!(created&&created>=range.start&&created<=range.end)||records.some(r=>r.heads.some(h=>!h.data.archived&&recordInProject(h.data,p.id)&&h.data.date>=range.start&&h.data.date<=range.end));
}
function projectData(p){return {headings:[...p.headings],period:p.period?{start:p.period.start,end:p.period.end}:null,archived:!!p.archived,...(p.type!==undefined?{type:p.type}:{})};}
function validateProjectData(data){
 if(!data||!Array.isArray(data.headings)||!data.headings.length||data.headings.length>8||data.headings.some(h=>typeof h!=='string'||!h.trim()||h.length>300)||typeof data.archived!=='boolean')throw new Error('项目名称无效');
 if(data.type!==undefined&&data.type!==''&&!Object.hasOwn(PROJECT_TYPES,data.type)&&!LEGACY_WORK_PROJECT_TYPES.includes(data.type))throw new Error('项目类型无效');
 if(data.period!==null){dayWindow(data.period?.start);dayWindow(data.period?.end);if(data.period.end<data.period.start)throw new Error('结束日期早于开始日期');}
 return data;
}
function projectHeads(p){const ev=p.logProject?.events||[],used=new Set(ev.flatMap(e=>e.parents));return ev.filter(e=>!used.has(e.id)).sort((a,b)=>a.id.localeCompare(b.id));}
function projectHasConflict(p){return projectHeads(p).length>1;}
function projectedProjectData(p){const heads=projectHeads(p),chosen=heads.find(h=>h.data.archived)||heads[0];return chosen?chosen.data:p.logProject?.base||projectData(p);}
function validateProject(p){
 if(!p||typeof p.id!=='string'||!p.id)throw new Error('项目编号无效');validateProjectData(projectData(p));
 if(!p.logProject)return p;
 const log=p.logProject;if(log.version!==1||!Array.isArray(log.events)||log.events.length>20000)throw new Error('项目历史格式无效');validateProjectData(log.base);
 const ids=new Map();for(const e of log.events){if(typeof e.id!=='string'||!e.id||ids.has(e.id)||!Array.isArray(e.parents)||new Set(e.parents).size!==e.parents.length||!['revise','archive','restore','resolve'].includes(e.op)||!Number.isFinite(Date.parse(e.at)))throw new Error('项目修改格式无效');validateProjectData(e.data);ids.set(e.id,e);}
 const visiting=new Set(),done=new Set();function visit(id){if(!ids.has(id))throw new Error('项目历史缺少前序');if(visiting.has(id))throw new Error('项目历史形成循环');if(done.has(id))return;visiting.add(id);ids.get(id).parents.forEach(visit);visiting.delete(id);done.add(id);}for(const id of ids.keys())visit(id);
 if(stableEventJSON(projectData(p))!==stableEventJSON(projectedProjectData(p)))throw new Error('项目当前内容与历史不一致');return p;
}
function projectWithLog(template,base,events){const {type:oldType,...rest}=template,temp={...rest,logProject:{version:1,base,events:[...events].sort((a,b)=>a.id.localeCompare(b.id))}},d=projectedProjectData(temp),date=s=>s.split('-').map(Number).join('.');return {...temp,headings:[...d.headings],period:d.period?{...d.period,display_lines:[date(d.period.start),'–',date(d.period.end)]}:null,archived:d.archived,...(d.type!==undefined?{type:d.type}:{})};}
function mergeProjectCatalog(local,remote){
 const map=new Map();for(const p of [...local,...remote]){validateProject(p);const old=map.get(p.id);if(!old){map.set(p.id,p);continue;}if(stableEventJSON(old)===stableEventJSON(p))continue;
  const strip=p=>Object.fromEntries(Object.entries(p).filter(([k])=>!['headings','period','archived','type','logProject'].includes(k))),a=old.logProject?.base||projectData(old),b=p.logProject?.base||projectData(p);
  if(stableEventJSON(strip(old))!==stableEventJSON(strip(p))||stableEventJSON(a)!==stableEventJSON(b))throw new Error('同一项目的原始名册不同，两个版本均已保留');
  const events=new Map();for(const e of [...old.logProject?.events||[],...p.logProject?.events||[]]){if(events.has(e.id)&&stableEventJSON(events.get(e.id))!==stableEventJSON(e))throw new Error('项目修改编号冲突，未覆盖');events.set(e.id,e);}const merged=projectWithLog(old,a,[...events.values()]);validateProject(merged);map.set(p.id,merged);
 }
 return [...map.values()].sort((a,b)=>(a.sourceLeaf||0)-(b.sourceLeaf||0)||a.id.localeCompare(b.id));
}
function appendProjectRevision(p,event){validateProject(p);validateProjectData(event.data);const base=p.logProject?.base||projectData(p),events=p.logProject?.events||[];const found=events.find(e=>e.id===event.id);if(found){if(stableEventJSON(found)!==stableEventJSON(event))throw new Error('项目修改编号冲突');return p;}const next=projectWithLog(p,base,[...events,event]);validateProject(next);return next;}
function makeProject(id,data,at){validateProjectData(data);return projectWithLog({id,kind:'自建项目',createdAt:at,headings:data.headings,period:data.period,archived:data.archived},data,[]);}

const CLOUD_SCHEMA='log-cloud-v1';
const canonical=value=>JSON.stringify(value&&typeof value==='object'?Array.isArray(value)?value.map(v=>JSON.parse(canonical(v))):Object.fromEntries(Object.keys(value).sort().map(k=>[k,JSON.parse(canonical(value[k]))])):value);
function validateCatalog(projects,courses){
  if(!Array.isArray(projects)||projects.length>2000)throw new Error('项目名册格式无效');
  const ids=new Set();
  for(const p of projects){
    if(!p||typeof p.id!=='string'||!p.id||ids.has(p.id)||!Array.isArray(p.headings)||!p.headings.length||p.headings.some(h=>typeof h!=='string'||!h.trim()))throw new Error('项目名册内容无效');
    validateProject(p);ids.add(p.id);
  }
  if(!courses||!Array.isArray(courses.courses))throw new Error('课表格式无效');
  dayWindow(courses.week_1_monday);
  for(const c of courses.courses){
    if(!c||typeof c.id!=='string'||typeof c.display_name!=='string'||typeof c.location!=='string'||!Array.isArray(c.weekdays)||!Array.isArray(c.weeks)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(c.start)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(c.end)||c.end<=c.start)throw new Error('课表内容无效');
  }
  return true;
}
function cloudSnapshot(events,projects,courses){
  validateEvents(events);validateCatalog(projects,courses);
  return {schema:CLOUD_SCHEMA,events,projects,courses};
}
function readCloudSnapshot(data){
  if(data?.schema!==CLOUD_SCHEMA)throw new Error('云端数据格式不兼容，未覆盖现有记录');
  return cloudSnapshot(data.events,data.projects,data.courses);
}
function sameCloudSnapshot(a,b){
 const ordered=value=>({...value,events:[...value.events].sort((x,y)=>x.id.localeCompare(y.id)),projects:[...value.projects].sort((x,y)=>x.id.localeCompare(y.id)),courses:{...value.courses,courses:[...value.courses.courses].sort((x,y)=>x.id.localeCompare(y.id))}});
 return canonical(ordered(a))===canonical(ordered(b));
}
function mergeCloudSnapshots(local,remote){
  readCloudSnapshot(local);readCloudSnapshot(remote);
  const projects=mergeProjectCatalog(local.projects,remote.projects);
  let courses=local.courses;
  if(!courses.courses.length)courses=remote.courses;
  else if(remote.courses.courses.length&&canonical(courses)!==canonical(remote.courses))throw new Error('课表存在不同版本；现有数据未覆盖');
  return cloudSnapshot(mergeEvents(local.events,remote.events),projects,courses);
}
// Search the current immutable read model with an auto-cached inverted bigram/unigram index.
// A record/project id is one result, regardless of affiliations, repeated matches or concurrent heads.
function searchNormalize(value){return String(value??'').normalize('NFKC').toLowerCase();}
function searchTerms(query){return [...new Set(searchNormalize(query).trim().slice(0,180).split(/\s+/u).filter(Boolean))];}
const _SEARCH_SLOW_RE=/[\u00df\u0130\u0300-\u036f\u2026\u2100-\u214f\u2460-\u24ff\u3200-\u33ff\ufb00-\ufb06]/;
const _SEARCH_INDEX_CACHE=new WeakMap();
const _SEARCH_DATE_CACHE=new Map();
function searchContainsNorm(normText,terms){for(let i=0;i<terms.length;i++)if(!normText.includes(terms[i]))return false;return true;}
function searchDateFields(date){
 if(!date)return [];
 let cached=_SEARCH_DATE_CACHE.get(date);
 if(cached)return cached;
 const dot=date.replaceAll('-','.'),slash=date.replaceAll('-','/'),short=date.split('-').map(Number).join('.'),wd=weekdayEn(date);
 cached=wd?[date,dot,slash,short,dot+' '+wd,short+' '+wd,slash+' '+wd]:[date,dot,slash,short];
 if(_SEARCH_DATE_CACHE.size>4000)_SEARCH_DATE_CACHE.clear();
 _SEARCH_DATE_CACHE.set(date,cached);
 return cached;
}
function searchRecordFields(d){return [d.text,recordTypeLabel(d),...searchDateFields(d.date),isScheduledRecord(d)?calendarTimeLabel(recordCalendar(d)):'',isScheduledRecord(d)?recordCalendar(d).location||'':'',d.finance?moneyLabel(financeSignedMinor(d.finance),d.finance.direction):'',d.finance?(d.finance.direction==='income'?'收入':'支出'):'',d.finance?String(d.finance.amountMinor/100):'',d.archived?'已删除':''];}
function searchProjectFields(d){return [...d.headings,projectTypeLabel(d),...searchDateFields(d.period?.start),...searchDateFields(d.period?.end),d.archived?'已删除':''];}
function searchRanges(value,terms){
 const original=String(value??'');
 if(!original||!Array.isArray(terms)||!terms.length)return [];
 const fastNorm=searchNormalize(original);
 let any=false;for(let i=0;i<terms.length;i++){if(terms[i]&&fastNorm.includes(terms[i])){any=true;break;}}
 if(!any)return [];
 const ranges=[];
 if(fastNorm.length===original.length&&!_SEARCH_SLOW_RE.test(original)){
  for(let i=0;i<terms.length;i++){const term=terms[i];if(!term)continue;let start=0;while((start=fastNorm.indexOf(term,start))!==-1){ranges.push([start,start+term.length]);start+=term.length;}}
 }else{
  let normalized='',offset=0;const starts=[],ends=[];
  for(const c of original){const part=searchNormalize(c);for(let i=0;i<part.length;i++){starts.push(offset);ends.push(offset+c.length);}normalized+=part;offset+=c.length;}
  for(let i=0;i<terms.length;i++){const term=terms[i];if(!term)continue;let start=0;while((start=normalized.indexOf(term,start))!==-1){ranges.push([starts[start],ends[start+term.length-1]]);start+=term.length;}}
 }
 if(ranges.length<=1)return ranges;
 ranges.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);const merged=[ranges[0]];
 for(let i=1;i<ranges.length;i++){const r=ranges[i],last=merged[merged.length-1];if(r[0]<last[1])last[1]=Math.max(last[1],r[1]);else merged.push(r);}
 return merged;
}
function searchPassages(value,terms){
 const text=String(value??''),ranges=searchRanges(text,terms);
 const clampRange=(a,b)=>{let start=Math.max(0,a),end=Math.min(text.length,b);if(start>0&&/[\uDC00-\uDFFF]/.test(text[start]))start--;if(end<text.length&&/[\uDC00-\uDFFF]/.test(text[end]))end++;return [start,end];};
 const hits=ranges.map(([a,b],index)=>{
  const [start,end]=clampRange(a-55,b+80),prefix=start?'…':'',suffix=end<text.length?'…':'',body=text.slice(start,end);
  return {index,start,end,matchStart:a,matchEnd:b,bodyStart:a-start,bodyEnd:b-start,prefix,body,suffix,text:prefix+body+suffix};
 });
 const passages=hits.length?hits.map(h=>h.text):(()=>{const [start,end]=clampRange(0,160);return [(start?'…':'')+text.slice(start,end)+(end<text.length?'…':'')];})();
 return {count:ranges.length,passages,hits};
}
function _indexText(text,docId,bigrams,unigrams){
 const seenBi=new Set(),seenUni=new Set(),len=text.length;
 let prev=0;
 for(let i=0;i<len;i++){
  const ch=text.charCodeAt(i);
  if(ch<=32){prev=0;continue;}
  if(!seenUni.has(ch)){seenUni.add(ch);let list=unigrams.get(ch);if(!list){list=[];unigrams.set(ch,list);}list.push(docId);}
  if(prev){
   const bi=prev*65536+ch;
   if(!seenBi.has(bi)){seenBi.add(bi);let list=bigrams.get(bi);if(!list){list=[];bigrams.set(bi,list);}list.push(docId);}
  }
  prev=ch;
 }
}
function _intersectPostings(lists){
 if(!lists.length)return null;
 lists.sort((a,b)=>a.length-b.length);
 let cur=lists[0];
 for(let k=1;k<lists.length;k++){
  const next=lists[k],out=[];let i=0,j=0;
  while(i<cur.length&&j<next.length){const a=cur[i],b=next[j];if(a===b){out.push(a);i++;j++;}else if(a<b)i++;else j++;}
  if(!out.length)return out;
  cur=out;
 }
 return cur;
}
function _queryCandidates(terms,bigrams,unigrams){
 const lists=[];
 for(let t=0;t<terms.length;t++){
  const term=terms[t],len=term.length;if(!len)continue;
  if(len===1){const l=unigrams.get(term.charCodeAt(0));if(!l)return [];lists.push(l);continue;}
  for(let i=0;i<len-1;i+=2){const l=bigrams.get(term.charCodeAt(i)*65536+term.charCodeAt(i+1));if(!l)return [];lists.push(l);}
  if(len%2===1){const l=bigrams.get(term.charCodeAt(len-2)*65536+term.charCodeAt(len-1));if(!l)return [];lists.push(l);}
 }
 return _intersectPostings(lists);
}
function _projectsStamp(projects){
 let s=projects.length+':';
 for(let i=0;i<projects.length;i++){const p=projects[i];s+=p.id+'|'+(p.headings?p.headings.join('\x1f'):'')+'|'+(p.type||'')+'|'+(p.archived?1:0)+'|'+(p.period?.start||'')+'-'+(p.period?.end||'')+';';}
 return s;
}
function _recordsStamp(records){
 let s=records.length+':';
 for(let i=0;i<records.length;i++){const r=records[i];s+=r.id+':'+(r.heads?.length||0)+':'+(r.heads?.[0]?.id||'')+';';}
 return s;
}
function buildSearchIndex(records,projects){
 const rStamp=_recordsStamp(records),pStamp=_projectsStamp(projects);
 let byProjects=_SEARCH_INDEX_CACHE.get(records);
 if(byProjects){const cached=byProjects.get(projects);if(cached&&cached.rStamp===rStamp&&cached.pStamp===pStamp)return cached;}
 const projActiveFields=new Map(),projAllFields=new Map(),projDocs=[];
 for(const p of projects){
  const heads=projectHeads(p);
  const allData=heads.length?heads.map(h=>h.data):[p];
  const activeData=allData.filter(d=>!d.archived);
  const activeEligible=!p.archived||heads.some(h=>!h.data.archived);
  const normHeadings=searchNormalize((p.headings||[]).join('\n'));
  const normActive=activeEligible?searchNormalize(activeData.flatMap(searchProjectFields).join('\n')):'';
  const normAll=searchNormalize(allData.flatMap(searchProjectFields).join('\n'));
  if(activeEligible)projActiveFields.set(p.id,normActive);
  projAllFields.set(p.id,normAll);
  projDocs.push({project:p,activeEligible,normHeadings,normActive,normAll});
 }
 const recDocs=[],bigrams=new Map(),unigrams=new Map(),linkedActive=new Map(),linkedAll=new Map();
 let textLenSum=0;
 for(let rIdx=0;rIdx<records.length;rIdx++){
  const record=records[rIdx];
  for(let hIdx=0;hIdx<record.heads.length;hIdx++){
   const head=record.heads[hIdx],d=head.data,ids=recordProjectIds(d);
   const normText=searchNormalize(d.text);
   const normDirect=searchNormalize(searchRecordFields(d).join('\n'));
   let relActive='',relAll='';
   for(const id of ids){
    const fa=projActiveFields.get(id);if(fa)relActive+='\n'+fa;
    const fall=projAllFields.get(id);if(fall)relAll+='\n'+fall;
   }
   const normActive=relActive?normDirect+relActive:normDirect;
   const normAll=relAll?normDirect+relAll:normDirect;
   const docId=recDocs.length;
   recDocs.push({docId,rIdx,record,headId:head.id||'',data:d,archived:!!d.archived,ids,normText,normDirect,normActive,normAll});
   textLenSum+=normText.length||1;
   _indexText(normAll,docId,bigrams,unigrams);
   for(const id of ids){
    if(projAllFields.has(id)){let l=linkedAll.get(id);if(!l){l=[];linkedAll.set(id,l);}l.push(docId);}
    if(!d.archived&&projActiveFields.has(id)){let l=linkedActive.get(id);if(!l){l=[];linkedActive.set(id,l);}l.push(docId);}
   }
  }
 }
 const avgTextLen=Math.max(40,textLenSum/Math.max(1,recDocs.length));
 const index={rStamp,pStamp,projDocs,projActiveFields,projAllFields,recDocs,bigrams,unigrams,linkedActive,linkedAll,avgTextLen};
 if(!byProjects){byProjects=new WeakMap();_SEARCH_INDEX_CACHE.set(records,byProjects);}
 byProjects.set(projects,index);
 return index;
}
function _countTermHits(normText,terms){
 let total=0;
 for(let i=0;i<terms.length;i++){const t=terms[i];if(!t)continue;let pos=0;while((pos=normText.indexOf(t,pos))!==-1){total++;pos+=t.length;}}
 return total;
}
function searchJournal(records,projects,query,{includeDeleted=false}={}){
 const terms=searchTerms(query);if(!terms.length)return {terms,records:[],projects:[]};
 const rawPhrase=searchNormalize(query).trim();
 const index=buildSearchIndex(records,projects);
 const candidateIds=_queryCandidates(terms,index.bigrams,index.unigrams);
 const partCache=new Map();
 const getPart=(doc,direct,match)=>{
  let part=partCache.get(doc.docId);
  if(!part){part={headId:doc.headId,data:doc.data,direct,match,...searchPassages(doc.data.text,terms)};partCache.set(doc.docId,part);}
  return part;
 };
 const matchedByRecord=new Map(),matchedDocSet=new Set(),matchedProjectsByDoc=new Set();
 if(candidateIds&&candidateIds.length){
  for(let i=0;i<candidateIds.length;i++){
   const doc=index.recDocs[candidateIds[i]];
   if(!includeDeleted&&doc.archived)continue;
   const fullHay=includeDeleted?doc.normAll:doc.normActive;
   if(!searchContainsNorm(fullHay,terms))continue;
   matchedDocSet.add(doc.docId);
   for(let k=0;k<doc.ids.length;k++)matchedProjectsByDoc.add(doc.ids[k]);
   const direct=searchContainsNorm(doc.normDirect,terms);
   const allInBody=direct&&searchContainsNorm(doc.normText,terms);
   const tf=allInBody?_countTermHits(doc.normText,terms):0;
   const bm25=tf?(tf*2.2)/(tf+1.2*(0.3+0.7*(doc.normText.length/index.avgTextLen))):0;
   const exactBonus=allInBody&&terms.length>1&&rawPhrase&&doc.normText.includes(rawPhrase)?4:0;
   const headScore=allInBody?(30+exactBonus+bm25*4):direct?(20+bm25*2):10;
   const part=getPart(doc,direct,true);
   let rec=matchedByRecord.get(doc.record.id);
   if(!rec){rec={id:doc.record.id,conflict:doc.record.conflict,heads:[],score:headScore,date:doc.data.date};matchedByRecord.set(doc.record.id,rec);}
   rec.heads.push(part);
   if(headScore>rec.score)rec.score=headScore;
   if(doc.data.date>rec.date)rec.date=doc.data.date;
  }
 }
 const recordResults=[...matchedByRecord.values()];
 const projectResults=[];
 const linkedMap=includeDeleted?index.linkedAll:index.linkedActive;
 for(let i=0;i<index.projDocs.length;i++){
  const pd=index.projDocs[i];
  if(!includeDeleted&&!pd.activeEligible)continue;
  const p=pd.project,pFields=includeDeleted?pd.normAll:pd.normActive;
  const own=searchContainsNorm(pFields,terms);
  if(!own&&!matchedProjectsByDoc.has(p.id))continue;
  const linkedDocIds=linkedMap.get(p.id)||[];
  if(!own&&!linkedDocIds.length)continue;
  const linkedRecordIds=new Set(),relatedMap=new Map(),matchesMap=new Map();
  for(let j=0;j<linkedDocIds.length;j++){
   const docId=linkedDocIds[j],doc=index.recDocs[docId];
   if(!includeDeleted&&doc.archived)continue;
   linkedRecordIds.add(doc.record.id);
   if(!own&&!matchedDocSet.has(docId))continue;
   const direct=matchedDocSet.has(docId)&&searchContainsNorm(doc.normDirect,terms);
   const isMatch=matchedDocSet.has(docId)&&(direct||searchContainsNorm(doc.normDirect+'\n'+pFields,terms));
   if(!own&&!isMatch)continue;
   const part=getPart(doc,direct,isMatch);
   let rEntry=relatedMap.get(doc.record.id);
   if(!rEntry){rEntry={id:doc.record.id,conflict:doc.record.conflict,heads:[]};relatedMap.set(doc.record.id,rEntry);}
   rEntry.heads.push(part);
   if(isMatch){
    let mEntry=matchesMap.get(doc.record.id);
    if(!mEntry){mEntry={id:doc.record.id,conflict:doc.record.conflict,heads:[]};matchesMap.set(doc.record.id,mEntry);}
    mEntry.heads.push(part);
   }
  }
  const related=[...relatedMap.values()],matches=[...matchesMap.values()];
  if(!own&&!matches.length)continue;
  const entries=own?related:matches;
  entries.sort((a,b)=>Number(b.heads.some(x=>x.direct))-Number(a.heads.some(x=>x.direct))||b.heads[0].data.date.localeCompare(a.heads[0].data.date)||a.id.localeCompare(b.id));
  const headingMatch=searchContainsNorm(pd.normHeadings,terms);
  const pScore=headingMatch?(30+(terms.length>1&&pd.normHeadings.includes(rawPhrase)?4:0)):own?20:10+Math.min(9,matches.length);
  projectResults.push({id:p.id,project:p,own,linkedCount:linkedRecordIds.size,matchedCount:matches.length,related:entries,score:pScore});
 }
 recordResults.sort((a,b)=>b.score-a.score||b.date.localeCompare(a.date)||a.id.localeCompare(b.id));
 projectResults.sort((a,b)=>b.score-a.score||a.project.headings[0].localeCompare(b.project.headings[0],'zh-CN-u-co-pinyin')||a.id.localeCompare(b.id));
 return {terms,records:recordResults,projects:projectResults};
}

const LOGIE_SCHEMA='log-logie-v1';
const LOGIE_MODES=Object.freeze({
  对话:'直接结合手账全库回答问题，简洁明确地交代依据来源与范围；引用具体记录用[R数字]、项目用[P数字]。没有记录的事项如实说明，不编造日期、进度、回复或收支数字。',
  工作:'按用户目标基于手账全库完成系统性整理、复盘、规划、跨项目对照或文稿起草。使用清晰分节与要点展开，逐项标注具体记录[R数字]与项目[P数字]，关键原话可用引用块摘出，明确区分已记录事实与建议推论，不虚构未发生的完成或获批状态。'
});

const FORBIDDEN_SECRET_KEYS=new Set(['token','apiKey','apikey','secret','authorization']);
function assertNoSecrets(value){
  if(!value||typeof value!=='object')return;
  if(Array.isArray(value)){for(const item of value)assertNoSecrets(item);return;}
  for(const [k,v] of Object.entries(value)){
    if(FORBIDDEN_SECRET_KEYS.has(k))throw new Error('不允许同步API密钥');
    assertNoSecrets(v);
  }
}

function validateLogieState(value){
  if(!value||value.schema!==LOGIE_SCHEMA||!Array.isArray(value.threads)||!Array.isArray(value.memories)||(value.runs!==undefined&&!Array.isArray(value.runs)))throw new Error('Logie同步数据格式无效');
  assertNoSecrets(value);
  for(const t of value.threads){
    if(!t||typeof t.id!=='string'||!t.id||typeof t.updatedAt!=='string')throw new Error('Logie对话记录格式无效');
    if(!t.deleted&&!Array.isArray(t.messages))throw new Error('Logie对话消息无效');
  }
  for(const m of value.memories){
    if(!m||typeof m.id!=='string'||!m.id||typeof m.updatedAt!=='string')throw new Error('Logie记忆格式无效');
  }
  for(const r of value.runs||[]){
    if(!r||typeof r.id!=='string'||!r.id||!Array.isArray(r.segments)||!Array.isArray(r.usageEvents))throw new Error('Logie运行记录格式无效');
  }
  return {schema:LOGIE_SCHEMA,threads:value.threads,memories:value.memories,runs:value.runs||[]};
}

function emptyLogieState(){return {schema:LOGIE_SCHEMA,threads:[],memories:[],runs:[]};}

function validateMcpConfig(value){
  if(!value||value.schema!=='log-mcp-v1'||typeof value.key!=='string'||!/^log_mcp_[A-Za-z0-9_-]{24,96}$/.test(value.key))throw new Error('MCP配置格式无效');
  return {
    schema:'log-mcp-v1',
    key:value.key,
    url:typeof value.url==='string'&&value.url?value.url:'http://127.0.0.1:38421/mcp',
    stdioCommand:typeof value.stdioCommand==='string'&&value.stdioCommand?value.stdioCommand:'/usr/local/bin/node',
    stdioScript:typeof value.stdioScript==='string'?value.stdioScript:'',
    updatedAt:typeof value.updatedAt==='string'&&value.updatedAt?value.updatedAt:new Date().toISOString()
  };
}

function mergeItemsByUpdatedAt(a=[],b=[]){
  const map=new Map();
  for(const item of [...a,...b]){
    const prev=map.get(item.id);
    if(!prev||(item.updatedAt||'')>(prev.updatedAt||'')||((item.updatedAt||'')===(prev.updatedAt||'')&&!!item.deleted&&!prev.deleted)){
      map.set(item.id,item);
    }
  }
  return [...map.values()].sort((x,y)=>(y.updatedAt||'').localeCompare(x.updatedAt||'')||x.id.localeCompare(y.id));
}

function mergeLogieState(local,remote){
  const a=validateLogieState(local||emptyLogieState()),b=validateLogieState(remote||emptyLogieState());
  const runsMap=new Map();
  for(const r of [...a.runs,...b.runs]){
    const prev=runsMap.get(r.id);
    if(!prev||(r.lastHeartbeat||'')>=(prev.lastHeartbeat||''))runsMap.set(r.id,r);
  }
  return {
    schema:LOGIE_SCHEMA,
    threads:mergeItemsByUpdatedAt(a.threads,b.threads),
    memories:mergeItemsByUpdatedAt(a.memories,b.memories),
    runs:[...runsMap.values()].sort((x,y)=>(x.lastHeartbeat||'').localeCompare(y.lastHeartbeat||'')||x.id.localeCompare(y.id))
  };
}

function parseProviderUsage(provider,data){
  if(!data||typeof data!=='object')return null;
  if(provider==='google'&&data.usageMetadata&&typeof data.usageMetadata==='object'){
    const u=data.usageMetadata;
    const inputTokens=Math.max(0,Number(u.promptTokenCount||0));
    const cachedInputTokens=Math.min(inputTokens,Math.max(0,Number(u.cachedContentTokenCount||0)));
    const reasoningOutputTokens=Math.max(0,Number(u.thoughtsTokenCount||0));
    const cand=Math.max(0,Number(u.candidatesTokenCount||0));
    const totalRaw=Math.max(0,Number(u.totalTokenCount||0));
    const outputTokens=totalRaw>=inputTokens+cand+reasoningOutputTokens?cand+reasoningOutputTokens:Math.max(cand,totalRaw-inputTokens);
    const totalTokens=Math.max(totalRaw,inputTokens+outputTokens);
    if(!totalTokens)return null;
    return {inputTokens,cachedInputTokens,outputTokens,reasoningOutputTokens,totalTokens};
  }
  if(provider==='anthropic'&&data.usage&&typeof data.usage==='object'){
    const u=data.usage;
    const uncached=Math.max(0,Number(u.input_tokens||0));
    const cachedInputTokens=Math.max(0,Number(u.cache_read_input_tokens||0));
    const cacheWrite=Math.max(0,Number(u.cache_creation_input_tokens||0));
    const inputTokens=uncached+cachedInputTokens+cacheWrite;
    const outputTokens=Math.max(0,Number(u.output_tokens||0));
    const totalTokens=inputTokens+outputTokens;
    if(!totalTokens)return null;
    return {inputTokens,cachedInputTokens,outputTokens,reasoningOutputTokens:0,totalTokens};
  }
  if(data.usage&&typeof data.usage==='object'){
    const u=data.usage;
    const inputTokens=Math.max(0,Number(u.prompt_tokens||u.input_tokens||0));
    const cachedInputTokens=Math.min(inputTokens,Math.max(0,Number(u.prompt_tokens_details?.cached_tokens||u.prompt_cache_hit_tokens||0)));
    const outputTokens=Math.max(0,Number(u.completion_tokens||u.output_tokens||0));
    const reasoningOutputTokens=Math.min(outputTokens,Math.max(0,Number(u.completion_tokens_details?.reasoning_tokens||0)));
    const totalTokens=Math.max(Number(u.total_tokens||0),inputTokens+outputTokens);
    if(!totalTokens)return null;
    return {inputTokens,cachedInputTokens,outputTokens,reasoningOutputTokens,totalTokens};
  }
  return null;
}

function buildLogieRunEntry({id,threadId,name='Logie',provider='openai',model='',startAt,endAt,usage}){
  const start=new Date(startAt).toISOString(),end=new Date(endAt).toISOString();
  const segments=Date.parse(end)>Date.parse(start)?[{start,end}]:[];
  const usageEvents=usage&&usage.totalTokens>0?[{id:'logie:'+id,at:end,inputTokens:usage.inputTokens,cachedInputTokens:usage.cachedInputTokens,outputTokens:usage.outputTokens,reasoningOutputTokens:usage.reasoningOutputTokens,totalTokens:usage.totalTokens,basis:'provider_usage'}]:[];
  return {
    id:'logie:'+id,
    threadId:'logie:'+(threadId||id),
    turnId:id,
    name:String(name||'Logie').slice(0,80),
    source:'logie',
    sourceKind:'task',
    projectId:'',
    model:String(model||'').slice(0,120),
    provider:String(provider||'').slice(0,60),
    segments,
    usageEvents,
    state:'complete',
    lastHeartbeat:end,
    timingBasis:'task_log',
    usageMode:usageEvents.length?'reported':'unreported'
  };
}

function shanghaiDateOf(iso){
  const t=Date.parse(iso);if(!Number.isFinite(t))return '';
  return new Date(t+28800000).toISOString().slice(0,10);
}

function recordCompactSummary(r,projectMap,maxChars=900){
  const heads=r.heads.filter(h=>!h.data.archived);
  const d=(heads[0]||r.heads[0]).data;
  const cal=isScheduledRecord(d)?recordCalendar(d):null;
  const pIds=recordProjectIds(d);
  const pNames=pIds.map(id=>projectMap.get(id)?.headings?.join(' ／ ')||id);
  const money=d.finance?`${d.finance.direction==='income'?'收入':'支出'}${moneyLabel(financeSignedMinor(d.finance),d.finance.direction)}元`:'';
  const text=r.conflict?r.heads.map((h,i)=>`[分歧${i+1}] ${h.data.text}`).join(' | '):d.text;
  return {
    recordId:r.id,
    date:d.date,
    type:recordTypeLabel(d),
    recordType:recordType(d),
    time:cal?.time?calendarTimeLabel(cal):'',
    location:cal?.location||'',
    finance:money,
    projectIds:pIds,
    projects:pNames,
    conflict:!!r.conflict,
    text:text.slice(0,maxChars)
  };
}

const _LOGIE_STOP_RE=/(请帮我|帮我|请问|能不能|可以帮我|麻烦|告诉我|整理一下|总结一下|梳理一下|查一下|找一下|看一下|列一下|分析一下|复盘一下|有没有|有什么|整理|总结|梳理|查找|查询|看看|列出|分析|复盘|哪些|什么|怎么|如何|为什么|所有|全部|相关|关于|里面|其中|以及|还有|或者|一下|我的|目前|现在|已经|需要|应该|准备|计划|记录|手账|今天|今日|昨天|昨日|前天|明天|明日|后天|本周|这周|这一周|上周|下周|本月|这个月|上月|下月|近期|最近|今年|[的之和与及跟在把对了着过吗呢吧啊呀哦])/g;
const _LOGIE_TYPE_HINTS=[
  ['deadline',/(ddl|截止|到期|交稿|提交|死线|期限|deadline)/i],
  ['calendar',/(日程|课表|上课|安排|会议|行程|去哪|几点)/i],
  ['finance',/(财务|支出|收入|花销|花费|花了|开销|收支|金额|账单|赚钱|预算|元)/i],
  ['excerpt',/(摘抄|原文|引文|书摘|引用|原话|语录)/i],
  ['action',/(行动|待办|todo|任务|推进|办理)/i],
  ['note',/(想法|思考|随记|复盘|笔记|灵感)/i]
];
function _weekRangeOf(date,offsetWeeks=0){
  const wdMap={MON:0,TUE:1,WED:2,THU:3,FRI:4,SAT:5,SUN:6};
  const wd=wdMap[weekdayEn(date)]??0;
  const mon=dateOffset(date,-wd+offsetWeeks*7);
  return {start:mon,end:dateOffset(mon,6)};
}
function _monthRangeOf(ym){return {start:ym+'-01',end:ym+'-31'};}

function extractLogieQueryPlan(query='',phrases=[],today=''){
  const raw=String(query||'')+' '+(Array.isArray(phrases)?phrases.join(' '):'');
  const norm=searchNormalize(raw);
  const dateRanges=[];
  const datePrefixes=[];
  const validToday=/^\d{4}-\d{2}-\d{2}$/.test(today);
  if(validToday){
    if(/(今天|今日|当天|today)/i.test(norm))dateRanges.push({start:today,end:today});
    if(/(昨天|昨日|yesterday)/i.test(norm)){const d=dateOffset(today,-1);dateRanges.push({start:d,end:d});}
    if(/前天/.test(norm)){const d=dateOffset(today,-2);dateRanges.push({start:d,end:d});}
    if(/(明天|明日|tomorrow)/i.test(norm)){const d=dateOffset(today,1);dateRanges.push({start:d,end:d});}
    if(/后天/.test(norm)){const d=dateOffset(today,2);dateRanges.push({start:d,end:d});}
    if(/(本周|这周|这一周|本星期|这星期|this week)/i.test(norm))dateRanges.push(_weekRangeOf(today,0));
    if(/(上周|上一周|上星期|last week)/i.test(norm))dateRanges.push(_weekRangeOf(today,-1));
    if(/(下周|下一周|下星期|next week)/i.test(norm))dateRanges.push(_weekRangeOf(today,1));
    if(/(本月|这个月|当月|this month)/i.test(norm))dateRanges.push(_monthRangeOf(today.slice(0,7)));
    if(/(上月|上个月|last month)/i.test(norm))dateRanges.push(_monthRangeOf(monthOffset(today.slice(0,7),-1)));
    if(/(下月|下个月|next month)/i.test(norm))dateRanges.push(_monthRangeOf(monthOffset(today.slice(0,7),1)));
    if(/(近期|最近|近来|近两周|最近两周|recent)/i.test(norm))dateRanges.push({start:dateOffset(today,-14),end:dateOffset(today,14)});
    if(/(今年|本年|this year)/i.test(norm))dateRanges.push({start:today.slice(0,4)+'-01-01',end:today.slice(0,4)+'-12-31'});
    for(const m of norm.matchAll(/(\d{1,2})月(?:(\d{1,2})[日号])?/g)){
      const mo=Number(m[1]),da=m[2]?Number(m[2]):0;
      if(mo>=1&&mo<=12){
        const ym=today.slice(0,4)+'-'+String(mo).padStart(2,'0');
        if(da>=1&&da<=31){const d=ym+'-'+String(da).padStart(2,'0');dateRanges.push({start:d,end:d});datePrefixes.push(d);}
        else{dateRanges.push(_monthRangeOf(ym));datePrefixes.push(ym);}
      }
    }
  }
  for(const m of norm.matchAll(/20\d{2}[-./](\d{1,2})(?:[-./](\d{1,2}))?/g)){
    const full=m[0].replace(/[./]/g,'-').replace(/-(\d)(?=-|$)/g,'-0$1');
    datePrefixes.push(full);
    if(full.length===10)dateRanges.push({start:full,end:full});
    else if(full.length===7)dateRanges.push(_monthRangeOf(full));
  }
  const typeBoosts=[];
  for(const [type,re] of _LOGIE_TYPE_HINTS)if(re.test(norm))typeBoosts.push(type);

  const exactTerms=[...new Set([...(Array.isArray(phrases)?phrases.flatMap(searchTerms):[]),...searchTerms(query)])];
  const cleaned=norm.replace(_LOGIE_STOP_RE,' ').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
  const keywords=new Set();
  for(const p of (Array.isArray(phrases)?phrases.flatMap(searchTerms):[]))if(p.length>=1)keywords.add(p);
  for(const tok of cleaned.split(/\s+/u).filter(Boolean)){
    if(/^[a-z0-9]+$/i.test(tok)){if(tok.length>=2)keywords.add(tok);}
    else if(tok.length>=2&&tok.length<=12){keywords.add(tok);}
    else if(tok.length>12){
      keywords.add(tok.slice(0,12));
      for(let i=0;i<tok.length-1;i+=2)keywords.add(tok.slice(i,i+2));
    }
  }
  // Extract overlapping CJK 2-grams for natural Chinese queries without spaces.
  const bigrams=new Set();
  for(const seg of cleaned.match(/[\u3400-\u9fff]{2,}/g)||[]){
    if(seg.length<=4)keywords.add(seg);
    for(let i=0;i<seg.length-1&&bigrams.size<28;i++)bigrams.add(seg.slice(i,i+2));
  }
  const primaryTerms=[...keywords].filter(Boolean).slice(0,18);
  const subTerms=[...bigrams].filter(b=>!keywords.has(b)).slice(0,24);
  return {
    exactTerms:exactTerms.slice(0,12),
    primaryTerms,
    subTerms,
    dateRanges,
    datePrefixes:[...new Set(datePrefixes)],
    typeBoosts
  };
}

function _computeFinanceMap(activeRecords){
  const byProject=new Map();
  let totalIn=0,totalOut=0;
  for(let i=0;i<activeRecords.length;i++){
    const r=activeRecords[i];
    if(r.conflict||r.data.archived||r.data.type!=='finance'||!r.data.finance)continue;
    const f=r.data.finance;
    if(f.direction==='income')totalIn+=f.amountMinor;else totalOut+=f.amountMinor;
    const ids=recordProjectIds(r.data);
    for(let k=0;k<ids.length;k++){
      let cur=byProject.get(ids[k]);
      if(!cur){cur={incomeMinor:0,expenseMinor:0};byProject.set(ids[k],cur);}
      if(f.direction==='income')cur.incomeMinor+=f.amountMinor;else cur.expenseMinor+=f.amountMinor;
    }
  }
  return {total:{incomeMinor:totalIn,expenseMinor:totalOut,netMinor:totalIn-totalOut},byProject};
}

function retrieveLogieContext({records,projects,events=[],today='',query='',phrases=[],mode='对话',runsSummary=null,pinnedRecordIds=[],pinnedProjectIds=[]}){
  const t0=typeof performance!=='undefined'?performance.now():Date.now();
  const activeProjects=sortProjectsByStartDate(projects.filter(p=>!p.archived));
  const projectMap=new Map(projects.map(p=>[p.id,p]));
  const activeRecords=records.filter(r=>r.conflict?r.heads.some(h=>!h.data.archived):!r.data.archived);
  const index=buildSearchIndex(records,projects);
  const plan=extractLogieQueryPlan(query,phrases,today);
  const pinnedRecSet=new Set(pinnedRecordIds||[]);
  const pinnedProjSet=new Set(pinnedProjectIds||[]);

  const typeCounts={};
  for(let i=0;i<activeRecords.length;i++){
    const d=(activeRecords[i].data||activeRecords[i].heads[0].data),label=recordTypeLabel(d);
    typeCounts[label]=(typeCounts[label]||0)+1;
  }

  // Score active projects using pre-normalized index fields (zero redundant normalization).
  const projScoreMap=new Map();
  const matchedProjects=[];
  for(let i=0;i<index.projDocs.length;i++){
    const pd=index.projDocs[i],p=pd.project;
    if(p.archived)continue;
    let score=pinnedProjSet.has(p.id)?1000:0;
    const hay=pd.normActive||pd.normAll;
    for(const t of plan.primaryTerms)if(hay.includes(t))score+=(pd.normHeadings.includes(t)?10:5);
    for(const b of plan.subTerms)if(pd.normHeadings.includes(b))score+=2;
    if(score>0){projScoreMap.set(p.id,score);matchedProjects.push({project:p,score});}
  }
  matchedProjects.sort((a,b)=>b.score-a.score);
  const matchedProjectIds=new Set(matchedProjects.map(x=>x.project.id));

  // Score records using pre-normalized recDocs from the inverted index (single pass, ultra-fast).
  const recScoreById=new Map();
  for(let i=0;i<index.recDocs.length;i++){
    const doc=index.recDocs[i];
    if(doc.archived)continue;
    const r=doc.record,d=doc.data;
    let score=pinnedRecSet.has(r.id)?1000:0;
    let termHits=0;
    for(let k=0;k<plan.primaryTerms.length;k++){
      const t=plan.primaryTerms[k];
      if(doc.normActive.includes(t)){
        termHits++;
        const inBody=doc.normText.includes(t);
        score+=inBody?10:6;
      }
    }
    if(plan.primaryTerms.length>1&&termHits>=2)score+=termHits*4;
    if(termHits===0&&plan.subTerms.length){
      let biHits=0;
      for(let k=0;k<plan.subTerms.length;k++){if(doc.normActive.includes(plan.subTerms[k]))biHits++;}
      if(biHits>=2)score+=Math.min(18,biHits*3);
      else if(biHits===1&&plan.subTerms.length<=2)score+=3;
    }
    for(let k=0;k<doc.ids.length;k++){
      if(pinnedProjSet.has(doc.ids[k]))score+=200;
      else if(matchedProjectIds.has(doc.ids[k]))score+=8;
    }
    if(plan.datePrefixes.some(dp=>d.date.startsWith(dp)))score+=14;
    if(plan.dateRanges.some(rg=>d.date>=rg.start&&d.date<=rg.end))score+=10;
    if(plan.typeBoosts.includes(recordType(d)))score+=(score>0||plan.dateRanges.length||!plan.primaryTerms.length?7:3);
    if(today&&d.date===today)score+=1;
    const prev=recScoreById.get(r.id);
    if(!prev||score>prev.score)recScoreById.set(r.id,{record:r,score,date:d.date,type:recordType(d)});
  }

  const deep=mode==='工作';
  const scoredAll=[...recScoreById.values()];
  const directHits=scoredAll.filter(x=>x.score>=4).sort((a,b)=>b.score-a.score||b.date.localeCompare(a.date)||a.record.id.localeCompare(b.record.id));
  const limit=deep?96:36;

  const upcomingDdls=sortRecordsForList(activeRecords.filter(r=>recordType(r.data||r.heads[0].data)==='deadline'&&(!today||(r.data||r.heads[0].data).date>=today)),'deadline').slice(0,deep?24:10);
  const recentRecords=sortRecordsForList(activeRecords,'').slice(0,deep?24:12);

  const chosenRecords=[];
  const seenRec=new Set();
  const addRec=(r)=>{if(!r||seenRec.has(r.id)||chosenRecords.length>=limit)return;seenRec.add(r.id);chosenRecords.push(r);};
  for(const x of directHits)addRec(x.record);
  for(const r of upcomingDdls)addRec(r);
  for(const r of recentRecords)addRec(r);

  const chosenProjects=[];
  const seenProj=new Set();
  const addProj=(p)=>{if(!p||seenProj.has(p.id))return;seenProj.add(p.id);chosenProjects.push(p);};
  for(const x of matchedProjects)addProj(x.project);
  for(const r of chosenRecords)for(const pid of recordProjectIds(r.data||r.heads[0].data))addProj(projectMap.get(pid));
  for(const p of activeProjects)addProj(p);

  // Single O(N) finance pass instead of calling summarizeFinance() per project!
  const fin=_computeFinanceMap(activeRecords);
  const projectRefs=chosenProjects.map((p,i)=>{
    const pf=fin.byProject.get(p.id);
    const hasFin=pf&&(pf.incomeMinor||pf.expenseMinor);
    return {
      ref:'P'+(i+1),
      id:p.id,
      title:p.headings.join(' ／ '),
      type:projectTypeLabel(p),
      period:p.period?`${p.period.start}–${p.period.end}`:'未设日期',
      finance:hasFin?{income:moneyLabel(pf.incomeMinor,'income'),expense:moneyLabel(-pf.expenseMinor,'expense'),net:moneyLabel(pf.incomeMinor-pf.expenseMinor)}:null
    };
  });

  const maxChars=deep?1200:900;
  const recordRefs=chosenRecords.map((r,i)=>({ref:'R'+(i+1),...recordCompactSummary(r,projectMap,maxChars)}));

  const hasTotalFin=fin.total.incomeMinor||fin.total.expenseMinor||events.length>0;
  const overview={
    today,
    totalActiveRecords:activeRecords.length,
    recordsByType:typeCounts,
    totalActiveProjects:activeProjects.length,
    financeAll:hasTotalFin?{income:moneyLabel(fin.total.incomeMinor,'income')+'元',expense:moneyLabel(-fin.total.expenseMinor,'expense')+'元',net:moneyLabel(fin.total.netMinor)+'元'}:null,
    runs:runsSummary||null
  };

  const t1=typeof performance!=='undefined'?performance.now():Date.now();
  return {
    overview,
    records:recordRefs,
    projects:projectRefs,
    queryPlan:{terms:plan.primaryTerms,dateRanges:plan.dateRanges,typeBoosts:plan.typeBoosts},
    coverage:{
      totalRecords:activeRecords.length,
      totalProjects:activeProjects.length,
      matchedRecords:directHits.length,
      matchedProjects:matchedProjects.length,
      includedRecords:recordRefs.length,
      retrievalMs:Math.max(0,Math.round((t1-t0)*10)/10),
      mode
    }
  };
}

function buildLogieBriefing({records,projects,today='',daysAhead=14,runsSummary=null,memories=[]}){
  const projectMap=new Map(projects.map(p=>[p.id,p]));
  const activeRecords=records.filter(r=>r.conflict?r.heads.some(h=>!h.data.archived):!r.data.archived);
  const activeProjects=sortProjectsByStartDate(projects.filter(p=>!p.archived));
  const endDate=/^\d{4}-\d{2}-\d{2}$/.test(today)?dateOffset(today,Math.max(1,Math.min(90,Number(daysAhead)||14))):'';
  const todayRecords=sortRecordsForList(activeRecords.filter(r=>(r.data||r.heads[0].data).date===today),'').map(r=>recordCompactSummary(r,projectMap,600));
  const upcomingDdls=sortRecordsForList(activeRecords.filter(r=>{const d=r.data||r.heads[0].data;return recordType(d)==='deadline'&&(!today||d.date>=today)&&(!endDate||d.date<=endDate);}),'deadline').map(r=>recordCompactSummary(r,projectMap,400));
  const overdueDdls=sortRecordsForList(activeRecords.filter(r=>{const d=r.data||r.heads[0].data;return recordType(d)==='deadline'&&today&&d.date<today&&d.date>=dateOffset(today,-14);}),'deadline').map(r=>recordCompactSummary(r,projectMap,300));
  const recentRecords=sortRecordsForList(activeRecords.filter(r=>(r.data||r.heads[0].data).date!==today),'').slice(0,15).map(r=>recordCompactSummary(r,projectMap,400));
  const fin=_computeFinanceMap(activeRecords);
  return {
    today,
    weekday:today?weekdayEn(today):'',
    counts:{activeRecords:activeRecords.length,activeProjects:activeProjects.length,todayRecords:todayRecords.length,upcomingDdls:upcomingDdls.length},
    todayRecords,
    upcomingDdls,
    recentPastDdls:overdueDdls,
    recentRecords,
    financeAll:{income:moneyLabel(fin.total.incomeMinor,'income')+'元',expense:moneyLabel(-fin.total.expenseMinor,'expense')+'元',net:moneyLabel(fin.total.netMinor)+'元'},
    runs:runsSummary||null,
    memories:(memories||[]).filter(m=>!m.deleted).slice(0,20).map(m=>({id:m.id,text:m.text,updatedAt:m.updatedAt}))
  };
}

function limitLogieCitations(text,allowedRecords,allowedProjects){
  return String(text||'').replace(/\[(R\d+|P\d+)\]/g,(match,id)=>{
    if(id.startsWith('R'))return allowedRecords.has(id)?match:'〔引文编号待核〕';
    return allowedProjects.has(id)?match:'〔项目编号待核〕';
  });
}
function runDayNeedsRefresh({date,today,hasData,lastRead=0,now=Date.now(),version='',cachedVersion=''}){return !hasData||date===today||(!!version&&version!==cachedVersion)||(!version&&now-lastRead>21600000);}
function readRunDay(value){
 if(value?.schema!=='log-runs-v1'||!/^\d{4}-\d{2}-\d{2}$/.test(value.date||'')||!Array.isArray(value.runs)||value.runs.length>100000)throw new Error('运行日志格式无效');
 const ids=new Set();
 for(const r of value.runs){
  if(typeof r.id!=='string'||ids.has(r.id)||typeof r.name!=='string'||r.name.length>200||!Array.isArray(r.segments)||!Array.isArray(r.usageEvents))throw new Error('任务日志格式无效');ids.add(r.id);
  for(const s of r.segments)if(!Number.isFinite(Date.parse(s.start))||s.end&&!Number.isFinite(Date.parse(s.end)))throw new Error('运行时段无效');
  for(const u of r.usageEvents)if(!Number.isFinite(Date.parse(u.at))||['inputTokens','outputTokens','cachedInputTokens','reasoningOutputTokens','totalTokens'].some(k=>u[k]!==undefined&&(!Number.isSafeInteger(u[k])||u[k]<0)))throw new Error('用量回报无效');
 }
 return value;
}
function runUsage(runs,date){
 const start=Date.parse(date+'T00:00:00+08:00'),end=start+86400000,seen=new Set(),totals={inputTokens:0,outputTokens:0,cachedInputTokens:0,reasoningOutputTokens:0,totalTokens:0,reports:0};
 for(const r of runs){const all=r.usageEvents||[],reported=all.filter(u=>!String(u.basis||'').includes('_estimate'));const residual=r.usageMode==='reported_with_residual'?all.filter(u=>u.basis==='counter_residual_estimate_v1'):[];for(const u of r.usageMode==='reported'||r.usageMode==='reported_with_residual'||reported.length?[...reported,...residual]:all){const at=Date.parse(u.at),id=u.id||r.id+':'+u.at;if(at<start||at>=end||seen.has(id))continue;seen.add(id);totals.reports++;for(const k of Object.keys(totals))if(k!=='reports')totals[k]+=u[k]??(k==='totalTokens'?(u.inputTokens||0)+(u.outputTokens||0):0);}}
 return totals;
}

function mergeRunParts(date,parts){
 const byid=new Map();
 for(const part of parts){if(part.schema!=='log-runs-v1'||part.date!==date)throw new Error('运行分段日期不符');for(const r of part.runs){
  const old=byid.get(r.id);if(!old){byid.set(r.id,JSON.parse(JSON.stringify(r)));continue;}
  old.segments.push(...r.segments);const usage=new Map(old.usageEvents.map(u=>[u.id,u]));for(const u of r.usageEvents)usage.set(u.id,u);old.usageEvents=[...usage.values()];if(r.usageMode==='reported_with_residual')old.usageMode='reported_with_residual';else if(r.usageMode==='reported'&&old.usageMode!=='reported_with_residual')old.usageMode='reported';
  if(Date.parse(r.lastHeartbeat)>=Date.parse(old.lastHeartbeat)){old.lastHeartbeat=r.lastHeartbeat;old.state=r.state;old.model=r.model;old.name=r.name;}
 }}
 const runs=[...byid.values()];for(const r of runs){r.segments.sort((a,b)=>a.start.localeCompare(b.start));r.usageEvents.sort((a,b)=>a.at.localeCompare(b.at));}
 return{schema:'log-runs-v1',date,timezone:'Asia/Shanghai',runs};
}

async function validateMonthlyExport(value){
 if(value?.schema!=='log-monthly-export-v1'||!/^\d{4}-(0[1-9]|1[0-2])$/.test(value.month||'')||!/^[a-f0-9]{64}$/.test(value.sourceHash||'')||value.source?.schema!=='log-monthly-source-v1'||value.source.month!==value.month||!Array.isArray(value.source.events)||!Array.isArray(value.source.days)||!Array.isArray(value.source.projects)||!Number.isSafeInteger(value.pages)||value.pages<2||value.pages%2||value.pages>2000||value.logicalPages!==value.pages*2||typeof value.pdfBase64!=='string'||value.pdfBase64.length>28*1024*1024||!/^JVBERi0[A-Za-z0-9+/=\r\n]*$/.test(value.pdfBase64))throw new Error('月度存档格式无效');
 const text=stableEventJSON(value.source),hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)))).map(x=>x.toString(16).padStart(2,'0')).join('');if(hash!==value.sourceHash)throw new Error('月度来源校验未通过');
 return value;
}
const base=new URL(CONFIG.basePath,self.location.origin),repo='repos/'+CONFIG.owner+'/'+CONFIG.repository;
const publicFiles=new Set(["vault-worker.js", "manifest.webmanifest", "favicon.ico", "apple-touch-icon.png", "icons/icon.svg", "icons/wordmark.svg", "icons/favicon-32.png", "icons/apple-touch-icon-167.png", "icons/apple-touch-icon-152.png", "icons/app-192.png", "icons/app-512.png", "icons/maskable-512.png", "access/login.html", "access/github-callback.html", "access/login.css", "access/config.js", "access/session.js", "access/protect.js", "access/login.js", "access/wordmark.svg"].map(p=>new URL(p,base).pathname));
const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true});
const forcedHeaders={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'};
const pagePolicy="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' https://api.openai.com https://generativelanguage.googleapis.com https://api.anthropic.com https://api.x.ai https://api.deepseek.com https://api.moonshot.cn https://open.bigmodel.cn https://api.minimaxi.com https://api.minimax.io; base-uri 'none'; object-src 'none'; frame-src blob:; frame-ancestors 'none'";
const b64=bytes=>{const value=new Uint8Array(bytes),parts=[];for(let at=0;at<value.length;at+=16384)parts.push(String.fromCharCode(...value.subarray(at,at+16384)));return btoa(parts.join(''));};
const unb64=value=>Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),s=>s.charCodeAt(0));
const dbPromise=new Promise((resolve,reject)=>{const r=indexedDB.open('log-github-access-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('session');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
async function db(op,value,key=base.href){const database=await dbPromise;return new Promise((resolve,reject)=>{const tx=database.transaction('session',op==='get'?'readonly':'readwrite'),s=tx.objectStore('session');const q=op==='get'?s.get(key):op==='put'?s.put(value,key):s.delete(key);tx.oncomplete=()=>resolve(q.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}
const pendingKey=base.href+'oauth-pending';
async function pendingLogin(value,expectedState){
 if(value===null){const saved=await db('get',null,pendingKey);if(!expectedState||saved?.state===expectedState)await db('delete',null,pendingKey);return null;}
 if(value===undefined){const pending=await db('get',null,pendingKey);if(!pending)return null;if(!Number.isFinite(pending.at)||Date.now()-pending.at>600000||Date.now()<pending.at){await db('delete',null,pendingKey);return null;}return pending;}
 if(!/^[A-Za-z0-9_-]{43}$/.test(value.state||'')||!/^[A-Za-z0-9_-]{43}$/.test(value.verifier||'')||!Number.isFinite(value.at)||Math.abs(Date.now()-value.at)>600000||!['normal','standalone'].includes(value.mode)||value.mode==='standalone'&&!/^[A-Za-z0-9_-]{43}$/.test(value.claim||'')||typeof value.returnTo!=='string'||value.returnTo.length>2048)throw new Error('登入接续格式无效。');
 const returnTo=new URL(value.returnTo,base);if(returnTo.origin!==base.origin||!returnTo.pathname.startsWith(base.pathname))throw new Error('登入返回位置无效。');
 await db('put',{state:value.state,verifier:value.verifier,at:value.at,mode:value.mode,claim:value.claim||null,returnTo:returnTo.href},pendingKey);return{saved:true};
}
const removalKey=base.href+'pending-device-removals';
const validGrant=({token,expiresIn})=>typeof token==='string'&&/^ghu_[A-Za-z0-9_]{24,255}$/.test(token)&&Number.isSafeInteger(expiresIn)&&expiresIn>=60&&expiresIn<=28800;
const persistent=r=>r?.persistent===true&&typeof r.ticket==='string'&&/^d2_[a-f0-9]{64}$/.test(r.ticket);
const validRenewal=r=>persistent(r)||typeof r?.ticket==='string'&&/^[A-Za-z0-9_-]{80,640}$/.test(r.ticket)&&Number.isSafeInteger(r.until);
const deadline=active=>persistent(active.renewal)?Infinity:active.renewal?.until??active.expires;
const expired=()=>Object.assign(new Error('登入已失效，请重新登入。'),{status:401});
const unavailable=()=>new Error('暂时无法续期，本机记录已保留，联网后会重试。');
let state,manifestPromise,generation=0,writeQueue=Promise.resolve(),refreshJob;

// A queued deletion proof can only disable this device. Even offline, logout
// deletes the access grant, renewal capability and local key immediately.
const digest=async text=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(text))),b=>b.toString(16).padStart(2,'0')).join('');
let removalJob=Promise.resolve();
function removeDevice(renewal){
 const job=removalJob.then(async()=>{
  const pending=new Set(await db('get',null,removalKey)||[]);
  if(renewal){
   const ticket=persistent(renewal)?renewal.ticket:'d2_'+await digest('log:upgrade:'+renewal.ticket);
   pending.add(await digest('log:forget:'+ticket));
   await db('put',[...pending],removalKey);
  }
  if(!pending.size||self.navigator?.onLine===false)return;
  for(const proof of pending){
   try{
    const response=await fetch(CONFIG.relay,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(4000),body:JSON.stringify({action:'forget',proof})});
    if(!response.ok||!(await response.json()).forgotten)break;
    pending.delete(proof);
   }catch{break;}
  }
  if(pending.size)await db('put',[...pending],removalKey);else await db('delete',null,removalKey);
 });
 removalJob=job.catch(()=>{});
 return removalJob;
}
async function forget(manual=false){
 const previous=state===undefined?await db('get'):state,change=++generation;
 state=null;manifestPromise=null;
 if(manual)await Promise.all([db('delete'),db('delete',null,pendingKey)]);
 else if(previous?.renewal){
  // An old worker's rejection must never evict a newer login.
  if(!await replaceIfCurrent(previous,null)){if(generation===change)state=undefined;return;}
 }else await db('delete');
 const cleanup=validRenewal(previous?.renewal)?removeDevice(previous.renewal):null;
 if(generation===change)for(const tab of await self.clients.matchAll({type:'window'}))if(tab.url.startsWith(base.href))tab.postMessage({type:'private-logout',manual});
 await cleanup;
}
async function session(){
 if(state===undefined){const before=generation,stored=await db('get');if(before===generation&&state===undefined)state=stored||null;}
 // A short GitHub token is needed only for cloud requests. Cached, encrypted
 // files and local logout stay available offline. Only legacy sessions expire locally.
 if(state&&(state.auth!=='github-oauth-v1'||state.username!==CONFIG.owner||!Number.isFinite(state.expires)||
   state.renewal&&!validRenewal(state.renewal)||deadline(state)<=Date.now()))await forget();
 return state;
}
async function exchange(data){
 let response,grant;
 try{
  response=await fetch(CONFIG.relay,{method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(37000),body:JSON.stringify(data)});
  grant=await response.json();
 }catch{throw data.action==='refresh'?unavailable():new Error('登入服务暂时无法连接，请稍后重试。');}
 if(response.ok&&grant&&validGrant(grant)&&validRenewal(grant.renewal))return grant;
 if([400,401,403].includes(response.status))throw Object.assign(new Error(grant?.error||'请重新登入。'),{status:401});
 if(data.action!=='refresh')throw new Error('登入服务暂时无法连接，请稍后重试。');
 if(response.status===503&&validRenewal(grant?.renewal))return {renewal:grant.renewal};
 throw unavailable();
}
async function authorize(code,expectedState){
 const before=generation,pending=await pendingLogin();
 if(!pending||pending.state!==expectedState||!/^[A-Za-z0-9_-]{10,160}$/.test(code||''))throw expired();
 // Keep access tokens and renewal tickets out of window messages and page storage.
 const started=Date.now(),grant=await exchange({code,verifier:pending.verifier,remember:true,persistent:true});
 let result;
 try{
  if((await pendingLogin())?.state!==expectedState||before!==generation)throw expired();
  result=await signIn(grant.token,grant.expiresIn,grant.renewal,started);
 }catch(error){if(persistent(grant.renewal))await removeDevice(grant.renewal);throw error;}
 await pendingLogin(null,expectedState);
 return result;
}

// Only the session which started this exchange may commit its replacement.
// The check and write share one transaction, including across worker upgrades.
async function replaceIfCurrent(active,next){
 const database=await dbPromise;
 return new Promise((resolve,reject)=>{
  const tx=database.transaction('session','readwrite'),store=tx.objectStore('session'),read=store.get(base.href);
  let updated=false;
  read.onsuccess=()=>{
   if(!read.result||read.result.csrf!==active.csrf||read.result.renewal?.ticket!==active.renewal.ticket)return;
   if(next){
    if(state!==active||deadline(next)<=Date.now())return;
    store.put(next,base.href);
   }else store.delete(base.href);
   updated=true;
  };
  tx.oncomplete=()=>resolve(updated);tx.onerror=tx.onabort=()=>reject(tx.error);
 });
}
async function rotate(active){
 if((await session())!==active)throw expired();
 const stored=await db('get');
 if(!stored||stored.csrf!==active.csrf||!validRenewal(stored.renewal))throw expired();
 if(stored.renewal.ticket!==active.renewal.ticket||stored.token!==active.token){
  if(deadline(stored)<=Date.now()||state!==active)throw expired();
  Object.assign(active,stored);
  if(active.expires>Date.now())return;
 }
 const started=Date.now(),grant=await exchange({action:'refresh',ticket:active.renewal.ticket,persistent:true});
 const renewal=grant.renewal;
 if(state!==active||deadline(active)<=Date.now()){
  if(persistent(renewal)&&state?.renewal?.ticket!==renewal.ticket)await removeDevice(renewal);
  throw expired();
 }
 if(persistent(active.renewal)&&(!persistent(renewal)||active.renewal.ticket!==renewal.ticket))throw unavailable();
 const next={...active,renewal,token:grant.token||'',expires:grant.token?started+(grant.expiresIn-30)*1000:0};
 if(!await replaceIfCurrent(active,next)||state!==active)throw expired();
 Object.assign(active,next);
 if(!grant.token)throw unavailable();
}
async function renew(active){
 if(refreshJob?.active===active)return refreshJob.promise;
 // A refresh token can only be used once. Share the job between tabs,
 // parallel file reads and the short overlap when a worker is replaced.
 const locks=self.navigator?.locks;
 const promise=locks?locks.request('log:renew:'+base.pathname,()=>rotate(active)):rotate(active);
 refreshJob={active,promise};
 try{await promise;}finally{if(refreshJob?.promise===promise)refreshJob=null;}
}
// Revalidate on return before showing cached content. Explicit rejection
// ends access. Offline, quota and transient failures leave local drafts usable.
let verifiedAt=0,checking;
async function visit(){
 const active=await session();
 if(!active?.renewal||self.navigator?.onLine===false)return active;
 const fresh=Date.now()-verifiedAt;
 if(persistent(active.renewal)&&active.expires>Date.now()&&fresh>=0&&fresh<60000)return active;
 if(checking?.active===active)return checking.promise;
 const promise=(async()=>{
  try{
   if(!persistent(active.renewal)||active.expires<=Date.now())await renew(active);
   else{
    const info=await github(repo,active);
    if(info.private!==true||info.id!==CONFIG.repositoryId||info.owner?.id!==CONFIG.ownerId)throw expired();
   }
   if(state===active)verifiedAt=Date.now();
  }catch(error){
   if(state===active&&[401,403,404].includes(error.status))await forget();
  }
  return state===active?active:null;
 })();
 checking={active,promise};
 try{return await promise;}finally{if(checking?.promise===promise)checking=null;}
}
async function github(path,auth,options={}){
 if(typeof auth==='string')return fetchGithub(path,auth,options);
 const active=auth;
 if(active.renewal){
  if((await session())!==active)throw expired();
  if(active.expires<=Date.now())await renew(active);
  if(state!==active||deadline(active)<=Date.now())throw expired();
 }
 const token=active.token;
 try{return await fetchGithub(path,token,options);}
 catch(error){
  if(error.status!==401||!active.renewal||state!==active)throw error;
  // A parallel request may already have retired the token we just used.
  if(token===active.token)await renew(active);
  if(state!==active||deadline(active)<=Date.now())throw expired();
  return fetchGithub(path,active.token,options);
 }
}
async function fetchGithub(path,token,{raw=false,method='GET',body}={}){
 const response=await fetch('https://api.github.com/'+path,{method,headers:{Authorization:'Bearer '+token,Accept:raw?'application/vnd.github.raw+json':'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28',...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(20000)});
 if(response.status===403&&(response.headers.get('x-ratelimit-remaining')==='0'||response.headers.has('retry-after')))throw unavailable();
 if(!response.ok){const err=new Error(response.status===401?'GitHub登入已失效，请重新登入。':response.status===403||response.status===404?'log私有仓库尚未授权读写，请检查GitHub App的安装范围。':'GitHub暂时无法连接，本机记录已保留。');err.status=response.status;throw err;}
 return raw?response.arrayBuffer():response.json();
}
const vaultPath=name=>repo+'/contents/'+name+'?ref='+encodeURIComponent(CONFIG.revision);
async function decrypt(key,bytes,name){const b=new Uint8Array(bytes);if(b.length<29)throw new Error('加密文件不完整。');return crypto.subtle.decrypt({name:'AES-GCM',iv:b.subarray(0,12),additionalData:encoder.encode('log-vault:v1:'+name)},key,b.subarray(12));}
async function encrypt(key,bytes,name){const iv=crypto.getRandomValues(new Uint8Array(12)),body=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:encoder.encode('log-vault:v1:'+name)},key,bytes),packet=new Uint8Array(12+body.byteLength);packet.set(iv);packet.set(new Uint8Array(body),12);return packet;}
async function inflate(bytes){return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();}
async function ciphertext(name,active){
 const cache=await caches.open('log-ciphertext-v1:'+base.pathname),url=new URL('access/cipher/'+CONFIG.revision+'/'+name,base);
 const existing=await cache.match(url);if(existing)return existing.arrayBuffer();
 const bytes=await github(vaultPath(name),active,{raw:true});await cache.put(url,new Response(bytes));return bytes;
}
async function manifest(active){const bytes=await ciphertext('manifest.bin',active),m=JSON.parse(decoder.decode(await inflate(await decrypt(active.key,bytes,'manifest'))));if(m.version!==1||!m.files?.['index.html']||!m.files?.['log-app.js'])throw new Error('应用目录有误。');return m.files;}
async function readingKey(token){
 const raw=await github(repo+'/contents/access/key.json?ref='+encodeURIComponent(CONFIG.branch),token,{raw:true}),setting=JSON.parse(decoder.decode(raw));
 if(setting.version!==1||setting.ownerId!==CONFIG.ownerId||setting.repositoryId!==CONFIG.repositoryId||!/^[A-Za-z0-9_-]{43}$/.test(setting.key||''))throw new Error('私有仓库密钥配置有误。');
 const clear=unb64(setting.key);if(clear.byteLength!==32)throw new Error('私有仓库密钥配置有误。');return crypto.subtle.importKey('raw',clear,'AES-GCM',false,['decrypt','encrypt']);
}
async function verifyWrite(active){
 // A same-content commit verifies write access without inventing a journal record.
 for(let attempt=0;attempt<3;attempt++){
  const file=await snapshotFile(active);
  readCloudSnapshot(JSON.parse(decoder.decode(await decrypt(active.key,file.bytes,'snapshot'))));
  try{await github(repo+'/contents/data/snapshot.bin',active,{method:'PUT',body:{message:'log: verify owner connection',content:b64(file.bytes),sha:file.sha,branch:CONFIG.branch}});return;}
  catch(error){if(error.status!==409&&error.status!==422)throw error;}
 }
 throw new Error('其他设备正在同步，请稍后连接。');
}
async function signIn(token,expiresIn,renewal,started=Date.now()){
 if(!validGrant({token,expiresIn})||renewal&&!validRenewal(renewal))throw new Error('GitHub登入授权无效，请重新登入。');
 if(!CONFIG.revision||CONFIG.authMode!=='github-oauth-v1')throw new Error('应用尚未发布。');
 const before=generation,profile=await github('user',token);
 if(profile.id!==CONFIG.ownerId||profile.login!==CONFIG.owner)throw new Error('此账号没有log访问权限。');
 const repository=await github(repo,token);if(!repository.private||repository.id!==CONFIG.repositoryId||repository.owner?.id!==CONFIG.ownerId)throw new Error('必须使用本人拥有的私有仓库。');
 const key=await readingKey(token),next={auth:'github-oauth-v1',username:CONFIG.owner,token,key,expires:started+(expiresIn-30)*1000,csrf:crypto.randomUUID()};
 const files=await manifest(next);await verifyWrite(next);if(before!==generation)throw new Error('连接状态已变化，请重试。');
 if(renewal)next.renewal=renewal;
 if(deadline(next)<=Date.now())throw expired();
 await db('put',next);if(before!==generation)throw new Error('连接状态已变化，请重试。');
 state=next;manifestPromise=Promise.resolve(files);generation++;verifiedAt=Date.now();return{username:next.username};
}
async function snapshotFile(active){
 const file=await github(repo+'/contents/data/snapshot.bin?ref='+encodeURIComponent(CONFIG.branch),active);
 if(!/^[a-f0-9]{40}$/.test(file.sha||'')||file.size>31*1024*1024)throw new Error('云端记录格式或大小无效，现有记录未覆盖。');
 let bytes;
 if(file.encoding==='base64'&&typeof file.content==='string')bytes=unb64(file.content.replace(/\s/g,''));
 else if(file.encoding==='none')bytes=new Uint8Array(await github(repo+'/git/blobs/'+file.sha,active,{raw:true}));
 else throw new Error('云端记录格式有误，现有记录未覆盖。');
 if(bytes.byteLength!==file.size)bytes=new Uint8Array(await github(repo+'/git/blobs/'+file.sha,active,{raw:true}));
 return{sha:file.sha,bytes};
}
async function loadSnapshot(active){
 const file=await snapshotFile(active);
 return{sha:file.sha,snapshot:readCloudSnapshot(JSON.parse(decoder.decode(await decrypt(active.key,file.bytes,'snapshot'))))};
}
async function mergeAndSave(incoming,active,change){
 readCloudSnapshot(incoming);
 for(let attempt=0;attempt<4;attempt++){
  const remote=await loadSnapshot(active),merged=mergeCloudSnapshots(incoming,remote.snapshot);
  if(change!==generation||(await session())!==active)throw new Error('登入状态已变化，记录留在本机。');
  if(canonical(merged)===canonical(remote.snapshot))return merged;
  const clear=encoder.encode(JSON.stringify(merged));if(clear.length>30*1024*1024)throw new Error('记录已达单次同步容量，请先导出备份。');
  const packet=await encrypt(active.key,clear,'snapshot');
  if(change!==generation||(await session())!==active)throw new Error('登入状态已变化，记录留在本机。');
  try{await github(repo+'/contents/data/snapshot.bin',active,{method:'PUT',body:{message:'log: merge records '+new Date().toISOString(),content:b64(packet),sha:remote.sha,branch:CONFIG.branch}});return merged;}
  catch(error){if(error.status!==409&&error.status!==422)throw error;}
 }
 throw new Error('其他设备正在同步，本机记录已保留，请稍后重试。');
}
async function loadRunFeed(active,name,version){
 const cache=await caches.open('log-runs-ciphertext-v1:'+base.pathname),cacheKey=new URL('access/run-cipher/'+name,base).href;let bytes;
 const cached=await cache.match(cacheKey);if(version&&cached?.headers.get('X-Log-Version')===version)return JSON.parse(decoder.decode(await inflate(await decrypt(active.key,await cached.arrayBuffer(),'runs'))));
 try{
  const file=await github(repo+'/contents/data/runs/'+name+'.bin?ref='+encodeURIComponent(CONFIG.branch),active);
  if(file.size>20*1024*1024)throw new Error('运行日志过大。');
  const previous=await cache.match(cacheKey);if(previous?.headers.get('X-Log-Sha')===file.sha)return JSON.parse(decoder.decode(await inflate(await decrypt(active.key,await previous.arrayBuffer(),'runs'))));
  if(file.encoding==='base64')bytes=unb64(file.content.replace(/\s/g,''));else if(file.encoding==='none')bytes=new Uint8Array(await github(repo+'/git/blobs/'+file.sha,active,{raw:true}));else throw new Error('运行日志格式无效。');
  if(bytes.byteLength!==file.size)bytes=new Uint8Array(await github(repo+'/git/blobs/'+file.sha,active,{raw:true}));
  // Authenticate before replacing the last usable encrypted cache.
  const data=JSON.parse(decoder.decode(await inflate(await decrypt(active.key,bytes,'runs'))));
  if(name==='index'){if(data.schema!=='log-run-index-v1'||!Array.isArray(data.dates))throw new Error('运行索引无效。');}else if(data.schema==='log-run-day-v1'){if(data.date!==name||!Array.isArray(data.parts)||data.parts.length>24||data.parts.some(p=>!new RegExp('^'+name+'-(0[0-9]|1[0-9]|2[0-3])$').test(p)))throw new Error('运行分段索引无效。');}else{readRunDay(data);if(data.date!==name.slice(0,10))throw new Error('运行日志日期不匹配。');}
  await cache.put(cacheKey,new Response(bytes,{headers:{'X-Log-Sha':file.sha,...(version?{'X-Log-Version':version}:{})}}));return data;
 }catch(error){
  if(error.status===401)throw error;
  if(error.status===404)return null;
  const saved=await cache.match(cacheKey);if(!saved)throw error;
  return JSON.parse(decoder.decode(await inflate(await decrypt(active.key,await saved.arrayBuffer(),'runs'))));
 }
}
async function loadLogie(active){
 try{
  const file=await github(repo+'/contents/data/logie.bin?ref='+encodeURIComponent(CONFIG.branch),active);
  if(!/^[a-f0-9]{40}$/.test(file.sha||'')||file.size>16*1024*1024)throw new Error('Logie云端数据格式无效。');
  let bytes;
  if(file.encoding==='base64'&&typeof file.content==='string')bytes=unb64(file.content.replace(/\s/g,''));
  else if(file.encoding==='none')bytes=new Uint8Array(await github(repo+'/git/blobs/'+file.sha,active,{raw:true}));
  else throw new Error('Logie云端数据格式有误。');
  if(bytes.byteLength!==file.size)bytes=new Uint8Array(await github(repo+'/git/blobs/'+file.sha,active,{raw:true}));
  return{sha:file.sha,state:validateLogieState(JSON.parse(decoder.decode(await inflate(await decrypt(active.key,bytes,'logie')))))};
 }catch(error){if(error.status===404)return{sha:null,state:emptyLogieState()};throw error;}
}
async function mergeAndSaveLogie(incoming,active,change){
 validateLogieState(incoming);
 for(let attempt=0;attempt<4;attempt++){
  const remote=await loadLogie(active),merged=mergeLogieState(incoming,remote.state);
  if(change!==generation||(await session())!==active)throw new Error('登入状态已变化，Logie记录留在本机。');
  if(remote.sha&&stableEventJSON(merged)===stableEventJSON(remote.state))return merged;
  const clear=encoder.encode(JSON.stringify(merged));if(clear.length>15*1024*1024)throw new Error('Logie数据超过单次同步容量。');
  const compressed=await new Response(new Blob([clear]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  const packet=await encrypt(active.key,compressed,'logie');
  if(change!==generation||(await session())!==active)throw new Error('登入状态已变化，Logie记录留在本机。');
  try{await github(repo+'/contents/data/logie.bin',active,{method:'PUT',body:{message:'log: sync logie assistant '+new Date().toISOString(),content:b64(packet),...(remote.sha?{sha:remote.sha}:{}),branch:CONFIG.branch}});return merged;}
  catch(error){if(error.status!==409&&error.status!==422)throw error;}
 }
 throw new Error('其他设备正在同步Logie，本机对话已保留，请稍后重试。');
}
async function loadMcpConfig(active){
 try{
  const file=await github(repo+'/contents/access/mcp.bin?ref='+encodeURIComponent(CONFIG.branch),active);
  if(!/^[a-f0-9]{40}$/.test(file.sha||'')||file.size>65536)throw new Error('MCP配置格式无效。');
  let bytes;
  if(file.encoding==='base64'&&typeof file.content==='string')bytes=unb64(file.content.replace(/\s/g,''));
  else if(file.encoding==='none')bytes=new Uint8Array(await github(repo+'/git/blobs/'+file.sha,active,{raw:true}));
  else throw new Error('MCP配置格式有误。');
  if(bytes.byteLength!==file.size)bytes=new Uint8Array(await github(repo+'/git/blobs/'+file.sha,active,{raw:true}));
  return{sha:file.sha,config:validateMcpConfig(JSON.parse(decoder.decode(await inflate(await decrypt(active.key,bytes,'mcp')))))};
 }catch(error){if(error.status===404)return{sha:null,config:null};throw error;}
}
async function saveMcpConfig(incoming,active,change){
 const valid=validateMcpConfig(incoming);
 for(let attempt=0;attempt<4;attempt++){
  const remote=await loadMcpConfig(active);
  if(change!==generation||(await session())!==active)throw new Error('登入状态已变化，请重新操作。');
  const clear=encoder.encode(JSON.stringify(valid));
  const compressed=await new Response(new Blob([clear]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer();
  const packet=await encrypt(active.key,compressed,'mcp');
  if(change!==generation||(await session())!==active)throw new Error('登入状态已变化，请重新操作。');
  try{await github(repo+'/contents/access/mcp.bin',active,{method:'PUT',body:{message:'log: update mcp access config '+new Date().toISOString(),content:b64(packet),...(remote.sha?{sha:remote.sha}:{}),branch:CONFIG.branch}});return valid;}
  catch(error){if(error.status!==409&&error.status!==422)throw error;}
 }
 throw new Error('其他设备正在更新MCP配置，请稍后重试。');
}
async function saveMonthlyExport(value,active,change){
 const item=await validateMonthlyExport(value),name='data/exports/'+item.month+'/'+item.sourceHash+'.bin',aad='monthly:'+item.month+':'+item.sourceHash;
 try{await github(repo+'/contents/'+name+'?ref='+encodeURIComponent(CONFIG.branch),active);return {saved:true,sourceHash:item.sourceHash};}catch(error){if(error.status!==404)throw error;}
 const bytes=encoder.encode(JSON.stringify(item)),compressed=await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer(),packet=await encrypt(active.key,compressed,aad);
 if(change!==generation||(await session())!==active)throw new Error('请重新登入');
 try{await github(repo+'/contents/'+name,active,{method:'PUT',body:{message:'log: archive '+item.month,content:b64(packet),branch:CONFIG.branch}});}
 catch(error){if(![409,422].includes(error.status))throw error;await github(repo+'/contents/'+name+'?ref='+encodeURIComponent(CONFIG.branch),active);}
 return {saved:true,sourceHash:item.sourceHash};
}
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{...forcedHeaders,'Content-Type':'application/json; charset=utf-8'}});
async function apiRequest(event,path){
 const active=await session();if(!active)return json({error:'请重新登入。'},401);
 const change=generation,request=event.request;
 if(path==='api/status'&&request.method==='GET')return json({app:'log',csrf:active.csrf,username:active.username});
 if(request.method==='POST'){
  const source=event.clientId&&await self.clients.get(event.clientId);
  if(!source?.url.startsWith(base.href)||request.headers.get('X-Log-CSRF')!==active.csrf||!/^application\/json\b/.test(request.headers.get('Content-Type')||''))return json({error:'请求无效。'},403);
 }
 try{
  if(path==='api/logout'&&request.method==='POST'){await forget(true);return json({ok:true});}
  if(request.method==='GET'&&(path==='api/runs'||path==='api/runs-index')){
   const date=new URL(request.url).searchParams.get('date'),name=path==='api/runs-index'?'index':date;
   if(name!=='index'){try{dayWindow(name);}catch{return json({error:'运行日期无效。'},400);}}
   let data=await loadRunFeed(active,name);if(data?.schema==='log-run-day-v1'){const parts=[];for(let at=0;at<data.parts.length;at+=4){const batch=await Promise.all(data.parts.slice(at,at+4).map(p=>loadRunFeed(active,p,data.versions?.[p])));if(batch.some(p=>!p))throw new Error('运行分段尚未收齐，请稍后刷新。');parts.push(...batch);}data=readRunDay(mergeRunParts(name,parts));}if(change!==generation)return json({error:'请重新登入。'},401);
   return data?json(data):name==='index'?json({error:'尚无自动采集记录。'},404):json({schema:'log-runs-v1',date:name,timezone:'Asia/Shanghai',runs:[]});
  }

  if(path==='api/monthly-export'&&request.method==='POST'){
   if(Number(request.headers.get('Content-Length'))>30*1024*1024)return json({error:'月度存档超过单次容量'},413);
   const text=await request.text();if(encoder.encode(text).length>30*1024*1024)return json({error:'月度存档超过单次容量'},413);
   const incoming=JSON.parse(text),job=writeQueue.then(()=>saveMonthlyExport(incoming,active,change));writeQueue=job.catch(()=>{});return json(await job);
  }
  if(path==='api/mcp-config'&&request.method==='GET'){const remote=await loadMcpConfig(active);if(change!==generation)return json({error:'请重新登入。'},401);return json(remote.config||{configured:false});}
  if(path==='api/mcp-config'&&request.method==='POST'){
   const size=Number(request.headers.get('Content-Length'));if(size>65536)return json({error:'MCP配置过大。'},413);
   const text=await request.text();if(encoder.encode(text).length>65536)return json({error:'MCP配置过大。'},413);
   const incoming=validateMcpConfig(JSON.parse(text));
   const job=writeQueue.then(()=>saveMcpConfig(incoming,active,change));writeQueue=job.catch(()=>{});return json(await job);
  }
  if(path==='api/logie'&&request.method==='GET'){const remote=await loadLogie(active);if(change!==generation)return json({error:'请重新登入。'},401);return json(remote.state);}
  if(path==='api/logie'&&request.method==='POST'){
   const size=Number(request.headers.get('Content-Length'));if(size>15*1024*1024)return json({error:'Logie同步超过单次容量。'},413);
   const text=await request.text();if(encoder.encode(text).length>15*1024*1024)return json({error:'Logie同步超过单次容量。'},413);
   const incoming=validateLogieState(JSON.parse(text));
   const job=writeQueue.then(()=>mergeAndSaveLogie(incoming,active,change));writeQueue=job.catch(()=>{});return json(await job);
  }
  if(path==='api/snapshot'&&request.method==='GET'){const remote=await loadSnapshot(active);if(change!==generation)return json({error:'请重新登入。'},401);return json(remote.snapshot);}
  if(path==='api/snapshot'&&request.method==='POST'){
   const size=Number(request.headers.get('Content-Length'));if(size>30*1024*1024)return json({error:'记录超过单次同步容量，请先导出备份。'},413);
   const text=await request.text();if(encoder.encode(text).length>30*1024*1024)return json({error:'记录超过单次同步容量，请先导出备份。'},413);
   const incoming=readCloudSnapshot(JSON.parse(text));
   const job=writeQueue.then(()=>mergeAndSave(incoming,active,change));writeQueue=job.catch(()=>{});return json(await job);
  }
  return json({error:'未找到操作。'},404);
 }catch(error){if(error.status===401){if(state===active&&change===generation)await forget();return json({error:'请重新登入。'},401);}return json({error:error.message||'同步未完成，本机记录已保留。'},502);}
}
async function openFile(active,path,change){
 if(!manifestPromise)manifestPromise=manifest(active).catch(error=>{manifestPromise=null;throw error;});
 const files=await manifestPromise,record=Object.hasOwn(files,path)?files[path]:null;if(!record)return null;
 const [object,type,compressed]=record;if(!/^[a-f0-9]{64}$/.test(object))throw new Error('索引记录有误。');
 const encrypted=await ciphertext('blobs/'+object.slice(0,2)+'/'+object+'.bin',active),bytes=await decrypt(active.key,encrypted,object),body=compressed?await inflate(bytes):bytes;
 if(change!==generation||(await session())!==active)return null;
 return new Response(body,{headers:{...forcedHeaders,'Content-Type':type,...(type.startsWith('text/html')?{'Content-Security-Policy':pagePolicy}:{})}});
}
const publicCacheName='log-public-shell-v1:'+base.pathname;
async function publicResource(request){
 const key=new URL(request.url);key.search='';key.hash='';const cache=await caches.open(publicCacheName);
 try{const response=await fetch(request);if(response.ok)await cache.put(key.href,response.clone());return response;}
 catch(error){const saved=await cache.match(key.href);if(saved)return saved;throw error;}
}
async function warmPublicShell(){await Promise.allSettled([...publicFiles].filter(path=>/access\/|manifest|icon\.svg|apple-touch-icon\.png/.test(path)).map(path=>publicResource(new Request(new URL(path,base.origin),{cache:'reload',signal:AbortSignal.timeout(6000)}))));}
async function loginPage(){const shell=await publicResource(new Request(new URL('access/login.html',base),{cache:'no-store'}));return new Response(shell.body,{headers:{...forcedHeaders,'Content-Type':'text/html; charset=utf-8'}});}
async function handle(event,url){
 let path;try{path=decodeURIComponent(url.pathname.slice(base.pathname.length));}catch{return new Response(null,{status:400});}
 if(path.startsWith('api/'))return apiRequest(event,path);
 if(event.request.method!=='GET')return new Response(null,{status:405});
 const inactive=()=>event.request.mode==='navigate'?loginPage():new Response(null,{status:401,headers:forcedHeaders});
 const active=await (event.request.mode==='navigate'?visit():session());if(!active)return inactive();const change=generation;
 if(!path||path.endsWith('/'))path+='index.html';
 try{const file=await openFile(active,path,change);if(change!==generation)return inactive();return file||new Response(null,{status:404,headers:forcedHeaders});}
 catch(error){if(error.status===401){if(state===active&&change===generation)await forget();return inactive();}return new Response('暂时无法打开，请联网后刷新。',{status:502,headers:{...forcedHeaders,'Content-Type':'text/plain;charset=utf-8'}});}
}
self.addEventListener('install',event=>event.waitUntil(Promise.all([self.skipWaiting(),warmPublicShell()])));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('message',event=>{
 const port=event.ports[0];if(!port||!event.source?.url?.startsWith(base.href))return;
 const message=event.data||{};
 let job;
 switch(message.type){
  case 'authorize':job=authorize(message.code,message.state);break;
  case 'login':job=signIn(message.token,message.expiresIn);break; // older login tabs, original expiry only
  case 'session':
   event.waitUntil(removeDevice());
   job=visit().then(active=>active?{username:active.username,until:persistent(active.renewal)?null:deadline(active)}:null);break;
  case 'logout':job=forget(true);break;
  case 'login-pending-save':job=pendingLogin(message.pending);break;
  case 'login-pending-read':job=pendingLogin();break;
  case 'login-pending-clear':job=pendingLogin(null,message.state);break;
  default:job=Promise.reject(new Error('请求无效。'));
 }
 event.waitUntil(job.then(result=>port.postMessage({ok:true,result}),error=>port.postMessage({ok:false,error:error.message,status:error.status})));
});
self.addEventListener('fetch',event=>{const url=new URL(event.request.url);if(url.origin!==base.origin||!url.pathname.startsWith(base.pathname))return;if(publicFiles.has(url.pathname)){if(event.request.method==='GET')event.respondWith(publicResource(event.request));return;}event.respondWith(handle(event,url));});
