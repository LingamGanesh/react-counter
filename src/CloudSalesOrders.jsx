import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from './services/founderosApi.js';
import VoiceField from './VoiceField.jsx';

export default function CloudSalesOrders() {
  const [orders,setOrders]=useState([]);
  const [retailers,setRetailers]=useState([]);
  const [products,setProducts]=useState([]);
  const [form,setForm]=useState({orderNumber:'',retailerId:'',productId:'',quantity:'1',unitPrice:'',notes:''});
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');

  const load=useCallback(async()=>{
    setBusy(true);setError('');
    try{
      const [o,r,p]=await Promise.all([
        apiRequest('/sales-orders?limit=100'),
        apiRequest('/retailers?limit=100'),
        apiRequest('/products?limit=100')
      ]);
      setOrders(o.data||[]);setRetailers(r.data||[]);setProducts(p.data||[]);
      setForm(old=>({...old,retailerId:old.retailerId||(r.data?.[0]?._id||''),productId:old.productId||(p.data?.[0]?._id||'')}));
    }catch(err){setError(err.message);}
    finally{setBusy(false);}
  },[]);
  useEffect(()=>{load();},[load]);

  const selectedProduct=products.find(item=>item._id===form.productId);
  async function createOrder(event){
    event.preventDefault();setBusy(true);setError('');setNotice('');
    try{
      const created=await apiRequest('/sales-orders',{method:'POST',body:JSON.stringify({
        orderNumber:form.orderNumber,retailerId:form.retailerId,notes:form.notes,
        lines:[{productId:form.productId,quantity:Number(form.quantity),unit:selectedProduct.baseUnit,unitPrice:Number(form.unitPrice)}]
      })});
      await apiRequest('/sales-orders/'+created.data._id+'/submit',{method:'POST'});
      setNotice('Order submitted for manager approval. Stock is not reserved yet.');
      setForm(old=>({...old,orderNumber:'',quantity:'1',unitPrice:'',notes:''}));
      await load();
    }catch(err){setError(err.message);}
    finally{setBusy(false);}
  }

  async function act(order,action){
    let body;
    if(action==='reject'){
      const reason=window.prompt('Enter rejection reason (required):');
      if(reason===null)return;
      body=JSON.stringify({reason});
    }
    setBusy(true);setError('');setNotice('');
    try{
      await apiRequest('/sales-orders/'+order._id+'/'+action,{method:'POST',...(body?{body}:{})});
      setNotice('Order '+order.orderNumber+': '+action.replaceAll('_',' ')+' completed.');
      await load();
    }catch(err){setError(err.message);}
    finally{setBusy(false);}
  }

  return <section className="cloud-sales">
    <div className="cloud-list-head"><div><h2>Retailer Sales Orders</h2><p>Create orders, request approval and track fulfilment.</p></div><button className="cloud-secondary" type="button" onClick={load} disabled={busy}>Refresh</button></div>
    <div className="cloud-warning"><b>Stock control</b><span>Orders reserve stock only after manager approval. Fulfilment deducts reserved stock. Payments, invoices and delivery proof are not included yet.</span></div>
    {error&&<p className="cloud-error">{error}</p>}{notice&&<p className="cloud-success">{notice}</p>}
    <div className="cloud-layout">
      <form className="cloud-form" onSubmit={createOrder}>
        <h2>Create retailer order</h2>
        <label>Order number<VoiceField required minLength="2" maxLength="40" value={form.orderNumber} onChange={e=>setForm({...form,orderNumber:e.target.value})} placeholder="SO-2026-0001"/></label>
        <label>Retailer<select required value={form.retailerId} onChange={e=>setForm({...form,retailerId:e.target.value})}><option value="">Select retailer</option>{retailers.map(r=><option key={r._id} value={r._id}>{r.shopName}{r.mandal?' · '+r.mandal:''}</option>)}</select></label>
        <label>Product<select required value={form.productId} onChange={e=>setForm({...form,productId:e.target.value})}><option value="">Select product</option>{products.map(p=><option key={p._id} value={p._id}>{p.name+' · '+p.baseUnit}</option>)}</select></label>
        {selectedProduct&&<small>Inventory unit: {selectedProduct.baseUnit}. Order quantity must use this unit.</small>}
        <label>Quantity<input required type="number" min="0.000001" step="any" value={form.quantity} onChange={e=>setForm({...form,quantity:e.target.value})}/></label>
        <label>Selling price per {selectedProduct?.baseUnit||'unit'} (INR)<input required type="number" min="0" step="0.01" value={form.unitPrice} onChange={e=>setForm({...form,unitPrice:e.target.value})}/></label>
        <label>Notes<VoiceField multiline rows={3} maxLength="2000" value={form.notes} onChange={e=>setForm({...form,notes:e.target.value})}/></label>
        <button className="cloud-primary" disabled={busy||!retailers.length||!products.length}>{busy?'Please wait…':'Create & submit for approval'}</button>
        {(!retailers.length||!products.length)&&<p className="cloud-note">Add at least one active retailer and product before creating an order.</p>}
      </form>
      <div className="cloud-list">
        <h2>Order register</h2>
        {busy&&<p className="cloud-muted">Loading…</p>}
        {!orders.length&&!busy&&<div className="cloud-empty"><b>No sales orders yet</b><p>Orders created above will appear here.</p></div>}
        {orders.map(order=><article className="cloud-order-card" key={order._id}>
          <div className="cloud-order-top"><div><b>{order.orderNumber}</b><p>{order.retailerId?.shopName||'Retailer'} · {new Date(order.createdAt).toLocaleDateString()}</p></div><span className="cloud-order-status">{order.status.replaceAll('_',' ')}</span></div>
          <div className="cloud-order-lines">{order.lines.map(line=><p key={line._id}>{line.productName+' · '+line.quantity+' '+line.unit+' × ₹'+line.unitPrice.toFixed(2)}</p>)}</div>
          <strong>Subtotal: ₹{order.subtotal.toFixed(2)}</strong>
          <div className="cloud-order-actions">
            {order.status==='pending_approval'&&<><button type="button" className="cloud-primary" disabled={busy} onClick={()=>act(order,'approve')}>Approve & reserve stock</button><button type="button" className="cloud-secondary" disabled={busy} onClick={()=>act(order,'reject')}>Reject</button></>}
            {order.status==='approved'&&<button type="button" className="cloud-primary" disabled={busy} onClick={()=>act(order,'fulfill')}>Mark fulfilled</button>}
            {['draft','pending_approval','approved'].includes(order.status)&&<button type="button" className="cloud-archive" disabled={busy} onClick={()=>act(order,'cancel')}>Cancel</button>}
          </div>
        </article>)}
      </div>
    </div>
  </section>;
}
