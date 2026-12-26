const {test}=require('node:test'),assert=require('node:assert/strict');
const {passportStats,achievements}=require('../src/lib/passport.ts');
test('unique museums vs visit dates, digital records are not visits, period and confirmed count',()=>{
 const j=[{mid:'a',kind:'visit',date:'25.12.2026',title:'Посещение'}, {mid:'a',kind:'visit',date:'25.12.2026',title:'Посещение',verified:true},{mid:'a',kind:'visit',date:'01.11.2026',title:'Посещение'},{mid:'b',kind:'tour',date:'25.12.2026',title:'A'}];
 const seen=['a/1','a/2'];const catalog=[{id:'a',city:'Москва',region:'Москва'},{id:'b',city:'Иваново',region:'Ивановская область'}];
 let x=passportStats(j,seen,{'a/1':'25.12.2026'},catalog,'all',new Date(2026,11,26));assert.deepEqual([x.visits,x.museums,x.verified,x.tours,x.exhibits,x.cities],[2,1,1,1,2,1]);
 x=passportStats(j,seen,{'a/1':'25.12.2026'},catalog,'month',new Date(2026,11,26));assert.equal(x.visits,1);assert.equal(x.exhibits,1);assert.equal(achievements(x).length,15);
});
