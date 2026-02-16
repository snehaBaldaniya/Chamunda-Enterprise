import { useState, useEffect, useMemo } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import {
  PlusIcon,
  TrashIcon,
  DocumentArrowDownIcon,
  PrinterIcon,
  BanknotesIcon,
  CheckCircleIcon,
} from '@heroicons/react/24/outline';

const TAX_OPTIONS = [0, 2.5, 6, 9, 12, 18];
const LOGO_URL = '/logo/CE.png';

function round2(n) {
  return Math.round((n || 0) * 100) / 100;
}

export default function SalesInvoice() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isOwner } = useAuth();
  const isEdit = Boolean(id);

  const [profile, setProfile] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [stats, setStats] = useState({ totalInvoices: 0, totalPaid: 0, totalUnpaid: 0 });
  const [nextNumber, setNextNumber] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return d.toISOString().split('T')[0];
  });
  const [placeOfSupply, setPlaceOfSupply] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [billingAddress, setBillingAddress] = useState('');
  const [contactNumber, setContactNumber] = useState('');
  const [rows, setRows] = useState([{ productId: '', productName: '', hsn: '', quantity: 1, rate: 0, discountType: '₹', discountValue: 0, taxPercent: 0, discountAmount: 0, taxAmount: 0, lineTotal: 0 }]);
  const [paidAmount, setPaidAmount] = useState(0);
  const [paymentMode, setPaymentMode] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [status, setStatus] = useState('DRAFT');
  const [invoiceId, setInvoiceId] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const [profRes, custRes, prodRes, statsRes, nextRes] = await Promise.all([
          api.get('/company-profile'),
          api.get('/customers', { params: { limit: 5000, isActive: 'true' } }),
          api.get('/products'),
          api.get('/sales-invoices/stats'),
          api.get('/sales-invoices/next-number'),
        ]);
        if (profRes.data.success && profRes.data.data) setProfile(profRes.data.data);
        if (custRes.data.success && custRes.data.data) setCustomers(custRes.data.data);
        if (prodRes.data.success && prodRes.data.data) setProducts(prodRes.data.data);
        if (statsRes.data.success && statsRes.data.data) setStats(statsRes.data.data);
        if (nextRes.data.success && nextRes.data.data?.invoiceNumber) setNextNumber(nextRes.data.data.invoiceNumber);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    if (!isEdit || !id) return;
    (async () => {
      try {
        const res = await api.get(`/sales-invoices/${id}`);
        if (res.data.success) {
          const inv = res.data.data;
          setInvoiceId(inv.id);
          setInvoiceNumber(inv.invoiceNumber || '');
          setInvoiceDate(inv.invoiceDate ? inv.invoiceDate.split('T')[0] : invoiceDate);
          setDueDate(inv.dueDate ? inv.dueDate.split('T')[0] : dueDate);
          setPlaceOfSupply(inv.placeOfSupply || '');
          setReferenceNumber(inv.referenceNumber || '');
          setCustomerId(String(inv.customerId));
          setBillingAddress(inv.billingAddress || '');
          setContactNumber(inv.contactNumber || '');
          setStatus(inv.status);
          setPaidAmount(Number(inv.paidAmount) || 0);
          if (inv.items && inv.items.length) {
            setRows(inv.items.map((i) => ({
              productId: i.productId ? String(i.productId) : '',
              productName: i.productName || '',
              hsn: i.hsn || '',
              quantity: Number(i.quantity) || 0,
              rate: Number(i.rate) || 0,
              discountType: '₹',
              discountValue: Number(i.discountAmount) || 0,
              taxPercent: Number(i.taxPercent) || 0,
              discountAmount: Number(i.discountAmount) || 0,
              taxAmount: Number(i.taxAmount) || 0,
              lineTotal: Number(i.lineTotal) || 0,
            })));
          }
        }
      } catch (e) {
        console.error(e);
      }
    })();
  }, [isEdit, id]);

  const filteredCustomers = useMemo(() => customers, [customers]);

  const onCustomerSelect = (cid) => {
    const c = customers.find((x) => x.id === parseInt(cid, 10));
    if (c) {
      setCustomerId(String(c.id));
      setBillingAddress(c.address || '');
      setContactNumber(c.phoneNumber || '');
    }
  };

  const updateRow = (idx, field, value) => {
    setRows((prev) => {
      const next = prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row));
      const r = { ...next[idx] };
      if (field === 'productId' && value) {
        const p = products.find((x) => x.id === parseInt(value, 10));
        if (p) {
          r.productName = p.name || '';
          r.hsn = p.hsn || '';
          r.rate = Number(p.pricePerUnit) || 0;
        }
      }
      const qty = Number(r.quantity) || 0;
      const rate = Number(r.rate) || 0;
      const taxPct = Number(r.taxPercent) || 0;
      let discAmt = Number(r.discountAmount) || 0;
      if (field === 'discountValue') {
        if (r.discountType === '%') discAmt = (qty * rate * Number(value || 0)) / 100;
        else discAmt = Number(value) || 0;
        r.discountAmount = discAmt;
      } else if (field === 'discountType') {
        r.discountValue = 0;
        r.discountAmount = 0;
      } else if (field === 'quantity' || field === 'rate') {
        if (r.discountType === '%') r.discountAmount = (qty * rate * Number(r.discountValue || 0)) / 100;
      }
      const taxable = qty * rate - (Number(r.discountAmount) || 0);
      r.taxAmount = round2((taxable * taxPct) / 100);
      r.lineTotal = round2(taxable + r.taxAmount);
      next[idx] = r;
      return next;
    });
  };

  const addRow = () => setRows((prev) => [...prev, { productId: '', productName: '', hsn: '', quantity: 1, rate: 0, discountType: '₹', discountValue: 0, taxPercent: 0, discountAmount: 0, taxAmount: 0, lineTotal: 0 }]);
  const removeRow = (idx) => setRows((prev) => prev.filter((_, i) => i !== idx));

  const totals = useMemo(() => {
    let subtotal = 0, totalDiscount = 0, cgst = 0, sgst = 0, igst = 0;
    const profileState = (profile?.state || '').trim().toLowerCase();
    const supplyState = (placeOfSupply || '').trim().toLowerCase();
    const sameState = profileState && supplyState && profileState === supplyState;

    rows.forEach((r) => {
      const line = Number(r.lineTotal) || 0;
      const taxAmt = Number(r.taxAmount) || 0;
      const taxPct = Number(r.taxPercent) || 0;
      subtotal += (Number(r.quantity) || 0) * (Number(r.rate) || 0);
      totalDiscount += Number(r.discountAmount) || 0;
      if (sameState) {
        cgst += taxAmt / 2;
        sgst += taxAmt / 2;
      } else {
        igst += taxAmt;
      }
    });

    const subtotalAfterDisc = round2(subtotal - totalDiscount);
    const taxTotal = round2(cgst + sgst + igst);
    const grandBeforeRound = round2(subtotalAfterDisc + taxTotal);
    const roundOff = round2(Math.round(grandBeforeRound) - grandBeforeRound);
    const grandTotal = round2(grandBeforeRound + roundOff);

    return {
      subtotal: round2(subtotal),
      totalDiscount: round2(totalDiscount),
      cgstTotal: round2(cgst),
      sgstTotal: round2(sgst),
      igstTotal: round2(igst),
      roundOff,
      grandTotal,
    };
  }, [rows, placeOfSupply, profile?.state]);

  const payload = useMemo(() => ({
    invoiceDate,
    dueDate,
    placeOfSupply,
    referenceNumber: referenceNumber || null,
    customerId: customerId ? parseInt(customerId, 10) : null,
    billingAddress: billingAddress || null,
    contactNumber: contactNumber || null,
    ...totals,
    items: rows.map((r) => ({
      productId: r.productId ? parseInt(r.productId, 10) : null,
      productName: r.productName,
      hsn: r.hsn || null,
      quantity: r.quantity,
      rate: r.rate,
      discountAmount: r.discountAmount,
      discountPercent: r.discountType === '%' ? r.discountValue : null,
      taxPercent: r.taxPercent,
      taxAmount: r.taxAmount,
      lineTotal: r.lineTotal,
    })),
  }), [invoiceDate, dueDate, placeOfSupply, referenceNumber, customerId, billingAddress, contactNumber, totals, rows]);

  const saveDraft = async () => {
    if (!customerId) {
      alert('Please select a customer');
      return;
    }
    if (!rows.some((r) => r.productName && (Number(r.quantity) || 0) > 0)) {
      alert('Add at least one product with quantity');
      return;
    }
    setSaving(true);
    try {
      if (isEdit && invoiceId) {
        await api.put(`/sales-invoices/${invoiceId}`, payload);
        alert('Draft updated');
      } else {
        const res = await api.post('/sales-invoices', payload);
        if (res.data.success) {
          setInvoiceId(res.data.data.id);
          setInvoiceNumber(res.data.data.invoiceNumber || '');
          setStatus('DRAFT');
          navigate(`/dashboard/sales-invoice/${res.data.data.id}`, { replace: true });
          alert('Saved as draft');
        }
      }
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  const saveAndFinalize = async () => {
    if (!customerId) {
      alert('Please select a customer');
      return;
    }
    if (!rows.some((r) => r.productName && (Number(r.quantity) || 0) > 0)) {
      alert('Add at least one product with quantity');
      return;
    }
    setSaving(true);
    try {
      if (!invoiceId) {
        const createRes = await api.post('/sales-invoices', payload);
        if (!createRes.data.success) throw new Error('Create failed');
        const newId = createRes.data.data.id;
        setInvoiceId(newId);
        setInvoiceNumber(createRes.data.data.invoiceNumber || '');
        await api.post(`/sales-invoices/${newId}/finalize`);
        setStatus('FINALIZED');
        navigate(`/dashboard/sales-invoice/${newId}`, { replace: true });
      } else {
        await api.put(`/sales-invoices/${invoiceId}`, payload);
        await api.post(`/sales-invoices/${invoiceId}/finalize`);
        setStatus('FINALIZED');
      }
      alert('Invoice finalized');
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to finalize');
    } finally {
      setSaving(false);
    }
  };

  const recordPayment = async () => {
    const amt = parseFloat(paidAmount) || 0;
    if (amt <= 0) {
      alert('Enter payment amount');
      return;
    }
    if (!invoiceId) {
      alert('Save invoice first');
      return;
    }
    setSaving(true);
    try {
      const res = await api.post(`/sales-invoices/${invoiceId}/payment`, {
        amount: amt,
        paymentMode: paymentMode || 'Cash',
        paymentDate: paymentDate || new Date().toISOString().split('T')[0],
      });
      if (res.data.success && res.data.data) setPaidAmount(round2(Number(res.data.data.paidAmount)));
      alert('Payment recorded');
    } catch (e) {
      alert(e.response?.data?.message || 'Failed to record payment');
    } finally {
      setSaving(false);
    }
  };

  const balance = round2(totals.grandTotal - (Number(paidAmount) || 0));
  const isDraft = status === 'DRAFT';
  const isPaid = status === 'FINALIZED' && balance <= 0;
  const canEdit = isDraft;

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary-600 border-r-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-gray-900">{isEdit ? 'Edit Sales Invoice' : 'New Sales Invoice'}</h1>
        <button
          type="button"
          onClick={() => navigate('/dashboard/bills')}
          className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
        >
          Back to Bills
        </button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-4">
        <div className="rounded-lg bg-white shadow p-4">
          <p className="text-sm text-gray-600">Total Invoices</p>
          <p className="text-xl font-bold text-gray-900">{stats.totalInvoices}</p>
        </div>
        <div className="rounded-lg bg-white shadow p-4">
          <p className="text-sm text-gray-600">Total Paid</p>
          <p className="text-xl font-bold text-green-600">₹{stats.totalPaid?.toFixed(2)}</p>
        </div>
        <div className="rounded-lg bg-white shadow p-4">
          <p className="text-sm text-gray-600">Total Unpaid</p>
          <p className="text-xl font-bold text-red-600">₹{stats.totalUnpaid?.toFixed(2)}</p>
        </div>
      </div>

      <div className="rounded-lg bg-white shadow p-6 space-y-6">
        {/* Header */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700">Invoice Number</label>
            <input type="text" readOnly value={invoiceNumber || (isEdit ? '' : nextNumber ? `(will be ${nextNumber})` : '')} className="mt-1 block w-full rounded-md border border-gray-200 bg-gray-50 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Invoice Date *</label>
            <input type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} disabled={!canEdit} className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-50" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Due Date *</label>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} disabled={!canEdit} className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-50" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Place of Supply *</label>
            <input type="text" value={placeOfSupply} onChange={(e) => setPlaceOfSupply(e.target.value)} disabled={!canEdit} placeholder="State" className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-50" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Reference (optional)</label>
            <input type="text" value={referenceNumber} onChange={(e) => setReferenceNumber(e.target.value)} disabled={!canEdit} className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-50" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Status</label>
            <p className="mt-1 text-sm font-medium">{status} {status === 'FINALIZED' && (balance <= 0 ? '(Paid)' : balance > 0 && balance < totals.grandTotal ? '(Partially Paid)' : '(Unpaid)')}</p>
          </div>
        </div>

        {/* Customer */}
        <div>
          <label className="block text-sm font-medium text-gray-700">Customer *</label>
          <select
            value={customerId}
            onChange={(e) => onCustomerSelect(e.target.value)}
            disabled={!canEdit}
            className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-50"
          >
            <option value="">Select customer</option>
            {filteredCustomers.slice(0, 200).map((c) => (
              <option key={c.id} value={c.id}>{c.name} ({c.entityName})</option>
            ))}
          </select>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-2">
            <div>
              <label className="block text-xs text-gray-500">Billing Address</label>
              <textarea value={billingAddress} onChange={(e) => setBillingAddress(e.target.value)} disabled={!canEdit} rows={2} className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-50" />
            </div>
            <div>
              <label className="block text-xs text-gray-500">Contact Number</label>
              <input type="text" value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} disabled={!canEdit} className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-50" />
            </div>
          </div>
        </div>

        {/* Product rows */}
        <div>
          <div className="flex justify-between items-center mb-2">
            <label className="block text-sm font-medium text-gray-700">Items</label>
            {canEdit && <button type="button" onClick={addRow} className="text-sm text-primary-600 hover:text-primary-800 flex items-center gap-1"><PlusIcon className="h-4 w-4" /> Add row</button>}
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-2 py-2 text-left">Product</th>
                  <th className="px-2 py-2 text-left">HSN</th>
                  <th className="px-2 py-2 text-right">Qty</th>
                  <th className="px-2 py-2 text-right">Rate</th>
                  <th className="px-2 py-2 text-right">Discount</th>
                  <th className="px-2 py-2 text-right">Tax %</th>
                  <th className="px-2 py-2 text-right">Tax Amt</th>
                  <th className="px-2 py-2 text-right">Line Total</th>
                  {canEdit && <th className="px-2 py-2 w-8" />}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {rows.map((row, idx) => (
                  <tr key={idx}>
                    <td className="px-2 py-1">
                      <select
                        value={row.productId}
                        onChange={(e) => updateRow(idx, 'productId', e.target.value)}
                        disabled={!canEdit}
                        className="w-full rounded border border-gray-300 py-1 text-sm disabled:bg-gray-50"
                      >
                        <option value="">Select</option>
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </td>
                    <td className="px-2 py-1"><input type="text" readOnly value={row.hsn} className="w-16 rounded border border-gray-200 bg-gray-50 px-1 text-sm" /></td>
                    <td className="px-2 py-1"><input type="number" min="0" step="any" value={row.quantity} onChange={(e) => updateRow(idx, 'quantity', e.target.value)} disabled={!canEdit} className="w-20 text-right rounded border border-gray-300 py-1 text-sm disabled:bg-gray-50" /></td>
                    <td className="px-2 py-1"><input type="number" min="0" step="0.01" value={row.rate} onChange={(e) => updateRow(idx, 'rate', e.target.value)} disabled={!canEdit} className="w-24 text-right rounded border border-gray-300 py-1 text-sm disabled:bg-gray-50" /></td>
                    <td className="px-2 py-1">
                      <div className="flex items-center gap-1">
                        <select value={row.discountType} onChange={(e) => updateRow(idx, 'discountType', e.target.value)} disabled={!canEdit} className="rounded border border-gray-300 py-1 text-xs w-10 disabled:bg-gray-50">
                          <option value="₹">₹</option>
                          <option value="%">%</option>
                        </select>
                        <input type="number" min="0" step="0.01" value={row.discountValue} onChange={(e) => updateRow(idx, 'discountValue', e.target.value)} disabled={!canEdit} className="w-16 text-right rounded border border-gray-300 py-1 text-sm disabled:bg-gray-50" />
                      </div>
                    </td>
                    <td className="px-2 py-1">
                      <select value={row.taxPercent} onChange={(e) => updateRow(idx, 'taxPercent', parseFloat(e.target.value))} disabled={!canEdit} className="w-16 rounded border border-gray-300 py-1 text-sm disabled:bg-gray-50">
                        {TAX_OPTIONS.map((t) => <option key={t} value={t}>{t}%</option>)}
                      </select>
                    </td>
                    <td className="px-2 py-1 text-right">{row.taxAmount?.toFixed(2)}</td>
                    <td className="px-2 py-1 text-right font-medium">{row.lineTotal?.toFixed(2)}</td>
                    {canEdit && <td className="px-2 py-1"><button type="button" onClick={() => removeRow(idx)} className="text-red-600 hover:text-red-800"><TrashIcon className="h-4 w-4" /></button></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Totals */}
        <div className="flex justify-end">
          <div className="w-64 space-y-1 text-sm">
            <div className="flex justify-between"><span>Subtotal</span><span>₹{totals.subtotal.toFixed(2)}</span></div>
            <div className="flex justify-between"><span>Total Discount</span><span>₹{totals.totalDiscount.toFixed(2)}</span></div>
            <div className="flex justify-between"><span>CGST</span><span>₹{totals.cgstTotal.toFixed(2)}</span></div>
            <div className="flex justify-between"><span>SGST</span><span>₹{totals.sgstTotal.toFixed(2)}</span></div>
            <div className="flex justify-between"><span>IGST</span><span>₹{totals.igstTotal.toFixed(2)}</span></div>
            <div className="flex justify-between"><span>Round Off</span><span>₹{totals.roundOff.toFixed(2)}</span></div>
            <div className="flex justify-between font-bold text-base border-t pt-2"><span>Grand Total</span><span>₹{totals.grandTotal.toFixed(2)}</span></div>
          </div>
        </div>

        {/* Payment */}
        {(status === 'FINALIZED' || invoiceId) && (
          <div className="border-t pt-4 grid grid-cols-1 md:grid-cols-4 gap-4">
            <div><label className="block text-sm font-medium text-gray-700">Grand Total</label><p className="mt-1 font-semibold">₹{totals.grandTotal.toFixed(2)}</p></div>
            <div><label className="block text-sm font-medium text-gray-700">Paid Amount</label><input type="number" min="0" step="0.01" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} disabled={isPaid} className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm disabled:bg-gray-50" /></div>
            <div><label className="block text-sm font-medium text-gray-700">Balance</label><p className="mt-1 font-semibold text-red-600">₹{balance.toFixed(2)}</p></div>
            <div><label className="block text-sm font-medium text-gray-700">Payment Mode</label><input type="text" value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} placeholder="Cash/UPI" className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm" /></div>
            <div><label className="block text-sm font-medium text-gray-700">Payment Date</label><input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm" /></div>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap gap-2 pt-4 border-t">
          {canEdit && (
            <>
              <button type="button" onClick={saveDraft} disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 disabled:opacity-50 text-sm font-medium">Save as Draft</button>
              <button type="button" onClick={saveAndFinalize} disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50 text-sm font-medium"><CheckCircleIcon className="h-4 w-4" /> Save & Finalize</button>
            </>
          )}
          {status === 'FINALIZED' && !isPaid && (
            <button type="button" onClick={recordPayment} disabled={saving} className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50 text-sm font-medium"><BanknotesIcon className="h-4 w-4" /> Record Payment</button>
          )}
          {invoiceId && (
            <>
              <button type="button" onClick={() => navigate(`/dashboard/bills/${invoiceId}`)} className="inline-flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">View / Print</button>
            </>
          )}
          <button type="button" onClick={() => navigate('/dashboard/bills')} className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50">Cancel</button>
        </div>
      </div>
    </div>
  );
}
