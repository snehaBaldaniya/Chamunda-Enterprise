import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { PlusIcon, PencilIcon, TrashIcon, ClockIcon, CheckCircleIcon, XCircleIcon } from '@heroicons/react/24/outline';

// Helper function to format date as dd-mm-yyyy
const formatDate = (dateString) => {
  const date = new Date(dateString);
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}-${month}-${year}`;
};

export default function Orders() {
  const navigate = useNavigate();
  const { isOwner } = useAuth();
  const [allOrders, setAllOrders] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [statistics, setStatistics] = useState({
    pendingPast3Days: 0,
    pendingPast2Days: 0,
    completedToday: 0,
    incompleteToday: 0
  });
  const [activeFilter, setActiveFilter] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  useEffect(() => {
    fetchOrders();
  }, []);

  useEffect(() => {
    calculateStatistics();
    filterOrders();
  }, [allOrders, activeFilter]);

  const fetchOrders = async () => {
    try {
      setLoading(true);
      const response = await api.get('/orders');
      if (response.data.success) {
        setAllOrders(response.data.data);
      }
    } catch (error) {
      setError(error.response?.data?.message || 'Failed to fetch orders');
    } finally {
      setLoading(false);
    }
  };

  const calculateStatistics = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const twoDaysAgo = new Date(today);
    twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
    twoDaysAgo.setHours(0, 0, 0, 0);

    const threeDaysAgo = new Date(today);
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
    threeDaysAgo.setHours(0, 0, 0, 0);

    const pendingPast3Days = allOrders.filter(order => {
      const orderDate = new Date(order.createdAt);
      orderDate.setHours(0, 0, 0, 0);
      return order.status === 'PENDING' && orderDate >= threeDaysAgo && orderDate < today;
    }).length;

    const pendingPast2Days = allOrders.filter(order => {
      const orderDate = new Date(order.createdAt);
      orderDate.setHours(0, 0, 0, 0);
      return order.status === 'PENDING' && orderDate >= twoDaysAgo && orderDate < today;
    }).length;

    const completedToday = allOrders.filter(order => {
      const orderDate = new Date(order.createdAt);
      orderDate.setHours(0, 0, 0, 0);
      return order.status === 'COMPLETED' && orderDate >= today && orderDate < tomorrow;
    }).length;

    const incompleteToday = allOrders.filter(order => {
      const orderDate = new Date(order.createdAt);
      orderDate.setHours(0, 0, 0, 0);
      return order.status === 'PENDING' && orderDate >= today && orderDate < tomorrow;
    }).length;

    setStatistics({
      pendingPast3Days,
      pendingPast2Days,
      completedToday,
      incompleteToday
    });
  };

  const filterOrders = () => {
    let filtered = [...allOrders];

    // Filter out completed orders by default (show only pending)
    if (!activeFilter || activeFilter === 'pending') {
      filtered = filtered.filter(order => order.status === 'PENDING');
    }

    // Apply active filter
    if (activeFilter) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);

      const twoDaysAgo = new Date(today);
      twoDaysAgo.setDate(twoDaysAgo.getDate() - 2);
      twoDaysAgo.setHours(0, 0, 0, 0);

      const threeDaysAgo = new Date(today);
      threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
      threeDaysAgo.setHours(0, 0, 0, 0);

      switch (activeFilter) {
        case 'pending-past-3-days':
          filtered = filtered.filter(order => {
            const orderDate = new Date(order.createdAt);
            orderDate.setHours(0, 0, 0, 0);
            return order.status === 'PENDING' && orderDate >= threeDaysAgo && orderDate < today;
          });
          break;
        case 'pending-past-2-days':
          filtered = filtered.filter(order => {
            const orderDate = new Date(order.createdAt);
            orderDate.setHours(0, 0, 0, 0);
            return order.status === 'PENDING' && orderDate >= twoDaysAgo && orderDate < today;
          });
          break;
        case 'completed-today':
          filtered = filtered.filter(order => {
            const orderDate = new Date(order.createdAt);
            orderDate.setHours(0, 0, 0, 0);
            return order.status === 'COMPLETED' && orderDate >= today && orderDate < tomorrow;
          });
          break;
        case 'incomplete-today':
          filtered = filtered.filter(order => {
            const orderDate = new Date(order.createdAt);
            orderDate.setHours(0, 0, 0, 0);
            return order.status === 'PENDING' && orderDate >= today && orderDate < tomorrow;
          });
          break;
        case 'all':
          // Show all orders
          break;
        default:
          // Default: show only pending
          filtered = filtered.filter(order => order.status === 'PENDING');
      }
    }

    // Group orders by orderGroupId (same customer + same date)
    const groupedOrders = {};
    filtered.forEach(order => {
      const groupKey = order.orderGroupId || `${order.customerId}-${formatDate(order.createdAt)}`;
      if (!groupedOrders[groupKey]) {
        groupedOrders[groupKey] = [];
      }
      groupedOrders[groupKey].push(order);
    });

    // Convert grouped orders to array and sort
    const groupedArray = Object.values(groupedOrders).map(group => ({
      groupId: group[0].orderGroupId || `${group[0].customerId}-${formatDate(group[0].createdAt)}`,
      customer: group[0].customer,
      date: group[0].createdAt,
      orders: group.sort((a, b) => a.id - b.id),
      totalAmount: group.reduce((sum, o) => sum + parseFloat(o.totalAmount || 0), 0)
    }));

    // Sort by date (newest first)
    groupedArray.sort((a, b) => new Date(b.date) - new Date(a.date));

    setOrders(groupedArray);
  };

  const handleEditOrder = (order) => {
    navigate(`/dashboard/orders/edit/${order.id}`);
  };

  const handleDeleteOrder = async (orderId) => {
    try {
      const response = await api.delete(`/orders/${orderId}`);
      if (response.data.success) {
        await fetchOrders();
        setDeleteConfirm(null);
      }
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to delete order');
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
        <h1 className="text-2xl font-bold text-gray-900">Orders</h1>
        <Link
          to="/dashboard/orders/create"
          className="flex items-center space-x-2 rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 transition-colors"
        >
          <PlusIcon className="h-5 w-5" />
          <span>Create Order</span>
        </Link>
      </div>

      {error && (
        <div className="mb-4 rounded-md bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Statistics Cards - Only visible to Owner */}
      {isOwner() && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <button
          onClick={() => setActiveFilter(activeFilter === 'pending-past-3-days' ? null : 'pending-past-3-days')}
          className={`rounded-lg bg-white p-4 shadow hover:shadow-md transition-shadow text-left ${
            activeFilter === 'pending-past-3-days' ? 'ring-2 ring-primary-500' : ''
          }`}
        >
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-red-100 rounded-md p-3">
              <ClockIcon className="h-6 w-6 text-red-600" />
            </div>
            <div className="ml-4">
              <h3 className="text-sm font-medium text-gray-500">Pending (Past 3 Days)</h3>
              <p className="mt-1 text-2xl font-semibold text-gray-900">
                {statistics.pendingPast3Days}
              </p>
            </div>
          </div>
        </button>

        <button
          onClick={() => setActiveFilter(activeFilter === 'pending-past-2-days' ? null : 'pending-past-2-days')}
          className={`rounded-lg bg-white p-4 shadow hover:shadow-md transition-shadow text-left ${
            activeFilter === 'pending-past-2-days' ? 'ring-2 ring-primary-500' : ''
          }`}
        >
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-orange-100 rounded-md p-3">
              <ClockIcon className="h-6 w-6 text-orange-600" />
            </div>
            <div className="ml-4">
              <h3 className="text-sm font-medium text-gray-500">Pending (Past 2 Days)</h3>
              <p className="mt-1 text-2xl font-semibold text-gray-900">
                {statistics.pendingPast2Days}
              </p>
            </div>
          </div>
        </button>

        <button
          onClick={() => setActiveFilter(activeFilter === 'completed-today' ? null : 'completed-today')}
          className={`rounded-lg bg-white p-4 shadow hover:shadow-md transition-shadow text-left ${
            activeFilter === 'completed-today' ? 'ring-2 ring-primary-500' : ''
          }`}
        >
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-green-100 rounded-md p-3">
              <CheckCircleIcon className="h-6 w-6 text-green-600" />
            </div>
            <div className="ml-4">
              <h3 className="text-sm font-medium text-gray-500">Completed Today</h3>
              <p className="mt-1 text-2xl font-semibold text-gray-900">
                {statistics.completedToday}
              </p>
            </div>
          </div>
        </button>

        <button
          onClick={() => setActiveFilter(activeFilter === 'incomplete-today' ? null : 'incomplete-today')}
          className={`rounded-lg bg-white p-4 shadow hover:shadow-md transition-shadow text-left ${
            activeFilter === 'incomplete-today' ? 'ring-2 ring-primary-500' : ''
          }`}
        >
          <div className="flex items-center">
            <div className="flex-shrink-0 bg-yellow-100 rounded-md p-3">
              <XCircleIcon className="h-6 w-6 text-yellow-600" />
            </div>
            <div className="ml-4">
              <h3 className="text-sm font-medium text-gray-500">Incomplete Today</h3>
              <p className="mt-1 text-2xl font-semibold text-gray-900">
                {statistics.incompleteToday}
              </p>
            </div>
          </div>
        </button>
      </div>
      )}

      {/* Filter Info */}
      {activeFilter && (
        <div className="mb-4 flex items-center justify-between">
          <div className="text-sm text-gray-600">
            Showing filtered orders. 
            <button
              onClick={() => setActiveFilter(null)}
              className="ml-2 text-primary-600 hover:text-primary-700 underline"
            >
              Clear filter
            </button>
          </div>
        </div>
      )}

      <div className="rounded-lg bg-white shadow overflow-hidden">
        {orders.length === 0 ? (
          <div className="p-6 text-center text-gray-500">
            {activeFilter 
              ? 'No orders found for the selected filter.' 
              : 'No pending orders found. '}
            <Link to="/dashboard/orders/create" className="text-primary-600 hover:text-primary-700">Create your first order</Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Order Group
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Customer
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Area
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Route
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Products
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Total Quantity
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Total Amount
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {orders.map((group) => (
                  <tr key={group.groupId} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {group.orders.map((o, idx) => (
                        <div key={o.id}>
                          #{o.id}{idx < group.orders.length - 1 ? ', ' : ''}
                        </div>
                      ))}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {group.customer?.name || 'N/A'}
                      <div className="text-xs text-gray-400">
                        {group.customer?.entityName || ''}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {group.customer?.area || 'N/A'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {group.customer?.route || 'N/A'}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {group.orders.map((o, idx) => (
                        <div key={o.id} className={idx > 0 ? 'mt-1' : ''}>
                          {o.product?.name || 'N/A'} ({o.quantityUnits} units)
                        </div>
                      ))}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {group.orders.reduce((sum, o) => sum + o.quantityUnits, 0)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-gray-900">
                      ₹{group.totalAmount.toFixed(2)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      {group.orders.map((o) => (
                        <span
                          key={o.id}
                          className={`px-2 py-1 text-xs font-medium rounded-full mr-1 ${
                            o.status === 'COMPLETED'
                              ? 'bg-green-100 text-green-800'
                              : 'bg-yellow-100 text-yellow-800'
                          }`}
                        >
                          {o.status}
                        </span>
                      ))}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatDate(group.date)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex items-center space-x-2">
                        {group.orders.map((o) => (
                          <div key={o.id} className="flex items-center space-x-1">
                          <button
                            onClick={() => handleEditOrder(o)}
                            className="text-primary-600 hover:text-primary-900"
                            title="Edit Order"
                              disabled={o.status === 'COMPLETED'}
                          >
                            <PencilIcon className="h-5 w-5" />
                          </button>
                            <button
                              onClick={() => setDeleteConfirm(o.id)}
                              className="text-red-600 hover:text-red-900"
                              title="Delete Order"
                              disabled={o.status === 'COMPLETED'}
                            >
                              <TrashIcon className="h-5 w-5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3 text-center">
              <h3 className="text-lg font-medium text-gray-900">Delete Order</h3>
              <div className="mt-2 px-7 py-3">
                <p className="text-sm text-gray-500">
                  Are you sure you want to delete this order? This action cannot be undone.
                </p>
              </div>
              <div className="flex items-center justify-center space-x-4 px-4 py-3">
                <button
                  onClick={() => setDeleteConfirm(null)}
                  className="px-4 py-2 bg-gray-300 text-gray-800 text-base font-medium rounded-md shadow-sm hover:bg-gray-400"
                >
                  Cancel
                </button>
                <button
                  onClick={() => handleDeleteOrder(deleteConfirm)}
                  className="px-4 py-2 bg-red-600 text-white text-base font-medium rounded-md shadow-sm hover:bg-red-700"
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
