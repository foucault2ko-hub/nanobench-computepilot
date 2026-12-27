const StudioPlan=(()=>{
  // Les tarifs historiques ne servent qu'à estimer le coût du brouillon.
  const rates={G4:null,A100:13.10,L4:2.73};
  function build({gpu,minutes,budget,strategy,attempts},states={}){
    if(!Object.hasOwn(rates,gpu)||states[gpu]==="inéligible") throw Error("Ce GPU est exclu du plan.");
    if(!Number.isInteger(minutes)||minutes<1||minutes>1440) throw Error("Indique une durée de 1 à 1 440 minutes.");
    if(!Number.isFinite(budget)||budget<=0||budget>1e6||Math.abs(budget*100-Math.round(budget*100))>1e-6) throw Error("Indique un plafond positif avec deux décimales au maximum.");
    if(!["once","backoff"].includes(strategy)||!Number.isInteger(attempts)||attempts<1||attempts>100) throw Error("Indique entre 1 et 100 tentatives.");
    const price=rates[gpu], cost=price==null?null:minutes*price/60;
    return {
      format:"studio-plan/1",draft:true,authorized:false,gpu,model:"NemoChonk-Nano-95B-A7B-Preview",
      strategy,max_attempts:strategy==="once"?1:attempts,max_minutes:minutes,max_credits:budget,
      historical_rate:price,estimated_credits:cost==null?null:+cost.toFixed(5),
      exceeds_estimate:cost==null?null:cost-budget>1e-8,
      require_current_rate:true,require_confirmation:true,require_watchdogs:true
    };
  }
  return {rates,build};
})();
if(typeof module!=="undefined"&&module.exports) module.exports=StudioPlan;

function cpPlan(){
  modal("plan","Préparer une campagne",`<p>Ce brouillon reste local. Son export ne lance aucune demande Colab.</p>
    <div class="cpFields">
    <label>Accélérateur<select id="pGpu"><option value="G4">G4 · RTX PRO 6000</option><option>A100</option><option>L4</option></select></label>
    <label>Durée maximale (min)<input type="number" id="pMin" min="1" max="1440" value="30"></label>
    <label>Plafond (crédits)<input id="pCap" type="number" min=".01" step=".01" value="5"></label>
    <label>Stratégie<select id="pMode"><option value="backoff">Dès disponibilité</option><option value="once">Un seul essai</option></select></label>
    <label>Tentatives max.<input type="number" id="pCount" value="12" min="1" max="100"></label>
    </div><div class="cpQuote" role="status" id="pQuote"></div>
    <p>Modèle prévu · Mistral Nano 95B. Le tarif, les droits et les protections devront être vérifiés avant toute réservation.</p>
    <div class="actions"><button class="secondary" data-act="close">Fermer</button><button class="primary" id="pSave">${ico('download')}Exporter le plan JSON</button></div>`);
  const update=()=>{
    $("pCount").disabled=$("pMode").value==="once";
    $("pSave").disabled=true;
    try{
      const data=StudioPlan.build({gpu:$("pGpu").value,minutes:$("pMin").valueAsNumber,budget:$("pCap").valueAsNumber,strategy:$("pMode").value,attempts:$("pCount").disabled?1:$("pCount").valueAsNumber},cpSnapshot?.eligibility?.states);
      $("pQuote").textContent=data.historical_rate==null?"Tarif G4 inconnu. Coût à vérifier avant lancement.":
        `Estimation sur la durée maximale · ${fmt(data.estimated_credits,3)} cr à ${fmt(data.historical_rate)} cr/h.`+
        (data.exceeds_estimate?" Plafond dépassé. Réduis la durée ou ajuste le budget.":"");
      $("pSave").disabled=!!data.exceeds_estimate;
      return data;
    } catch(e){$("pQuote").textContent=e.message}
  };
  d.querySelector(".cpFields").oninput=update;
  $("pSave").onclick=()=>{
    const plan=update();
    if(plan&&!$("pSave").disabled) download("ComputePilot-"+plan.gpu+"-brouillon.json",JSON.stringify(plan,null,2));
  };
  update();
}
