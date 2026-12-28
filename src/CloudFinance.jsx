import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest } from './services/founderosApi.js';
import VoiceField from './VoiceField.jsx';

const emptyForm = { direction: 'expense', amount: '', category: '', paymentMethod: 'cash', occurredAt: new Date().toISOString().slice(0, 10), reference: '', description: '' };
const rupees = (paise) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format((Number(paise) || 0) / 100);

export default function CloudFinance() {
  const [summary, setSummary] = useState({ incomePaise: 0, expensePaise: 0, netPaise: 0 });
  const [entries, setEntries] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = useCallback(async () => {
    setBusy(true); setError('');
    try {
      const [s, e] = await Promise.all([apiRequest('/cashbook/summary'), apiRequest('/cashbook?limit=50')]);
      setSummary(s.data || summary);
      setEntries(e.data || []);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  async function submit(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    const rupeeAmount = Number(form.amount);
    if (!Number.isFinite(rupeeAmount) || rupeeAmount <= 0 || !Number.isSafeInteger(Math.round(rupeeAmount * 100))) {
      setError('Enter a valid positive amount in INR (up to 2 decimal places).'); setBusy(false); return;
    }
    try {
      await apiRequest('/cashbook', { method: 'POST', body: JSON.stringify({
        direction: form.direction, amountPaise: Math.round(rupeeAmount * 100),
        category: form.category, paymentMethod: form.paymentMethod,
        occurredAt: form.occurredAt || undefined, reference: form.reference,
        description: form.description
      }) });
      setForm({ ...emptyForm, occurredAt: new Date().toISOString().slice(0, 10) });
      setNotice('Cashbook entry saved. It is a manual entry, not an invoice-linked receipt or supplier payment.');
      await load();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function reverse(entry) {
    const reason = window.prompt('Why should this entry be reversed?');
    if (!reason) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await apiRequest('/cashbook/' + entry._id + '/reverse', { method: 'POST', body: JSON.stringify({ description: reason }) });
      setNotice('A compensating entry was created. The original record was not edited.');
      await load();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return <section className="cloud-finance">
    <div className="cloud-list-head"><div><h2>Finance dashboard · Cashbook</h2><p>Live totals from your workspace's manual cashbook API.</p></div><button className="cloud-secondary" type="button" onClick={load} disabled={busy}>Refresh</button></div>
    <div className="cloud-warning"><b>Scope note</b><span>These totals are only recorded cashbook entries. They are not verified bank balances, statutory accounts, GST reports, invoices, receivables or payables.</span></div>
    {error && <p className="cloud-error">{error}</p>}{notice && <p className="cloud-success">{notice}</p>}
    <div className="finance-metrics">
      <article><small>Recorded income</small><strong>{rupees(summary.incomePaise)}</strong></article>
      <article><small>Recorded expenses</small><strong>{rupees(summary.expensePaise)}</strong></article>
      <article><small>Net cashbook movement</small><strong className={summary.netPaise >= 0 ? 'green' : 'red'}>{rupees(summary.netPaise)}</strong></article>
    </div>
    <div className="cloud-layout">
      <form className="cloud-form" onSubmit={submit}>
        <h2>Record cash movement</h2>
        <p>Record only money actually received or paid. Amount is entered in INR and sent as integer paise.</p>
        <label>Direction<select value={form.direction} onChange={e => setForm({ ...form, direction: e.target.value })}><option value="expense">Expense paid</option><option value="income">Income received</option></select></label>
        <label>Amount (₹)<input required type="number" min="0.01" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })}/></label>
        <label>Category<VoiceField required minLength={2} maxLength={80} value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} placeholder="e.g. shop rent"/></label>
        <label>Payment method<select value={form.paymentMethod} onChange={e => setForm({ ...form, paymentMethod: e.target.value })}>{['cash','bank_transfer','upi','card','cheque','other'].map(x => <option key={x} value={x}>{x.replaceAll('_',' ')}</option>)}</select></label>
        <label>Date<input required type="date" value={form.occurredAt} onChange={e => setForm({ ...form, occurredAt: e.target.value })}/></label>
        <label>Reference (optional)<VoiceField maxLength={120} value={form.reference} onChange={e => setForm({ ...form, reference: e.target.value })} placeholder="Receipt / transaction reference"/></label>
        <label>Description<VoiceField multiline required rows={3} minLength={3} maxLength={500} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="What was this payment for?"/></label>
        <button className="cloud-primary" disabled={busy}>{busy ? 'Saving…' : 'Save cashbook entry'}</button>
      </form>
      <div className="cloud-list">
        <div className="cloud-list-head"><div><h2>Recent cashbook entries</h2><p>{entries.length} entries loaded</p></div></div>
        {busy && <p className="cloud-muted">Loading…</p>}
        {!entries.length && !busy && <div className="cloud-empty"><b>No cashbook entries</b><p>Record actual income or expense to begin.</p></div>}
        {entries.map(entry => <article className="finance-entry" key={entry._id}>
          <div><b>{entry.category}</b><small>{new Date(entry.occurredAt).toLocaleDateString('en-IN')} · {entry.paymentMethod.replaceAll('_',' ')}</small><p>{entry.description}</p>{entry.source === 'reversal' && <small>Reversal of {entry.reversalOf}</small>}</div>
          <div className="finance-entry-value"><strong className={entry.direction === 'income' ? 'green' : 'red'}>{entry.direction === 'income' ? '+' : '−'}{rupees(entry.amountPaise)}</strong>{entry.source !== 'reversal' && <button className="cloud-archive" disabled={busy} onClick={() => reverse(entry)}>Reverse</button>}</div>
        </article>)}
      </div>
    </div>
  </section>;
}
