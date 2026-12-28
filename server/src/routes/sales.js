import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { requireWorkspace } from '../middleware/workspace.js';
import { Retailer } from '../models/Retailer.js';
import { Product } from '../models/Product.js';
import { InventoryItem } from '../models/InventoryItem.js';
import { SalesOrder } from '../models/SalesOrder.js';
import { recordAudit } from '../services/audit.js';

export const salesRouter = Router();
salesRouter.use(requireAuth, requireWorkspace);

const id = z.string().regex(/^[a-f0-9]{24}$/i);
const scope = req => ({ businessId: req.auth.businessId });
const createSchema = z.object({
  orderNumber: z.string().trim().min(2).max(40),
  retailerId: id,
  notes: z.string().max(2000).optional(),
  lines: z.array(z.object({
    productId: id,
    quantity: z.number().finite().positive(),
    unit: z.string().trim().min(1).max(32),
    unitPrice: z.number().finite().min(0)
  }).strict()).min(1).max(200)
}).strict();

salesRouter.get('/sales-orders', async (req,res,next) => {
  try {
    const filter = { ...scope(req) };
    if (['draft','pending_approval','approved','rejected','fulfilled','cancelled'].includes(req.query.status)) filter.status=req.query.status;
    if (typeof req.query.retailerId === 'string' && id.safeParse(req.query.retailerId).success) filter.retailerId=req.query.retailerId;
    const page=Math.max(1,Math.min(10000,Number.parseInt(req.query.page||'1',10)||1));
    const limit=Math.max(1,Math.min(100,Number.parseInt(req.query.limit||'25',10)||25));
    const [data,total]=await Promise.all([
      SalesOrder.find(filter).populate('retailerId','shopName mandal village').sort({createdAt:-1}).skip((page-1)*limit).limit(limit).lean(),
      SalesOrder.countDocuments(filter)
    ]);
    res.json({data,pagination:{page,limit,total,pages:Math.ceil(total/limit)}});
  } catch(error){next(error);}
});

salesRouter.post('/sales-orders', requireRole('owner','admin','manager','sales'), async(req,res,next)=>{
  try {
    const parsed=createSchema.safeParse(req.body);
    if(!parsed.success) return res.status(400).json({error:{code:'VALIDATION_ERROR',details:parsed.error.flatten()}});
    const retailer=await Retailer.findOne({_id:parsed.data.retailerId,...scope(req),status:'active'}).lean();
    if(!retailer) return res.status(400).json({error:{code:'INVALID_RETAILER',message:'Retailer must be active in this workspace'}});
    const productIds=[...new Set(parsed.data.lines.map(line=>line.productId))];
    const products=await Product.find({_id:{$in:productIds},...scope(req),status:'active'}).select('_id name sku baseUnit').lean();
    if(products.length!==productIds.length) return res.status(400).json({error:{code:'INVALID_PRODUCT',message:'Every order product must be active in this workspace'}});
    const byId=new Map(products.map(product=>[String(product._id),product]));
    for (const line of parsed.data.lines) {
      const product=byId.get(line.productId);
      if (line.unit !== product.baseUnit) return res.status(400).json({error:{code:'UNIT_MISMATCH',message:`Order unit for ${product.name} must match its catalogue base unit (${product.baseUnit})`}});
      if (!Number.isFinite(line.quantity * line.unitPrice)) return res.status(400).json({error:{code:'INVALID_LINE_TOTAL',message:'Order line total exceeds supported numeric range'}});
    }
    const lines=parsed.data.lines.map(line=>{
      const product=byId.get(line.productId);
      return {...line,productName:product.name,sku:product.sku||'',lineTotal:line.quantity*line.unitPrice};
    });
    const subtotal=lines.reduce((sum,line)=>sum+line.lineTotal,0);
    if (!Number.isFinite(subtotal)) return res.status(400).json({error:{code:'INVALID_SUBTOTAL',message:'Order subtotal exceeds supported numeric range'}});
    const order=await SalesOrder.create({...parsed.data,lines,subtotal,...scope(req),createdBy:req.auth.sub,status:'draft'});
    await recordAudit({...scope(req),actorId:req.auth.sub,action:'create',entityType:'SalesOrder',entityId:order._id,summary:`Created draft sales order ${order.orderNumber}`});
    res.status(201).json({data:order,note:'Draft order created. Stock is not reserved until approval.'});
  } catch(error){
    if(error?.code===11000) return res.status(409).json({error:{code:'DUPLICATE_ORDER_NUMBER',message:'Order number already exists in this workspace'}});
    next(error);
  }
});

salesRouter.post('/sales-orders/:id/submit',requireRole('owner','admin','manager','sales'),async(req,res,next)=>{
  try{
    if(!id.safeParse(req.params.id).success) return res.status(400).json({error:{code:'INVALID_ID'}});
    const order=await SalesOrder.findOneAndUpdate({_id:req.params.id,...scope(req),status:'draft'},{$set:{status:'pending_approval',submittedAt:new Date()}},{new:true,runValidators:true});
    if(!order) return res.status(409).json({error:{code:'INVALID_ORDER_STATE',message:'Only draft orders can be submitted'}});
    await recordAudit({...scope(req),actorId:req.auth.sub,action:'submit',entityType:'SalesOrder',entityId:order._id,summary:`Submitted sales order ${order.orderNumber}`});
    res.json({data:order});
  }catch(error){next(error);}
});

salesRouter.post('/sales-orders/:id/approve',requireRole('owner','admin','manager'),async(req,res,next)=>{
  if(!id.safeParse(req.params.id).success) return res.status(400).json({error:{code:'INVALID_ID'}});
  const session=await mongoose.startSession();
  try{
    let approved;
    await session.withTransaction(async()=>{
      const order=await SalesOrder.findOne({_id:req.params.id,...scope(req),status:'pending_approval'}).session(session);
      if(!order){const error=new Error('Only pending orders can be approved');error.statusCode=409;error.code='INVALID_ORDER_STATE';throw error;}
      for(const line of order.lines){
        const stock=await InventoryItem.findOne({...scope(req),productId:line.productId,warehouseCode:'MAIN'}).session(session);
        const available=stock ? stock.quantityOnHand-stock.quantityReserved : 0;
        if(!stock || available+1e-9<line.quantity){const error=new Error(`Insufficient available stock for ${line.productName}; available: ${Math.max(0,available)} ${line.unit}`);error.statusCode=409;error.code='INSUFFICIENT_STOCK';throw error;}
        stock.quantityReserved+=line.quantity;
        await stock.save({session});
      }
      order.status='approved';order.approvedAt=new Date();await order.save({session});approved=order;
      await recordAudit({...scope(req),actorId:req.auth.sub,action:'approve',entityType:'SalesOrder',entityId:order._id,summary:`Approved sales order ${order.orderNumber} and reserved stock`,session});
    });
    res.json({data:approved,note:'Stock reserved in MAIN warehouse. No delivery or retailer payment has been recorded.'});
  }catch(error){next(error);}finally{await session.endSession();}
});

salesRouter.post('/sales-orders/:id/reject',requireRole('owner','admin','manager'),async(req,res,next)=>{
  try{
    if(!id.safeParse(req.params.id).success) return res.status(400).json({error:{code:'INVALID_ID'}});
    const reason=z.string().trim().min(3).max(500).safeParse(req.body?.reason);
    if(!reason.success) return res.status(400).json({error:{code:'VALIDATION_ERROR',message:'A rejection reason of 3–500 characters is required'}});
    const order=await SalesOrder.findOneAndUpdate({_id:req.params.id,...scope(req),status:'pending_approval'},{$set:{status:'rejected',rejectionReason:reason.data}},{new:true,runValidators:true});
    if(!order) return res.status(409).json({error:{code:'INVALID_ORDER_STATE',message:'Only pending orders can be rejected'}});
    await recordAudit({...scope(req),actorId:req.auth.sub,action:'reject',entityType:'SalesOrder',entityId:order._id,summary:`Rejected sales order ${order.orderNumber}`});
    res.json({data:order});
  }catch(error){next(error);}
});

salesRouter.post('/sales-orders/:id/fulfill',requireRole('owner','admin','manager'),async(req,res,next)=>{
  if(!id.safeParse(req.params.id).success) return res.status(400).json({error:{code:'INVALID_ID'}});
  const session=await mongoose.startSession();
  try{
    let fulfilled;
    await session.withTransaction(async()=>{
      const order=await SalesOrder.findOne({_id:req.params.id,...scope(req),status:'approved'}).session(session);
      if(!order){const error=new Error('Only approved orders can be fulfilled');error.statusCode=409;error.code='INVALID_ORDER_STATE';throw error;}
      for(const line of order.lines){
        const stock=await InventoryItem.findOne({...scope(req),productId:line.productId,warehouseCode:'MAIN'}).session(session);
        if(!stock || stock.quantityReserved+1e-9<line.quantity || stock.quantityOnHand+1e-9<line.quantity){const error=new Error(`Reserved stock is no longer sufficient for ${line.productName}`);error.statusCode=409;error.code='RESERVATION_MISMATCH';throw error;}
        stock.quantityReserved-=line.quantity;stock.quantityOnHand-=line.quantity;stock.lastMovementAt=new Date();await stock.save({session});
      }
      order.status='fulfilled';order.fulfilledAt=new Date();await order.save({session});fulfilled=order;
      await recordAudit({...scope(req),actorId:req.auth.sub,action:'fulfill',entityType:'SalesOrder',entityId:order._id,summary:`Fulfilled sales order ${order.orderNumber}; stock deducted`,session});
    });
    res.json({data:fulfilled,note:'Stock deducted. This records fulfilment only; it does not create an invoice, delivery proof or payment.'});
  }catch(error){next(error);}finally{await session.endSession();}
});

salesRouter.post('/sales-orders/:id/cancel',requireRole('owner','admin','manager'),async(req,res,next)=>{
  if(!id.safeParse(req.params.id).success) return res.status(400).json({error:{code:'INVALID_ID'}});
  const session=await mongoose.startSession();
  try{
    let cancelled;
    await session.withTransaction(async()=>{
      const order=await SalesOrder.findOne({_id:req.params.id,...scope(req),status:{$in:['draft','pending_approval','approved']}}).session(session);
      if(!order){const error=new Error('Only draft, pending or approved orders can be cancelled');error.statusCode=409;error.code='INVALID_ORDER_STATE';throw error;}
      if(order.status==='approved'){
        for(const line of order.lines){
          const stock=await InventoryItem.findOne({...scope(req),productId:line.productId,warehouseCode:'MAIN'}).session(session);
          if(!stock || stock.quantityReserved+1e-9<line.quantity){const error=new Error('Stock reservation mismatch; cancellation was not applied');error.statusCode=409;error.code='RESERVATION_MISMATCH';throw error;}
          stock.quantityReserved-=line.quantity;await stock.save({session});
        }
      }
      order.status='cancelled';order.cancelledAt=new Date();await order.save({session});cancelled=order;
      await recordAudit({...scope(req),actorId:req.auth.sub,action:'cancel',entityType:'SalesOrder',entityId:order._id,summary:`Cancelled sales order ${order.orderNumber}`,session});
    });
    res.json({data:cancelled,note:'Any stock reservation for this order was released.'});
  }catch(error){next(error);}finally{await session.endSession();}
});
