import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import {
  DocumentTextIcon,
  PencilIcon,
  TrashIcon,
  PrinterIcon,
  DocumentArrowDownIcon,
  EyeIcon,
  FunnelIcon,
  CalendarIcon,
} from '@heroicons/react/24/outline';

const STATUS_OPTIONS = [
  { value: '', label: 'All Status' },
  { value: 'DRAFT', label: 'Draft' },
  { value: 'FINALIZED', label: 'Finalized' },
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'partially_paid', label: 'Partially Paid' },
  { value: 'paid', label: 'Paid' },
];

export default function Bills() {
  const navigate = useNavigate();
  const { isOwner } = useAuth();
  const [invoices, setInvoices] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    startDate: '',
    endDate: '',
    customerId: '',
    search: '',
    status: '',
  });
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [deleteModal, setDeleteModal] = useState(null);

  useEffect(() => {
    fetchInvoices();
  }, [pagination.page, filters]);

  useEffect(() => {
    api.get('/customers', { params: { limit: 5000 } }).then((res) => {
      if (res.data.success) setCustomers(res.data.data || []);
    });
  }, []);

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      const params = { page: pagination.page, limit: pagination.limit };
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;
      if (filters.customerId) params.customerId = filters.customerId;
      if (filters.search) params.search = filters.search;
      if (filters.status) params.status = filters.status;
      const res = await api.get('/sales-invoices', { params });
      if (res.data.success) {
        setInvoices(res.data.data || []);
        if (res.data.pagination) setPagination((p) => ({ ...p, ...res.data.pagination }));
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (inv) => {
    if (!isOwner()) return;
    try {
      await api.delete(`/sales-invoices/${inv.id}`);
      setDeleteModal(null);
      fetchInvoices();
    } catch (e) {
      alert(e.response?.data?.message || 'Delete failed');
    }
  };

  const paymentStatusLabel = (inv) => {
    if (inv.status !== 'FINALIZED') return 'Draft';
    const paid = Number(inv.paidAmount);
    const total = Number(inv.grandTotal);
    if (paid <= 0) return 'Unpaid';
    if (paid >= total) return 'Paid';
    return 'Partially Paid';
  };

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Bills</h1>
        <Link
          to="/dashboard/sales-invoice/new"
          className="inline-flex items-center gap-2 rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700"
        >
          <DocumentTextIcon className="h-5 w-5" />
          New Sales Invoice
        </Link>
      </div>

      {/* Filters */}
      <div className="mb-4 rounded-lg bg-white shadow p-4">
        <div className="flex items-center gap-2 mb-3">
          <FunnelIcon className="h-5 w-5 text-gray-500" />
          <span className="text-sm font-medium text-gray-700">Filters</span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
          <div>
            <label className="block text-xs text-gray-500 mb-1"><CalendarIcon className="inline h-3 w-3" /> From Date</label>
            <input type="date" value={filters.startDate} onChange={(e) => setFilters((f) => ({ ...f, startDate: e.target.value }))} className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">To Date</label>
            <input type="date" value={filters.endDate} onChange={(e) => setFilters((f) => ({ ...f, endDate: e.target.value }))} className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Customer</label>
            <select value={filters.customerId} onChange={(e) => setFilters((f) => ({ ...f, customerId: e.target.value }))} className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm">
              <option value="">All</option>
              {customers.map((c) => <option key={c.id} value={c.id}>{c.entityName || c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Search</label>
            <input type="text" value={filters.search} onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))} placeholder="Invoice #, customer..." className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-gray-500 mb-1">Status</label>
            <select value={filters.status} onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))} className="w-full rounded border border-gray-300 px-2 py-1.5 text-sm">
              {STATUS_OPTIONS.map((o) => <option key={o.value || 'all'} value={o.value}>{o.label}</option>)}
            </select>
          </div>
          <div className="flex items-end">
            <button type="button" onClick={() => setFilters({ startDate: '', endDate: '', customerId: '', search: '', status: '' })} className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded bg-white text-gray-700 hover:bg-gray-50">Clear</button>
          </div>
        </div>
      </div>

      <div className="rounded-lg bg-white shadow overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-gray-500">Loading...</div>
        ) : invoices.length === 0 ? (
          <div className="p-8 text-center text-gray-500">No invoices found.</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Invoice #</th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Customer</th>
                    <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Grand Total</th>
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                    <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-gray-50">
                      <td className="px-4 py-2 text-sm font-medium text-gray-900">{inv.invoiceNumber || `#${inv.id}`}</td>
                      <td className="px-4 py-2 text-sm text-gray-600">{inv.invoiceDate ? new Date(inv.invoiceDate).toLocaleDateString('en-IN') : '-'}</td>
                      <td className="px-4 py-2 text-sm text-gray-600">{inv.customer?.entityName || inv.customer?.name || '-'}</td>
                      <td className="px-4 py-2 text-sm text-right font-medium">₹{Number(inv.grandTotal).toFixed(2)}</td>
                      <td className="px-4 py-2 text-sm">
                        <span className={`inline-flex px-2 py-0.5 text-xs font-medium rounded-full ${
                          inv.status === 'DRAFT' ? 'bg-gray-100 text-gray-800' :
                          paymentStatusLabel(inv) === 'Paid' ? 'bg-green-100 text-green-800' :
                          paymentStatusLabel(inv) === 'Partially Paid' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800'
                        }`}>
                          {paymentStatusLabel(inv)}
                        </span>
                      </td>
                      <td className="px-4 py-2 text-sm text-right">
                        <div className="flex items-center justify-end gap-1">
                          <Link to={`/dashboard/bills/${inv.id}`} className="p-1.5 text-gray-600 hover:text-primary-600" title="View"><EyeIcon className="h-4 w-4" /></Link>
                          {inv.status === 'DRAFT' && <Link to={`/dashboard/sales-invoice/${inv.id}`} className="p-1.5 text-gray-600 hover:text-primary-600" title="Edit"><PencilIcon className="h-4 w-4" /></Link>}
                          <Link to={`/dashboard/bills/${inv.id}`} target="_blank" rel="noopener noreferrer" className="p-1.5 text-gray-600 hover:text-primary-600" title="Print"><PrinterIcon className="h-4 w-4" /></Link>
                          <Link to={`/dashboard/bills/${inv.id}?pdf=1`} className="p-1.5 text-gray-600 hover:text-primary-600" title="Download PDF"><DocumentArrowDownIcon className="h-4 w-4" /></Link>
                          {isOwner() && <button type="button" onClick={() => setDeleteModal(inv)} className="p-1.5 text-red-600 hover:text-red-800" title="Delete"><TrashIcon className="h-4 w-4" /></button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {pagination.totalPages > 1 && (
              <div className="px-4 py-2 border-t flex justify-between items-center text-sm">
                <span>Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)</span>
                <div className="gap-2 flex">
                  <button type="button" disabled={pagination.page <= 1} onClick={() => setPagination((p) => ({ ...p, page: p.page - 1 }))} className="px-3 py-1 border rounded disabled:opacity-50">Previous</button>
                  <button type="button" disabled={pagination.page >= pagination.totalPages} onClick={() => setPagination((p) => ({ ...p, page: p.page + 1 }))} className="px-3 py-1 border rounded disabled:opacity-50">Next</button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {deleteModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg shadow-xl p-6 max-w-sm w-full mx-4">
            <h3 className="text-lg font-semibold text-gray-900">Delete Invoice?</h3>
            <p className="mt-2 text-sm text-gray-600">Invoice {deleteModal.invoiceNumber || deleteModal.id} will be permanently deleted. This cannot be undone.</p>
            <div className="mt-4 flex gap-2 justify-end">
              <button type="button" onClick={() => setDeleteModal(null)} className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
              <button type="button" onClick={() => handleDelete(deleteModal)} className="px-4 py-2 bg-red-600 text-white rounded-md text-sm font-medium hover:bg-red-700">Delete</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
