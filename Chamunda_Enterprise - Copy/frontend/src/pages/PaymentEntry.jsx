import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { CheckCircleIcon, XCircleIcon, ArrowDownTrayIcon, CalendarIcon } from '@heroicons/react/24/outline';
import { exportCollectionReportToExcel, exportCollectionReportToPDF } from '../utils/exportUtils';

export default function PaymentEntry() {
  const { isOwner } = useAuth();
  const [searchParams] = useSearchParams();
  const editPaymentId = searchParams.get('edit');
  const [orders, setOrders] = useState([]);
  const [cashPayments, setCashPayments] = useState({});
  const [upiPayments, setUpiPayments] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState({});
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [exportDate, setExportDate] = useState(new Date().toISOString().split('T')[0]);
  const [editingPayment, setEditingPayment] = useState(null);
  const [editOrderId, setEditOrderId] = useState(null);
  const [paymentStats, setPaymentStats] = useState({
    collectedCash: 0,
    collectedUPI: 0
  });

  useEffect(() => {
    fetchOrders();
    fetchPaymentStats();
    if (editPaymentId) {
      fetchPaymentForEdit(parseInt(editPaymentId));
    }
  }, [editPaymentId]);

  const fetchPaymentForEdit = async (paymentId) => {
    try {
      const response = await api.get(`/payments/${paymentId}`);
      if (response.data.success) {
        const payment = response.data.data.payment;
        setEditingPayment(payment);
        setEditOrderId(payment.orderId);
        // Set cash and UPI amounts for editing
        setCashPayments({ [payment.orderId]: parseFloat(payment.cashAmount || 0).toFixed(2) });
        setUpiPayments({ [payment.orderId]: parseFloat(payment.upiAmount || 0).toFixed(2) });
      }
    } catch (error) {
      setError('Failed to fetch payment details');
    }
  };

  const fetchPaymentStats = async () => {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const response = await api.get('/payments');
      if (response.data.success) {
        const payments = response.data.data.filter(p => {
          const paymentDate = new Date(p.datePaid);
          return paymentDate >= today && paymentDate < tomorrow;
        });

        const cash = payments.reduce((sum, p) => sum + parseFloat(p.cashAmount || 0), 0);
        const upi = payments.reduce((sum, p) => sum + parseFloat(p.upiAmount || 0), 0);

        setPaymentStats({
          collectedCash: cash,
          collectedUPI: upi
        });
      }
    } catch (error) {
      console.error('Failed to fetch payment stats:', error);
    }
  };

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const response = await api.get('/orders');
      if (response.data.success) {
        const ordersData = response.data.data;
        
        // Calculate remaining due for each order
        const ordersWithPayments = await Promise.all(
          ordersData.map(async (order) => {
            // Calculate total payments made
            const totalPayments = order.payments?.reduce((sum, p) => sum + parseFloat(p.amountPaid || 0), 0) || 0;
            const totalAmount = parseFloat(order.totalAmount || 0);
            const remainingDue = totalAmount - totalPayments;

            return {
              ...order,
              totalPayments,
              remainingDue: Math.max(0, remainingDue),
            };
          })
        );

        // Filter orders with remaining due > 0
        const ordersWithOutstanding = ordersWithPayments.filter((order) => order.remainingDue > 0);
        
        setOrders(ordersWithOutstanding);
        
        // Initialize payment amounts to 0
        const initialCash = {};
        const initialUpi = {};
        ordersWithOutstanding.forEach((order) => {
          initialCash[order.id] = '0';
          initialUpi[order.id] = '0';
        });
        setCashPayments(initialCash);
        setUpiPayments(initialUpi);
      }
    } catch (error) {
      setError(error.response?.data?.message || 'Failed to fetch orders');
    } finally {
      setLoading(false);
    }
  };

  const handleCashChange = (orderId, value) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;

    const numValue = parseFloat(value) || 0;
    const upiValue = parseFloat(upiPayments[orderId] || 0);
    const totalPayment = numValue + upiValue;

    if (totalPayment > order.remainingDue) {
      // Adjust cash to fit within remaining due
      const maxCash = Math.max(0, order.remainingDue - upiValue);
      setCashPayments({ ...cashPayments, [orderId]: maxCash.toFixed(2) });
    } else if (numValue < 0) {
      setCashPayments({ ...cashPayments, [orderId]: '0' });
    } else {
      setCashPayments({ ...cashPayments, [orderId]: value });
    }
  };

  const handleUpiChange = (orderId, value) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;

    const numValue = parseFloat(value) || 0;
    const cashValue = parseFloat(cashPayments[orderId] || 0);
    const totalPayment = numValue + cashValue;

    if (totalPayment > order.remainingDue) {
      // Adjust UPI to fit within remaining due
      const maxUpi = Math.max(0, order.remainingDue - cashValue);
      setUpiPayments({ ...upiPayments, [orderId]: maxUpi.toFixed(2) });
    } else if (numValue < 0) {
      setUpiPayments({ ...upiPayments, [orderId]: '0' });
    } else {
      setUpiPayments({ ...upiPayments, [orderId]: value });
    }
  };

  const handleFullPayment = (orderId) => {
    const order = orders.find((o) => o.id === orderId);
    if (order) {
      // Set full payment as cash by default
      setCashPayments({ ...cashPayments, [orderId]: order.remainingDue.toFixed(2) });
      setUpiPayments({ ...upiPayments, [orderId]: '0' });
    }
  };

  const getTotalPayment = (orderId) => {
    const cash = parseFloat(cashPayments[orderId] || 0);
    const upi = parseFloat(upiPayments[orderId] || 0);
    return cash + upi;
  };

  const handleSubmitPayment = async (orderId) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;

    const cashAmount = parseFloat(cashPayments[orderId] || 0);
    const upiAmount = parseFloat(upiPayments[orderId] || 0);
    const totalPayment = cashAmount + upiAmount;

    if (totalPayment <= 0) {
      setError('Please enter cash or UPI amount');
      return;
    }

    // Allow small floating point differences (1 paisa tolerance)
    const tolerance = 0.01;
    if (totalPayment > order.remainingDue + tolerance) {
      setError(`Total payment amount cannot exceed remaining due (₹${order.remainingDue.toFixed(2)})`);
      return;
    }

    try {
      setSubmitting({ ...submitting, [orderId]: true });
      setError('');
      setSuccessMessage('');

      let response;
      if (editingPayment && editingPayment.orderId === orderId) {
        // Update existing payment
        response = await api.put(`/payments/${editingPayment.id}`, {
          cashAmount: cashAmount,
          upiAmount: upiAmount,
          datePaid: editingPayment.datePaid,
        });
      } else {
        // Create new payment
        response = await api.post('/payments', {
        orderId: orderId,
        cashAmount: cashAmount,
        upiAmount: upiAmount,
        datePaid: new Date().toISOString(),
      });
      }

      if (response.data.success) {
        if (editingPayment) {
          setEditingPayment(null);
          setEditOrderId(null);
          // Clear URL parameter
          window.history.replaceState({}, '', '/dashboard/payments');
        }
        setSuccessMessage(
          `Payment of ₹${totalPayment.toFixed(2)} (Cash: ₹${cashAmount.toFixed(2)}, UPI: ₹${upiAmount.toFixed(2)}) recorded successfully.`
        );
        
        // Refresh orders to get updated data
        await fetchOrders();
        await fetchPaymentStats();
        
        // Clear success message after 3 seconds
        setTimeout(() => {
          setSuccessMessage('');
        }, 3000);
      }
    } catch (error) {
      setError(
        error.response?.data?.message ||
          error.response?.data?.errors?.[0]?.message ||
          'Failed to record payment'
      );
    } finally {
      setSubmitting({ ...submitting, [orderId]: false });
    }
  };

  const handleExportByDate = async (format) => {
    try {
      const selectedDate = new Date(exportDate);
      selectedDate.setHours(0, 0, 0, 0);
      const nextDay = new Date(selectedDate);
      nextDay.setDate(nextDay.getDate() + 1);

      const response = await api.get('/payments');
      if (response.data.success) {
        const paymentsData = response.data.data
          .filter((p) => {
            const paymentDate = new Date(p.datePaid);
            return paymentDate >= selectedDate && paymentDate < nextDay;
          })
          .map((p) => ({
            orderId: p.orderId,
            customerName: p.order?.customer?.name || '',
            entityName: p.order?.customer?.entityName || '',
            productName: p.order?.product?.name || '',
            orderAmount: p.order?.totalAmount || 0,
            cashAmount: p.cashAmount || 0,
            upiAmount: p.upiAmount || 0,
            amountPaid: p.amountPaid,
            datePaid: p.datePaid,
          }));

        if (paymentsData.length === 0) {
          alert('No payments found for the selected date');
          return;
        }

        if (format === 'excel') {
          exportCollectionReportToExcel(paymentsData);
        } else {
          exportCollectionReportToPDF(paymentsData);
        }
      }
    } catch (error) {
      setError('Failed to fetch payments for export');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary-600 border-r-transparent"></div>
          <p className="mt-4 text-gray-600">Loading orders...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Payment Entry</h1>
          <p className="mt-1 text-sm text-gray-600">Record payments for orders with outstanding balance</p>
        </div>
      </div>

      {/* Payment Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div className="rounded-lg bg-white p-6 shadow hover:shadow-md transition-shadow">
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-green-100 rounded-md p-3">
              <svg className="h-6 w-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
            </div>
            <div className="ml-4">
              <h3 className="text-sm font-medium text-gray-500">Collected Cash (Today)</h3>
              <p className="mt-1 text-3xl font-semibold text-green-600">
                ₹{paymentStats.collectedCash.toFixed(2)}
              </p>
            </div>
          </div>
        </div>

        <div className="rounded-lg bg-white p-6 shadow hover:shadow-md transition-shadow">
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-blue-100 rounded-md p-3">
              <svg className="h-6 w-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
            </div>
            <div className="ml-4">
              <h3 className="text-sm font-medium text-gray-500">Collected UPI (Today)</h3>
              <p className="mt-1 text-3xl font-semibold text-blue-600">
                ₹{paymentStats.collectedUPI.toFixed(2)}
              </p>
            </div>
          </div>
        </div>
      </div>

      {isOwner() && (
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <div className="flex items-center space-x-2 border border-gray-300 rounded-md px-3 py-2">
              <CalendarIcon className="h-5 w-5 text-gray-500" />
              <input
                type="date"
                value={exportDate}
                onChange={(e) => setExportDate(e.target.value)}
                className="border-none outline-none text-sm"
              />
            </div>
            <button
              onClick={() => handleExportByDate('excel')}
              className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
            >
              <ArrowDownTrayIcon className="h-4 w-4" />
              <span>Export Excel</span>
            </button>
            <button
              onClick={() => handleExportByDate('pdf')}
              className="flex items-center space-x-2 px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors"
            >
              <ArrowDownTrayIcon className="h-4 w-4" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-md bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      {successMessage && (
        <div className="mb-4 rounded-md bg-green-50 p-4 text-sm text-green-800 flex items-center space-x-2">
          <CheckCircleIcon className="h-5 w-5" />
          <span>{successMessage}</span>
        </div>
      )}

      {orders.length === 0 ? (
        <div className="rounded-lg bg-white shadow p-6 text-center text-gray-500">
          No orders with outstanding balance found.
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const totalPayment = getTotalPayment(order.id);
            const isFullyPaid = totalPayment >= order.remainingDue;
            
            return (
              <div
                key={order.id}
                className="rounded-lg bg-white shadow p-6 border-l-4 border-primary-500"
              >
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  {/* Order Information */}
                  <div className="lg:col-span-2">
                    <div className="flex items-start justify-between mb-4">
                      <div>
                        <h3 className="text-lg font-semibold text-gray-900">
                          Order #{order.id}
                        </h3>
                        <p className="text-sm text-gray-600 mt-1">
                          {new Date(order.createdAt).toLocaleDateString('en-IN', {
                            year: 'numeric',
                            month: 'long',
                            day: 'numeric',
                          })}
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1 text-xs font-medium rounded-full ${
                          order.orderType === 'daily'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-purple-100 text-purple-800'
                        }`}
                      >
                        {order.orderType}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-4 mb-4">
                      <div>
                        <p className="text-sm text-gray-600">Customer</p>
                        <p className="text-base font-medium text-gray-900">
                          {order.customer?.name || 'N/A'}
                        </p>
                        <p className="text-xs text-gray-500">
                          {order.customer?.entityName || ''}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Product</p>
                        <p className="text-base font-medium text-gray-900">
                          {order.product?.name || 'N/A'}
                        </p>
                        <p className="text-xs text-gray-500">
                          Qty: {order.quantityUnits} units
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-4 pt-4 border-t border-gray-200">
                      <div>
                        <p className="text-sm text-gray-600">Total Amount</p>
                        <p className="text-lg font-semibold text-gray-900">
                          ₹{order.totalAmount?.toFixed(2) || '0.00'}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Payments Made</p>
                        <p className="text-lg font-semibold text-green-600">
                          ₹{order.totalPayments?.toFixed(2) || '0.00'}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Remaining Due</p>
                        <p className="text-lg font-semibold text-red-600">
                          ₹{order.remainingDue?.toFixed(2) || '0.00'}
                        </p>
                      </div>
                    </div>

                    {/* Customer Outstanding Balance */}
                    {order.customer && (
                      <div className="mt-4 p-3 bg-blue-50 rounded-md">
                        <p className="text-sm text-gray-600">Customer Outstanding Balance</p>
                        <p className="text-base font-semibold text-blue-900">
                          ₹{parseFloat(order.customer.outstandingDue || 0).toFixed(2)}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Payment Form */}
                  <div className="lg:col-span-1 border-t lg:border-t-0 lg:border-l border-gray-200 lg:pl-6 pt-4 lg:pt-0">
                    <h4 className="text-sm font-semibold text-gray-900 mb-4">Enter Payment</h4>
                    
                    <div className="space-y-4">
                      <div>
                        <label
                          htmlFor={`cash-${order.id}`}
                          className="block text-sm font-medium text-gray-700 mb-2"
                        >
                          Cash Amount (₹)
                        </label>
                        <input
                          type="number"
                          id={`cash-${order.id}`}
                          min="0"
                          step="0.01"
                          value={cashPayments[order.id] || '0'}
                          onChange={(e) => handleCashChange(order.id, e.target.value)}
                          disabled={isFullyPaid}
                          className="w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                          placeholder="0.00"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor={`upi-${order.id}`}
                          className="block text-sm font-medium text-gray-700 mb-2"
                        >
                          UPI Amount (₹)
                        </label>
                        <input
                          type="number"
                          id={`upi-${order.id}`}
                          min="0"
                          step="0.01"
                          value={upiPayments[order.id] || '0'}
                          onChange={(e) => handleUpiChange(order.id, e.target.value)}
                          disabled={isFullyPaid}
                          className="w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
                          placeholder="0.00"
                        />
                      </div>

                      {/* Total Payment Display */}
                      <div className="bg-gray-50 p-3 rounded-md">
                        <div className="flex justify-between items-center">
                          <span className="text-sm font-medium text-gray-700">Total Payment:</span>
                          <span className="text-lg font-semibold text-primary-600">
                            ₹{totalPayment.toFixed(2)}
                          </span>
                        </div>
                        <div className="mt-2 text-xs text-gray-500">
                          Cash: ₹{parseFloat(cashPayments[order.id] || 0).toFixed(2)} | 
                          UPI: ₹{parseFloat(upiPayments[order.id] || 0).toFixed(2)}
                        </div>
                        <p className="mt-1 text-xs text-gray-500">
                          Max: ₹{order.remainingDue.toFixed(2)}
                        </p>
                      </div>

                      <div className="flex space-x-2">
                        <button
                          type="button"
                          onClick={() => handleFullPayment(order.id)}
                          disabled={isFullyPaid}
                          className="flex-1 px-3 py-2 text-xs font-medium text-primary-600 hover:text-primary-700 border border-primary-300 rounded-md hover:bg-primary-50 disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Full Payment
                        </button>
                      </div>

                      <button
                        onClick={() => handleSubmitPayment(order.id)}
                        disabled={
                          submitting[order.id] ||
                          totalPayment <= 0
                        }
                        className="w-full rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                      >
                        {submitting[order.id] 
                          ? (editingPayment && editingPayment.orderId === order.id ? 'Updating...' : 'Processing...')
                          : editingPayment && editingPayment.orderId === order.id
                            ? 'Update Payment'
                            : 'Record Payment'}
                      </button>
                      {editingPayment && editingPayment.orderId === order.id && (
                        <button
                          onClick={() => {
                            setEditingPayment(null);
                            setEditOrderId(null);
                            setCashPayments({ ...cashPayments, [order.id]: '0' });
                            setUpiPayments({ ...upiPayments, [order.id]: '0' });
                            window.history.replaceState({}, '', '/dashboard/payments');
                          }}
                          className="mt-2 w-full rounded-md bg-gray-600 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
                        >
                          Cancel Edit
                        </button>
                      )}

                      {order.payments && order.payments.length > 0 && (
                        <div className="mt-4 pt-4 border-t border-gray-200">
                          <p className="text-xs font-medium text-gray-700 mb-2">
                            Previous Payments
                          </p>
                          <div className="space-y-1 max-h-32 overflow-y-auto">
                            {order.payments.map((payment) => (
                              <div
                                key={payment.id}
                                className="flex items-center justify-between text-xs text-gray-600"
                              >
                                <span>
                                  ₹{parseFloat(payment.amountPaid || 0).toFixed(2)}
                                  {payment.cashAmount > 0 && payment.upiAmount > 0 && (
                                    <span className="text-gray-400">
                                      {' '}(Cash: ₹{parseFloat(payment.cashAmount || 0).toFixed(2)}, UPI: ₹{parseFloat(payment.upiAmount || 0).toFixed(2)})
                                    </span>
                                  )}
                                  {' - '}
                                  {new Date(payment.datePaid).toLocaleDateString('en-IN')}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
