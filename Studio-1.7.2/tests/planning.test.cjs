const {build}=require("../src/planning.js");
const assert=require("node:assert/strict");
const test=require("node:test");
const plan={gpu:"A100",minutes:30,budget:5,strategy:"backoff",attempts:12};
test("une demi-heure sur A100 dépasse 5 crédits",()=>{
  assert.equal(build(plan).estimated_credits,6.55);
  assert.equal(build(plan).exceeds_estimate,true);
  assert.equal(build({...plan,budget:6.55}).exceeds_estimate,false);
});
test("la G4 reste sans prix et sans autorisation",()=>{
  const g=build({...plan,gpu:"G4"});
  assert.equal(g.estimated_credits,null);
  assert.equal(g.authorized,false);
  assert.equal(g.draft,true);
});
test("L4, un seul essai, protections maintenues",()=>{
  const l=build({...plan,gpu:"L4",strategy:"once"});
  assert.equal(l.estimated_credits,1.365);
  assert.equal(l.max_attempts,1);
  assert.ok(l.require_watchdogs&&l.require_confirmation&&l.require_current_rate);
});
test("entrées invalides et inéligibilité",()=>{
  for(const field of [{budget:NaN},{minutes:0},{attempts:0},{budget:0.012},{gpu:"H100"},{strategy:"auto"}])
    assert.throws(()=>build({...plan,...field}));
  assert.throws(()=>build(plan,{A100:"inéligible"}));
});
