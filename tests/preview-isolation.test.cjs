'use strict';
// Application/data separation smoke test. Not a substitute for OS-level isolation.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),net=require('node:net'),crypto=require('node:crypto');
async function portFor(host){
  const sock=net.createServer();
  await new Promise((ok,fail)=>{sock.once('error',fail);sock.listen(0,host,ok)});
  const port=sock.address().port;
  await new Promise((ok,fail)=>sock.close(e=>e?fail(e):ok()));
  return port;
}
test('A, B and release: independent data, accounts, sessions and publication', {timeout:45000}, async()=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'museum-versions-'));
  const children=[];
  async function start(name,host){
    const dir=path.join(temp,name);fs.mkdirSync(dir);
    const port=await portFor(host),password=crypto.randomBytes(24).toString('hex');
    const child=spawn(process.execPath,['cabinet/server.cjs'],{
      env:{...process.env,HOST:host,PORT:String(port),HTTPS_PROXY_MODE:'0',MUSEUM_PUBLIC_ORIGIN:'',MUSEUM_DB:path.join(dir,'db.sqlite'),MUSEUM_MEDIA:path.join(dir,'media'),MUSEUM_ADMIN_PASSWORD:password},stdio:['ignore','pipe','pipe']
    });
    let logs='', cookie='';
    child.stderr.on('data',d=>{logs+=String(d)});
    const exited=new Promise(ok=>child.once('close',ok));children.push({child,exited});
    await new Promise((ok,fail)=>{
      const timer=setTimeout(()=>fail(new Error(name+' startup timeout: '+logs)),10000);
      child.once('error',e=>{clearTimeout(timer);fail(e)});
      child.once('exit',()=>{clearTimeout(timer);fail(new Error(name+' exited: '+logs))});
      child.stdout.on('data',d=>{if(String(d).includes('Museum cabinet')){clearTimeout(timer);ok()}});
    });
    const base='http://'+host+':'+port;
    const req=(url,method='GET',data,c=cookie)=>fetch(base+url,{method,signal:AbortSignal.timeout(5000),headers:{'Content-Type':'application/json',Cookie:c},...(data===undefined?{}:{body:JSON.stringify(data)})});
    const login=await req('/api/login','POST',{login:'admin',password},'');
    assert.equal(login.status,200,name+' login');cookie=login.headers.get('set-cookie').split(';')[0];
    return {name,password,cookie,req};
  }
  try{
    const a=await start('A','127.0.0.1'),b=await start('B','127.0.0.2'),r=await start('release','127.0.0.3');
    const all=[a,b,r];
    for(const x of all)for(const y of all)if(x!==y){
      assert.equal((await x.req('/api/me','GET',undefined,y.cookie)).status,401,x.name+' rejects '+y.name+' session');
      assert.equal((await x.req('/api/login','POST',{login:'admin',password:y.password},'')).status,401,x.name+' rejects '+y.name+' password');
    }
    const before=await Promise.all([a,r].map(async x=>await (await x.req('/api/me')).json()));
    const mid='isolated-preview-'+crypto.randomBytes(5).toString('hex');
    const create=await b.req('/api/museums','POST',{id:mid,name:'Synthetic B only',city:'Test',address:'Test',lat:55,lon:37});
    assert.equal(create.status,201);
    const draftUrl='/api/museum/'+mid+'/draft', publicUrl='/content/museums/'+mid+'/pack.json';
    const draft=await b.req(draftUrl);assert.equal(draft.status,200);
    const data=await draft.json();
    assert.equal((await b.req('/api/museum/'+mid+'/publish','POST',{revision:data.revision})).status,200);
    assert.equal((await b.req(publicUrl,'GET',undefined,'')).status,200);
    for(const [i,x] of [a,r].entries()){
      assert.equal((await x.req(draftUrl)).status,404);
      assert.equal((await x.req(publicUrl,'GET',undefined,'')).status,404);
      assert.deepEqual(await (await x.req('/api/me')).json(),before[i],x.name+' unchanged');
    }
  }finally{
    for(const {child} of children)child.kill();
    await Promise.all(children.map(({exited})=>exited));
    fs.rmSync(temp,{recursive:true,force:true});
  }
});
