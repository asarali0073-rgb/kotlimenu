// Run with node --test services/test/saas.test.js (local, isolated JSON store).
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {addMonths}=require('../common/billing');
test('month end in Pakistan time',()=>{
  assert.equal(addMonths('2024-08-30T20:00:00Z',6),'2025-02-27T20:00:00.000Z');
});
test('isolated owners, live menus, trial expiry and renewal',async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'km-test-'));
  Object.assign(process.env,{DATA_DIR:dir,DATABASE_URL:'',S3_BUCKET:'',JWT_SECRET:require('node:crypto').randomUUID(),
    ADMIN_EMAIL:'admin@example.test',ADMIN_PASSWORD:'test-admin-only'});
  const server=require('../common/server');
  const servers=[],urls={};
  t.after(()=>{
    for(const s of servers){s.close();s.closeAllConnections();}
    fs.rmSync(dir,{recursive:true,force:true});
  });
  const ready={};
  const wait=port=>new Promise(resolve=>{ready[port]=resolve;});
  const listen=server.listen;
  server.listen=(app,name,port)=>{
    const original=app.listen.bind(app);
    app.listen=()=>{const s=original(0,'127.0.0.1',()=>{
      urls[port]='http://127.0.0.1:'+s.address().port;
      ready[port]();
    });servers.push(s);};
    listen(app,name,port);
  };
  const started=Promise.all([4001,4002,4004].map(wait));
  require('../auth-service');require('../restaurant-service');require('../notification-service');
  await started;
  process.env.RESTAURANT_SERVICE_URL=urls[4002];
  const menuReady=wait(4003);require('../menu-service');await menuReady;
  async function request(port,url,status,cookie='',body,method=body?'POST':'GET'){
    const form=body instanceof FormData;
    const res=await fetch(urls[port]+'/api/'+url,{method,headers:{cookie,...form?{}:{'Content-Type':'application/json'}},body:form?body:JSON.stringify(body)});
    assert.equal(res.status,status,method+' '+url+' ('+res.status+')');
    if(url.startsWith('auth/') && res.ok) return res.headers.get('set-cookie').split(';')[0];
    return res.json().catch(()=>null);
  }
  const profile={name:'Test Cafe',category:'cafe',email:'owner@example.test',contact:'03001234567',password:'test-only-123'};
  const a=await request(4001,'auth/register',201,'',profile);
  await request(4001,'auth/register',409,'',profile);
  const b=await request(4001,'auth/register',201,'',{...profile,category:'restaurant',email:'other@example.test',contact:'03111234567'});
  const admin=await request(4001,'auth/login',200,'',{email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD});
  const route='restaurants/REST001';
  const r=await request(4002,route,200,a);
  assert.equal(r.contact,'+923001234567');
  assert.ok(Math.abs(Date.parse(r.expiresAt)-Date.parse(addMonths(r.createdAt,2)))<1000);
  await request(4002,'restaurants',403,a);
  await request(4002,route,403,b,profile,'PATCH');
  await request(4002,route+'/subscription',403,a,{active:true},'PATCH');
  await request(4002,route,200,a,{...profile,offer:'Tea for two'},'PATCH');
  assert.equal((await request(4002,'public/'+route,200)).offer,'Tea for two');
  const upload=()=>{const f=new FormData();f.append('file',new Blob([Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64')],{type:'image/png'}),'menu.png');return f;};
  await request(4003,route+'/menu',403,b,upload());
  await request(4003,route+'/menu',201,a,upload());
  await request(4003,route+'/menu',201,a,upload());
  await request(4003,'media/1',404,b);
  await request(4003,route+'/menu/1',200,a,{},'PATCH');
  await request(4003,route+'/menu/1',403,b,undefined,'DELETE');
  const pay={amount:4500,months:6,reference:'receipt-1'};
  await request(4002,route+'/payments',403,a,pay);
  const entry=await request(4002,route+'/payments',201,admin,pay);
  assert.equal(entry.endsAt,addMonths(r.expiresAt,6));
  await request(4002,route+'/payments',409,admin,pay);
  const display=()=>request(4003,'display/REST001',200);
  assert.equal((await display()).menu.id,1);
  const store=require('../common/store');
  const fixture=await store.getRestaurant('REST001');
  fixture.expires_at=new Date(Date.now()-1000).toISOString();
  const {checkExpiry}=require('../restaurant-service');
  await checkExpiry();
  await checkExpiry();
  const alerts=await request(4004,'notifications/activity',200,admin);
  assert.equal(alerts.filter(x=>x.action==='Subscription Ended').length,1);
  assert.equal((await display()).menu,null);
  assert.equal((await display()).restaurant.expired,true);
  await request(4003,'media/1',404);
  await request(4002,'public/'+route,404);
  await request(4002,route+'/subscription',409,admin,{active:true},'PATCH');
  await request(4002,route+'/payments',201,admin,{...pay,reference:'receipt-2'});
  assert.equal((await display()).menu.id,1);
  assert.equal((await request(4002,route,200,a)).payments.length,2);
  await request(4003,route+'/menu/1',200,a,undefined,'DELETE');
  assert.equal((await display()).menu,null);
});
