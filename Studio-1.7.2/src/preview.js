// Relevés transmis le 20 décembre, heure de Paris. Les heures manquantes restent nulles.
(()=>{
  const t=h=>Date.parse('2026-12-20T'+h+'+01:00')/1000;
  const night=['01:43:12','02:20:59','02:59:16','03:36:37','04:02:13','04:37:07','05:12:16','05:52:17','06:18:59','06:54:31','07:20:18','07:50:11'];
  const day=['09:17:46','09:18:47'];
  function series(hours,durations){
    return Array.from({length:12},(_,i)=>({gpu:"G4",at:hours[i]?t(hours[i]):null,code:503,success:false,duration:durations[i]??null}));
  }
  const usage={at:t('15:52:07'),balance:186.05,sessions:0,rate:0,recent:false};
  const common={gpu:'G4',mode:'real',budget:10,spent:0,armed:null,session:null};
  return {
    studio:'1.7', now:t('16:01:09'),sources:{},balance:usage,sessions:usage,
    eligibility:{at:t('09:10:00'),states:{G4:'éligible',A100:'éligible',L4:'éligible',T4:'éligible',H100:'inéligible',V5E1:'éligible',V6E1:'éligible'}},
    agents:[],
    campaigns:[
      {...common,key:'day',source:'jour',created:t('09:17:43'),name:'blackwell-jour-20261220',state:'WAITING',limit:16,due:t('16:52:08'),usage,attempts:series(day,[32.13,32.12]),events:[[usage.at,'USAGE']]},
      {...common,key:'night',source:'archive',created:t('01:43:10'),name:'blackwell-20261220',state:'EXHAUSTED',limit:12,usage:{...usage,at:t('07:50:45')},attempts:series(night,[32.24,31.73,31.68,31.65,31.66,31.42,31.70,31.69,31.67,31.63,31.66,31.67]),events:[[t('07:50:45'),'EXHAUSTED']]}
    ]
  };
})()
