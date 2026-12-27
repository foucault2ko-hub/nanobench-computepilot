const assert = require("node:assert/strict");
const test = require("node:test");
const {local,dedupe,byHour,timeline,summarize,campaignSummary} = require("../src/observations.js");
const row=(campaign,number,at,status=503,gpu='G4')=>({campaign,number,at,status,gpu});
const night=['01:43:12','02:20:59','02:59:16','03:36:37','04:02:13','04:37:07','05:12:16','05:52:17','06:18:59','06:54:31','07:20:18','07:50:11'].map((t,i)=>row('nuit',i+1,'2026-12-20T'+t+'+01:00'));
const day=Array.from({length:12},(_,i)=>row('jour',i+1,['2026-12-20T09:17:46+01:00','2026-12-20T09:18:47+01:00'][i]||null));
const next=row('jour',13,'2026-12-20T16:52:08+01:00','planned');
test("12 de nuit + 12 de jour, sans les copies SQLite ni le prochain essai",()=>{
 const [g]=byHour([...night,...day,...night,next]);
 assert.equal(g.total,24);assert.equal(g.unavailable,24);assert.equal(g.rate,0);
 assert.equal(g.slots[2].total,2);assert.equal(g.slots[9].total,2);assert.equal(g.slots[16].total,0);
 assert.equal(g.unknown.total,10);
});
test("absence de mesures et 0% restent distincts",()=>{
 const [a,g]=byHour(night,['A100']);assert.equal(a.rate,null);assert.equal(g.rate,0);assert.equal(g.slots[0].rate,null);
});
test("la réponse HTTP 200 préliminaire ne prouve aucune attribution",()=>{
 const sum=summarize([row('a',1,null,200),row('a',2,null,'assigned'),row('a',3,null,429),row('a',4,null,'pending')]);
 assert.equal(sum.total,3);assert.equal(sum.ok,1);assert.equal(sum.other,2);assert.equal(sum.pending,1);
});
test("conversion Europe/Paris indépendante du navigateur et changement d'heure",()=>{
 assert.equal(local('2026-12-19T23:15:00Z').day,'2026-12-20');
 assert.equal(local('2026-07-01T22:15:00Z').hour,0);
 assert.equal(local('2026-10-25T00:05:00Z').hour,2);
 assert.equal(local('2026-10-25T01:05:00Z').hour,2);
 assert.equal(local('2026-12-20T16:00:00'),null);assert.equal(local('bad'),null);
});
test("placement proportionnel au temps et séparation des points voisins",()=>{
 const t=timeline([...day,next],null,'2026-12-20T20:00:00+01:00',710);
 assert.equal(t.items.length,3);assert.equal(t.lanes,2);assert.equal(t.items[2].lane,0);
 assert.ok(Math.abs((t.items[1].pos-t.items[0].pos)*(t.end-t.start)-61000)<1e-6);
});
test("une tentative au changement d'heure et un jeu vide",()=>{
 assert.equal(timeline([],null,null).items.length,0);
 assert.equal(timeline([row('c',1,'2026-01-01T10:00:00Z')]).items[0].pos,0);
 assert.equal(dedupe([row('x',1,null),row('x',1,5)]).length,1);
});
test("campaignSummary sur journal vide et entrées invalides",()=>{
 const empty=campaignSummary([]);
 assert.deepEqual(empty,{total:0,last:null,consecutive503:0,limit:null,remaining:null,exceeded:false});
 assert.equal(campaignSummary(null,10).remaining,10);
 assert.equal(campaignSummary(undefined,10).total,0);
});
test("campaignSummary gère le succès et n'infère pas d'attribution depuis HTTP 200",()=>{
 const ok=campaignSummary([
  row('c',1,'2026-12-20T08:00:00+01:00',503,'G4'),
  {campaign:'c',number:2,at:'2026-12-20T09:15:30+01:00',code:200,success:true,status:'assigned',gpu:'A100'}
 ],5);
 assert.equal(ok.total,2);
 assert.equal(ok.consecutive503,0);
 assert.equal(ok.last.number,2);
 assert.equal(ok.last.gpu,'A100');
 assert.equal(ok.last.success,true);
 assert.equal(ok.last.paris.day,'2026-12-20');
 assert.equal(ok.last.paris.time,'09:15:30');
 assert.equal(ok.remaining,3);
 assert.equal(ok.exceeded,false);
 const prelim=campaignSummary([{campaign:'c',number:1,at:null,code:200,success:false,status:200,gpu:'G4'}]);
 assert.equal(prelim.last.success,false);
 assert.equal(prelim.last.code,200);
 const raw200=campaignSummary([row('c',1,null,200,'G4')]);
 assert.equal(raw200.last.success,false);
 const explicitFalse=campaignSummary([{campaign:'c',number:1,at:null,code:200,success:false,status:'assigned',gpu:'G4'}]);
 assert.equal(explicitFalse.last.success,false);
});
test("campaignSummary compte uniquement les 503 consécutifs en fin de journal et gère 429",()=>{
 const after429=campaignSummary([row('c',1,null,503),row('c',2,null,503),row('c',3,null,429,'L4')],10);
 assert.equal(after429.consecutive503,0);
 assert.equal(after429.last.code,429);
 assert.equal(after429.last.success,false);
 assert.equal(after429.last.gpu,'L4');
 const input=[row('c',1,null,503),row('c',2,null,429),row('c',3,null,503),row('c',4,null,'503'),row('c',5,null,503),next];
 const snapshot=input.slice();
 const streak=campaignSummary(input,10);
 assert.equal(streak.total,5);
 assert.equal(streak.consecutive503,3);
 assert.equal(streak.last.number,5);
 assert.equal(streak.remaining,5);
 assert.deepEqual(input,snapshot);
});
test("campaignSummary conserve l'ordre de séquence même si la dernière date manque ou n'a pas de fuseau",()=>{
 const missing=campaignSummary([row('c',1,'2026-12-20T10:00:00+01:00',503,'G4'),row('c',2,null,503,'G4')]);
 assert.equal(missing.last.number,2);
 assert.equal(missing.last.at,null);
 assert.equal(missing.last.paris,null);
 const naive=campaignSummary([row('c',1,'2026-12-20T10:00:00',503,'G4')]);
 assert.equal(naive.last.paris,null);
});
test("campaignSummary gère les plafonds inconnus, atteints et dépassés sans valeur négative",()=>{
 const list=[row('c',1,null,503),row('c',2,null,503),row('c',3,null,503)];
 for(const bad of [null,undefined,NaN,-1,Infinity,'12',4.5]){
  const r=campaignSummary(list,bad);
  assert.equal(r.limit,null);assert.equal(r.remaining,null);assert.equal(r.exceeded,false);
 }
 const exact=campaignSummary(list,3);
 assert.equal(exact.limit,3);assert.equal(exact.remaining,0);assert.equal(exact.exceeded,false);
 const over=campaignSummary(list,2);
 assert.equal(over.limit,2);assert.equal(over.remaining,0);assert.equal(over.exceeded,true);
 const zero=campaignSummary(list,0);
 assert.equal(zero.limit,0);assert.equal(zero.remaining,0);assert.equal(zero.exceeded,true);
});

test("les demandes en cours et les départs prévus ne remplacent pas le dernier résultat",()=>{
 const r=campaignSummary([{number:1,code:503,success:false},row('c',2,null,'pending'),next],4);
 assert.equal(r.last.number,1);
 assert.equal(r.consecutive503,1);
 assert.equal(r.remaining,3);
});

function renderCampaign(key, overrides={}) {
 const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
 const source=name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
 const context=vm.createContext({
   document:{getElementById:()=>({}),querySelector:()=>({}),querySelectorAll:()=>[]},
   setInterval(){},normalize:()=>({}),key,overrides
 });
 for(const name of ['ui','dialogs','observations','monitor','campaigns'])
  vm.runInContext(source(name),context,{filename:name+'.js'});
 const preview=vm.runInContext(source('preview'),context);
 context.cpData=preview;
 return vm.runInContext('cpSnapshot=cpData;cpSelected=key;Object.assign(cpCurrent(),overrides);cpCampaigns()',context);
}
test("l’extrait de jour distingue le dernier essai du dernier point daté",()=>{
 const html=renderCampaign('day');
 assert.match(html,/N° 12 · RTX PRO 6000 · G4 · Indisponible/);
 assert.match(html,/HTTP 503 · Heure non renseignée/);
 assert.match(html,/Dernier essai daté · N° 2 ·/);
 assert.match(html,/503 consécutives<\/span><strong>12<\/strong>/);
 assert.match(html,/Essais avant le plafond<\/span><strong>4<\/strong>/);
});
test("l’extrait de nuit présente le départ parisien et le plafond atteint",()=>{
 const html=renderCampaign('night');
 assert.match(html,/20\/12\/2026 07:50:11 · Paris/);
 assert.match(html,/Plafond atteint/);
 assert.doesNotMatch(html,/Heure non renseignée|id="cpDue"/);
});
test("affichage des données absentes et échappement des noms de GPU",()=>{
 const empty=renderCampaign('day',{attempts:[],limit:null,due:null});
 assert.match(empty,/Aucun essai enregistré/);
 assert.match(empty,/Plafond inconnu/);
 const html=renderCampaign('day',{attempts:[{gpu:'<exemple>',at:null,success:false,code:200}]});
 assert.match(html,/&lt;exemple&gt; · Échec/);
 assert.doesNotMatch(html,/<exemple>/);
});
test("les repères A100/L4 de dialogs et simulation restent alignés sur les médianes exactes",()=>{
 const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
 const source=name=>fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8');
 let modalHtml="";
 const context=vm.createContext({
  document:{getElementById:()=>({open:false,showModal(){},close(){},scrollTop:0,set innerHTML(v){modalHtml=v}}),querySelector:()=>({}),querySelectorAll:()=>[]},
  hidePanels(){},normalize:()=>({}),records:[],cmd:(a,t)=>t
 });
 for(const name of ['ui','dialogs','simulation'])
  vm.runInContext(source(name),context,{filename:name+'.js'});
 vm.runInContext('bench("compare")',context);
 assert.match(modalHtml,/57,72 cr/);
 assert.match(modalHtml,/51,05 cr/);
 assert.match(modalHtml,/5,43 fois celui de la L4/);
 assert.doesNotMatch(modalHtml,/57,71 cr|5,42 fois/);
 const simText=vm.runInContext('reply("Compare A100 et L4")',context);
 assert.match(simText,/5,43 fois/);
 assert.match(simText,/57,72 sur L4/);
 assert.doesNotMatch(simText,/5,42 fois|57,71 sur L4/);
});
