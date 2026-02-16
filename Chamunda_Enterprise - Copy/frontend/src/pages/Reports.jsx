import { useState, useEffect } from 'react';
import api from '../services/api';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { CalendarIcon, FunnelIcon, ArrowDownTrayIcon } from '@heroicons/react/24/outline';
import {
  exportSalesReportToExcel,
  exportSalesReportToPDF,
} from '../utils/exportUtils';

const COLORS = ['#0ea5e9', '#8b5cf6', '#10b981', '#f59e0b', '#ef4444', '#06b6d4'];

export default function Reports() {
  const [reportType, setReportType] = useState('daily'); // daily, weekly, monthly
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [filters, setFilters] = useState({
    productId: '',
    customerId: '',
    vanId: '',
    route: '',
    orderType: '', // '' = All Orders, 'daily' = Daily, 'special' = Special
  });
  const [customerSearch, setCustomerSearch] = useState('');
  const [filteredCustomers, setFilteredCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [vans, setVans] = useState([]);
  const [eodData, setEodData] = useState(null);
  const [salesData, setSalesData] = useState(null);
  const [ordersData, setOrdersData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchDropdownData();
    if (reportType === 'daily') {
      fetchEODData();
    }
  }, [reportType, date]);

  useEffect(() => {
    if (reportType !== 'daily' && startDate) {
      fetchSalesData();
    }
  }, [reportType, startDate, endDate, filters]);

  // Filter customers for the dropdown by search text (name, entityName, phone)
  useEffect(() => {
    if (!customers || !Array.isArray(customers)) {
      setFilteredCustomers([]);
      return;
    }
    const term = (customerSearch || '').trim().toLowerCase();
    if (!term) {
      setFilteredCustomers(customers);
      return;
    }
    const filtered = customers.filter((c) => {
      const name = (c.name || '').toLowerCase();
      const entityName = (c.entityName || '').toLowerCase();
      const phone = (c.phoneNumber || '').toLowerCase();
      return name.includes(term) || entityName.includes(term) || phone.includes(term);
    });
    setFilteredCustomers(filtered);
  }, [customers, customerSearch]);

  const fetchDropdownData = async () => {
    try {
      const [productsRes, customersRes, vansRes] = await Promise.all([
        api.get('/products'),
        api.get('/customers', { params: { page: 1, limit: 10000 } }),
        api.get('/vans'),
      ]);

      if (productsRes.data.success) setProducts(productsRes.data.data);
      if (customersRes.data.success) {
        setCustomers(customersRes.data.data);
        setFilteredCustomers(customersRes.data.data);
      }
      if (vansRes.data.success) setVans(vansRes.data.data);
    } catch (error) {
      console.error('Failed to fetch dropdown data:', error);
    }
  };

  const fetchEODData = async () => {
    try {
      setLoading(true);
      setError('');
      // Convert date string to ISO format for backend
      const dateObj = new Date(date);
      const response = await api.post('/eod/all', { date: dateObj.toISOString() });
      if (response.data.success) {
        setEodData(response.data.data);
      }
    } catch (error) {
      setError(error.response?.data?.message || 'Failed to fetch EOD data');
    } finally {
      setLoading(false);
    }
  };

  const fetchSalesData = async () => {
    try {
      setLoading(true);
      setError('');
      if (!startDate) {
        setError('Please select from date');
        setLoading(false);
        return;
      }
      const endpoint = reportType === 'weekly' ? '/sales/weekly' : '/sales/monthly';
      const requestBody = {
        startDate: new Date(startDate).toISOString(),
        endDate: endDate ? new Date(endDate).toISOString() : new Date(startDate).toISOString(),
      };
      if (filters.productId && filters.productId !== 'all') requestBody.productId = parseInt(filters.productId);
      if (filters.customerId && filters.customerId !== 'all') requestBody.customerId = parseInt(filters.customerId);
      if (filters.vanId && filters.vanId !== 'all') requestBody.vanId = parseInt(filters.vanId);
      if (filters.route && filters.route !== 'all') requestBody.route = parseInt(filters.route);
      if (filters.orderType && filters.orderType !== 'all') requestBody.orderType = filters.orderType;
      
      const response = await api.post(endpoint, requestBody);
      if (response.data.success) {
        setSalesData(response.data.data);
        // Use orders from sales API response (already filtered and includes all relations)
        const ordersFromResponse = response.data.data.orders || [];
        console.log('Orders from sales API - count:', ordersFromResponse.length);
        console.log('Orders from sales API - sample:', ordersFromResponse.length > 0 ? ordersFromResponse[0] : 'No orders');
        console.log('Full sales data response:', response.data.data);
        setOrdersData(ordersFromResponse);
      } else {
        console.error('Sales API response not successful:', response.data);
        setOrdersData([]);
      }
    } catch (error) {
      setError(error.response?.data?.message || 'Failed to fetch sales data');
    } finally {
      setLoading(false);
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters({ ...filters, [key]: value });
  };

  const handleApplyFilters = () => {
    if (reportType === 'daily') {
      fetchEODData();
    } else {
      fetchSalesData();
    }
  };

  const prepareProductPieData = () => {
    if (reportType === 'daily' && eodData?.productWiseSales?.products) {
      return eodData.productWiseSales.products.map((p) => ({
        name: p.productName,
        value: p.totalAmount,
      }));
    }
    if (salesData?.detailed?.productSales) {
      return salesData.detailed.productSales.map((p) => ({
        name: p.productName,
        value: p.totalAmount,
      }));
    }
    return [];
  };

  const prepareCustomerPieData = () => {
    if (salesData?.detailed?.customerSales) {
      return salesData.detailed.customerSales.slice(0, 10).map((c) => ({
        name: c.entityName || c.customerName,
        value: c.totalAmount,
      }));
    }
    return [];
  };

  const prepareVanPieData = () => {
    if (salesData?.detailed?.vanSales) {
      return salesData.detailed.vanSales.map((v) => ({
        name: v.vanNumber,
        value: v.totalAmount,
      }));
    }
    return [];
  };

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Reports & Analytics</h1>
        <p className="mt-1 text-sm text-gray-600">View comprehensive sales and performance reports</p>
      </div>

      {/* Report Type Selector */}
      <div className="mb-6 rounded-lg bg-white shadow p-4">
        <div className="flex items-center space-x-4">
          <label className="text-sm font-medium text-gray-700">Report Type:</label>
          <div className="flex space-x-2">
            <button
              onClick={() => {
                setReportType('daily');
                setEodData(null);
                setSalesData(null);
              }}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                reportType === 'daily'
                  ? 'bg-primary-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Daily EOD
            </button>
            <button
              onClick={() => {
                setReportType('weekly');
                setEodData(null);
                setSalesData(null);
                const today = new Date();
                const weekStart = new Date(today);
                const day = weekStart.getDay();
                const diff = weekStart.getDate() - day + (day === 0 ? -6 : 1);
                weekStart.setDate(diff);
                const weekEnd = new Date(weekStart);
                weekEnd.setDate(weekStart.getDate() + 6);
                setStartDate(weekStart.toISOString().split('T')[0]);
                setEndDate(weekEnd.toISOString().split('T')[0]);
              }}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                reportType === 'weekly'
                  ? 'bg-primary-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Weekly
            </button>
            <button
              onClick={() => {
                setReportType('monthly');
                setEodData(null);
                setSalesData(null);
                const today = new Date();
                const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
                const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
                setStartDate(monthStart.toISOString().split('T')[0]);
                setEndDate(monthEnd.toISOString().split('T')[0]);
              }}
              className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                reportType === 'monthly'
                  ? 'bg-primary-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Monthly
            </button>
          </div>
        </div>
      </div>

      {/* Date Range Selector */}
      <div className="mb-6 rounded-lg bg-white shadow p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                <CalendarIcon className="inline h-5 w-5 mr-1" />
              From Date <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
              value={reportType === 'daily' ? date : startDate}
              onChange={(e) => {
                if (reportType === 'daily') {
                  setDate(e.target.value);
                } else {
                  setStartDate(e.target.value);
                }
              }}
                className="w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
              required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  <CalendarIcon className="inline h-5 w-5 mr-1" />
              To Date <span className="text-gray-400 text-xs">(Optional)</span>
                </label>
                <input
                  type="date"
              value={reportType === 'daily' ? date : endDate}
              onChange={(e) => {
                if (reportType === 'daily') {
                  setDate(e.target.value);
                } else {
                  setEndDate(e.target.value);
                }
              }}
              min={reportType === 'daily' ? date : startDate}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
                />
              </div>
        </div>
      </div>

      {/* Filters */}
      <div className="mb-6 rounded-lg bg-white shadow p-4">
        <div className="flex items-center mb-4">
          <FunnelIcon className="h-5 w-5 text-gray-500 mr-2" />
          <h3 className="text-sm font-medium text-gray-700">Filters</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Product</label>
            <select
              value={filters.productId}
              onChange={(e) => handleFilterChange('productId', e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
            >
              <option value="">None</option>
              <option value="all">All Products</option>
              {products && Array.isArray(products) ? products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name}
                </option>
              )) : null}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Customer</label>
            <input
              type="text"
              placeholder="Search by entity name..."
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500 mb-2"
            />
            <select
              value={filters.customerId}
              onChange={(e) => handleFilterChange('customerId', e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
            >
              <option value="">None</option>
              <option value="all">All Customers</option>
              {filteredCustomers && Array.isArray(filteredCustomers) ? filteredCustomers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name} ({customer.entityName})
                </option>
              )) : null}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Van</label>
            <select
              value={filters.vanId}
              onChange={(e) => handleFilterChange('vanId', e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
            >
              <option value="">None</option>
              <option value="all">All Vans</option>
              {vans && Array.isArray(vans) ? vans.map((van) => (
                <option key={van.id} value={van.id}>
                  {van.vanNumber} - {van.driverName}
                </option>
              )) : null}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Route</label>
            <select
              value={filters.route}
              onChange={(e) => handleFilterChange('route', e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
            >
              <option value="">None</option>
              <option value="all">All Routes</option>
              {(() => {
                // Extract unique routes from customers with defensive checks
                if (!customers || !Array.isArray(customers)) {
                  return null;
                }
                const routeMap = new Map();
                customers.forEach(customer => {
                  if (customer && customer.route && customer.route.id) {
                    if (!routeMap.has(customer.route.id)) {
                      routeMap.set(customer.route.id, customer.route);
                    }
                  }
                });
                // Convert to array, sort by id, and map to options
                const routesArray = Array.from(routeMap.values())
                  .filter(route => route && route.id)
                  .sort((a, b) => (a.id || 0) - (b.id || 0));
                
                return routesArray.map((route) => (
                  <option key={route.id} value={route.id}>
                    {route.name || `Route ${route.id}`}
                  </option>
                ));
              })()}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Order Type</label>
            <select
              value={filters.orderType}
              onChange={(e) => handleFilterChange('orderType', e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
            >
              <option value="">None</option>
              <option value="all">All Orders</option>
              <option value="daily">Daily</option>
              <option value="special">Special</option>
            </select>
          </div>
        </div>
        <div className="mt-4 flex items-center space-x-2">
          <button
            onClick={handleApplyFilters}
            className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 transition-colors"
          >
            Apply Filters
          </button>
          {salesData && reportType !== 'daily' && (
            <>
              <button
                onClick={() => {
                  console.log('Exporting Excel - ordersData:', ordersData);
                  console.log('Exporting Excel - ordersData length:', ordersData?.length);
                  console.log('Exporting Excel - salesData:', salesData);
                  if (!ordersData || ordersData.length === 0) {
                    alert('No orders data available. Please ensure you have applied filters and there are orders in the selected date range.');
                    return;
                  }
                  exportSalesReportToExcel(salesData, reportType, {
                    startDate: startDate,
                    endDate: endDate || startDate,
                  }, ordersData);
                }}
                className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
              >
                <ArrowDownTrayIcon className="h-4 w-4" />
                <span>Export Excel</span>
              </button>
              <button
                onClick={() => {
                  console.log('Exporting PDF - ordersData:', ordersData);
                  console.log('Exporting PDF - ordersData length:', ordersData?.length);
                  if (!ordersData || ordersData.length === 0) {
                    alert('No orders data available. Please ensure you have applied filters and there are orders in the selected date range.');
                    return;
                  }
                  exportSalesReportToPDF(salesData, reportType, {
                    startDate: startDate,
                    endDate: endDate || startDate,
                  }, ordersData);
                }}
                className="flex items-center space-x-2 px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors"
              >
                <ArrowDownTrayIcon className="h-4 w-4" />
                <span>Export PDF</span>
              </button>
            </>
          )}
          {eodData && reportType === 'daily' && (
            <>
              <button
                onClick={async () => {
                  try {
                    // Fetch orders for the selected date
                    const ordersResponse = await api.get('/orders');
                    let dailyOrders = [];
                    
                    if (ordersResponse.data.success) {
                      const allOrders = ordersResponse.data.data;
                      const selectedDate = new Date(date);
                      const start = new Date(selectedDate);
                      start.setHours(0, 0, 0, 0);
                      const end = new Date(selectedDate);
                      end.setHours(23, 59, 59, 999);
                      
                      dailyOrders = allOrders.filter(order => {
                        const orderDate = new Date(order.createdAt);
                        return orderDate >= start && orderDate <= end;
                      });
                    }
                    
                    console.log('Daily export - orders count:', dailyOrders.length);
                    
                  const salesDataForExport = {
                    summary: {
                      totalSales: eodData.totalExpectedCash?.totalExpectedCash || 0,
                      totalPayments: eodData.totalExpectedCash?.totalPaymentsReceived || 0,
                      pendingCollection: eodData.totalExpectedCash?.pendingCollection || 0,
                      totalOrders: eodData.totalExpectedCash?.totalOrders || 0,
                    },
                    detailed: {
                      productSales: eodData.productWiseSales?.products || [],
                      customerSales: [],
                      vanSales: [],
                    },
                  };
                  exportSalesReportToExcel(salesDataForExport, 'daily', {
                    startDate: date,
                    endDate: date,
                    }, dailyOrders);
                  } catch (error) {
                    console.error('Failed to fetch orders for daily export:', error);
                    alert('Failed to fetch orders data. Please try again.');
                  }
                }}
                className="flex items-center space-x-2 px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors"
              >
                <ArrowDownTrayIcon className="h-4 w-4" />
                <span>Export Excel</span>
              </button>
              <button
                onClick={async () => {
                  try {
                    // Fetch orders for the selected date
                    const ordersResponse = await api.get('/orders');
                    let dailyOrders = [];
                    
                    if (ordersResponse.data.success) {
                      const allOrders = ordersResponse.data.data;
                      const selectedDate = new Date(date);
                      const start = new Date(selectedDate);
                      start.setHours(0, 0, 0, 0);
                      const end = new Date(selectedDate);
                      end.setHours(23, 59, 59, 999);
                      
                      dailyOrders = allOrders.filter(order => {
                        const orderDate = new Date(order.createdAt);
                        return orderDate >= start && orderDate <= end;
                      });
                    }
                    
                    console.log('Daily PDF export - orders count:', dailyOrders.length);
                    
                  const salesDataForExport = {
                    summary: {
                      totalSales: eodData.totalExpectedCash?.totalExpectedCash || 0,
                      totalPayments: eodData.totalExpectedCash?.totalPaymentsReceived || 0,
                      pendingCollection: eodData.totalExpectedCash?.pendingCollection || 0,
                      totalOrders: eodData.totalExpectedCash?.totalOrders || 0,
                    },
                    detailed: {
                      productSales: eodData.productWiseSales?.products || [],
                      customerSales: [],
                      vanSales: [],
                    },
                  };
                  exportSalesReportToPDF(salesDataForExport, 'daily', {
                    startDate: date,
                    endDate: date,
                    }, dailyOrders);
                  } catch (error) {
                    console.error('Failed to fetch orders for daily PDF export:', error);
                    alert('Failed to fetch orders data. Please try again.');
                  }
                }}
                className="flex items-center space-x-2 px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 transition-colors"
              >
                <ArrowDownTrayIcon className="h-4 w-4" />
                <span>Export PDF</span>
              </button>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-md bg-red-50 p-4 text-sm text-red-800">{error}</div>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary-600 border-r-transparent"></div>
            <p className="mt-4 text-gray-600">Loading reports...</p>
          </div>
        </div>
      ) : (
        <>
          {/* Daily EOD Summary */}
          {reportType === 'daily' && eodData && (
            <div className="space-y-6">
              {/* Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="rounded-lg bg-white shadow p-6">
                  <p className="text-sm text-gray-600">Total Expected Cash</p>
                  <p className="text-2xl font-bold text-gray-900 mt-2">
                    ₹{eodData.totalExpectedCash?.totalExpectedCash?.toFixed(2) || '0.00'}
                  </p>
                </div>
                <div className="rounded-lg bg-white shadow p-6">
                  <p className="text-sm text-gray-600">Payments Received</p>
                  <p className="text-2xl font-bold text-green-600 mt-2">
                    ₹{eodData.totalExpectedCash?.totalPaymentsReceived?.toFixed(2) || '0.00'}
                  </p>
                </div>
                <div className="rounded-lg bg-white shadow p-6">
                  <p className="text-sm text-gray-600">Pending Collection</p>
                  <p className="text-2xl font-bold text-red-600 mt-2">
                    ₹{eodData.totalExpectedCash?.pendingCollection?.toFixed(2) || '0.00'}
                  </p>
                </div>
                <div className="rounded-lg bg-white shadow p-6">
                  <p className="text-sm text-gray-600">Total Orders</p>
                  <p className="text-2xl font-bold text-gray-900 mt-2">
                    {eodData.totalExpectedCash?.totalOrders || 0}
                  </p>
                </div>
              </div>

              {/* Product Sales Bar Chart */}
              {eodData.productWiseSales?.products?.length > 0 && (
                <div className="rounded-lg bg-white shadow p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Product-wise Sales (Bar Chart)
                  </h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={eodData.productWiseSales.products}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="productName" angle={-45} textAnchor="end" height={100} />
                      <YAxis />
                      <Tooltip formatter={(value) => `₹${value.toFixed(2)}`} />
                      <Legend />
                      <Bar dataKey="totalAmount" fill="#0ea5e9" name="Sales Amount" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Product Sales Pie Chart */}
              {prepareProductPieData().length > 0 && (
                <div className="rounded-lg bg-white shadow p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Product-wise Sales Distribution (Pie Chart)
                  </h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={prepareProductPieData()}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {prepareProductPieData().map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => `₹${value.toFixed(2)}`} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Customer Outstanding */}
              {eodData.customerWiseOutstanding?.customers?.length > 0 && (
                <div className="rounded-lg bg-white shadow p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Customer Outstanding Dues (Bar Chart)
                  </h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart
                      data={eodData.customerWiseOutstanding.customers.slice(0, 10)}
                    >
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis
                        dataKey="entityName"
                        angle={-45}
                        textAnchor="end"
                        height={100}
                      />
                      <YAxis />
                      <Tooltip formatter={(value) => `₹${value.toFixed(2)}`} />
                      <Legend />
                      <Bar dataKey="outstandingDue" fill="#ef4444" name="Outstanding Due" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}

          {/* Weekly/Monthly Reports */}
          {reportType !== 'daily' && salesData && (
            <div className="space-y-6">
              {/* Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="rounded-lg bg-white shadow p-6">
                  <p className="text-sm text-gray-600">Total Sales</p>
                  <p className="text-2xl font-bold text-gray-900 mt-2">
                    ₹{salesData.summary?.totalSales?.toFixed(2) || '0.00'}
                  </p>
                </div>
                <div className="rounded-lg bg-white shadow p-6">
                  <p className="text-sm text-gray-600">Total Payments</p>
                  <p className="text-2xl font-bold text-green-600 mt-2">
                    ₹{salesData.summary?.totalPayments?.toFixed(2) || '0.00'}
                  </p>
                </div>
                <div className="rounded-lg bg-white shadow p-6">
                  <p className="text-sm text-gray-600">Pending Collection</p>
                  <p className="text-2xl font-bold text-red-600 mt-2">
                    ₹{salesData.summary?.pendingCollection?.toFixed(2) || '0.00'}
                  </p>
                </div>
                <div className="rounded-lg bg-white shadow p-6">
                  <p className="text-sm text-gray-600">Total Orders</p>
                  <p className="text-2xl font-bold text-gray-900 mt-2">
                    {salesData.summary?.totalOrders || 0}
                  </p>
                </div>
              </div>

              {/* Time Series Line Chart */}
              {(salesData.charts?.dailySales || salesData.charts?.weeklySales) && (
                <div className="rounded-lg bg-white shadow p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Sales Over Time (Line Chart)
                  </h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart
                      data={
                        reportType === 'weekly'
                          ? salesData.charts.dailySales?.data
                          : salesData.charts.weeklySales?.data
                      }
                    >
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis
                        dataKey={reportType === 'weekly' ? 'dayName' : 'weekLabel'}
                        angle={-45}
                        textAnchor="end"
                        height={80}
                      />
                      <YAxis />
                      <Tooltip formatter={(value) => `₹${value.toFixed(2)}`} />
                      <Legend />
                      <Line
                        type="monotone"
                        dataKey="totalAmount"
                        stroke="#0ea5e9"
                        name="Sales"
                        strokeWidth={2}
                      />
                      <Line
                        type="monotone"
                        dataKey="totalPayments"
                        stroke="#10b981"
                        name="Payments"
                        strokeWidth={2}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Product Sales Bar Chart */}
              {salesData.charts?.productSales && (
                <div className="rounded-lg bg-white shadow p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Product-wise Sales (Bar Chart)
                  </h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={salesData.charts.productSales.data}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="productName" angle={-45} textAnchor="end" height={100} />
                      <YAxis />
                      <Tooltip formatter={(value) => `₹${value.toFixed(2)}`} />
                      <Legend />
                      <Bar dataKey="totalAmount" fill="#0ea5e9" name="Sales Amount" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Product Sales Pie Chart */}
              {prepareProductPieData().length > 0 && (
                <div className="rounded-lg bg-white shadow p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Product-wise Sales Distribution (Pie Chart)
                  </h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={prepareProductPieData()}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {prepareProductPieData().map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => `₹${value.toFixed(2)}`} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Customer Sales Bar Chart */}
              {salesData.charts?.customerSales && (
                <div className="rounded-lg bg-white shadow p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Customer-wise Sales (Bar Chart)
                  </h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={salesData.charts.customerSales.data.slice(0, 10)}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis
                        dataKey="entityName"
                        angle={-45}
                        textAnchor="end"
                        height={100}
                      />
                      <YAxis />
                      <Tooltip formatter={(value) => `₹${value.toFixed(2)}`} />
                      <Legend />
                      <Bar dataKey="totalAmount" fill="#8b5cf6" name="Sales Amount" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Customer Sales Pie Chart */}
              {prepareCustomerPieData().length > 0 && (
                <div className="rounded-lg bg-white shadow p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Top Customers Distribution (Pie Chart)
                  </h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={prepareCustomerPieData()}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {prepareCustomerPieData().map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => `₹${value.toFixed(2)}`} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Van Sales Bar Chart */}
              {salesData.charts?.vanSales && salesData.charts.vanSales.data.length > 0 && (
                <div className="rounded-lg bg-white shadow p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Van-wise Sales (Bar Chart)
                  </h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={salesData.charts.vanSales.data}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="vanNumber" />
                      <YAxis />
                      <Tooltip formatter={(value) => `₹${value.toFixed(2)}`} />
                      <Legend />
                      <Bar dataKey="totalAmount" fill="#f59e0b" name="Sales Amount" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              {/* Van Sales Pie Chart */}
              {prepareVanPieData().length > 0 && (
                <div className="rounded-lg bg-white shadow p-6">
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    Van-wise Sales Distribution (Pie Chart)
                  </h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={prepareVanPieData()}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {prepareVanPieData().map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => `₹${value.toFixed(2)}`} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
