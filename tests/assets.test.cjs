const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const QR=require('qrcode');
const {parseCode}=require('../src/lib/qr.ts');
const pack=require('../content/museums/tv/pack.json');
const voice=require('../src/data/voice.json');

test('Все записи пилота соответствуют текстам и имеют заголовок MP3',()=>{
 for(const e of pack.exhibits)for(const level of ['short','long','kid']){
   const key=e.id+'-'+level;
   assert.equal(voice[key]?.text,e.title+'. '+e.text[level],key);
   const sound=fs.readFileSync('public/voice/'+key+'.mp3');
   assert.ok(sound.length>1024&&(sound.toString('ascii',0,3)==='ID3'||sound[0]===255&&(sound[1]&224)===224),key);
 }
});

test('Для каждого экспоната генерируется QR и правильно читается адрес',()=>{
 for(const host of ['https://test-museum-rossii.netlify.app','https://muzei-rossii.netlify.app']){
  for(const e of pack.exhibits){
   const url=host+'/e/'+pack.museum.id+'/'+e.id;
   assert.ok(QR.create(url).modules.size>0);
   assert.deepEqual(parseCode(url,host),{museumId:pack.museum.id,exhibitId:e.id});
  }
 }
});
