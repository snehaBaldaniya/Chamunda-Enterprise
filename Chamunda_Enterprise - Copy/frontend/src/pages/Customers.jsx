import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';
import { UserCircleIcon, PlusIcon, XMarkIcon, ArrowDownTrayIcon, DocumentArrowUpIcon, PencilIcon, TrashIcon, ClockIcon, CheckCircleIcon, ChevronLeftIcon, ChevronRightIcon, MagnifyingGlassIcon, Bars3Icon } from '@heroicons/react/24/outline';
import { exportToExcel, exportToPDF } from '../utils/exportUtils';
import * as XLSX from 'xlsx';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

// Sortable Row Component
function SortableRow({ customer, navigate, openProfileModal, positionNumber, isOwner }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: customer.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1
  };

  return (
    <tr
      ref={setNodeRef}
      style={style}
      className={`hover:bg-gray-50 ${isDragging ? 'bg-blue-50' : ''}`}
    >
      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
        <div className="flex items-center space-x-2">
          <button
            {...attributes}
            {...listeners}
            className="cursor-grab active:cursor-grabbing text-gray-400 hover:text-gray-600"
            title="Drag to reorder"
          >
            <Bars3Icon className="h-5 w-5" />
          </button>
          <span className="text-xs font-medium text-gray-600">
            #{positionNumber}
          </span>
        </div>
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
        {customer.customerUniqueId || `CUST-${String(customer.id).padStart(6, '0')}`}
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
        {customer.name}
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
        {customer.entityName}
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
        {customer.area}
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
        {customer.route?.name ? String(customer.route.name) : 'N/A'}
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
        {customer.deliveryDays?.map(d => d.deliveryDay).join(', ') || 'N/A'}
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-red-600">
        ₹{parseFloat(customer.outstandingDue || 0).toFixed(2)}
      </td>
      <td className="px-6 py-4 whitespace-nowrap text-center">
        <button
          onClick={() => navigate(`/dashboard/orders/create?customerId=${customer.id}`)}
          className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-green-600 text-white hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2 transition-colors"
          title="Create Order"
        >
          <PlusIcon className="h-5 w-5" />
        </button>
      </td>
      {isOwner && (
        <td className="px-6 py-4 whitespace-nowrap text-center">
          <button
            onClick={() => openProfileModal(customer)}
            className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-primary-600 text-white hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2 transition-colors"
            title="View Profile"
          >
            <UserCircleIcon className="h-5 w-5" />
          </button>
        </td>
      )}
    </tr>
  );
}

export default function Customers() {
  const navigate = useNavigate();
  const { isOwner } = useAuth();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [selectedDeliveryDay, setSelectedDeliveryDay] = useState('');
  const [selectedRoute, setSelectedRoute] = useState('');
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [customerOrders, setCustomerOrders] = useState([]);
  const [customerPayments, setCustomerPayments] = useState([]);
  const [loadingProfileData, setLoadingProfileData] = useState(false);
  const [showBulkImportModal, setShowBulkImportModal] = useState(false);
  const [bulkImportFile, setBulkImportFile] = useState(null);
  const [bulkImportLoading, setBulkImportLoading] = useState(false);
  const [showCreateRouteModal, setShowCreateRouteModal] = useState(false);
  const [newRouteName, setNewRouteName] = useState('');
  const [creatingRoute, setCreatingRoute] = useState(false);
  const [showAvailableRoutesModal, setShowAvailableRoutesModal] = useState(false);
  const [routes, setRoutes] = useState([]);
  const [editingRoute, setEditingRoute] = useState(null);
  const [editRouteName, setEditRouteName] = useState('');
  const [editingPayment, setEditingPayment] = useState(null);
  const [editPaymentCash, setEditPaymentCash] = useState('0');
  const [editPaymentUPI, setEditPaymentUPI] = useState('0');
  const [editPaymentSubmitting, setEditPaymentSubmitting] = useState(false);
  
  // Active / Inactive tab: false = Active customers, true = Inactive customers
  const [showInactiveTab, setShowInactiveTab] = useState(false);
  // Pagination and search state
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [pageSize] = useState(20);
  const [searchTimeout, setSearchTimeout] = useState(null);
  const [togglingStatusId, setTogglingStatusId] = useState(null);
  
  // Drag and drop state
  const [activeId, setActiveId] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const deliveryDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  useEffect(() => {
    fetchRoutes();
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [currentPage, selectedDeliveryDay, selectedRoute, searchQuery, showInactiveTab]);

  // Cleanup search timeout on unmount
  useEffect(() => {
    return () => {
      if (searchTimeout) {
        clearTimeout(searchTimeout);
      }
    };
  }, [searchTimeout]);

  // Handle drag start
  const handleDragStart = (event) => {
    setActiveId(event.active.id);
    setIsDragging(true);
  };

  // Handle drag end
  const handleDragEnd = async (event) => {
    const { active, over } = event;
    setIsDragging(false);
    setActiveId(null);

    if (!over || active.id === over.id) {
      return;
    }

    const oldIndex = customers.findIndex(c => c.id === active.id);
    const newIndex = customers.findIndex(c => c.id === over.id);

    if (oldIndex === -1 || newIndex === -1) {
      return;
    }

    // Optimistically update UI
    const newCustomers = arrayMove(customers, oldIndex, newIndex);
    setCustomers(newCustomers);

    // Calculate new positions - only update the moved customer and adjacent ones if needed
    // Use a smarter algorithm: get the position of the target location
    const targetCustomer = newCustomers[newIndex];
    const prevCustomer = newIndex > 0 ? newCustomers[newIndex - 1] : null;
    const nextCustomer = newIndex < newCustomers.length - 1 ? newCustomers[newIndex + 1] : null;

    let newPosition;
    if (!prevCustomer && !nextCustomer) {
      // Only one customer - use 1000
      newPosition = 1000;
    } else if (!prevCustomer) {
      // First position - use next position minus 1000, minimum 1000
      newPosition = Math.max(1000, (nextCustomer.displayPosition || 2000) - 1000);
    } else if (!nextCustomer) {
      // Last position - use previous position plus 1000
      newPosition = (prevCustomer.displayPosition || 0) + 1000;
    } else {
      // Middle position - use midpoint
      const prevPos = prevCustomer.displayPosition || 0;
      const nextPos = nextCustomer.displayPosition || prevPos + 2000;
      newPosition = Math.floor((prevPos + nextPos) / 2);
      // Ensure minimum gap of 100
      if (newPosition <= prevPos + 100) {
        newPosition = prevPos + 1000;
      }
      if (newPosition >= nextPos - 100) {
        newPosition = nextPos - 1000;
        // If still too close, we need to renormalize
        if (newPosition <= prevPos) {
          newPosition = prevPos + 1000;
        }
      }
    }

    // Only update the moved customer's position
    const positions = [{
      customerId: targetCustomer.id,
      displayPosition: newPosition
    }];

    // Update positions on server
    try {
      await api.post('/customers/positions/update', { positions });
    } catch (error) {
      console.error('Failed to update positions:', error);
      // Revert on error
      fetchCustomers();
      alert('Failed to update customer position. Please try again.');
    }
  };

  const fetchRoutes = async () => {
    try {
      const response = await api.get('/routes');
      if (response.data.success && Array.isArray(response.data.data)) {
        // Ensure all route names are strings
        const formattedRoutes = response.data.data.map(route => ({
          ...route,
          name: route.name ? String(route.name) : `Rute ${route.id || ''}`
        }));
        setRoutes(formattedRoutes);
      } else {
        setRoutes([]);
      }
    } catch (error) {
      console.error('Failed to fetch routes:', error);
      setRoutes([]);
    }
  };

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      setError('');
      
      // Build query parameters
      const params = {
        page: currentPage,
        limit: pageSize
      };
      
      if (searchQuery.trim()) {
        params.search = searchQuery.trim();
      }
      
      if (selectedRoute) {
        params.routeId = selectedRoute;
      }
      
      if (selectedDeliveryDay) {
        params.deliveryDay = selectedDeliveryDay;
      }
      // Request active or inactive list
      params.isActive = showInactiveTab ? 'false' : 'true';

      const response = await api.get('/customers', { params });
      
      if (response.data.success) {
        setCustomers(response.data.data || []);
        
        // Update pagination info
        if (response.data.pagination) {
          setTotalPages(response.data.pagination.totalPages || 1);
          setTotalCount(response.data.pagination.totalCount || 0);
        }
      } else {
        setError(response.data.message || 'Failed to fetch customers');
        setCustomers([]);
      }
    } catch (error) {
      setError(error.response?.data?.message || 'Failed to fetch customers');
      setCustomers([]);
    } finally {
      setLoading(false);
    }
  };

  // Handle search with debounce
  const handleSearchChange = (value) => {
    setSearchQuery(value);
    setCurrentPage(1); // Reset to first page on new search
    
    // Clear existing timeout
    if (searchTimeout) {
      clearTimeout(searchTimeout);
    }
    
    // Set new timeout for debounced search
    const timeout = setTimeout(() => {
      fetchCustomers();
    }, 500); // 500ms debounce
    
    setSearchTimeout(timeout);
  };

  // Handle filter changes
  const handleDeliveryDayChange = (value) => {
    setSelectedDeliveryDay(value);
    setSelectedRoute(''); // Reset route filter
    setCurrentPage(1); // Reset to first page
  };

  const handleRouteChange = (value) => {
    setSelectedRoute(value);
    setCurrentPage(1); // Reset to first page
  };

  // Get available routes from the routes state (fetched separately)
  const getAvailableRoutes = () => {
    if (!routes || !Array.isArray(routes)) {
      return [];
    }
    // Sort routes by name
    return [...routes].sort((a, b) => {
      const nameA = String(a.name || '').toLowerCase();
      const nameB = String(b.name || '').toLowerCase();
      return nameA.localeCompare(nameB);
    });
  };

  const handleDelete = async (id) => {
    try {
      const response = await api.delete(`/customers/${id}`);
      if (response.data.success) {
        setDeleteConfirm(null);
        if (showProfileModal && selectedCustomer?.id === id) {
          setShowProfileModal(false);
        }
        // Refresh customers list
        fetchCustomers();
      }
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to delete customer');
    }
  };

  const openProfileModal = async (customer) => {
    setSelectedCustomer(customer);
    setShowProfileModal(true);
    setLoadingProfileData(true);
    setCustomerOrders([]);
    setCustomerPayments([]);

    try {
      // Fetch customer orders
      const ordersResponse = await api.get('/orders');
      if (ordersResponse.data.success) {
        const customerOrdersData = ordersResponse.data.data.filter(
          order => order.customerId === customer.id
        );
        setCustomerOrders(customerOrdersData);
      }

      // Fetch customer payments
      const paymentsResponse = await api.get('/payments');
      if (paymentsResponse.data.success) {
        const customerPaymentsData = paymentsResponse.data.data.filter(
          payment => payment.order?.customer?.id === customer.id
        );
        setCustomerPayments(customerPaymentsData);
      }
    } catch (error) {
      console.error('Failed to fetch profile data:', error);
    } finally {
      setLoadingProfileData(false);
    }
  };

  const closeProfileModal = () => {
    setShowProfileModal(false);
    setSelectedCustomer(null);
    setCustomerOrders([]);
    setCustomerPayments([]);
  };

  const handleBulkImport = async (e) => {
    e.preventDefault();
    if (!bulkImportFile) {
      alert('Please select an Excel file');
      return;
    }

    try {
      setBulkImportLoading(true);
      const reader = new FileReader();
      reader.onload = async (event) => {
        try {
          const workbook = XLSX.read(event.target.result, { type: 'binary' });
          const sheetName = workbook.SheetNames[0];
          const worksheet = workbook.Sheets[sheetName];
          const data = XLSX.utils.sheet_to_json(worksheet);

          // First, fetch all routes to map route names to IDs
          const routesResponse = await api.get('/routes');
          const availableRoutes = routesResponse.data.success ? routesResponse.data.data : [];
          const routeMap = new Map();
          availableRoutes.forEach(route => {
            if (route && route.name && route.id) {
              routeMap.set(route.name.toString().toLowerCase().trim(), route.id);
            }
          });

          // Validate and format data
          const customersData = data.map((row, index) => {
            if (!row.name || !row.entityName || !row.phoneNumber || !row.route || !row.area) {
              throw new Error(`Row ${index + 2}: Missing required fields (name, entityName, phoneNumber, route, area)`);
            }

            // Parse route - can be route name (string) or routeId (number)
            let routeId = null;
            if (row.routeId) {
              // If routeId is provided, use it
              routeId = parseInt(row.routeId);
            } else if (row.route) {
              // If route is provided as string (route name), look it up
              const routeName = row.route.toString().trim();
              const foundRouteId = routeMap.get(routeName.toLowerCase());
              if (foundRouteId) {
                routeId = foundRouteId;
              } else {
                // Try to parse as number if it's a numeric string
                const parsedRouteId = parseInt(routeName);
                if (!isNaN(parsedRouteId)) {
                  routeId = parsedRouteId;
                } else {
                  throw new Error(`Row ${index + 2}: Rute "${routeName}" not found. Please create the rute first or use a valid rute ID.`);
                }
              }
            }

            if (!routeId) {
              throw new Error(`Row ${index + 2}: Invalid rute. Rute must be a valid rute name or rute ID.`);
            }

            // Parse delivery days (can be comma-separated string or array)
            let deliveryDaysArray = [];
            if (row.deliveryDays) {
              if (typeof row.deliveryDays === 'string') {
                deliveryDaysArray = row.deliveryDays.split(',').map(d => d.trim());
              } else if (Array.isArray(row.deliveryDays)) {
                deliveryDaysArray = row.deliveryDays;
              }
            }

            return {
              name: row.name.toString().trim(),
              entityName: row.entityName.toString().trim(),
              phoneNumber: row.phoneNumber.toString().trim(),
              address: row.address ? row.address.toString().trim() : null,
              routeId: routeId,
              area: row.area.toString().trim(),
              deliveryDays: deliveryDaysArray,
              outstandingDue: parseFloat(row.outstandingDue || 0)
            };
          });

          // Create customers one by one (to handle unique phone validation)
          const results = [];
          const errors = [];
          
          for (let i = 0; i < customersData.length; i++) {
            try {
              const response = await api.post('/customers', customersData[i]);
              if (response.data.success) {
                results.push({ row: i + 2, success: true, data: response.data.data });
              }
            } catch (error) {
              errors.push({ 
                row: i + 2, 
                error: error.response?.data?.message || 'Failed to create customer' 
              });
            }
          }

          if (results.length > 0) {
            alert(`Successfully imported ${results.length} customer(s). ${errors.length > 0 ? `Failed: ${errors.length}` : ''}`);
            fetchCustomers();
            setShowBulkImportModal(false);
            setBulkImportFile(null);
          } else {
            alert(`Failed to import customers. Errors: ${errors.map(e => `Row ${e.row}: ${e.error}`).join(', ')}`);
          }
        } catch (error) {
          alert(`Error processing file: ${error.message}`);
        } finally {
          setBulkImportLoading(false);
        }
      };
      reader.readAsBinaryString(bulkImportFile);
    } catch (error) {
      alert(`Error reading file: ${error.message}`);
      setBulkImportLoading(false);
    }
  };

  const handleExportExcel = async () => {
    try {
      // Fetch all customers for export (without pagination)
      const params = {};
      if (searchQuery.trim()) params.search = searchQuery.trim();
      if (selectedRoute) params.routeId = selectedRoute;
      if (selectedDeliveryDay) params.deliveryDay = selectedDeliveryDay;
      params.page = 1;
      params.limit = 10000; // Large limit to get all matching records
      
      const response = await api.get('/customers', { params });
      const allCustomers = response.data.success ? response.data.data : customers;
      
      const exportData = allCustomers.map(customer => ({
      'Customer ID': customer.customerUniqueId || `CUST-${String(customer.id).padStart(6, '0')}`,
      'Name': customer.name,
      'Entity Name': customer.entityName,
      'Phone Number': customer.phoneNumber,
      'Address': customer.address || '',
        'Rute': customer.route?.name ? String(customer.route.name) : 'N/A',
      'Area': customer.area,
      'Delivery Days': customer.deliveryDays?.map(d => d.deliveryDay).join(', ') || '',
      'Outstanding Due': parseFloat(customer.outstandingDue || 0).toFixed(2)
    }));

    exportToExcel(exportData, `Customers_Export_${new Date().toISOString().split('T')[0]}`, 'Customers');
    } catch (error) {
      alert('Failed to export customers. Please try again.');
    }
  };

  const handleExportPDF = async () => {
    try {
      // Fetch all customers for export (without pagination)
      const params = {};
      if (searchQuery.trim()) params.search = searchQuery.trim();
      if (selectedRoute) params.routeId = selectedRoute;
      if (selectedDeliveryDay) params.deliveryDay = selectedDeliveryDay;
      params.page = 1;
      params.limit = 10000; // Large limit to get all matching records
      
      const response = await api.get('/customers', { params });
      const allCustomers = response.data.success ? response.data.data : customers;
      
      const headers = ['Customer ID', 'Name', 'Entity Name', 'Phone', 'Rute', 'Area', 'Delivery Days', 'Outstanding Due'];
      const rows = allCustomers.map(customer => [
      customer.customerUniqueId || `CUST-${String(customer.id).padStart(6, '0')}`,
      customer.name,
      customer.entityName,
      customer.phoneNumber,
        customer.route?.name ? String(customer.route.name) : 'N/A',
      customer.area,
      customer.deliveryDays?.map(d => d.deliveryDay).join(', ') || '',
      `₹${parseFloat(customer.outstandingDue || 0).toFixed(2)}`
    ]);

    exportToPDF('Customers List', headers, rows, `Customers_Export_${new Date().toISOString().split('T')[0]}`);
    } catch (error) {
      alert('Failed to export customers. Please try again.');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary-600 border-r-transparent"></div>
          <p className="mt-4 text-gray-600">Loading customers...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Customers</h1>
        {isOwner() && (
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setShowCreateRouteModal(true)}
              className="flex items-center space-x-2 rounded-md bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700 transition-colors"
            >
              <PlusIcon className="h-5 w-5" />
              <span>Create Rute</span>
            </button>
            <button
              onClick={() => {
                setShowAvailableRoutesModal(true);
                fetchRoutes();
              }}
              className="flex items-center space-x-2 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 transition-colors"
            >
              <span>Available Rutes</span>
            </button>
            <button
              onClick={() => setShowBulkImportModal(true)}
              className="flex items-center space-x-2 rounded-md bg-gray-600 px-4 py-2 text-sm font-medium text-white hover:bg-gray-700 transition-colors"
            >
              <DocumentArrowUpIcon className="h-5 w-5" />
              <span>Bulk Import</span>
            </button>
            <Link
              to="/dashboard/customers/add"
              className="flex items-center space-x-2 rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:bg-primary-700 transition-colors"
            >
              <PlusIcon className="h-5 w-5" />
              <span>Add Customer</span>
            </Link>
          </div>
        )}
      </div>

      {error && (
        <div className="mb-4 rounded-md bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Active / Inactive tabs */}
      <div className="mb-4 flex space-x-2">
        <button
          onClick={() => { setShowInactiveTab(false); setCurrentPage(1); }}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            !showInactiveTab ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          Active Customers
        </button>
        <button
          onClick={() => { setShowInactiveTab(true); setCurrentPage(1); }}
          className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
            showInactiveTab ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          Inactive Customers
        </button>
      </div>

      {/* Search and Filters */}
      <div className="mb-4 rounded-lg bg-white shadow p-4">
        {/* Search Bar */}
        <div className="mb-4">
          <label htmlFor="searchInput" className="block text-sm font-medium text-gray-700 mb-2">
            Search Customers:
          </label>
          <input
            id="searchInput"
            type="text"
            placeholder="Search by name, entity name, or phone number..."
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-4 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
          />
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="deliveryDayFilter" className="block text-sm font-medium text-gray-700 mb-2">
              Filter by Delivery Day:
            </label>
            <select
              id="deliveryDayFilter"
              value={selectedDeliveryDay}
              onChange={(e) => handleDeliveryDayChange(e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
            >
              <option value="">All Days</option>
              {deliveryDays.map((day) => (
                <option key={day} value={day}>
                  {day}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="routeFilter" className="block text-sm font-medium text-gray-700 mb-2">
              Filter by Rute:
            </label>
            <select
              id="routeFilter"
              value={selectedRoute}
              onChange={(e) => handleRouteChange(e.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
            >
              <option value="">All Rutes</option>
              {getAvailableRoutes().map((route) => {
                if (!route || !route.id) return null;
                const routeName = String(route.name || `Rute ${route.id}`);
                return (
                  <option key={route.id} value={route.id}>
                    {routeName}
                </option>
                );
              }).filter(Boolean)}
            </select>
          </div>
        </div>
        
          <div className="mt-4 flex items-center justify-between">
            <span className="text-sm text-gray-600">
            Showing {customers.length} of {totalCount} customer(s)
              {selectedDeliveryDay && ` for ${selectedDeliveryDay}`}
            {selectedRoute && ` on ${getAvailableRoutes().find(r => r.id === parseInt(selectedRoute))?.name || 'Rute'}`}
            {searchQuery && ` matching "${searchQuery}"`}
            </span>
            {isOwner() && (
              <div className="flex items-center space-x-2">
                <button
                  onClick={handleExportExcel}
                  className="flex items-center space-x-2 px-3 py-1.5 bg-green-600 text-white text-sm rounded-md hover:bg-green-700"
                >
                  <ArrowDownTrayIcon className="h-4 w-4" />
                  <span>Export Excel</span>
                </button>
                <button
                  onClick={handleExportPDF}
                  className="flex items-center space-x-2 px-3 py-1.5 bg-red-600 text-white text-sm rounded-md hover:bg-red-700"
                >
                  <ArrowDownTrayIcon className="h-4 w-4" />
                  <span>Export PDF</span>
                </button>
              </div>
            )}
          </div>
      </div>

      <div className="rounded-lg bg-white shadow overflow-hidden">
        {customers.length === 0 && !loading ? (
          <div className="p-6 text-center text-gray-500">
            {searchQuery || selectedDeliveryDay || selectedRoute
              ? `No customers found matching your filters.` 
              : 'No customers found. '}
            <Link to="/dashboard/customers/add" className="text-primary-600 hover:text-primary-700">
              Add your first customer
            </Link>
          </div>
        ) : (
          <>
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
            >
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-24">
                      Position
                    </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Customer ID
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Name
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Entity Name
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Area
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Rute
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Delivery Day
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Outstanding Due
                  </th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Order
                    </th>
                  {isOwner() && (
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Profile
                    </th>
                  )}
                </tr>
              </thead>
                <SortableContext
                  items={customers.map(c => c.id)}
                  strategy={verticalListSortingStrategy}
                >
              <tbody className="bg-white divide-y divide-gray-200">
                    {customers.map((customer, index) => {
                      const positionNumber = (currentPage - 1) * pageSize + index + 1;
                      return (
                        <SortableRow
                          key={customer.id}
                          customer={customer}
                          navigate={navigate}
                          openProfileModal={openProfileModal}
                          positionNumber={positionNumber}
                          isOwner={isOwner()}
                        />
                      );
                    })}
                  </tbody>
                </SortableContext>
              </table>
            </div>
            <DragOverlay>
              {activeId ? (
                <div className="bg-white p-4 rounded-lg shadow-lg border-2 border-primary-500">
                  <p className="font-medium text-gray-900">
                    {customers.find(c => c.id === activeId)?.name || 'Customer'}
                  </p>
                </div>
              ) : null}
            </DragOverlay>
          </DndContext>
          
          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
              <div className="flex-1 flex justify-between sm:hidden">
                      <button
                  onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                  disabled={currentPage === 1}
                  className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                  Previous
                      </button>
                <button
                  onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                  disabled={currentPage === totalPages}
                  className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
              <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm text-gray-700">
                    Showing <span className="font-medium">{(currentPage - 1) * pageSize + 1}</span> to{' '}
                    <span className="font-medium">{Math.min(currentPage * pageSize, totalCount)}</span> of{' '}
                    <span className="font-medium">{totalCount}</span> results
                  </p>
                </div>
                <div>
                  <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px" aria-label="Pagination">
                    <button
                      onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                      disabled={currentPage === 1}
                      className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <span className="sr-only">Previous</span>
                      <ChevronLeftIcon className="h-5 w-5" aria-hidden="true" />
                    </button>
                    
                    {/* Page Numbers */}
                    {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                      let pageNum;
                      if (totalPages <= 5) {
                        pageNum = i + 1;
                      } else if (currentPage <= 3) {
                        pageNum = i + 1;
                      } else if (currentPage >= totalPages - 2) {
                        pageNum = totalPages - 4 + i;
                      } else {
                        pageNum = currentPage - 2 + i;
                      }
                      
                      return (
                        <button
                          key={pageNum}
                          onClick={() => setCurrentPage(pageNum)}
                          className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                            currentPage === pageNum
                              ? 'z-10 bg-primary-50 border-primary-500 text-primary-600'
                              : 'bg-white border-gray-300 text-gray-500 hover:bg-gray-50'
                          }`}
                        >
                          {pageNum}
                        </button>
                      );
                    })}
                    
                    <button
                      onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                      disabled={currentPage === totalPages}
                      className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <span className="sr-only">Next</span>
                      <ChevronRightIcon className="h-5 w-5" aria-hidden="true" />
                    </button>
                  </nav>
                </div>
              </div>
          </div>
          )}
          </>
        )}
      </div>

      {/* Profile Modal */}
      {showProfileModal && selectedCustomer && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-10 mx-auto p-5 border w-full max-w-4xl shadow-lg rounded-md bg-white mb-10">
            <div className="flex items-center justify-between mb-4 border-b pb-4">
              <div>
                <h3 className="text-xl font-bold text-gray-900">Customer Profile</h3>
                <div className="flex items-center gap-2 mt-1">
                  <p className="text-sm text-gray-500">
                    {selectedCustomer.customerUniqueId || `CUST-${String(selectedCustomer.id).padStart(6, '0')}`}
                  </p>
                  <span className={`inline-flex px-2 py-0.5 text-xs font-medium rounded-full ${
                    selectedCustomer.isActive !== false ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-700'
                  }`}>
                    {selectedCustomer.isActive !== false ? 'Active' : 'Inactive'}
                  </span>
                </div>
              </div>
              <div className="flex items-center space-x-2">
                <button
                  onClick={async () => {
                    if (togglingStatusId === selectedCustomer.id) return;
                    const newActive = !(selectedCustomer.isActive !== false);
                    try {
                      setTogglingStatusId(selectedCustomer.id);
                      await api.put(`/customers/${selectedCustomer.id}`, { isActive: newActive });
                      setSelectedCustomer({ ...selectedCustomer, isActive: newActive });
                      fetchCustomers();
                      setShowProfileModal(false);
                    } catch (err) {
                      alert(err.response?.data?.message || 'Failed to update status');
                    } finally {
                      setTogglingStatusId(null);
                    }
                  }}
                  disabled={togglingStatusId === selectedCustomer.id}
                  className={`flex items-center space-x-1 px-3 py-2 text-sm rounded-md ${
                    selectedCustomer.isActive !== false
                      ? 'bg-amber-600 text-white hover:bg-amber-700'
                      : 'bg-green-600 text-white hover:bg-green-700'
                  } disabled:opacity-50 disabled:cursor-not-allowed`}
                  title={selectedCustomer.isActive !== false ? 'Mark as Inactive' : 'Mark as Active'}
                >
                  {togglingStatusId === selectedCustomer.id ? (
                    <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-solid border-white border-r-transparent" />
                  ) : (
                    <>
                      <CheckCircleIcon className="h-4 w-4" />
                      <span>{selectedCustomer.isActive !== false ? 'Mark Inactive' : 'Mark Active'}</span>
                    </>
                  )}
                </button>
                <button
                  onClick={() => {
                    setShowProfileModal(false);
                    navigate(`/dashboard/customers/edit/${selectedCustomer.id}`);
                  }}
                  className="flex items-center space-x-1 px-3 py-2 bg-primary-600 text-white text-sm rounded-md hover:bg-primary-700"
                  title="Edit Customer"
                >
                  <PencilIcon className="h-4 w-4" />
                  <span>Edit</span>
                </button>
                <button
                  onClick={() => {
                    setShowProfileModal(false);
                    setDeleteConfirm(selectedCustomer.id);
                  }}
                  className="flex items-center space-x-1 px-3 py-2 bg-red-600 text-white text-sm rounded-md hover:bg-red-700"
                  title="Delete Customer"
                >
                  <TrashIcon className="h-4 w-4" />
                  <span>Delete</span>
                </button>
                <button
                  onClick={closeProfileModal}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <XMarkIcon className="h-6 w-6" />
                </button>
              </div>
            </div>

            {/* Customer Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              <div className="bg-gray-50 p-4 rounded-lg">
                <h4 className="text-sm font-medium text-gray-700 mb-3">Basic Information</h4>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="font-medium text-gray-700">Name:</span>{' '}
                    <span className="text-gray-900">{selectedCustomer.name}</span>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Entity Name:</span>{' '}
                    <span className="text-gray-900">{selectedCustomer.entityName}</span>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Phone:</span>{' '}
                        <span className="text-gray-900">
                          {selectedCustomer.phoneNumber ? `+91 ${selectedCustomer.phoneNumber}` : ''}
                        </span>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Address:</span>{' '}
                    <span className="text-gray-900">{selectedCustomer.address || 'N/A'}</span>
                  </div>
                </div>
              </div>
              <div className="bg-gray-50 p-4 rounded-lg">
                <h4 className="text-sm font-medium text-gray-700 mb-3">Delivery Information</h4>
                <div className="space-y-2 text-sm">
                  <div>
                    <span className="font-medium text-gray-700">Rute:</span>{' '}
                    <span className="text-gray-900">{selectedCustomer.route?.name ? String(selectedCustomer.route.name) : 'N/A'}</span>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Area:</span>{' '}
                    <span className="text-gray-900">{selectedCustomer.area}</span>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Delivery Days:</span>{' '}
                    <span className="text-gray-900">
                      {selectedCustomer.deliveryDays?.map(d => d.deliveryDay).join(', ') || 'N/A'}
                    </span>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Outstanding Due:</span>{' '}
                    <span className="text-red-600 font-semibold">
                      ₹{parseFloat(selectedCustomer.outstandingDue || 0).toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Tabs for Order History and Payment History */}
            <div className="border-t pt-4">
              <div className="flex space-x-4 mb-4 border-b">
                <button
                  onClick={() => {
                    // Order History tab
                    document.getElementById('order-history-tab').classList.remove('hidden');
                    document.getElementById('payment-history-tab').classList.add('hidden');
                    document.getElementById('order-tab-btn').classList.add('border-b-2', 'border-primary-600', 'text-primary-600');
                    document.getElementById('order-tab-btn').classList.remove('text-gray-500');
                    document.getElementById('payment-tab-btn').classList.remove('border-b-2', 'border-primary-600', 'text-primary-600');
                    document.getElementById('payment-tab-btn').classList.add('text-gray-500');
                  }}
                  id="order-tab-btn"
                  className="px-4 py-2 border-b-2 border-primary-600 text-primary-600 font-medium"
                >
                  Order History ({customerOrders.length})
                </button>
                <button
                  onClick={() => {
                    // Payment History tab
                    document.getElementById('payment-history-tab').classList.remove('hidden');
                    document.getElementById('order-history-tab').classList.add('hidden');
                    document.getElementById('payment-tab-btn').classList.add('border-b-2', 'border-primary-600', 'text-primary-600');
                    document.getElementById('payment-tab-btn').classList.remove('text-gray-500');
                    document.getElementById('order-tab-btn').classList.remove('border-b-2', 'border-primary-600', 'text-primary-600');
                    document.getElementById('order-tab-btn').classList.add('text-gray-500');
                  }}
                  id="payment-tab-btn"
                  className="px-4 py-2 text-gray-500 font-medium"
                >
                  Payment History ({customerPayments.length})
                </button>
              </div>

              {/* Order History */}
              <div id="order-history-tab">
                {loadingProfileData ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="text-center">
                      <div className="inline-block h-6 w-6 animate-spin rounded-full border-4 border-solid border-primary-600 border-r-transparent"></div>
                      <p className="mt-2 text-sm text-gray-600">Loading orders...</p>
                    </div>
                  </div>
                ) : customerOrders.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    No orders found for this customer.
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-96 overflow-y-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50 sticky top-0">
                        <tr>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Order ID</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Product</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Quantity</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Amount</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {customerOrders.map((order) => (
                          <tr key={order.id}>
                            <td className="px-4 py-2 text-sm text-gray-900">#{order.id}</td>
                            <td className="px-4 py-2 text-sm text-gray-500">{order.product?.name || 'N/A'}</td>
                            <td className="px-4 py-2 text-sm text-gray-500">{order.quantityUnits}</td>
                            <td className="px-4 py-2 text-sm text-gray-900">₹{parseFloat(order.totalAmount || 0).toFixed(2)}</td>
                            <td className="px-4 py-2 text-sm">
                              <span className={`px-2 py-1 text-xs rounded-full ${
                                order.status === 'COMPLETED' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                              }`}>
                                {order.status}
                              </span>
                            </td>
                            <td className="px-4 py-2 text-sm text-gray-500">
                              {new Date(order.createdAt).toLocaleDateString('en-IN')}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Payment History */}
              <div id="payment-history-tab" className="hidden">
                {loadingProfileData ? (
                  <div className="flex items-center justify-center py-8">
                    <div className="text-center">
                      <div className="inline-block h-6 w-6 animate-spin rounded-full border-4 border-solid border-primary-600 border-r-transparent"></div>
                      <p className="mt-2 text-sm text-gray-600">Loading payments...</p>
                    </div>
                  </div>
                ) : customerPayments.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    No payments found for this customer.
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-96 overflow-y-auto">
                    <table className="min-w-full divide-y divide-gray-200">
                      <thead className="bg-gray-50 sticky top-0">
                        <tr>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Payment ID</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Order ID</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Cash</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">UPI</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Total</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-gray-200">
                        {customerPayments.map((payment) => (
                          <tr key={payment.id}>
                            <td className="px-4 py-2 text-sm text-gray-900">#{payment.id}</td>
                            <td className="px-4 py-2 text-sm text-gray-500">#{payment.orderId}</td>
                            <td className="px-4 py-2 text-sm text-gray-500">₹{parseFloat(payment.cashAmount || 0).toFixed(2)}</td>
                            <td className="px-4 py-2 text-sm text-gray-500">₹{parseFloat(payment.upiAmount || 0).toFixed(2)}</td>
                            <td className="px-4 py-2 text-sm font-semibold text-gray-900">₹{parseFloat(payment.amountPaid || 0).toFixed(2)}</td>
                            <td className="px-4 py-2 text-sm text-gray-500">
                              {new Date(payment.datePaid).toLocaleDateString('en-IN')}
                            </td>
                            <td className="px-4 py-2 text-sm">
                              <button
                                onClick={() => {
                                  setEditingPayment(payment);
                                  setEditPaymentCash(parseFloat(payment.cashAmount || 0).toFixed(2));
                                  setEditPaymentUPI(parseFloat(payment.upiAmount || 0).toFixed(2));
                                }}
                                className="text-primary-600 hover:text-primary-900"
                                title="Edit Payment"
                              >
                                <PencilIcon className="h-4 w-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
      </div>
      )}

      {/* Bulk Import Modal */}
      {showBulkImportModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900">Bulk Import Customers</h3>
              <button
                onClick={() => {
                  setShowBulkImportModal(false);
                  setBulkImportFile(null);
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <XMarkIcon className="h-6 w-6" />
              </button>
            </div>

            <form onSubmit={handleBulkImport}>
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Select Excel File (.xlsx)
                </label>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={(e) => setBulkImportFile(e.target.files[0])}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
                  required
                />
                <p className="mt-2 text-xs text-gray-500">
                  Required columns: name, entityName, phoneNumber, rute, area, deliveryDays (comma-separated), address (optional), outstandingDue (optional)
                </p>
              </div>

              <div className="mb-4">
                <button
                  type="button"
                  onClick={() => {
                    // Create Excel template with sample data
                    const templateData = [
                      {
                        'name': 'John Doe',
                        'entityName': 'ABC Store',
                        'phoneNumber': '9876543210',
                        'route': 'Route 1', // Use route name (string)
                        'area': 'Area 1',
                        'deliveryDays': 'Monday, Wednesday, Friday',
                        'address': '123 Main Street',
                        'outstandingDue': '0'
                      }
                    ];
                    exportToExcel(templateData, 'Customer_Bulk_Import_Template', 'Customers');
                  }}
                  className="w-full px-4 py-2 text-sm font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-md hover:bg-blue-100 flex items-center justify-center space-x-2"
                >
                  <ArrowDownTrayIcon className="h-4 w-4" />
                  <span>Format</span>
                </button>
                <p className="mt-2 text-xs text-gray-500 text-center">
                  Download Excel template with correct format
                </p>
              </div>

              <div className="flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowBulkImportModal(false);
                    setBulkImportFile(null);
                  }}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bulkImportLoading || !bulkImportFile}
                  className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {bulkImportLoading ? 'Importing...' : 'Import'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Payment Modal */}
      {editingPayment && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900">Edit Payment</h3>
              <button
                onClick={() => {
                  setEditingPayment(null);
                  setEditPaymentCash('0');
                  setEditPaymentUPI('0');
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <XMarkIcon className="h-6 w-6" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Cash Amount (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editPaymentCash}
                  onChange={(e) => setEditPaymentCash(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  UPI Amount (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={editPaymentUPI}
                  onChange={(e) => setEditPaymentUPI(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
                />
              </div>

              <div className="bg-gray-50 p-3 rounded-md">
                <div className="flex justify-between items-center">
                  <span className="text-sm font-medium text-gray-700">Total Payment:</span>
                  <span className="text-lg font-semibold text-primary-600">
                    ₹{(parseFloat(editPaymentCash || 0) + parseFloat(editPaymentUPI || 0)).toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end space-x-3">
                <button
                  onClick={() => {
                    setEditingPayment(null);
                    setEditPaymentCash('0');
                    setEditPaymentUPI('0');
                  }}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
                >
                  Cancel
                </button>
                <button
                  onClick={async () => {
                    try {
                      setEditPaymentSubmitting(true);
                      const cashAmount = parseFloat(editPaymentCash || 0);
                      const upiAmount = parseFloat(editPaymentUPI || 0);
                      const totalPayment = cashAmount + upiAmount;

                      if (totalPayment <= 0) {
                        alert('Please enter cash or UPI amount');
                        setEditPaymentSubmitting(false);
                        return;
                      }

                      const response = await api.put(`/payments/${editingPayment.id}`, {
                        cashAmount: cashAmount,
                        upiAmount: upiAmount,
                        datePaid: editingPayment.datePaid,
                      });

                      if (response.data.success) {
                        alert('Payment updated successfully');
                        setEditingPayment(null);
                        setEditPaymentCash('0');
                        setEditPaymentUPI('0');
                        // Refresh payment history
                        const paymentsResponse = await api.get('/payments');
                        if (paymentsResponse.data.success) {
                          const customerPaymentsData = paymentsResponse.data.data.filter(
                            payment => payment.order?.customer?.id === selectedCustomer.id
                          );
                          setCustomerPayments(customerPaymentsData);
                        }
                      }
                    } catch (error) {
                      alert(error.response?.data?.message || 'Failed to update payment');
                    } finally {
                      setEditPaymentSubmitting(false);
                    }
                  }}
                  disabled={editPaymentSubmitting}
                  className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {editPaymentSubmitting ? 'Updating...' : 'Update Payment'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Rute Modal */}
      {showCreateRouteModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900">Create Rute</h3>
              <button
                onClick={() => {
                  setShowCreateRouteModal(false);
                  setNewRouteName('');
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <XMarkIcon className="h-6 w-6" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newRouteName.trim()) {
                  alert('Rute name is required');
                  return;
                }

                try {
                  setCreatingRoute(true);
                  const response = await api.post('/routes', {
                    name: newRouteName.trim()
                  });

                  if (response.data.success) {
                    alert('Rute created successfully');
                    setShowCreateRouteModal(false);
                    setNewRouteName('');
                    await fetchRoutes();
                    await fetchCustomers();
                  }
                } catch (error) {
                  alert(error.response?.data?.message || 'Failed to create rute');
                } finally {
                  setCreatingRoute(false);
                }
              }}
            >
              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Rute Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={newRouteName}
                  onChange={(e) => setNewRouteName(e.target.value)}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
                  placeholder="Enter rute name"
                  required
                />
              </div>

              <div className="flex items-center justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateRouteModal(false);
                    setNewRouteName('');
                  }}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-md hover:bg-gray-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingRoute}
                  className="px-4 py-2 text-sm font-medium text-white bg-primary-600 rounded-md hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {creatingRoute ? 'Creating...' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Available Routes Modal */}
      {showAvailableRoutesModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-10 mx-auto p-5 border w-full max-w-2xl shadow-lg rounded-md bg-white mb-10">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900">Available Rutes</h3>
              <button
                onClick={() => {
                  setShowAvailableRoutesModal(false);
                  setEditingRoute(null);
                  setEditRouteName('');
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <XMarkIcon className="h-6 w-6" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Rute Name
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Customers
                    </th>
                    <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {routes.map((route) => (
                    <tr key={route.id}>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {editingRoute?.id === route.id ? (
                          <input
                            type="text"
                            value={editRouteName}
                            onChange={(e) => setEditRouteName(e.target.value)}
                            className="w-full rounded-md border border-gray-300 px-2 py-1 text-sm"
                          />
                        ) : (
                          <span>{route.name ? String(route.name) : `Rute ${route.id}`}</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        {route._count?.customers || 0}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-center text-sm">
                        {editingRoute?.id === route.id ? (
                          <div className="flex items-center justify-center space-x-2">
                            <button
                              onClick={async () => {
                                try {
                                  if (!editRouteName.trim()) {
                                    alert('Rute name is required');
                                    return;
                                  }

                                  const response = await api.put(`/routes/${route.id}`, {
                                    name: editRouteName.trim()
                                  });

                                  if (response.data.success) {
                                    alert('Rute updated successfully');
                                    setEditingRoute(null);
                                    setEditRouteName('');
                                    await fetchRoutes();
                                    await fetchCustomers();
                                  }
                                } catch (error) {
                                  alert(error.response?.data?.message || 'Failed to update rute');
                                }
                              }}
                              className="text-green-600 hover:text-green-900"
                              title="Save"
                            >
                              <CheckCircleIcon className="h-5 w-5" />
                            </button>
                            <button
                              onClick={() => {
                                setEditingRoute(null);
                                setEditRouteName('');
                              }}
                              className="text-gray-600 hover:text-gray-900"
                              title="Cancel"
                            >
                              <XMarkIcon className="h-5 w-5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-center space-x-2">
                            <button
                              onClick={() => {
                                setEditingRoute(route);
                                setEditRouteName(route.name ? String(route.name) : '');
                              }}
                              className="text-primary-600 hover:text-primary-900"
                              title="Edit Rute"
                            >
                              <PencilIcon className="h-4 w-4" />
                            </button>
                            <button
                              onClick={async () => {
                                const routeName = route.name ? String(route.name) : `Rute ${route.id}`;
                                if (window.confirm(`Are you sure you want to delete rute "${routeName}"?`)) {
                                  try {
                                    const response = await api.delete(`/routes/${route.id}`);
                                    if (response.data.success) {
                                      alert('Rute deleted successfully');
                                      await fetchRoutes();
                                      await fetchCustomers();
                                    }
                                  } catch (error) {
                                    alert(error.response?.data?.message || 'Failed to delete rute');
                                  }
                                }
                              }}
                              className="text-red-600 hover:text-red-900"
                              title="Delete Rute"
                            >
                              <TrashIcon className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
            <div className="mt-3 text-center">
              <h3 className="text-lg font-medium text-gray-900">Delete Customer</h3>
              <div className="mt-2 px-7 py-3">
                <p className="text-sm text-gray-500">
                  Are you sure you want to delete this customer? This action cannot be undone.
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
                  onClick={() => handleDelete(deleteConfirm)}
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
