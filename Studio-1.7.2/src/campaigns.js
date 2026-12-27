const cpDevices=["G4","A100","L4","T4","H100","V5E1","V6E1"];
const cpDevice=g=>({G4:"RTX PRO 6000 · G4",A100_HIGH:"A100 High-RAM",V5E1:"TPU v5e1",V6E1:"TPU v6e1"})[g]||g||"Inconnu";
const cpState=s=>({WAITING:"En attente",EXHAUSTED:"Essais épuisés",RUNNING:"En cours",DONE:"Terminée",FAILED:"Échec",PAUSED:"En pause",STOPPED:"Arrêtée",REQUESTING:"Demande en cours",THROTTLED:"Limitée"})[s]||s||"Inconnu";
const cpOutcome=a=>a.success?"Attribué":({503:"Indisponible",429:"Limitation",403:"Refus",124:"Délai dépassé",400:"Rejeté"})[a.code]||"Échec";
const cpCode=a=>`${a.code===124?"CLI":"HTTP"} ${a.code}`;
const cpClass=a=>a.status==="planned"?"plan":a.success?"ok":a.code===503?"busy":"other";
function cpRows(c){
  return c.attempts.map((a,i)=>({...a,campaign:c.key,number:i+1,at:a.at==null?null:a.at*1000,status:a.success?"assigned":a.code}));
}
function cpChart(c){
  const rows=cpRows(c);
  if(c.due)rows.push({at:c.due*1000,number:rows.length+1,status:"planned",gpu:c.gpu});
  const unknown=rows.filter(x=>x.at==null).length;
  const line=StudioObservations.timeline(rows,c.created*1000,null,585,29);
  if(!line.items.length)return '<p class="cpBlank">Aucun horaire de tentative dans le journal.</p>';
  const hours=(line.end-line.start)/3600000, parts=Math.min(8,hours===1?4:hours);
  const local=StudioObservations.local;
  const ticks=Array.from({length:parts+1},(_,i)=>{
    const t=local(line.start+(line.end-line.start)*i/parts);
    return `<span style="left:${100*i/parts}%">${hours>24?t.day.slice(5)+" ":""}${t.time.slice(0,5)}</span>`;
  }).join("");
  const firstPlan=line.items.find(r=>r.status==="planned");
  const latest=line.items.filter(r=>r.status!=="planned").at(-1);
  const tip=a=>`N° ${a.number} · ${cpTime(a.ts/1000)} · ${a.gpu||"—"} · `+(a.status==="planned"?"Départ prévu":`${cpCode(a)} · ${cpOutcome(a)} · ${cpNum(a.duration," s")}`);
  const dots=line.items.map(a=>`<button id="point${a.number}" class="cpPoint ${cpClass(a)}" style="left:${a.pos*100}%;bottom:${a.lane*30-13}px" data-tip="${esc(tip(a))}" data-target="cpDetail" aria-label="${esc(tip(a))}"><i></i></button>`).join("");
  return `<div class="cpScroll"><div class="cpPlot" style="height:${54+line.lanes*30}px">
    <div class="cpTicks">${ticks}</div>
    <div class="cpRail" style="width:${(firstPlan?(latest?.pos??0):1)*100}%"></div>${dots}</div></div>
    <div class="cpDetail" id="cpDetail" aria-live="polite">${latest&&unknown?"Dernier essai daté · ":""}${esc(tip(latest||firstPlan))}</div>
    ${unknown?`<p>${unknown===1?"Un essai sans horaire est compté mais ne figure pas":unknown+" essais sans horaire sont comptés mais ne figurent pas"} sur la chronologie.</p>`:""}`;
}
const cpLegend=`<div class="cpLegend"><span class="ok">Attribué</span><span class="busy">503</span><span class="other">Autre</span><span class="plan">Prévu</span></div>`;
function cpProtections(c){
  const local=v=>c.source!=="jour"?"Archive":v==null?"Inconnu":v?"Observé":"Non observé";
  return cpTable(["Contrôle","Dernière observation"],[
    ["Contrôleur local",local(c.controller)],["Session de la campagne",c.session??(c.usage?.sessions===0?"Aucune au relevé":"Inconnue")],
    ["Watchdog local",local(c.local)],["Watchdog distant",c.armed?(c.armed.value?"Armé le ":"Non armé le ")+cpTime(c.armed.at):"Armement non documenté"],
    ["Coût estimé / plafond",cpNum(c.spent," cr",3)+" / "+cpNum(c.budget," cr")]
  ])+"<p>Un armement passé ne garantit pas la présence actuelle du watchdog distant.</p>";
}
function cpAccount(){
  const {balance:b,sessions:s}=cpSnapshot;
  return [cpCard("layers","Solde Colab",cpNum(b?.balance," cr"),cpWhen(b),"lav"),cpCard("chip","Sessions du compte",s?.sessions,cpWhen(s))];
}
function cpDigest(rows,limit){
  const d=StudioObservations.campaignSummary(rows,limit);
  const last=d.last;
  const when=last?.paris?`${last.paris.day.split("-").reverse().join("/")} ${last.paris.time} · Paris`:"Heure non renseignée";
  const lastMain=last?`N° ${last.number} · ${cpDevice(last.gpu)} · ${cpOutcome(last)}`:"Aucun essai enregistré";
  const lastSub=last?`${last.code!=null?cpCode(last)+" · ":""}${when}`:"Aucun résultat disponible";
  const lastTone=last?(last.success?"ok":String(last.code)==="503"?"busy":"other"):"empty";
  const streakTone=d.consecutive503?"busy":"empty";
  const streakSub=d.consecutive503?"GPU indisponible":last?"Aucune série en cours":"Aucun essai";
  const marginMain=d.remaining==null?"—":String(d.remaining);
  const marginSub=d.limit==null?"Plafond inconnu":d.exceeded?"Plafond dépassé":d.remaining===0?"Plafond atteint":`${d.total} sur ${d.limit} essais enregistrés`;
  const marginTone=d.remaining==null?"empty":d.exceeded?"busy":d.remaining===0?"other":"";
  const cls=tone=>tone?`cpDigestItem ${tone}`:"cpDigestItem";
  return `<section class="cpDigest" aria-label="Synthèse des essais">`+
    `<div class="${cls(lastTone)}"><span>Dernier essai</span><strong>${esc(lastMain)}</strong><small>${esc(lastSub)}</small></div>`+
    `<div class="${cls(streakTone)}"><span>Erreurs 503 consécutives</span><strong>${esc(d.consecutive503)}</strong><small>${esc(streakSub)}</small></div>`+
    `<div class="${cls(marginTone)}"><span>Essais avant le plafond</span><strong>${esc(marginMain)}</strong><small>${esc(marginSub)}</small></div>`+
    `</section>`;
}
function cpCampaigns(){
  const c=cpCurrent();
  if(!c)return cpGrid(...cpAccount())+cpBox("Aucune campagne","<p>Vérifie les deux sources SQLite de la passerelle. Les essais simulés sont exclus.</p>");
  const opts=cpSnapshot.campaigns.map(i=>`<option value="${esc(i.key)}" ${c.key===i.key?"selected":""}>${esc([cpName(i),i.gpu,cpTime(i.created),i.state].filter(Boolean).join(" · "))}</option>`).join("");
  const rows=cpRows(c),sum=StudioObservations.summarize(rows);
  const sel=`<div class="cpPick"><select aria-label="Campagne" id="cpSelect">${opts}</select><span>${cpSnapshot.campaigns.length} campagne${cpSnapshot.campaigns.length===1?"":"s"}</span></div>`;
  const digest=cpDigest(rows,c.limit);
  const next=c.due?`<div class="cpNext">${ico("clock")}<span>${cpPreview?"Départ prévu au moment du relevé":"Prochain départ prévu"} · ${cpTime(c.due)}</span>${cpPreview?"":'<b id="cpDue"></b>'}</div>`:"";
  const progress=cpGrid(cpCard("activity","État journalisé",cpState(c.state),`${c.state||"—"} · ${cpTime(c.events.at(-1)?.[0])}`,"lav"),
    cpCard("bars","Tentatives",`${rows.length}${c.limit!=null?" / "+c.limit:""}`,`${sum.ok} attrib. · ${sum.unavailable} HTTP 503 · ${sum.other} autres`),...cpAccount());
  const attempts=cpTable(["N°","Départ · Paris","GPU","Résultat","Durée"],rows.map(a=>[a.number,a.at==null?"Non renseigné":cpTime(a.at/1000),a.gpu,cpCode(a)+" · "+cpOutcome(a),cpNum(a.duration," s")]).reverse());
  return sel+progress+digest+next+cpBox("Chronologie des tentatives",cpChart(c),cpLegend)+
    `<div class="cpPair">${cpBox("Tentatives",attempts,`<span class="cpTag">${esc(c.gpu||"—")}</span>`)}${cpBox("Session et protections",cpProtections(c))}</div>`+
    `<details id="cpAdvanced"><summary>Journal des événements${cpPreview?" · extrait":""}</summary>${cpTable(["Paris","Événement"],c.events.slice().reverse().map(([at,k])=>[cpTime(at),k]))}</details>`;
}
let cpRange="all",cpAgentFilter="all";
function cpFiltered(){
  return StudioObservations.dedupe(cpSnapshot.campaigns.filter(c=>cpRange==="all"||c.source===cpRange).flatMap(cpRows));
}
function cpRights(){
  const e=cpSnapshot.eligibility;
  const devices=[...new Set([...cpDevices,...Object.keys(e?.states||{}),...cpSnapshot.campaigns.flatMap(c=>c.attempts.map(a=>a.gpu))])];
  const attempts=cpFiltered(), rows=StudioObservations.byHour(attempts,devices);
  return cpBox("Droits et attributions",cpTable(["Accélérateur","Éligibilité","Attribués / essais","503","429","Taux observé"],
    rows.map(g=>[cpDevice(g.gpu),e?.states[g.gpu]||"Inconnu",g.total?`${g.ok} / ${g.total}`:"—",g.total?g.unavailable:"—",g.total?attempts.filter(a=>a.gpu===g.gpu&&a.code===429).length:"—",cpNum(g.rate==null?null:g.rate*100," %",1)]))+
    "<p>Les droits proviennent du dernier relevé du compte. Les attributions dépendent des journaux sélectionnés. Une absence de données ne permet pas de déduire une inéligibilité.</p>",`<small>${esc(cpWhen(e))}</small>`);
}
function cpAvailability(){
  const rows=cpFiltered(), groups=StudioObservations.byHour(rows,cpDevices),s=StudioObservations.summarize(rows);
  const unknown=groups.reduce((n,g)=>n+g.unknown.total,0);
  const options=[["all","Toutes les sources"],["jour","Base de journée"],["archive","Base d’archives"]].map(([v,n])=>`<option value="${v}" ${cpRange===v?"selected":""}>${n}</option>`).join("");
  const filters=`<div class="cpPick"><select id="cpRange" aria-label="Source">${options}</select><button class="cpOut" id="cpExport">${ico("download",16)}Exporter JSON</button></div>`;
  const heat=groups.map(g=>`<b>${esc(g.gpu)}</b>`+g.slots.map((x,h)=>{
    const desc=`${cpDevice(g.gpu)} · ${String(h).padStart(2,"0")} h · `+(x.total?`${x.ok} attribution(s) sur ${x.total} · ${x.unavailable} indisponibilité(s) · ${x.other} autre(s)`:"Aucun essai");
    return x.total?`<button id="slot${esc(g.gpu)}${h}" class="cpCell ${x.ok?(x.ok===x.total?"ok":"part"):x.other?"other":"busy"}" data-target="cpHeatInfo" data-tip="${esc(desc)}" aria-label="${esc(desc)}">${x.ok}/${x.total}</button>`:`<span class="cpCell" title="${esc(desc)}">·</span>`;
  }).join("")).join("");
  const hours=Array.from({length:24},(_,h)=>`<small>${String(h).padStart(2,"0")}</small>`).join("");
  const grid=`<div class="cpScroll"><div class="cpHeat"><b>Paris</b>${hours}${heat}</div></div>
    <div id="cpHeatInfo" class="cpDetail" aria-live="polite">Chaque case indique les attributions sur les essais. Survole ou sélectionne une case pour le détail.</div>
    <p>${unknown?`${unknown} essais sans horaire sont inclus dans les totaux uniquement. `:""}Toutes dates confondues, en heure de Paris. Ces observations ne prédisent pas la disponibilité future.</p>`;
  return filters+cpGrid(cpCard("activity","Essais",s.total,`${s.total-unknown} avec horaire`),cpCard("check","Attributions",s.ok,s.rate==null?"Aucun essai":fmt(s.rate*100,1)+" % des essais","green"),
    cpCard("clock","HTTP 503",s.unavailable,"Indisponibilité","red"),cpCard("info","Autres échecs",s.other,rows.filter(a=>a.code===429).length+" HTTP 429"))+
    cpBox("Attributions par heure",grid,`<div class="cpLegend"><span class="empty">Aucun essai</span><span class="busy">503</span><span class="other">Autre échec</span><span class="part">Partiel</span><span class="ok">100 %</span></div>`)+cpRights();
}
function cpMachines(){
  const r=cpSnapshot;
  const list=r.campaigns.filter(c=>c.session||c.armed||c.source==="jour");
  return cpGrid(...cpAccount(),cpCard("timer","Tarif du compte",cpNum(r.balance?.rate," cr/h"),cpWhen(r.balance)),cpCard("layers","Campagnes",r.campaigns.length,"Archives et journée"))+
    cpBox("Sessions et watchdogs",cpTable(["Campagne","Profil","Dernier événement de session","Armement distant","Horodatage"],
      list.map(c=>[cpName(c),cpDevice(c.gpu),c.session??(c.usage?.sessions===0?"Aucune au relevé":"Inconnu"),c.armed?(c.armed.value?"Armé":"Non armé"):"Non documenté",cpTime(c.armed?.at)]))+
      "<p>Les informations de session et d’armement sont historiques. Le détail des contrôles locaux se trouve dans Campagnes.</p>")+
    cpBox("Profils de référence",cpTable(["Accélérateur","Placement V3.4","Mémoire utilisée","Tarif observé"],Object.values(profiles).map(p=>[p.name,p.mode,cpNum(p.vram," Gio"),cpNum(p.price," cr/h")]))+"<p>Mesures intégrées au projet. La G4 reste à mesurer.</p>");
}
function cpModels(){
  return cpBox("Mistral Nano 95B",`<div class="cpModel">${logo}<div><strong>NemoChonk Nano 95B-A7B Preview</strong><p>7 milliards de paramètres actifs par token · BF16 / MXFP4 · 2 fichiers GGUF de 54,04 Gio au total</p></div></div>
    <p>Les mesures proviennent de llama.cpp avec un contexte de 2 048 tokens et un budget de raisonnement de 32 tokens. Le chat fonctionne en simulation. Aucun serveur d’inférence n’est relié à Studio.</p>`,
    '<span class="cpTag">Inférence non connectée</span>')+
    cpBox("Mesures V3.4",cpTable(["Profil","Décodage","Premier token","Texte visible","Réponse complète","VRAM"],
      Object.values(profiles).map(p=>[p.name,cpNum(p.speed," tok/s"),cpNum(p.ttft," s",3),cpNum(p.first," s",3),cpNum(p.full," s",3),cpNum(p.vram," Gio")]))+
      "<p>Dix questions par profil. Neuf prompts A100 présentaient des erreurs d’encodage. La L4 utilisait un placement hybride.</p>",
    '<button data-act="bench" class="cpOut">Benchmarks '+ico("arrow",16)+'</button>');
}
function cpAgents(){
  const list=cpSnapshot.agents.filter(a=>cpAgentFilter==="all"||(cpAgentFilter==="test")===a.test);
  const sum=k=>list.length&&list.every(a=>a[k]!=null)?list.reduce((v,a)=>v+a[k],0):null;
  const opts=[["all","Toutes les interventions"],["real","Réelles"],["test","Tests"]].map(([v,l])=>`<option value="${v}" ${cpAgentFilter===v?"selected":""}>${l}</option>`).join("");
  return `<div class="cpPick"><select aria-label="Type d’intervention" id="cpAgentFilter">${opts}</select></div>`+
    cpGrid(cpCard("brain","Résultats Astra",list.length,"Événements AGENT_RESULT"),cpCard("check","Validés",list.filter(a=>a.result==="valid").length,"Dans la sélection","green"),cpCard("code","Tokens en entrée",sum("tokens_in"),"Cumul documenté"),cpCard("code","Tokens en sortie",sum("tokens_out"),"Cumul documenté"))+
    cpBox("Interventions d’Astra",cpTable(["Paris","Source","Modèle","Effort","Déclencheur","Action","Résultat","Entrée","Sortie","Durée"],list.map(a=>[cpTime(a.at),a.test?"Test":"Réelle",a.model,a.effort,a.trigger,a.action,a.result,a.tokens_in,a.tokens_out,cpNum(a.duration," s")]))+
    "<p>Cette vue n’appelle aucun agent. Les totaux de tokens restent vides si des valeurs manquent.</p>");
}
