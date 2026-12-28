import React, { useCallback, useEffect, useState } from 'react';
import { apiRequest, authApi, clearCloudSession, getCloudSession, saveCloudSession } from './services/founderosApi.js';
import './cloud-operations.css';
import CloudSalesOrders from './CloudSalesOrders.jsx';
import CloudFinance from './CloudFinance.jsx';
import CloudInvoices from './CloudInvoices.jsx';
import VoiceField from './VoiceField.jsx';
import VoiceRecorder from './VoiceRecorder.jsx';

const modules = {
  retailers: {
    title: 'Retailer CRM', endpoint: '/retailers',
    fields: [
      ['shopName', 'Shop name', 'text', true], ['ownerName', 'Owner name', 'text'],
      ['category', 'Shop category', 'select', false, ['kirana', 'grocery', 'supermarket', 'hotel', 'pharmacy', 'other']],
      ['phone', 'Phone', 'tel'], ['email', 'Email', 'email'], ['mandal', 'Mandal', 'text'], ['village', 'Village', 'text'],
      ['address', 'Address', 'text'], ['visitDate', 'Last shop visit', 'date'], ['productsObserved', 'Products / brands observed', 'textarea'], ['observedPrices', 'Observed prices (record unit and source)', 'textarea'], ['estimatedDemand', 'Demand discussed (unverified estimate)', 'textarea'], ['competitorNotes', 'Competitor / shelf observations', 'textarea'], ['creditTermsObserved', 'Credit / payment terms discussed', 'textarea'], ['nextFollowUpDate', 'Next follow-up date', 'date'], ['researchNotes', 'Complete field research notes', 'textarea'], ['notes', 'Other notes', 'textarea']
    ],
    columns: [['shopName', 'Shop'], ['ownerName', 'Owner'], ['category', 'Category'], ['phone', 'Phone'], ['village', 'Village']]
  },
  suppliers: {
    title: 'Supplier Management', endpoint: '/suppliers',
    fields: [
      ['name', 'Supplier name', 'text', true], ['contactPerson', 'Contact person', 'text'],
      ['phone', 'Phone', 'tel'], ['email', 'Email', 'email'], ['address', 'Address', 'text'],
      ['paymentTerms', 'Payment terms (only if confirmed)', 'text'], ['deliveryTerms', 'Delivery terms', 'text'], ['notes', 'Notes', 'textarea']
    ],
    columns: [['name', 'Supplier'], ['contactPerson', 'Contact'], ['phone', 'Phone'], ['verificationStatus', 'Verification'], ['paymentTerms', 'Payment terms']]
  },
  products: {
    title: 'Product Catalogue', endpoint: '/products',
    fields: [
      ['sku', 'SKU (optional)', 'text'], ['name', 'Product name', 'text', true], ['brand', 'Brand', 'text'],
      ['category', 'Category', 'text'], ['baseUnit', 'Base unit', 'select', false, ['piece', 'kg', 'g', 'litre', 'ml', 'box', 'pack', 'case']],
      ['packSpecification', 'Pack specification', 'text'], ['taxRatePercent', 'Tax rate % (only if known)', 'number'],
      ['taxTreatment', 'Tax treatment', 'select', false, ['unknown', 'inclusive', 'exclusive', 'exempt']], ['notes', 'Notes', 'textarea']
    ],
    columns: [['sku', 'SKU'], ['name', 'Product'], ['brand', 'Brand'], ['category', 'Category'], ['baseUnit', 'Unit'], ['taxTreatment', 'Tax basis']]
  }
};

function emptyValues(fields) {
  return Object.fromEntries(fields.map(([key, , type]) => [key, type === 'select' ? (key === 'taxTreatment' ? 'unknown' : key === 'baseUnit' ? 'piece' : key === 'category' ? 'other' : '') : '']));
}

export default function CloudOperations() {
  const [session, setSession] = useState(getCloudSession);
  const [authMode, setAuthMode] = useState('login');
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '', businessName: '' });
  const [tab, setTab] = useState('retailers');
  const [records, setRecords] = useState([]);
  const [form, setForm] = useState(emptyValues(modules.retailers.fields));
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selectedRetailer, setSelectedRetailer] = useState(null);
  const [editingRetailer, setEditingRetailer] = useState(false);
  const [retailerEditForm, setRetailerEditForm] = useState({});

  const current = modules[tab];
  const load = useCallback(async () => {
    if (!session || !current) return;
    setBusy(true); setError('');
    try {
      const result = await apiRequest(`${current.endpoint}?q=${encodeURIComponent(query)}&limit=100`);
      setRecords(result.data || []);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }, [session, current, query]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (modules[tab]) { setForm(emptyValues(modules[tab].fields)); setSelectedRetailer(null); setEditingRetailer(false); } }, [tab]);

  async function submitAuth(event) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const result = await (authMode === 'login'
        ? authApi.login({ email: authForm.email, password: authForm.password })
        : authApi.register(authForm));
      saveCloudSession(result.data);
      setSession(getCloudSession());
      setNotice(authMode === 'login' ? 'Signed in to your business workspace.' : 'Workspace created. Keep your credentials safe.');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function submitRecord(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    const payload = { ...form };
    if (tab === 'retailers') {
      payload.consent = { contactAllowed: false, method: 'not_recorded' };
    }
    if (tab === 'products') {
      if (payload.taxRatePercent === '') delete payload.taxRatePercent;
      else if (payload.taxRatePercent !== undefined) payload.taxRatePercent = Number(payload.taxRatePercent);
    }
    Object.keys(payload).forEach((key) => { if (payload[key] === '') delete payload[key]; });
    try {
      const saved = await apiRequest(current.endpoint, { method: 'POST', body: JSON.stringify(payload) });
      if (tab === 'retailers') setSelectedRetailer(saved.data);
      setForm(emptyValues(current.fields));
      setNotice(`${current.title} record saved.`);
      await load();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }



  async function updateRecordingConsent(checked) {
    setBusy(true); setError('');
    try {
      const result = await apiRequest(`/retailers/${selectedRetailer._id}`, { method: 'PATCH', body: JSON.stringify({ voiceRecordingConsent: checked }) });
      setSelectedRetailer(result.data);
      setNotice(checked ? 'Recording permission confirmation saved.' : 'Recording permission disabled.');
      await load();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  async function saveRetailerResearch(event) {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    const payload = { ...retailerEditForm };
    ['visitDate', 'nextFollowUpDate'].forEach(key => { if (!payload[key]) payload[key] = null; });
    Object.keys(payload).forEach(key => { if (payload[key] === undefined) delete payload[key]; });
    try {
      const result = await apiRequest(`/retailers/${selectedRetailer._id}`, { method: 'PATCH', body: JSON.stringify(payload) });
      setSelectedRetailer(result.data); setEditingRetailer(false);
      setNotice('Shop profile and research details updated.');
      await load();
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  function openRetailer(item) {
    setSelectedRetailer(item);
    setRetailerEditForm(Object.fromEntries(modules.retailers.fields.map(([key]) => [key, item[key] ? (['visitDate', 'nextFollowUpDate'].includes(key) ? String(item[key]).slice(0, 10) : item[key]) : ''])));
    setEditingRetailer(false); setError(''); setNotice('');
  }

  async function archiveRecord(id) {
    if (!window.confirm('Archive this record? It will be hidden from the active list, not permanently deleted.')) return;
    setBusy(true); setError('');
    try { await apiRequest(`${current.endpoint}/${id}`, { method: 'DELETE' }); setNotice('Record archived.'); await load(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  function signOut() {
    clearCloudSession(); setSession(null); setRecords([]); setNotice('Signed out. Local browser workspace remains unchanged.');
  }

  if (!session) return <section className="cloud-wrap">
    <div className="cloud-head"><div><small>FOUNDEROS · CLOUD OPERATIONS</small><h1>Connect your business workspace</h1><p>Sign in to the API-backed workspace. Your existing local-only records are not automatically uploaded.</p></div></div>
    <form className="cloud-auth" onSubmit={submitAuth}>
      <div className="cloud-tabs"><button type="button" className={authMode === 'login' ? 'selected' : ''} onClick={() => setAuthMode('login')}>Sign in</button><button type="button" className={authMode === 'register' ? 'selected' : ''} onClick={() => setAuthMode('register')}>Create workspace</button></div>
      {authMode === 'register' && <>
        <label>Your name<VoiceField required minLength="2" value={authForm.name} onChange={e => setAuthForm({ ...authForm, name: e.target.value })}/></label>
        <label>Business / workspace name<VoiceField required minLength="2" value={authForm.businessName} onChange={e => setAuthForm({ ...authForm, businessName: e.target.value })}/></label>
      </>}
      <label>Email<input required type="email" value={authForm.email} onChange={e => setAuthForm({ ...authForm, email: e.target.value })}/></label>
      <label>Password<input required type="password" minLength={authMode === 'register' ? 12 : 1} value={authForm.password} onChange={e => setAuthForm({ ...authForm, password: e.target.value })}/>{authMode === 'register' && <small>Use at least 12 characters.</small>}</label>
      {error && <p className="cloud-error">{error}</p>}
      <button className="cloud-primary" disabled={busy}>{busy ? 'Please wait…' : authMode === 'login' ? 'Sign in' : 'Create workspace'}</button>
      <p className="cloud-note">Development status: email verification, password reset, MFA and refresh-token rotation are not yet implemented. Use a strong unique password.</p>
    </form>
  </section>;

  return <section className="cloud-wrap">
    <div className="cloud-head"><div><small>FOUNDEROS · BUSINESS OPERATIONS</small><h1>Cloud Operations</h1><p>{session.business?.name} · {session.role} · {session.user?.email}</p></div><button className="cloud-secondary" onClick={signOut}>Sign out</button></div>
    <div className="cloud-warning"><b>Evidence-first records</b><span>Supplier quotations are saved as unverified. No prices, demand or profit are invented. Existing local browser data remains separate.</span></div>
    <div className="cloud-tabs">{Object.entries(modules).map(([key, value]) => <button key={key} className={tab === key ? 'selected' : ''} onClick={() => { setTab(key); setQuery(''); setError(''); }}>{value.title}</button>)}<button className={tab === 'sales' ? 'selected' : ''} onClick={() => { setTab('sales'); setError(''); }}>Retailer Sales Orders</button><button className={tab === 'finance' ? 'selected' : ''} onClick={() => { setTab('finance'); setError(''); }}>Finance & Cashbook</button><button className={tab === 'invoices' ? 'selected' : ''} onClick={() => { setTab('invoices'); setError(''); }}>Retailer Invoices</button></div>
    {tab === 'sales' ? <CloudSalesOrders /> : tab === 'finance' ? <CloudFinance /> : tab === 'invoices' ? <CloudInvoices /> : <div className="cloud-layout">
      <div className="cloud-list">
        <div className="cloud-list-head"><div><h2>{current.title}</h2><p>{records.length} records loaded</p></div><input placeholder="Search records…" value={query} onChange={e => setQuery(e.target.value)}/></div>
        {error && <p className="cloud-error">{error}</p>}
        {notice && <p className="cloud-success">{notice}</p>}
        {busy && <p className="cloud-muted">Loading or saving…</p>}
        {!busy && records.length === 0 && <div className="cloud-empty"><b>No records found</b><p>Create a record using the form. Do not enter unverified information as fact.</p></div>}
        {records.length > 0 && <div className="cloud-table-scroll"><table><thead><tr>{current.columns.map(([key, label]) => <th key={key}>{label}</th>)}<th>Open</th><th>Action</th></tr></thead><tbody>{records.map(item => <tr key={item._id}>{current.columns.map(([key]) => <td key={key}>{item[key] ?? '—'}</td>)}<td><button className="cloud-open" onClick={() => tab === 'retailers' ? openRetailer(item) : setNotice('Select a retailer to open its profile.')}>View details</button></td><td><button className="cloud-archive" onClick={() => archiveRecord(item._id)} disabled={busy}>Archive</button></td></tr>)}</tbody></table></div>}
      </div>
      {tab === 'retailers' && selectedRetailer ? <div className="cloud-form retailer-profile">
        <div className="retailer-profile-head"><div><span className="profile-eyebrow">SHOP RESEARCH PROFILE</span><h2>{selectedRetailer.shopName}</h2><p>{selectedRetailer.village || selectedRetailer.mandal || selectedRetailer.address || 'Location not recorded'}</p></div><button type="button" className="cloud-secondary" onClick={() => setSelectedRetailer(null)}>Back to new shop</button></div>
        <div className="profile-actions"><button type="button" className="cloud-secondary" onClick={() => setEditingRetailer(v => !v)}>{editingRetailer ? 'Cancel editing' : 'Edit shop details'}</button></div>
        {editingRetailer ? <form onSubmit={saveRetailerResearch} className="profile-edit-form">
          {modules.retailers.fields.map(([key, label, type, required, options]) => <label key={key}>{label}{type === 'textarea' ? <VoiceField multiline rows={3} value={retailerEditForm[key] ?? ''} onChange={e => setRetailerEditForm({ ...retailerEditForm, [key]: e.target.value })}/> : type === 'select' ? <select value={retailerEditForm[key] ?? ''} onChange={e => setRetailerEditForm({ ...retailerEditForm, [key]: e.target.value })}>{options.map(option => <option key={option} value={option}>{option}</option>)}</select> : <VoiceField type={type} value={retailerEditForm[key] ?? ''} onChange={e => setRetailerEditForm({ ...retailerEditForm, [key]: e.target.value })}/>}</label>)}
          <button className="cloud-primary" disabled={busy}>Save shop changes</button>
        </form> : <div className="retailer-detail-grid">
          {modules.retailers.fields.map(([key, label]) => <article key={key}><small>{label}</small><p>{selectedRetailer[key] ? (['visitDate','nextFollowUpDate'].includes(key) ? new Date(selectedRetailer[key]).toLocaleDateString() : selectedRetailer[key]) : 'Not recorded'}</p></article>)}
        </div>}
        <label className="recording-consent"><input type="checkbox" checked={!!selectedRetailer.voiceRecordingConsent} onChange={e => updateRecordingConsent(e.target.checked)} disabled={busy}/><span><b>Recording permission confirmed</b><small>I have informed the people who may be recorded and have their permission. Keep this off unless permission has been given.</small></span></label>
        <VoiceRecorder retailerId={selectedRetailer._id} consentGranted={!!selectedRetailer.voiceRecordingConsent}/>
        <p className="cloud-note">Research notes and recordings belong to this shop profile. Demand and competitor observations remain unverified unless you record supporting evidence.</p>
      </div> : <form className="cloud-form" onSubmit={submitRecord}><h2>Add record</h2><p>Save one complete shop profile. You can open it later to review and update every research field.</p>
        {current.fields.map(([key, label, type, required, options]) => <label key={key}>{label}{type === 'textarea' ? <VoiceField multiline rows={3} value={form[key] ?? ''} onChange={e => setForm({ ...form, [key]: e.target.value })}/> : type === 'select' ? <select value={form[key] ?? ''} onChange={e => setForm({ ...form, [key]: e.target.value })}>{options.map(option => <option key={option} value={option}>{option}</option>)}</select> : <VoiceField required={!!required} type={type} min={type === 'number' ? '0' : undefined} value={form[key] ?? ''} onChange={e => setForm({ ...form, [key]: e.target.value })}/>}</label>)}
        {tab === 'retailers' && <p className="cloud-note">Contact permission defaults to No. Capture explicit permission before sales/marketing follow-ups.</p>}
        <button className="cloud-primary" disabled={busy}>{busy ? 'Saving…' : 'Save record'}</button>
      </form>}
    </div>}
  </section>;
}
