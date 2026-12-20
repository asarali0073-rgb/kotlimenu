const {randomUUID, randomBytes} = require('node:crypto');
const {requireManager} = require('../common/auth');
const {active, mobile} = require('../common/billing');

function fail(status,message) {
  throw Object.assign(new Error(message),{status});
}

module.exports = function marketplace(app,store,wrap) {
  const base='/api/restaurants/:id';
  app.put(base+'/items',requireManager,wrap(async(req,res)=>{
    const shop=await store.getRestaurant(req.params.id);
    if(!shop) return res.sendStatus(404);
    const previous=shop.items||[];
    const {items,version}=req.body||{};
    if(!Array.isArray(items)||items.length>100) fail(400,'Use at most 100 items.');
    if(version!==JSON.stringify(previous)) fail(409,'Menu changed. Reload before editing.');
    const ids=new Set();
    const next=items.map(i=>{
      if(!i || typeof i.name!=='string'||!i.name.trim()||i.name.length>80||
        !Number.isSafeInteger(i.price)||i.price<1||i.price>1000000||typeof i.available!=='boolean')
        fail(400,'Enter an item name and a valid whole PKR price.');
      if(i.id && (!previous.some(p=>p.id===i.id)||ids.has(i.id))) fail(400,'Invalid item.');
      const id=i.id||randomUUID();
      ids.add(id);
      const photo=previous.find(p=>p.id===id)?.photo;
      return {id,name:i.name.trim(),price:i.price,available:i.available,...(photo?{photo}:{})};
    });
    if(previous.some(p=>p.photo&&!ids.has(p.id))) fail(400,'Remove the item photo first.');
    if(!await store.saveItems(shop.id,next,previous)) fail(409,'Menu changed. Please reload.');
    res.json(next);
  }));

  app.post('/api/public/restaurants/:id/orders',wrap(async(req,res)=>{
    const {lines,payment='WhatsApp'}=req.body||{};
    if(!['Cash on delivery','WhatsApp'].includes(payment)) fail(400,'Choose a payment method.');
    if(!Array.isArray(lines)||!lines.length||lines.length>100) fail(400,'Choose menu items.');
    const order=await store.placeOrder(req.params.id,shop=>{
      if(!shop||!active(shop)||shop.listed===false||!mobile(shop.contact)) fail(404,'Shop unavailable.');
      const seen=new Set();
      const items=lines.map(line=>{
        const item=(shop.items||[]).find(i=>i.id===line?.id && i.available);
        if(!item||item.price!==line.price) fail(409,'Menu changed. Reload to check prices and availability.');
        if(seen.has(item.id)||!Number.isInteger(line.quantity)||line.quantity<1||line.quantity>99)
          fail(400,'Check item quantities.');
        seen.add(item.id);
        return {name:item.name,price:item.price,quantity:line.quantity};
      });
      return {id:randomBytes(8).toString('hex').toUpperCase(),createdAt:new Date().toISOString(),
        status:'New',payment,items,total:items.reduce((sum,i)=>sum+i.price*i.quantity,0)};
    });
    res.status(201).json(order);
  }));

  app.patch(base+'/orders/:oid',requireManager,wrap(async(req,res)=>{
    const {status,previous}=req.body||{};
    const transitions={New:['Accepted','Declined'],Accepted:['Ready','Cancelled'],Ready:['Completed','Cancelled']};
    if(!Object.hasOwn(transitions,previous)||!transitions[previous].includes(status))
      fail(400,'Invalid order status.');
    if(!await store.setOrder(req.params.id,req.params.oid,status,previous))
      fail(409,'Order unavailable or already updated.');
    res.json({status});
  }));
};
