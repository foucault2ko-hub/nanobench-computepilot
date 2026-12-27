const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = n => fs.readFileSync(path.join(__dirname, '../src', n+'.js'), 'utf8').replace(/^export /gm, '');
function boot(raw={},preview=false){
  let now=100000;
  const nodes=new Map();
  function $(id){
    if(!nodes.has(id)) nodes.set(id,{value:'',classList:{remove(){}},focus(){},style:{},removeAttribute(){}});
    return nodes.get(id);
  }
  const context=vm.createContext({
    $, raw, cpPreview:preview, Date:{now:()=>now},structuredClone,
    document:{addEventListener(){},querySelector(){return {}}},d:{addEventListener(){}},
    window:{addEventListener(){}},setInterval(){},clearTimeout(){},
    fmt:x=>x,clock:x=>x,ico:()=>'',row:(l,v)=>l+v,perf(){},render(){},save(){},toast(){},
    recent(){},resize(){},hidePanels(){},all:()=>[],reply:()=>'ok',getComputedStyle(){return {display:"flex"}},
    AbortSignal,performance
  });
  const run=code=>vm.runInContext(code,context);
  run(source('config')+';let S=normalize(raw),start=null,stopped=0,contextCost=0,last=0,stream=null,cur=null,samples=[],sampleOwner,storageWarning="",timer;const gpu=()=>profiles[S.profile],active=()=>start!==null;');
  run(source('session'));
  run(source('conversations'));
  run(source('monitor').split('\n').slice(1).join('\n'));
  run('cpShow = route => { cpPage=route; }');
  run(source('app'));
  return {run,$,wait(ms){now+=ms;run("tick()")}};
}
test('ouverture puis 10 minutes sans action, ancien réglage auto ignoré',()=>{
  const s=boot({auto:true,initial:186.05,spent:0.037});
  s.wait(600000);
  assert.equal(s.run('active()'),false);
  assert.equal(s.run('S.spent'),0.037);
  assert.equal(s.run('nowCost()'),0);
  assert.equal(s.$('state').textContent,'Arrêtée');
  assert.equal(s.$('clock').innerHTML,'0');
});
test('retour au chat dans l’aperçu, même avec démarrage à l’envoi activé',()=>{
  const s=boot({startOnSend:true},true);
  s.run('cpLeave()');s.wait(30000);
  assert.equal(s.run('active()'),false);
  assert.equal(s.run('S.spent+nowCost()'),0);
  s.run('send("Bonjour")');
  assert.equal(s.run('active()'),true);
});
test('aucun envoi ni changement de profil ne démarre le compteur par défaut',()=>{
  const s=boot();
  s.run('send("Bonjour"); configure("profile","l");');
  s.wait(30000);
  assert.equal(s.run('active()'),false);
  assert.equal(s.$('bal').textContent,200);
});
test('le lancement manuel facture uniquement le budget fictif, arrêt stable',()=>{
  const s=boot();
  s.run('toggle()');s.wait(10000);
  const c=s.run('nowCost()');
  assert.ok(Math.abs(c-13.1*10/3600)<1e-8);
  s.run('toggle()');s.wait(60000);
  assert.equal(s.run('S.spent'),c);
  assert.equal(s.run('nowCost()'),0);
  assert.equal(s.run('active()'),false);
});
test('un changement de carte arrête la simulation déjà lancée',()=>{
  const s=boot();
  s.run('toggle()');s.wait(30000);
  s.run('configure("profile","l")');
  assert.equal(s.run('active()'),false);
  assert.equal(s.run('S.profile'),'l');
  assert.ok(s.run('S.spent')>0);
});
