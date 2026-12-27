/* ComputePilot Studio — calculs indépendants du DOM. Les dates sans fuseau
   sont exclues pour ne pas dépendre du fuseau de la machine d'affichage. */
const StudioObservations=(()=>{
  const zone = new Intl.DateTimeFormat("fr-FR", {
    timeZone:"Europe/Paris", hourCycle:"h23", year:"numeric", month:"2-digit",
    day:"2-digit", hour:"2-digit", minute:"2-digit", second:"2-digit"
  });
  const timestamp = value => {
    if (Number.isFinite(value)) return value;
    if (typeof value !== "string" || !/(Z|[+-]\d\d:\d\d)$/i.test(value)) return NaN;
    return Date.parse(value);
  };
  function local(value) {
    const t=timestamp(value);
    if (!Number.isFinite(t) || Math.abs(t)>8640000000000000) return null;
    const o=Object.fromEntries(zone.formatToParts(t).map(x=>[x.type,x.value]));
    return {day:[o.year,o.month,o.day].join('-'),hour:+o.hour,time:[o.hour,o.minute,o.second].join(':')};
  }
  function dedupe(rows) {
    // Une tentative est identifiée dans sa campagne, même si la source est répliquée.
    const seen=new Map();
    for(const row of rows) {
      if(!row || row.campaign==null || row.number==null) continue;
      const key=JSON.stringify([String(row.campaign),String(row.number)]);
      const prev=seen.get(key);
      if(!prev || (!Number.isFinite(timestamp(prev.at)) && Number.isFinite(timestamp(row.at))) ||
         (Number.isFinite(timestamp(row.at)) && timestamp(row.updated)>timestamp(prev.updated))) seen.set(key,row);
    }
    return [...seen.values()];
  }
  function summarize(rows) {
    const count={total:0,ok:0,unavailable:0,other:0,pending:0};
    for (const r of rows) {
      if(r.status==='planned') continue;
      if(r.status==='pending'){count.pending++;continue}
      count.total++;
      if (r.status==='assigned') count.ok++;
      else if (String(r.status)==='503') count.unavailable++;
      else count.other++;
    }
    return {...count, rate: count.total ? count.ok/count.total : null};
  }
  function byHour(rows, devices=[]) {
    const selected=dedupe(rows).filter(r=>r.status!=='planned');
    return [...new Set([...devices,...selected.map(r=>r.gpu)])].map(gpu=>{
      const list=selected.filter(r=>r.gpu===gpu), slots=Array.from({length:24},()=>[]),unplaced=[];
      for (const r of list) {
        const clock=local(r.at);
        if(clock)slots[clock.hour].push(r);else unplaced.push(r);
      }
      return {gpu,...summarize(list),unknown:summarize(unplaced),slots:slots.map(summarize)};
    });
  }
  function timeline(rows,from,to,px=900,minGap=24) {
    const items=rows.map(r=>({...r,ts:timestamp(r.at)})).filter(r=>Number.isFinite(r.ts)).sort((a,b)=>a.ts-b.ts);
    const starts=items.map(x=>x.ts),bounds=[timestamp(from),timestamp(to),...starts].filter(Number.isFinite);
    if (!bounds.length) return {start:null,end:null,items:[],lanes:0};
    const hour=3600000,start=Math.floor(Math.min(...bounds)/hour)*hour;
    const end=Math.max(start+hour,Math.ceil(Math.max(...bounds)/hour)*hour);
    const lanes=[];
    for(const r of items){
      r.pos=(r.ts-start)/(end-start);
      let i=lanes.findIndex(x=>(r.pos-x)*px>=minGap);
      if(i<0)i=lanes.length;
      lanes[i]=r.pos;r.lane=i;
    }
    return {start,end,items,lanes:lanes.length};
  }
  function campaignSummary(rows, limit=null) {
    const list=Array.isArray(rows)?rows.filter(r=>r&&r.status!=='planned'&&r.status!=='pending'):[];
    const total=list.length;
    const isAssigned=r=>r.success===true||(r.success==null&&r.status==='assigned');
    let consecutive503=0;
    for(let i=total-1;i>=0;i--){
      const r=list[i];
      if(!isAssigned(r)&&String(r.code??r.status)==='503') consecutive503++;
      else break;
    }
    const lastRow=total?list[total-1]:null;
    const last=lastRow?{
      number:lastRow.number??total,
      gpu:lastRow.gpu||null,
      code:lastRow.code??(isAssigned(lastRow)?null:lastRow.status),
      success:isAssigned(lastRow),
      status:lastRow.status,
      at:lastRow.at??null,
      paris:local(lastRow.at)
    }:null;
    const hasLimit=Number.isSafeInteger(limit)&&limit>=0;
    const remaining=hasLimit?Math.max(0,limit-total):null;
    return {total,last,consecutive503,limit:hasLimit?limit:null,remaining,exceeded:hasLimit&&total>limit};
  }
  return {timestamp,local,dedupe,summarize,byHour,timeline,campaignSummary};
})();
if(typeof module!=='undefined' && module.exports) module.exports=StudioObservations;
