const cpPreview=/*PREVIEW_DATA*/null;
// La navigation et le rafraîchissement restent indépendants de la session simulée.
const cpPages={campaigns:"Campagnes",machines:"Machines",models:"Modèles",avail:"Disponibilité GPU",agents:"Agents"};
let cpPage="",cpSelected=null,cpSnapshot=null,cpCycle=0,cpTimer,cpSync=0;
const cpDate=new Intl.DateTimeFormat("fr-FR",{timeZone:"Europe/Paris",dateStyle:"short",timeStyle:"medium"});
const cpTime=t=>Number.isFinite(t)?cpDate.format(t*1000):"—";
const cpHour=t=>Number.isFinite(t)?StudioObservations.local(t*1000).time:"—";
const cpNum=(n,s="",p=2)=>Number.isFinite(n)?fmt(n,p)+s:"—";
const cpWhen=x=>!x?"Sans relevé":(x.recent?"Relevé récent · ":"Relevé du ")+cpTime(x.at);
const cpCurrent=()=>cpSnapshot?.campaigns.find(c=>c.key===cpSelected);
const cpName=c=>c.name||"Import "+c.key.slice(0,6);
const cpGrid=(...cards)=>'<div class="cpGrid">'+cards.join("")+'</div>';
function cpCard(icon,label,value,note,color=""){
  return `<div class="cpCard ${color}"><span>${ico(icon,16)}${esc(label)}</span><strong>${esc(value??"—")}</strong><small>${esc(note)}</small></div>`;
}
function cpBox(title,body,extra=""){
  return `<section class="cpBox"><div class="cpLine"><h3>${esc(title)}</h3>${extra}</div>${body}</section>`;
}
function cpTable(cols,rows,empty="Aucun relevé dans cette sélection."){
  return rows.length?table(cols,rows.map(r=>r.map(v=>v??"—"))):`<p class="cpBlank">${esc(empty)}</p>`;
}
function cpShow(route){
  if(d.open)close();
  hidePanels();
  clearTimeout(cpTimer);
  const cycle=++cpCycle;
  cpPage=route;
  $("layout").classList.add("monitor");
  $("cp").hidden=false;
  document.querySelector(".cpHeader").hidden=false;
  $("cpHeading").textContent=cpPages[route];
  $("cpTitle").textContent="Supervision";
  $("cpMode").textContent=cpPreview?"Aperçu hors ligne":"SQLite · Lecture seule";
  for(const b of all("nav button")){
    if(b.dataset.act===route)b.setAttribute("aria-current","page");
    else b.removeAttribute("aria-current");
  }
  $("cpBody").replaceChildren();
  $("cp").scrollTop=0;
  $("cpHeading").focus({preventScroll:true});
  $("cpStatus").textContent="Lecture des journaux locaux…";
  if(cpPreview) cpAccept(cpPreview,true);
  else cpPoll(cycle);
}
function cpLeave(){
  hidePanels();
  ++cpCycle;
  clearTimeout(cpTimer);
  cpPage="";
  $("layout").classList.remove("monitor");
  $("cp").hidden=true;
  document.querySelector(".cpHeader").hidden=true;
  for(const b of all("nav button")) b.removeAttribute("aria-current");
  $("prompt").focus({preventScroll:true});
}
function cpAccept(data,force=false){
  if(data.studio!=="1.7"||!Array.isArray(data.campaigns)||!Array.isArray(data.agents)||!Number.isFinite(data.now))throw Error();
  const changed=force||!cpSnapshot||!$("cpBody").childElementCount||JSON.stringify({...data,now:0})!==JSON.stringify({...cpSnapshot,now:0});
  cpSync=performance.now();
  cpSnapshot=data;
  cpSelected=cpCurrent()?.key||data.campaigns[0]?.key;
  $("cpStatus").textContent=cpPreview?"Extrait du 20 décembre 2026 à 16 h 01 · Paris · Données figées":
    `Lecture à ${cpHour(data.now)} · Paris · Toutes les 15 s · `+Object.entries(data.sources).map(([k,v])=>k+" "+v).join(" · ");
  if(changed)cpRender();
  cpTick();
}
async function cpPoll(n){
  if(cpPreview||n!==cpCycle||!cpPage)return;
  try{
    if(location.protocol!=="http:"||!["localhost:8767","127.0.0.1:8767"].includes(location.host))throw Error();
    const response=await fetch("/api/v1/snapshot",{cache:"no-store",credentials:"omit",redirect:"error",signal:AbortSignal.timeout(6000)});
    if(!response.ok)throw Error();
    const data=await response.json();
    if(n===cpCycle&&cpPage)cpAccept(data);
  }catch{
    if(n!==cpCycle||!cpPage)return;
    cpSnapshot=null;
    $("cpStatus").textContent="Passerelle indisponible · État inconnu";
    $("cpBody").innerHTML=cpBox("Connexion locale interrompue",'<p>Utilise le lanceur WSL V1.7 et ouvre http://127.0.0.1:8767/. Nouvelle lecture dans 15 secondes.</p>')+(cpPage==="models"?cpModels():"");
  }
  if(n===cpCycle&&cpPage)cpTimer=setTimeout(()=>cpPoll(n),15000);
}
function cpTick(){
  const due=cpCurrent()?.due;
  if(cpPage!=="campaigns"||!due||!$("cpDue")||cpPreview)return;
  const left=due-cpSnapshot.now-(performance.now()-cpSync)/1000;
  $("cpDue").textContent=left>0?clock(Math.ceil(left)):"Échéance passée · à vérifier";
}
setInterval(cpTick,1000);

function cpRender(){
  const host=$("cpBody"), focus=host.contains(document.activeElement)?document.activeElement.id:null;
  const positions=all(".tbl,.cpScroll",host).map(x=>[x.scrollLeft,x.scrollTop]);
  const expanded=all("details[open]",host).map(x=>x.id);
  const pages={campaigns:cpCampaigns,avail:cpAvailability,agents:cpAgents,machines:cpMachines,models:cpModels};
  host.innerHTML=pages[cpPage]();
  for(const id of expanded)if($(id))$(id).open=true;
  all(".tbl,.cpScroll",host).forEach((x,i)=>{if(positions[i])x.scrollTo(...positions[i])});
  if(focus)$(focus)?.focus({preventScroll:true});
  if($("cpSelect"))$("cpSelect").onchange=e=>{
    cpSelected=e.target.value;
    cpRender();
    cpTick();
    for(const node of all(".tbl,.cpScroll",host))node.scrollTo(0,0);
  };
  if($("cpRange"))$("cpRange").onchange=e=>{cpRange=e.target.value;cpRender()};
  if($("cpAgentFilter"))$("cpAgentFilter").onchange=e=>{cpAgentFilter=e.target.value;cpRender()};
  if($("cpExport"))$("cpExport").onclick=()=>download("ComputePilot-observations.json",JSON.stringify({
    origin:cpPreview?"extrait":"sqlite",at:cpSnapshot.now,scope:cpRange,observations:cpFiltered()
  },null,2));
  for(const b of all("[data-tip]",host)){
    const describe=()=>{
      $(b.dataset.target).textContent=b.dataset.tip;
      const prev=host.querySelector(`[data-target="${b.dataset.target}"].inspected`);
      prev?.classList.remove("inspected");
      b.classList.add("inspected");
    };
    b.onpointerenter=b.onfocus=b.onclick=describe;
  }
}
