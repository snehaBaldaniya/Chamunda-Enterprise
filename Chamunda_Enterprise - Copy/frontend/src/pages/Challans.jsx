import { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { PrinterIcon, CalendarIcon, ArrowDownTrayIcon, PlusIcon, XMarkIcon, ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import { exportChallanToExcel, exportChallanToPDF } from '../utils/exportUtils';

export default function Challans() {
  const { isOwner } = useAuth();
  const [challans, setChallans] = useState([]);
  const [filteredChallans, setFilteredChallans] = useState([]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  
  // Generate challan modal state
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [vans, setVans] = useState([]);
  const [generateDate, setGenerateDate] = useState(new Date().toISOString().split('T')[0]);
  const [selectedVanId, setSelectedVanId] = useState('');
  const [pendingOrders, setPendingOrders] = useState([]);
  const [selectedOrderIds, setSelectedOrderIds] = useState([]);
  const [loadingPendingOrders, setLoadingPendingOrders] = useState(false);
  const [showCapacityWarning, setShowCapacityWarning] = useState(false);
  const [capacityWarningMessage, setCapacityWarningMessage] = useState('');
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    fetchChallans();
    fetchVans();
  }, []);

  useEffect(() => {
    filterChallansByDate();
  }, [selectedDate, challans]);

  useEffect(() => {
    if (showGenerateModal && generateDate) {
      fetchPendingOrders();
    }
  }, [showGenerateModal, generateDate]);

  useEffect(() => {
    if (selectedVanId && selectedOrderIds.length > 0) {
      validateCapacity();
    }
  }, [selectedVanId, selectedOrderIds]);

  const fetchChallans = async () => {
    try {
      setLoading(true);
      const response = await api.get('/challans');
      if (response.data.success) {
        setChallans(response.data.data);
      }
    } catch (error) {
      setError(error.response?.data?.message || 'Failed to fetch challans');
    } finally {
      setLoading(false);
    }
  };

  const fetchVans = async () => {
    try {
      const response = await api.get('/vans');
      if (response.data.success) {
        setVans(response.data.data);
      }
    } catch (error) {
      console.error('Failed to fetch vans:', error);
    }
  };

  const fetchPendingOrders = async () => {
    try {
      setLoadingPendingOrders(true);
      const response = await api.get(`/challans/pending-orders?date=${generateDate}`);
      if (response.data.success) {
        setPendingOrders(response.data.data);
        setSelectedOrderIds([]);
      }
    } catch (error) {
      console.error('Failed to fetch pending orders:', error);
      setPendingOrders([]);
    } finally {
      setLoadingPendingOrders(false);
    }
  };

  const validateCapacity = () => {
    const selectedVan = vans.find(v => v.id === parseInt(selectedVanId));
    if (!selectedVan) return;

    const selectedOrders = pendingOrders.filter(o => selectedOrderIds.includes(o.id));
    const totalCapacityNeeded = selectedOrders.reduce((sum, order) => sum + order.quantityUnits, 0);

    if (totalCapacityNeeded > selectedVan.capacityUnits) {
      setShowCapacityWarning(true);
      setCapacityWarningMessage(
        `Total capacity needed (${totalCapacityNeeded} units) exceeds van capacity (${selectedVan.capacityUnits} units). Please select fewer orders.`
      );
    } else {
      setShowCapacityWarning(false);
    }
  };

  const filterChallansByDate = () => {
    if (!selectedDate) {
      setFilteredChallans(challans);
      return;
    }

    const selected = new Date(selectedDate);
    selected.setHours(0, 0, 0, 0);

    const filtered = challans.filter((challan) => {
      const challanDate = new Date(challan.date);
      challanDate.setHours(0, 0, 0, 0);
      return challanDate.getTime() === selected.getTime();
    });

    setFilteredChallans(filtered);
  };

  const handleOrderToggle = (orderId) => {
    if (selectedOrderIds.includes(orderId)) {
      setSelectedOrderIds(selectedOrderIds.filter(id => id !== orderId));
    } else {
      setSelectedOrderIds([...selectedOrderIds, orderId]);
    }
  };

  const handleSelectAll = () => {
    if (selectedOrderIds.length === pendingOrders.length) {
      setSelectedOrderIds([]);
    } else {
      setSelectedOrderIds(pendingOrders.map(o => o.id));
    }
  };

  const handleGenerateChallan = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMessage('');
    
    if (!generateDate || !selectedVanId) {
      setError('Please select both date and van');
      return;
    }

    if (selectedOrderIds.length === 0) {
      setError('Please select at least one order to assign');
      return;
    }

    const selectedVan = vans.find(v => v.id === parseInt(selectedVanId));
    const selectedOrders = pendingOrders.filter(o => selectedOrderIds.includes(o.id));
    const totalCapacityNeeded = selectedOrders.reduce((sum, order) => sum + order.quantityUnits, 0);

    if (totalCapacityNeeded > selectedVan.capacityUnits) {
      setError(`Total capacity needed (${totalCapacityNeeded} units) exceeds van capacity (${selectedVan.capacityUnits} units). Please select fewer orders.`);
      return;
    }

    try {
      setGenerating(true);
      const response = await api.post('/challans/generate', {
        date: generateDate,
        vanId: parseInt(selectedVanId),
        orderIds: selectedOrderIds
      });

      if (response.data.success) {
        setSuccessMessage(
          `Successfully generated ${response.data.data.totalChallans} challan(s) for ${response.data.data.totalOrders} orders`
        );
        setShowGenerateModal(false);
        setGenerateDate(new Date().toISOString().split('T')[0]);
        setSelectedVanId('');
        setSelectedOrderIds([]);
        setPendingOrders([]);
        
        // Refresh challans list
        await fetchChallans();
        
        // Clear success message after 5 seconds
        setTimeout(() => {
          setSuccessMessage('');
        }, 5000);
      }
    } catch (error) {
      const errorMessage = error.response?.data?.message || 'Failed to generate challan';
      const availableDates = error.response?.data?.availableDates || [];
      
      if (error.response?.data?.totalCapacityNeeded) {
        setError(`${errorMessage}. Total capacity needed: ${error.response.data.totalCapacityNeeded} units. Van capacity: ${error.response.data.vanCapacity} units.`);
      } else if (availableDates.length > 0) {
        setError(`${errorMessage} Available dates with unassigned orders: ${availableDates.join(', ')}`);
      } else {
        setError(errorMessage);
      }
    } finally {
      setGenerating(false);
    }
  };

  const handlePrintChallan = (challanId) => {
    // Create a print window with only the challan content
    const challan = filteredChallans.find(c => c.challanId === challanId);
    if (!challan) return;

    const printWindow = window.open('', '_blank');
    const printContent = generatePrintContent(challan);
    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 250);
  };

  const generatePrintContent = (challan) => {
    const printDate = new Date().toLocaleDateString('en-IN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });

    return `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Challan ${challan.challanId}</title>
          <style>
            @page {
              margin: 1cm;
              size: A4;
            }
            body {
              font-family: Arial, sans-serif;
              margin: 0;
              padding: 20px;
            }
            .challan-header {
              border-bottom: 2px solid #000;
              padding-bottom: 10px;
              margin-bottom: 20px;
            }
            .challan-header h1 {
              margin: 0;
              font-size: 24px;
            }
            .challan-info {
              margin-bottom: 20px;
            }
            .challan-info p {
              margin: 5px 0;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin: 20px 0;
            }
            th, td {
              border: 1px solid #000;
              padding: 8px;
              text-align: left;
            }
            th {
              background-color: #f0f0f0;
              font-weight: bold;
            }
            .total-row {
              font-weight: bold;
              background-color: #f0f0f0;
            }
            .footer {
              margin-top: 30px;
              padding-top: 10px;
              border-top: 2px solid #000;
              text-align: right;
            }
          </style>
        </head>
        <body>
          <div class="challan-header">
            <h1>Challan ID: ${challan.challanId}</h1>
          </div>
          
          <div class="challan-info">
            <p><strong>Date:</strong> ${formatDate(challan.date)}</p>
            <p><strong>Van Number:</strong> ${challan.vanNumber}</p>
            <p><strong>Driver Name:</strong> ${challan.driverName}</p>
            <p><strong>Total Orders:</strong> ${challan.orderCount}</p>
          </div>

          <h3>Delivery List:</h3>
          <table>
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Type</th>
                <th>Entity Name</th>
                <th>Area</th>
                <th>Route</th>
                <th>Products</th>
                <th>Quantity</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              ${challan.orders.map(order => `
                <tr>
                  <td>${order.orderId}</td>
                  <td>${order.orderType}</td>
                  <td>${order.customerEntityName}</td>
                  <td>${order.customerArea || 'N/A'}</td>
                  <td>${order.customerRoute || 'N/A'}</td>
                  <td>${order.productName}</td>
                  <td>${order.quantity}</td>
                  <td>₹${order.amountToBeCollected.toFixed(2)}</td>
                </tr>
              `).join('')}
            </tbody>
            <tfoot>
              <tr class="total-row">
                <td colspan="7" style="text-align: right;"><strong>Total of Challan:</strong></td>
                <td><strong>₹${challan.totalCollection.toFixed(2)}</strong></td>
              </tr>
            </tfoot>
          </table>

          <div class="footer">
            <p><strong>Printed on:</strong> ${printDate}</p>
          </div>
        </body>
      </html>
    `;
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const year = date.getFullYear();
    return `${day}-${month}-${year}`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary-600 border-r-transparent"></div>
          <p className="mt-4 text-gray-600">Loading challans...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* Header with Date Filter and Actions - Hidden on Print */}
      <div className="mb-6 flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Challans</h1>
          <p className="mt-1 text-sm text-gray-600">View and print delivery challans</p>
        </div>
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <CalendarIcon className="h-5 w-5 text-gray-500" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
            />
          </div>
          <button
            onClick={() => {
              setShowGenerateModal(true);
              setGenerateDate(new Date().toISOString().split('T')[0]);
              setSelectedVanId('');
              setSelectedOrderIds([]);
            }}
            className="flex items-center space-x-2 rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 transition-colors"
          >
            <PlusIcon className="h-5 w-5" />
            <span>Generate Challan</span>
          </button>
          {filteredChallans.length > 0 && isOwner() && (
            <>
              <button
                onClick={() => exportChallanToExcel(filteredChallans, selectedDate)}
                className="flex items-center space-x-2 rounded-md bg-green-600 px-4 py-2 text-sm font-medium text-white hover:bg-green-700 transition-colors"
              >
                <ArrowDownTrayIcon className="h-5 w-5" />
                <span>Export Excel</span>
              </button>
              <button
                onClick={() => exportChallanToPDF(filteredChallans, selectedDate)}
                className="flex items-center space-x-2 rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 transition-colors"
              >
                <ArrowDownTrayIcon className="h-5 w-5" />
                <span>Export PDF</span>
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-md bg-red-50 p-4 text-sm text-red-800 print:hidden">
          {error}
        </div>
      )}

      {successMessage && (
        <div className="mb-4 rounded-md bg-green-50 p-4 text-sm text-green-800 print:hidden">
          {successMessage}
        </div>
      )}

      {filteredChallans.length === 0 ? (
        <div className="rounded-lg bg-white shadow p-6 text-center text-gray-500 print:hidden">
          {selectedDate
            ? `No challans found for ${formatDate(selectedDate)}`
            : 'No challans found. Select a date to view challans or generate a new challan.'}
        </div>
      ) : (
        <div className="space-y-6">
          {filteredChallans.map((challan) => (
            <div
              key={challan.challanId}
              className="rounded-lg bg-white shadow print:shadow-none print:border print:border-gray-300 break-inside-avoid"
            >
              {/* Challan Header */}
              <div className="border-b border-gray-200 p-6 print:border-b-2">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">
                      Challan ID: {challan.challanId}
                    </h2>
                    <p className="mt-1 text-sm text-gray-600">
                      Date: {formatDate(challan.date)}
                    </p>
                  </div>
                  <div className="text-right print:hidden">
                    <button
                      onClick={() => handlePrintChallan(challan.challanId)}
                      className="flex items-center space-x-2 px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
                    >
                      <PrinterIcon className="h-5 w-5" />
                      <span>Print</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Challan Details */}
              <div className="p-6">
                <div className="grid grid-cols-2 gap-4 mb-6">
                  <div>
                    <p className="text-sm text-gray-600">Van Number</p>
                    <p className="text-base font-medium text-gray-900">{challan.vanNumber}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Driver Name</p>
                    <p className="text-base font-medium text-gray-900">{challan.driverName}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Total Orders</p>
                    <p className="text-base font-medium text-gray-900">{challan.orderCount}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Total Collection</p>
                    <p className="text-lg font-semibold text-gray-900">₹{challan.totalCollection.toFixed(2)}</p>
                  </div>
                </div>

                {/* Delivery List */}
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Delivery List:</h3>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50 print:bg-gray-100">
                      <tr>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                          Order ID
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                          Type
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                          Entity Name
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                          Area
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                          Route
                        </th>
                        <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                          Products
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-700 uppercase tracking-wider">
                          Quantity
                        </th>
                        <th className="px-4 py-3 text-right text-xs font-medium text-gray-700 uppercase tracking-wider">
                          Amount
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {challan.orders.map((order) => (
                        <tr key={order.orderId} className="hover:bg-gray-50 print:hover:bg-white">
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                            {order.orderId}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <span className={`px-2 py-1 text-xs font-medium rounded-full ${
                              order.orderType === 'daily'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-purple-100 text-purple-800'
                            }`}>
                              {order.orderType}
                            </span>
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900">
                            {order.customerEntityName}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600">
                            {order.customerArea || 'N/A'}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600">
                            {order.customerRoute || 'N/A'}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-600">
                            {order.productName}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-900 text-right">
                            {order.quantity}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap text-sm font-semibold text-gray-900 text-right">
                            ₹{order.amountToBeCollected.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-gray-50 print:bg-gray-100">
                      <tr>
                        <td colSpan="7" className="px-4 py-3 text-right text-sm font-medium text-gray-900">
                          Total of Challan:
                        </td>
                        <td className="px-4 py-3 text-right text-sm font-bold text-gray-900">
                          ₹{challan.totalCollection.toFixed(2)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Footer */}
                <div className="mt-6 pt-4 border-t border-gray-200 print:border-t-2">
                  <div className="flex items-center justify-between text-sm text-gray-600">
                    <p className="print:hidden">Generated on: {formatDate(challan.createdAt)}</p>
                    <p className="hidden print:block">
                      <strong>Printed on:</strong> {new Date().toLocaleDateString('en-IN', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                      })}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Generate Challan Modal */}
      {showGenerateModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-10 mx-auto p-5 border w-full max-w-4xl shadow-lg rounded-md bg-white mb-10">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900">Generate Challan</h3>
              <button
                onClick={() => {
                  setShowGenerateModal(false);
                  setError('');
                  setSelectedOrderIds([]);
                  setPendingOrders([]);
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <XMarkIcon className="h-6 w-6" />
              </button>
            </div>

            <form onSubmit={handleGenerateChallan}>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="generate-date" className="block text-sm font-medium text-gray-700 mb-2">
                      Date
                    </label>
                    <input
                      type="date"
                      id="generate-date"
                      value={generateDate}
                      onChange={(e) => {
                        setGenerateDate(e.target.value);
                        setSelectedOrderIds([]);
                      }}
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
                      required
                    />
                  </div>

                  <div>
                    <label htmlFor="van-select" className="block text-sm font-medium text-gray-700 mb-2">
                      Select Van
                    </label>
                    <select
                      id="van-select"
                      value={selectedVanId}
                      onChange={(e) => setSelectedVanId(e.target.value)}
                      className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
                      required
                    >
                      <option value="">Select a van</option>
                      {vans.map((van) => (
                        <option key={van.id} value={van.id}>
                          {van.vanNumber} - {van.driverName} (Capacity: {van.capacityUnits} units)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Pending Orders List */}
                {generateDate && (
                  <div className="mt-6">
                    <div className="flex items-center justify-between mb-4">
                      <h4 className="text-sm font-semibold text-gray-900">Pending Orders for {formatDate(generateDate)}</h4>
                      {pendingOrders.length > 0 && (
                        <button
                          type="button"
                          onClick={handleSelectAll}
                          className="text-sm text-primary-600 hover:text-primary-700"
                        >
                          {selectedOrderIds.length === pendingOrders.length ? 'Deselect All' : 'Select All'}
                        </button>
                      )}
                    </div>

                    {loadingPendingOrders ? (
                      <div className="flex items-center justify-center py-8">
                        <div className="text-center">
                          <div className="inline-block h-6 w-6 animate-spin rounded-full border-4 border-solid border-primary-600 border-r-transparent"></div>
                          <p className="mt-2 text-sm text-gray-600">Loading pending orders...</p>
                        </div>
                      </div>
                    ) : pendingOrders.length === 0 ? (
                      <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4 text-sm text-yellow-800">
                        No pending orders found for {formatDate(generateDate)}
                      </div>
                    ) : (
                      <div className="border border-gray-200 rounded-md max-h-96 overflow-y-auto">
                        <table className="min-w-full divide-y divide-gray-200">
                          <thead className="bg-gray-50 sticky top-0">
                            <tr>
                              <th className="px-4 py-2 w-12">
                                <input
                                  type="checkbox"
                                  checked={selectedOrderIds.length === pendingOrders.length && pendingOrders.length > 0}
                                  onChange={handleSelectAll}
                                  className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                                />
                              </th>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Order ID</th>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Entity Name</th>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Route</th>
                              <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                              <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Quantity</th>
                              <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase">Amount</th>
                            </tr>
                          </thead>
                          <tbody className="bg-white divide-y divide-gray-200">
                            {pendingOrders.map((order) => (
                              <tr key={order.id} className="hover:bg-gray-50">
                                <td className="px-4 py-2">
                                  <input
                                    type="checkbox"
                                    checked={selectedOrderIds.includes(order.id)}
                                    onChange={() => handleOrderToggle(order.id)}
                                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                                  />
                                </td>
                                <td className="px-4 py-2 text-sm text-gray-900">#{order.id}</td>
                                <td className="px-4 py-2 text-sm">
                                  <span className={`px-2 py-1 text-xs rounded-full ${
                                    order.orderType === 'daily' ? 'bg-blue-100 text-blue-800' : 'bg-purple-100 text-purple-800'
                                  }`}>
                                    {order.orderType}
                                  </span>
                                </td>
                                <td className="px-4 py-2 text-sm text-gray-600">{order.customerEntityName}</td>
                                <td className="px-4 py-2 text-sm text-gray-600">{order.customerRoute || 'N/A'}</td>
                                <td className="px-4 py-2 text-sm text-gray-600">{order.productName}</td>
                                <td className="px-4 py-2 text-sm text-gray-900 text-right">{order.quantityUnits}</td>
                                <td className="px-4 py-2 text-sm font-semibold text-gray-900 text-right">₹{order.totalAmount.toFixed(2)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {/* Capacity Info */}
                    {selectedVanId && selectedOrderIds.length > 0 && (
                      <div className="mt-4">
                        {(() => {
                          const selectedVan = vans.find(v => v.id === parseInt(selectedVanId));
                          const selectedOrders = pendingOrders.filter(o => selectedOrderIds.includes(o.id));
                          const totalCapacityNeeded = selectedOrders.reduce((sum, order) => sum + order.quantityUnits, 0);
                          const capacityUsed = ((totalCapacityNeeded / selectedVan.capacityUnits) * 100).toFixed(1);
                          
                          return (
                            <div className={`p-3 rounded-md ${
                              totalCapacityNeeded > selectedVan.capacityUnits 
                                ? 'bg-red-50 border border-red-200' 
                                : totalCapacityNeeded > selectedVan.capacityUnits * 0.9
                                  ? 'bg-yellow-50 border border-yellow-200'
                                  : 'bg-green-50 border border-green-200'
                            }`}>
                              <div className="flex items-center justify-between text-sm">
                                <span className="font-medium text-gray-700">
                                  Capacity Usage:
                                </span>
                                <span className={`font-semibold ${
                                  totalCapacityNeeded > selectedVan.capacityUnits 
                                    ? 'text-red-600' 
                                    : totalCapacityNeeded > selectedVan.capacityUnits * 0.9
                                      ? 'text-yellow-600'
                                      : 'text-green-600'
                                }`}>
                                  {totalCapacityNeeded} / {selectedVan.capacityUnits} units ({capacityUsed}%)
                                </span>
                              </div>
                              {totalCapacityNeeded > selectedVan.capacityUnits && (
                                <div className="mt-2 flex items-center text-sm text-red-600">
                                  <ExclamationTriangleIcon className="h-4 w-4 mr-1" />
                                  <span>Capacity exceeded! Please select fewer orders.</span>
                                </div>
                              )}
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </div>
                )}

                {/* Capacity Warning Popup */}
                {showCapacityWarning && (
                  <div className="fixed inset-0 bg-gray-600 bg-opacity-50 flex items-center justify-center z-50">
                    <div className="bg-white rounded-lg shadow-lg p-6 max-w-md">
                      <div className="flex items-center mb-4">
                        <ExclamationTriangleIcon className="h-6 w-6 text-red-600 mr-2" />
                        <h3 className="text-lg font-semibold text-gray-900">Capacity Exceeded</h3>
                      </div>
                      <p className="text-sm text-gray-700 mb-4">{capacityWarningMessage}</p>
                      <button
                        onClick={() => setShowCapacityWarning(false)}
                        className="w-full px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
                      >
                        OK
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-6 flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowGenerateModal(false);
                    setError('');
                    setSelectedOrderIds([]);
                    setPendingOrders([]);
                  }}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={generating || selectedOrderIds.length === 0}
                  className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {generating ? 'Generating...' : `Generate Challan (${selectedOrderIds.length} order${selectedOrderIds.length !== 1 ? 's' : ''})`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Print Styles */}
      <style>{`
        @media print {
          @page {
            margin: 1cm;
            size: A4;
          }
          
          body {
            background: white;
          }
          
          /* Hide sidebar and navigation */
          aside, nav, header {
            display: none !important;
          }
          
          .print\\:hidden {
            display: none !important;
          }
          
          .print\\:shadow-none {
            box-shadow: none !important;
          }
          
          .print\\:border {
            border: 1px solid #e5e7eb !important;
          }
          
          .print\\:border-b-2 {
            border-bottom-width: 2px !important;
          }
          
          .print\\:border-t-2 {
            border-top-width: 2px !important;
          }
          
          .print\\:bg-gray-100 {
            background-color: #f3f4f6 !important;
          }
          
          .break-inside-avoid {
            break-inside: avoid;
            page-break-inside: avoid;
          }
          
          h1, h2, h3 {
            page-break-after: avoid;
          }
          
          table {
            page-break-inside: auto;
          }
          
          tr {
            page-break-inside: avoid;
            page-break-after: auto;
          }
          
          thead {
            display: table-header-group;
          }
          
          tfoot {
            display: table-footer-group;
          }
        }
      `}</style>
    </div>
  );
}
