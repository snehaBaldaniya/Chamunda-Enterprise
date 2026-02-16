// import { useState, useEffect, useMemo } from 'react';
// import { useNavigate } from 'react-router-dom';
// import api from '../services/api';

// const DELIVERY_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// export default function AddCustomer() {
//   const navigate = useNavigate();
//   const [formData, setFormData] = useState({
//     name: '',
//     entityName: '',
//     phoneNumber: '',
//     address: '',
//     routeId: '',
//     area: '',
//     deliveryDays: [],
//     outstandingDue: '0',
//   });
//   const [error, setError] = useState('');
//   const [loading, setLoading] = useState(false);
//   const [routes, setRoutes] = useState([]);
//   const [loadingRoutes, setLoadingRoutes] = useState(true);

//   useEffect(() => {
//     fetchRoutes();
//   }, []);

//   const fetchRoutes = async () => {
//     try {
//       setLoadingRoutes(true);
//       console.log('Fetching routes from /api/routes...');
//       const response = await api.get('/routes');
//       console.log('Routes API response:', response);
      
//       // Always ensure routes is an array
//       let routesData = [];
      
//       if (response && response.data) {
//         if (response.data.success && Array.isArray(response.data.data)) {
//           console.log(`Successfully fetched ${response.data.data.length} routes`);
//           // Ensure each route has required properties
//           routesData = response.data.data
//             .filter(route => {
//               // Strict validation: route must be an object with an id
//               return route && 
//                      typeof route === 'object' && 
//                      route !== null &&
//                      typeof route.id !== 'undefined' &&
//                      route.id !== null;
//             })
//             .map(route => {
//               // Ensure all properties exist before creating the object
//               const safeRoute = {
//                 id: route.id,
//                 name: (route.name !== undefined && route.name !== null) ? String(route.name) : `Rute ${route.id}`,
//               };
//               // Only add other properties if they exist
//               if (route.createdAt) safeRoute.createdAt = route.createdAt;
//               if (route.updatedAt) safeRoute.updatedAt = route.updatedAt;
//               if (route._count) safeRoute._count = route._count;
//               return safeRoute;
//             });
//         } else {
//           console.warn('Routes data is not an array:', response.data);
//           routesData = [];
//         }
//       } else {
//         console.warn('Invalid routes response structure:', response);
//         routesData = [];
//       }
      
//       // Always set to array, never undefined or null
//       setRoutes(routesData);
//     } catch (error) {
//       // Handle API errors (e.g., 404, 500, network errors)
//       console.error('Failed to fetch routes:', error);
//       if (error.response) {
//         console.error('Error status:', error.response.status);
//         console.error('Error response data:', error.response.data);
//       } else if (error.request) {
//         console.error('No response received:', error.request);
//       } else {
//         console.error('Error setting up request:', error.message);
//       }
//       // Always set to empty array to prevent undefined errors
//       setRoutes([]);
//     } finally {
//       setLoadingRoutes(false);
//     }
//   };

//   const handleChange = (e) => {
//     setFormData({
//       ...formData,
//       [e.target.name]: e.target.value,
//     });
//   };

//   const handleDeliveryDayToggle = (day) => {
//     const currentDeliveryDays = Array.isArray(formData.deliveryDays) ? formData.deliveryDays : [];
//     setFormData({
//       ...formData,
//       deliveryDays: currentDeliveryDays.includes(day)
//         ? currentDeliveryDays.filter((d) => d !== day)
//         : [...currentDeliveryDays, day],
//     });
//   };

//   const handleSubmit = async (e) => {
//     e.preventDefault();
//     setError('');
//     setLoading(true);

//     // Validation
//     if (!formData.name.trim()) {
//       setError('Customer name is required');
//       setLoading(false);
//       return;
//     }

//     if (!formData.entityName.trim()) {
//       setError('Entity name is required');
//       setLoading(false);
//       return;
//     }

//     if (!formData.phoneNumber.trim()) {
//       setError('Phone number is required');
//       setLoading(false);
//       return;
//     }

//     if (!formData.routeId) {
//       setError('Rute is required');
//       setLoading(false);
//       return;
//     }

//     if (!formData.area.trim()) {
//       setError('Area is required');
//       setLoading(false);
//       return;
//     }

//     const safeDeliveryDays = Array.isArray(formData.deliveryDays) ? formData.deliveryDays : [];
//     if (safeDeliveryDays.length === 0) {
//       setError('Please select at least one delivery day');
//       setLoading(false);
//       return;
//     }

//     try {
//       const response = await api.post('/customers', {
//         name: formData.name.trim(),
//         entityName: formData.entityName.trim(),
//         phoneNumber: formData.phoneNumber.trim(),
//         address: formData.address.trim() || null,
//         routeId: parseInt(formData.routeId),
//         area: formData.area.trim(),
//         deliveryDays: safeDeliveryDays,
//         outstandingDue: parseFloat(formData.outstandingDue) || 0,
//       });

//       if (response.data.success) {
//         navigate('/dashboard/customers');
//       }
//     } catch (error) {
//       setError(error.response?.data?.message || 'Failed to create customer');
//     } finally {
//       setLoading(false);
//     }
//   };

//   // Ensure routes and deliveryDays are always arrays - defensive coding
//   // Use useMemo to ensure safeRoutes is always computed correctly
//   const safeRoutes = useMemo(() => {
//     if (!routes) return [];
//     if (!Array.isArray(routes)) return [];
//     // Strict filtering: ensure each route is a valid object with required properties
//     return routes.filter(route => {
//       return route && 
//              typeof route === 'object' && 
//              route !== null &&
//              typeof route.id !== 'undefined' &&
//              route.id !== null &&
//              !isNaN(route.id);
//     });
//   }, [routes]);
  
//   const safeDeliveryDays = useMemo(() => {
//     if (!formData || !formData.deliveryDays) return [];
//     if (!Array.isArray(formData.deliveryDays)) return [];
//     return formData.deliveryDays;
//   }, [formData]);
  
//   // Ensure DELIVERY_DAYS is an array - it's a constant, but check anyway
//   const safeDeliveryDaysList = Array.isArray(DELIVERY_DAYS) ? DELIVERY_DAYS : [];

//   // Early return if routes are still loading (optional - can remove if you want form to show)
//   // This prevents any potential race conditions
//   if (loadingRoutes && routes.length === 0) {
//     return (
//       <div>
//         <div className="mb-6">
//           <h1 className="text-2xl font-bold text-gray-900">Add Customer</h1>
//           <p className="mt-1 text-sm text-gray-600">Create a new customer</p>
//         </div>
//         <div className="rounded-lg bg-white shadow p-6 max-w-2xl">
//           <div className="text-center py-8">
//             <p className="text-gray-600">Loading rutes...</p>
//           </div>
//         </div>
//       </div>
//     );
//   }

//   return (
//     <div>
//       <div className="mb-6">
//         <h1 className="text-2xl font-bold text-gray-900">Add Customer</h1>
//         <p className="mt-1 text-sm text-gray-600">Create a new customer</p>
//       </div>

//       <div className="rounded-lg bg-white shadow p-6 max-w-2xl">
//         <form onSubmit={handleSubmit} className="space-y-6">
//           {error && (
//             <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">
//               {error}
//             </div>
//           )}

//           <div>
//             <label htmlFor="name" className="block text-sm font-medium text-gray-700">
//               Customer Name <span className="text-red-500">*</span>
//             </label>
//             <input
//               type="text"
//               id="name"
//               name="name"
//               required
//               value={formData.name}
//               onChange={handleChange}
//               className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
//               placeholder="Enter customer name"
//             />
//           </div>

//           <div>
//             <label htmlFor="entityName" className="block text-sm font-medium text-gray-700">
//               Entity Name <span className="text-red-500">*</span>
//             </label>
//             <input
//               type="text"
//               id="entityName"
//               name="entityName"
//               required
//               value={formData.entityName}
//               onChange={handleChange}
//               className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
//               placeholder="Enter entity name"
//             />
//           </div>

//           <div>
//             <label htmlFor="phoneNumber" className="block text-sm font-medium text-gray-700">
//               Phone Number <span className="text-red-500">*</span>
//             </label>
//             <input
//               type="tel"
//               id="phoneNumber"
//               name="phoneNumber"
//               required
//               value={formData.phoneNumber}
//               onChange={handleChange}
//               className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
//               placeholder="Enter phone number"
//             />
//           </div>

//           <div>
//             <label htmlFor="address" className="block text-sm font-medium text-gray-700">
//               Address
//             </label>
//             <textarea
//               id="address"
//               name="address"
//               rows="3"
//               value={formData.address}
//               onChange={handleChange}
//               className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
//               placeholder="Enter address (optional)"
//             />
//           </div>

//           <div>
//             <label htmlFor="routeId" className="block text-sm font-medium text-gray-700">
//               Rute <span className="text-red-500">*</span>
//             </label>
//             <select
//               id="routeId"
//               name="routeId"
//               required
//               value={formData.routeId}
//               onChange={handleChange}
//               disabled={loadingRoutes}
//               className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
//             >
//               <option value="">
//                 {loadingRoutes ? 'Loading rutes...' : 'Select a rute'}
//               </option>
//               {!loadingRoutes && safeRoutes && Array.isArray(safeRoutes) && safeRoutes.length > 0 ? (
//                 safeRoutes.map((route) => {
//                   // Triple check route object and properties
//                   if (!route || typeof route !== 'object' || route === null) return null;
//                   if (typeof route.id === 'undefined' || route.id === null) return null;
                  
//                   // Safely get route name
//                   const routeId = route.id;
//                   const routeName = (route.name !== undefined && route.name !== null) 
//                     ? String(route.name) 
//                     : `Rute ${routeId}`;
                  
//                   return (
//                     <option key={routeId} value={routeId}>
//                       {routeName}
//                     </option>
//                   );
//                 }).filter(Boolean)
//               ) : !loadingRoutes ? (
//                 <option value="" disabled>No rutes available. Please create a rute first.</option>
//               ) : null}
//             </select>
//             <p className="mt-1 text-xs text-gray-500">Please select a rute (mandatory)</p>
//           </div>

//           <div>
//             <label htmlFor="area" className="block text-sm font-medium text-gray-700">
//               Area <span className="text-red-500">*</span>
//             </label>
//             <input
//               type="text"
//               id="area"
//               name="area"
//               required
//               value={formData.area}
//               onChange={handleChange}
//               className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
//               placeholder="Enter area"
//             />
//           </div>

//           <div>
//             <label className="block text-sm font-medium text-gray-700 mb-2">
//               Delivery Days <span className="text-red-500">*</span>
//             </label>
//             <div className="grid grid-cols-3 gap-2">
//               {safeDeliveryDaysList.length > 0 ? (
//                 safeDeliveryDaysList.map((day) => {
//                   if (!day || typeof day !== 'string') return null;
//                   const isSelected = safeDeliveryDays.includes(day);
//                   return (
//                     <label
//                       key={day}
//                       className={`flex items-center space-x-2 p-3 border rounded-md cursor-pointer transition-colors ${
//                         isSelected
//                           ? 'bg-primary-50 border-primary-500'
//                           : 'bg-white border-gray-300 hover:bg-gray-50'
//                       }`}
//                     >
//                       <input
//                         type="checkbox"
//                         checked={isSelected}
//                         onChange={() => handleDeliveryDayToggle(day)}
//                         className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
//                       />
//                       <span className="text-sm text-gray-700">{day}</span>
//                     </label>
//                   );
//                 }).filter(Boolean)
//               ) : (
//                 <div className="col-span-3 text-sm text-gray-500">No delivery days available</div>
//               )}
//             </div>
//             <p className="mt-1 text-xs text-gray-500">Select one or more delivery days</p>
//           </div>

//           <div>
//             <label htmlFor="outstandingDue" className="block text-sm font-medium text-gray-700">
//               Outstanding Due (₹)
//             </label>
//             <input
//               type="number"
//               id="outstandingDue"
//               name="outstandingDue"
//               min="0"
//               step="0.01"
//               value={formData.outstandingDue}
//               onChange={handleChange}
//               className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
//               placeholder="0.00"
//             />
//           </div>

//           <div className="flex items-center justify-end space-x-4 pt-4">
//             <button
//               type="button"
//               onClick={() => navigate('/dashboard/customers')}
//               className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
//             >
//               Cancel
//             </button>
//             <button
//               type="submit"
//               disabled={loading}
//               className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
//             >
//               {loading ? 'Creating...' : 'Create Customer'}
//             </button>
//           </div>
//         </form>
//       </div>
//     </div>
//   );
// }



import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';

const DELIVERY_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export default function AddCustomer() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    name: '',
    entityName: '',
    phoneNumber: '',
    address: '',
    routeId: '',
    area: '',
    deliveryDays: [],
    outstandingDue: '0',
    pricingType: 'RETAIL',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [routes, setRoutes] = useState([]);
  const [loadingRoutes, setLoadingRoutes] = useState(true);
  const [customers, setCustomers] = useState([]);
  const [loadingCustomers, setLoadingCustomers] = useState(true);
  const [insertAfterCustomerId, setInsertAfterCustomerId] = useState('');

  useEffect(() => {
    fetchRoutes();
    fetchCustomers();
  }, []);

  const fetchRoutes = async () => {
    try {
      setLoadingRoutes(true);
      console.log('Fetching routes from /api/routes...');
      const response = await api.get('/routes');
      console.log('Routes API response:', response);
      
      // FIXED: Always ensure routes is an array
      let routesData = [];
      
      if (response && response.data) {
        console.log('Response data structure:', {
          hasSuccess: response.data.success,
          isArray: Array.isArray(response.data.data),
          dataLength: response.data.data?.length
        });

        if (response.data.success === true && Array.isArray(response.data.data)) {
          console.log(`Received ${response.data.data.length} routes from API`);
          
          // CRITICAL FIX: Filter routes to ensure valid data
          routesData = response.data.data
            .filter(route => {
              const isValid = route && 
                     typeof route === 'object' && 
                     route !== null &&
                     typeof route.id !== 'undefined' &&
                     route.id !== null &&
                     !isNaN(route.id);
              
              if (!isValid) {
                console.warn('Invalid route object found:', route);
              }
              return isValid;
            })
            .map(route => {
              const routeName = (route.name !== undefined && route.name !== null) 
                ? String(route.name).trim() 
                : `Rute ${route.id}`;
              
              return {
                id: parseInt(route.id, 10), // CRITICAL: Ensure ID is integer
                name: routeName,
              };
            });

          console.log(`Successfully processed ${routesData.length} routes:`, routesData);
        } else {
          console.warn('Routes API response invalid structure:', response.data);
          routesData = [];
        }
      } else {
        console.warn('Invalid routes API response:', response);
        routesData = [];
      }
      
      // Always set to array, never undefined
      setRoutes(routesData);
    } catch (error) {
      console.error('Failed to fetch routes:', error);
      if (error.response) {
        console.error('Error status:', error.response.status);
        console.error('Error response data:', error.response.data);
      } else if (error.request) {
        console.error('No response received:', error.request);
      } else {
        console.error('Error message:', error.message);
      }
      setRoutes([]);
    } finally {
      setLoadingRoutes(false);
    }
  };

  // Fetch customers for the "Insert After Customer" dropdown
  const fetchCustomers = async () => {
    try {
      setLoadingCustomers(true);
      console.log('Fetching customers for Insert After dropdown...');

      // Re‑use the existing customers API with a large limit so we get
      // the currently visible ordered list (sorted by displayPosition).
      const response = await api.get('/customers', {
        params: {
          page: 1,
          limit: 1000
        }
      });

      console.log('Customers API response:', response);

      let customersData = [];

      if (response && response.data) {
        if (response.data.success === true && Array.isArray(response.data.data)) {
          customersData = response.data.data.filter((customer) => {
            const isValid =
              customer &&
              typeof customer === 'object' &&
              customer !== null &&
              typeof customer.id !== 'undefined' &&
              customer.id !== null &&
              !isNaN(customer.id);

            if (!isValid) {
              console.warn('Invalid customer object found in Insert After list:', customer);
            }

            return isValid;
          });

          console.log(`Processed ${customersData.length} customers for Insert After dropdown`);
        } else {
          console.warn('Customers API response has unexpected structure:', response.data);
        }
      } else {
        console.warn('Invalid customers API response for Insert After dropdown:', response);
      }

      setCustomers(customersData);
    } catch (error) {
      console.error('Failed to fetch customers for Insert After dropdown:', error);
      setCustomers([]);
    } finally {
      setLoadingCustomers(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    console.log(`Form field changed: ${name} = ${value}`);
    
    setFormData(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleDeliveryDayToggle = (day) => {
    const currentDeliveryDays = Array.isArray(formData.deliveryDays) ? formData.deliveryDays : [];
    const newDeliveryDays = currentDeliveryDays.includes(day)
      ? currentDeliveryDays.filter((d) => d !== day)
      : [...currentDeliveryDays, day];
    
    console.log(`Delivery day toggled: ${day}, new days:`, newDeliveryDays);
    
    setFormData(prev => ({
      ...prev,
      deliveryDays: newDeliveryDays,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    console.log('Form submit called with data:', formData);

    // Validation
    if (!formData.name.trim()) {
      setError('Customer name is required');
      setLoading(false);
      return;
    }

    if (!formData.entityName.trim()) {
      setError('Entity name is required');
      setLoading(false);
      return;
    }

    const phone = formData.phoneNumber.trim();
    if (!phone) {
      setError('Phone number is required');
      setLoading(false);
      return;
    }
    if (!/^[0-9]{10}$/.test(phone)) {
      setError('Phone number must be exactly 10 digits (numbers only)');
      setLoading(false);
      return;
    }

    if (!formData.routeId) {
      setError('Rute is required');
      setLoading(false);
      return;
    }

    if (!formData.area.trim()) {
      setError('Area is required');
      setLoading(false);
      return;
    }

    const safeDeliveryDays = Array.isArray(formData.deliveryDays) ? formData.deliveryDays : [];
    if (safeDeliveryDays.length === 0) {
      setError('Please select at least one delivery day');
      setLoading(false);
      return;
    }

    try {
      // CRITICAL FIX: Convert routeId to integer
      const routeId = parseInt(formData.routeId, 10);
      console.log('Converted routeId:', { original: formData.routeId, converted: routeId, isNaN: isNaN(routeId) });
      
      if (isNaN(routeId)) {
        setError('Invalid route selected');
        setLoading(false);
        return;
      }

      const submitData = {
        name: formData.name.trim(),
        entityName: formData.entityName.trim(),
        phoneNumber: phone,
        address: formData.address.trim() || null,
        routeId: routeId, // Send as integer
        area: formData.area.trim(),
        deliveryDays: safeDeliveryDays,
        outstandingDue: parseFloat(formData.outstandingDue) || 0,
        pricingType: formData.pricingType || 'RETAIL',
      };

      // Add insertAfterCustomerId if specified
      if (insertAfterCustomerId) {
        submitData.insertAfterCustomerId = parseInt(insertAfterCustomerId);
      }

      console.log('Submitting customer with data:', submitData);

      const response = await api.post('/customers', submitData);

      console.log('API response:', response);

      if (response.data && response.data.success) {
        console.log('Customer created successfully');
        navigate('/dashboard/customers');
      } else {
        setError('Failed to create customer - invalid response');
        console.error('Invalid response structure:', response.data);
      }
    } catch (error) {
      console.error('Customer creation error:', error);
      setError(error.response?.data?.message || 'Failed to create customer');
    } finally {
      setLoading(false);
    }
  };

  // Memoized safe routes - FIXED to handle undefined
  const safeRoutes = useMemo(() => {
    console.log('Computing safeRoutes from routes:', routes);
    
    if (!routes) {
      console.warn('routes is null or undefined');
      return [];
    }
    
    if (!Array.isArray(routes)) {
      console.warn('routes is not an array:', typeof routes);
      return [];
    }

    if (routes.length === 0) {
      console.log('routes array is empty');
      return [];
    }

    const filtered = routes.filter(route => {
      const isValid = route && 
             typeof route === 'object' && 
             route !== null &&
             typeof route.id !== 'undefined' &&
             route.id !== null &&
             !isNaN(route.id);
      
      if (!isValid) {
        console.warn('Filtering out invalid route:', route);
      }
      
      return isValid;
    });

    console.log('SafeRoutes computed:', filtered);
    return filtered;
  }, [routes]);
  
  const safeDeliveryDays = useMemo(() => {
    if (!formData || !formData.deliveryDays) return [];
    if (!Array.isArray(formData.deliveryDays)) return [];
    return formData.deliveryDays;
  }, [formData.deliveryDays]);
  
  const safeDeliveryDaysList = Array.isArray(DELIVERY_DAYS) ? DELIVERY_DAYS : [];

  // Early return if routes are still loading
  if (loadingRoutes) {
    return (
      <div>
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Add Customer</h1>
          <p className="mt-1 text-sm text-gray-600">Create a new customer</p>
        </div>
        <div className="rounded-lg bg-white shadow p-6 max-w-2xl">
          <div className="text-center py-8">
            <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary-600 border-r-transparent"></div>
            <p className="mt-4 text-gray-600">Loading rutes...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Add Customer</h1>
        <p className="mt-1 text-sm text-gray-600">Create a new customer</p>
      </div>

      <div className="rounded-lg bg-white shadow p-6 max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="name" className="block text-sm font-medium text-gray-700">
              Customer Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="name"
              name="name"
              required
              value={formData.name}
              onChange={handleChange}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
              placeholder="Enter customer name"
            />
          </div>

          <div>
            <label htmlFor="entityName" className="block text-sm font-medium text-gray-700">
              Entity Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="entityName"
              name="entityName"
              required
              value={formData.entityName}
              onChange={handleChange}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
              placeholder="Enter entity name"
            />
          </div>

          <div>
            <label htmlFor="phoneNumber" className="block text-sm font-medium text-gray-700">
              Phone Number <span className="text-red-500">*</span>
            </label>
            <div className="mt-1 flex rounded-md shadow-sm">
              <span className="inline-flex items-center rounded-l-md border border-r-0 border-gray-300 bg-gray-50 px-3 text-sm text-gray-500">
                +91
              </span>
            <input
              type="tel"
              id="phoneNumber"
              name="phoneNumber"
              required
              value={formData.phoneNumber}
                onChange={(e) => {
                  // Only keep digits and limit to 10
                  const digitsOnly = e.target.value.replace(/\D/g, '').slice(0, 10);
                  setFormData(prev => ({
                    ...prev,
                    phoneNumber: digitsOnly,
                  }));
                }}
                maxLength={10}
                className="block w-full min-w-0 flex-1 rounded-none rounded-r-md border border-gray-300 px-3 py-2 focus:border-primary-500 focus:outline-none focus:ring-primary-500"
                placeholder="1234567890"
            />
            </div>
          </div>

          <div>
            <label htmlFor="address" className="block text-sm font-medium text-gray-700">
              Address
            </label>
            <textarea
              id="address"
              name="address"
              rows="3"
              value={formData.address}
              onChange={handleChange}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
              placeholder="Enter address (optional)"
            />
          </div>

          <div>
            <label htmlFor="routeId" className="block text-sm font-medium text-gray-700">
              Rute <span className="text-red-500">*</span>
            </label>
            {console.log('Rendering route select with safeRoutes:', safeRoutes)}
            <select
              id="routeId"
              name="routeId"
              required
              value={formData.routeId}
              onChange={handleChange}
              disabled={loadingRoutes || !safeRoutes || safeRoutes.length === 0}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
            >
              <option value="">
                {loadingRoutes ? 'Loading rutes...' : safeRoutes && safeRoutes.length > 0 ? 'Select a rute' : 'No rutes available'}
              </option>
              {safeRoutes && Array.isArray(safeRoutes) && safeRoutes.length > 0 && (
                safeRoutes.map((route) => {
                  console.log('Rendering route option:', route);
                  
                  if (!route || typeof route.id === 'undefined' || route.id === null) {
                    console.warn('Skipping invalid route:', route);
                    return null;
                  }

                  const routeId = String(route.id); // Convert ID to string for option value
                  const routeName = route.name ? String(route.name) : `Rute ${route.id}`;
                  
                  return (
                    <option key={`route-${route.id}`} value={routeId}>
                      {routeName}
                    </option>
                  );
                }).filter(Boolean)
              )}
            </select>
            <p className="mt-1 text-xs text-gray-500">
              {safeRoutes && safeRoutes.length > 0 
                ? 'Please select a rute (mandatory)' 
                : 'No rutes available. Please create a rute first.'}
            </p>
          </div>

          <div>
            <label htmlFor="area" className="block text-sm font-medium text-gray-700">
              Area <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="area"
              name="area"
              required
              value={formData.area}
              onChange={handleChange}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
              placeholder="Enter area"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Delivery Days <span className="text-red-500">*</span>
            </label>
            <div className="grid grid-cols-3 gap-2">
              {safeDeliveryDaysList.length > 0 ? (
                safeDeliveryDaysList.map((day) => {
                  if (!day || typeof day !== 'string') return null;
                  const isSelected = safeDeliveryDays.includes(day);
                  return (
                <label
                  key={day}
                  className={`flex items-center space-x-2 p-3 border rounded-md cursor-pointer transition-colors ${
                        isSelected
                      ? 'bg-primary-50 border-primary-500'
                      : 'bg-white border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <input
                    type="checkbox"
                        checked={isSelected}
                    onChange={() => handleDeliveryDayToggle(day)}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="text-sm text-gray-700">{day}</span>
                </label>
                  );
                }).filter(Boolean)
              ) : (
                <div className="col-span-3 text-sm text-gray-500">No delivery days available</div>
              )}
            </div>
            <p className="mt-1 text-xs text-gray-500">Select one or more delivery days</p>
          </div>

          <div>
            <label htmlFor="outstandingDue" className="block text-sm font-medium text-gray-700">
              Outstanding Due (₹)
            </label>
            <input
              type="number"
              id="outstandingDue"
              name="outstandingDue"
              min="0"
              step="0.01"
              value={formData.outstandingDue}
              onChange={handleChange}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
              placeholder="0.00"
            />
          </div>

          <div className="border-t pt-4">
            <h3 className="text-sm font-semibold text-gray-700 mb-3">Pricing Configuration (Owner Only)</h3>
            <div>
              <label htmlFor="pricingType" className="block text-sm font-medium text-gray-700">
                Pricing Type <span className="text-red-500">*</span>
              </label>
              <select
                id="pricingType"
                name="pricingType"
                value={formData.pricingType}
                onChange={handleChange}
                className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
              >
                <option value="RETAIL">Retail</option>
                <option value="WHOLESALE">Wholesale</option>
                <option value="CUSTOM">Custom</option>
              </select>
              <p className="mt-1 text-xs text-gray-500">
                Select pricing type. Custom pricing requires per-product price configuration.
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="insertAfterCustomerId" className="block text-sm font-medium text-gray-700">
              Insert After Customer (Optional)
            </label>
            <select
              id="insertAfterCustomerId"
              value={insertAfterCustomerId}
              onChange={(e) => setInsertAfterCustomerId(e.target.value)}
              disabled={loadingCustomers || !customers || customers.length === 0}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
            >
              <option value="">Add at the end (default)</option>
              {customers && Array.isArray(customers) && customers.map((customer) => (
                <option key={customer.id} value={customer.id}>
                  {customer.name} ({customer.entityName}) - Position #{customers.findIndex(c => c.id === customer.id) + 1}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-gray-500">
              Select a customer to insert the new customer right after them in the list
            </p>
          </div>

          <div className="flex items-center justify-end space-x-4 pt-4">
            <button
              type="button"
              onClick={() => navigate('/dashboard/customers')}
              className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || loadingRoutes || !safeRoutes || safeRoutes.length === 0}
              className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Creating...' : 'Create Customer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
