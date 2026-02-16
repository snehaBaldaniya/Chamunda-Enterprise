import { useState, useEffect } from 'react';
import api from '../services/api';
import { ClipboardDocumentListIcon, ClockIcon, CheckCircleIcon, XCircleIcon, UsersIcon } from '@heroicons/react/24/outline';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Legend,
  Tooltip
} from 'recharts';

const COLORS = ['#10b981', '#ef4444', '#3b82f6', '#f59e0b'];

export default function Dashboard() {
  const [stats, setStats] = useState({
    todayTotalOrders: 0,
    todayCompletedOrders: 0,
    todayPendingOrders: 0,
    pendingOrdersPast2Days: 0,
    pendingOrdersPast3Days: 0,
    totalCustomersToday: 0,
    customersWithOrdersCount: 0,
    customersWithoutOrdersCount: 0
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState('');

  useEffect(() => {
    fetchDashboardStats();
  }, [startDate, endDate]);

  const fetchDashboardStats = async () => {
    try {
      setLoading(true);
      setError('');
      if (!startDate) {
        setError('Please select a start date');
        setLoading(false);
        return;
      }
      const params = { startDate };
      if (endDate) {
        params.endDate = endDate;
      }
      const response = await api.get('/dashboard/stats', { params });
      if (response.data.success) {
        setStats(response.data.data);
      } else {
        setError(response.data.message || 'Failed to fetch dashboard statistics');
      }
    } catch (error) {
      const errorMessage = error.response?.data?.message || error.message || 'Failed to fetch dashboard statistics';
      setError(errorMessage);
      console.error('Dashboard stats error:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary-600 border-r-transparent"></div>
          <p className="mt-4 text-gray-600">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  // Prepare data for completed orders pie chart
  const completedOrdersData = [
    { name: 'Completed', value: stats.todayCompletedOrders },
    { name: 'Pending', value: stats.todayPendingOrders }
  ];

  // Prepare data for customers donut chart
  const customersData = [
    { name: 'With Orders', value: stats.customersWithOrdersCount },
    { name: 'Without Orders', value: stats.customersWithoutOrdersCount }
  ];

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
          <p className="mt-1 text-sm text-gray-600">Overview of operations</p>
        </div>
        <div className="flex items-center space-x-4">
          <div>
            <label htmlFor="startDate" className="block text-sm font-medium text-gray-700 mb-1">
              From Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              id="startDate"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
              required
            />
          </div>
          <div>
            <label htmlFor="endDate" className="block text-sm font-medium text-gray-700 mb-1">
              To Date (Optional)
            </label>
            <input
              type="date"
              id="endDate"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              min={startDate}
              className="rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
            />
          </div>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-md bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Today's Orders Statistics */}
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 mb-6">
        {/* Today's Total Orders */}
        <div className="rounded-lg bg-white p-6 shadow hover:shadow-md transition-shadow">
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-blue-100 rounded-md p-3">
              <ClipboardDocumentListIcon className="h-6 w-6 text-blue-600" />
            </div>
            <div className="ml-4">
              <h3 className="text-sm font-medium text-gray-500">Today's Total Orders</h3>
              <p className="mt-1 text-3xl font-semibold text-gray-900">
                {stats.todayTotalOrders}
              </p>
            </div>
          </div>
        </div>

        {/* Today's Pending Orders */}
        <div className="rounded-lg bg-white p-6 shadow hover:shadow-md transition-shadow">
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-yellow-100 rounded-md p-3">
              <ClockIcon className="h-6 w-6 text-yellow-600" />
            </div>
            <div className="ml-4">
              <h3 className="text-sm font-medium text-gray-500">Today's Pending Orders</h3>
              <p className="mt-1 text-3xl font-semibold text-yellow-600">
                {stats.todayPendingOrders}
              </p>
            </div>
          </div>
        </div>

        {/* Pending Orders Past 2 Days */}
        <div className="rounded-lg bg-white p-6 shadow hover:shadow-md transition-shadow">
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-orange-100 rounded-md p-3">
              <ClockIcon className="h-6 w-6 text-orange-600" />
            </div>
            <div className="ml-4">
              <h3 className="text-sm font-medium text-gray-500">Pending (Past 2 Days)</h3>
              <p className="mt-1 text-3xl font-semibold text-orange-600">
                {stats.pendingOrdersPast2Days}
              </p>
            </div>
          </div>
        </div>

        {/* Pending Orders Past 3 Days */}
        <div className="rounded-lg bg-white p-6 shadow hover:shadow-md transition-shadow">
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-red-100 rounded-md p-3">
              <ClockIcon className="h-6 w-6 text-red-600" />
            </div>
            <div className="ml-4">
              <h3 className="text-sm font-medium text-gray-500">Pending (Past 3 Days)</h3>
              <p className="mt-1 text-3xl font-semibold text-red-600">
                {stats.pendingOrdersPast3Days}
              </p>
            </div>
          </div>
        </div>

        {/* Today's Customers with Orders */}
        <div className="rounded-lg bg-white p-6 shadow hover:shadow-md transition-shadow">
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-green-100 rounded-md p-3">
              <CheckCircleIcon className="h-6 w-6 text-green-600" />
            </div>
            <div className="ml-4">
              <h3 className="text-sm font-medium text-gray-500">Customers with Orders</h3>
              <p className="mt-1 text-3xl font-semibold text-green-600">
                {stats.customersWithOrdersCount}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                of {stats.totalCustomersToday} today
              </p>
            </div>
          </div>
        </div>

        {/* Today's Customers without Orders */}
        <div className="rounded-lg bg-white p-6 shadow hover:shadow-md transition-shadow">
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-gray-100 rounded-md p-3">
              <XCircleIcon className="h-6 w-6 text-gray-600" />
            </div>
            <div className="ml-4">
              <h3 className="text-sm font-medium text-gray-500">Customers without Orders</h3>
              <p className="mt-1 text-3xl font-semibold text-gray-600">
                {stats.customersWithoutOrdersCount}
              </p>
              <p className="mt-1 text-xs text-gray-500">
                of {stats.totalCustomersToday} today
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Completed Orders Pie Chart */}
        <div className="rounded-lg bg-white p-6 shadow">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Today's Orders Status (Pie Chart)
          </h3>
          {stats.todayTotalOrders > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={completedOrdersData}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                  outerRadius={100}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {completedOrdersData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-64 text-gray-500">
              No orders today
            </div>
          )}
          <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
            <div className="text-center">
              <p className="text-gray-600">Completed</p>
              <p className="text-2xl font-semibold text-green-600">
                {stats.todayCompletedOrders}
              </p>
            </div>
            <div className="text-center">
              <p className="text-gray-600">Pending</p>
              <p className="text-2xl font-semibold text-yellow-600">
                {stats.todayPendingOrders}
              </p>
            </div>
          </div>
        </div>

        {/* Customers Donut Chart */}
        <div className="rounded-lg bg-white p-6 shadow">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Today's Customers Order Status (Donut Chart)
          </h3>
          {stats.totalCustomersToday > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={customersData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  labelLine={false}
                  label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                  fill="#8884d8"
                  dataKey="value"
                >
                  {customersData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-64 text-gray-500">
              No customers with today as delivery day
            </div>
          )}
          <div className="mt-4 grid grid-cols-2 gap-4 text-sm">
            <div className="text-center">
              <p className="text-gray-600">With Orders</p>
              <p className="text-2xl font-semibold text-green-600">
                {stats.customersWithOrdersCount}
              </p>
            </div>
            <div className="text-center">
              <p className="text-gray-600">Without Orders</p>
              <p className="text-2xl font-semibold text-gray-600">
                {stats.customersWithoutOrdersCount}
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}




