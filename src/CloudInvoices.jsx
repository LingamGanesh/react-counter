import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from './services/founderosApi.js';
import VoiceField from './VoiceField.jsx';

const inr = paise => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format((Number(paise) || 0) / 100);

export default function CloudInvoices() {
  const [orders, setOrders] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [form, setForm] = useState({ salesOrderId: '', invoiceNumber: '', taxTreatment: 'not_assessed', taxAmount: '', dueDate: '', notes: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setBusy(true); setError('');
    try {
      const [orderResult, invoiceResult] = await Promise.all([
        apiRequest('/sales-orders?status=fulfilled&limit=100'),
        apiRequest('/invoices?limit=100')
      ]);
      const alreadyInvoiced = new Set((invoiceResult.data || []).map(invoice => invoice.salesOrderId));
      setOrders((orderResult.data || []).filter(order => !alreadyInvoiced.has(order._id)));
      setInvoices(invoiceResult.data || []);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function issue(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    const body = {
      invoiceNumber: form.invoiceNumber,
      taxTreatment: form.taxTreatment,
      ...(form.taxTreatment === 'manual_tax_amount' ? { taxAmountPaise: Math.round(Number(form.taxAmount) * 100) } : {}),
      ...(form.dueDate ? { dueDate: form.dueDate } : {}),
      notes: form.notes
    };
    if (form.taxTreatment === 'manual_tax_amount' && (!Number.isFinite(Number(form.taxAmount)) || Number(form.taxAmount) <= 0 || !Number.isSafeInteger(body.taxAmountPaise))) {
      setError('Enter a positive manually determined tax amount in INR (up to 2 decimals).'); setBusy(false); return;
    }
    try {
      const result = await apiRequest('/invoices/from-sales-order/' + form.salesOrderId, { method: 'POST', body: JSON.stringify(body) });
      setNotice('Invoice ' + result.data.invoiceNumber + ' issued. No customer payment has been recorded.');
      setForm({ salesOrderId: '', invoiceNumber: '', taxTreatment: 'not_assessed', taxAmount: '', dueDate: '', notes: '' });
      await load();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return <section className="cloud-invoices">
    <div className="cloud-list-head"><div><h2>Retailer invoices</h2><p>Issue an invoice snapshot only from a fulfilled sales order.</p></div><button className="cloud-secondary" type="button" onClick={load} disabled={busy}>Refresh</button></div>
    <div className="cloud-warning"><b>Tax and legal review</b><span>FounderOS does not infer GST rates or decide legal invoice requirements. “Not assessed” is not a statutory tax invoice. Confirm applicable treatment with your accountant before issuing documents for real transactions.</span></div>
    {error && <p className="cloud-error">{error}</p>}{notice && <p className="cloud-success">{notice}</p>}
    <div className="cloud-layout">
      <form className="cloud-form" onSubmit={issue}>
        <h2>Issue retailer invoice</h2>
        <label>Fulfilled sales order<select required value={form.salesOrderId} onChange={e => setForm({ ...form, salesOrderId: e.target.value })}><option value="">Select fulfilled order</option>{orders.map(order => <option key={order._id} value={order._id}>{order.orderNumber} · {order.retailerId?.shopName || 'Retailer'} · ₹{Number(order.subtotal).toFixed(2)}</option>)}</select></label>
        {!orders.length && <small>No uninvoiced fulfilled orders available.</small>}
        <label>Invoice number<VoiceField required minLength="2" maxLength="40" value={form.invoiceNumber} onChange={e => setForm({ ...form, invoiceNumber: e.target.value })} placeholder="INV-2027-0001"/></label>
        <label>Tax treatment<select value={form.taxTreatment} onChange={e => setForm({ ...form, taxTreatment: e.target.value, taxAmount: '' })}><option value="not_assessed">Not assessed (not a tax invoice)</option><option value="no_tax">No tax (confirmed by business)</option><option value="manual_tax_amount">Manually determined tax amount</option></select></label>
        {form.taxTreatment === 'manual_tax_amount' && <label>Tax amount (₹)<input required type="number" min="0.01" step="0.01" value={form.taxAmount} onChange={e => setForm({ ...form, taxAmount: e.target.value })}/></label>}
        <label>Due date (optional)<input type="date" value={form.dueDate} onChange={e => setForm({ ...form, dueDate: e.target.value })}/></label>
        <label>Notes<VoiceField multiline rows={3} maxLength="1000" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })}/></label>
        <button className="cloud-primary" disabled={busy || !orders.length}>{busy ? 'Please wait…' : 'Issue invoice'}</button>
        <p className="cloud-note">Issued invoices are immutable. A sales order can have only one invoice. Collections and payment status are not included in this step.</p>
      </form>
      <div className="cloud-list">
        <h2>Invoice register</h2>
        {busy && <p className="cloud-muted">Loading…</p>}
        {!invoices.length && !busy && <div className="cloud-empty"><b>No invoices issued</b><p>Fulfil a sales order first, then issue its invoice here.</p></div>}
        {invoices.map(invoice => <article className="cloud-order-card" key={invoice._id}>
          <div className="cloud-order-top"><div><b>{invoice.invoiceNumber}</b><p>{invoice.retailerSnapshot.shopName} · {new Date(invoice.invoiceDate).toLocaleDateString('en-IN')}</p></div><span className="cloud-order-status">issued</span></div>
          <p>Source order: {invoice.salesOrderNumber}</p>
          {invoice.lines.map((line, index) => <p key={index}>{line.description} · {line.quantity} {line.unit} × {inr(line.unitPricePaise)}</p>)}
          <div className="invoice-total-lines"><span>Subtotal <b>{inr(invoice.subtotalPaise)}</b></span><span>Tax ({invoice.taxTreatment.replaceAll('_', ' ')}) <b>{inr(invoice.taxAmountPaise)}</b></span><strong>Total <b>{inr(invoice.totalPaise)}</b></strong></div>
          {invoice.dueDate && <small>Due: {new Date(invoice.dueDate).toLocaleDateString('en-IN')}</small>}
          {invoice.taxTreatment === 'not_assessed' && <small className="cloud-note">Tax not assessed — not a statutory tax invoice.</small>}
        </article>)}
      </div>
    </div>
  </section>;
}
