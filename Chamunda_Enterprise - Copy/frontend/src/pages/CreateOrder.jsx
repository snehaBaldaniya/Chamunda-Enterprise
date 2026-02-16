import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import { PlusIcon, TrashIcon } from '@heroicons/react/24/outline';

export default function CreateOrder() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [customers, setCustomers] = useState([]);
  const [filteredCustomers, setFilteredCustomers] = useState([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [products, setProducts] = useState([]);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [orderItems, setOrderItems] = useState([{ productId: '', quantityUnits: '', pricePerUnit: 0 }]);
  const [orderType, setOrderType] = useState('daily');
  const [outstandingDue, setOutstandingDue] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  // Handle customerId from URL params
  useEffect(() => {
    const customerIdParam = searchParams.get('customerId');
    if (customerIdParam && customers.length > 0) {
      const customer = customers.find((c) => c.id === parseInt(customerIdParam));
      if (customer) {
        setSelectedCustomer(customer);
        setOutstandingDue(parseFloat(customer.outstandingDue) || 0);
        setCustomerSearch(''); // Clear search when customer is pre-selected
      }
    }
  }, [searchParams, customers]);

  const fetchData = async () => {
    try {
      setFetching(true);
      const [customersRes, productsRes] = await Promise.all([
        api.get('/customers'),
        api.get('/products'),
      ]);

      if (customersRes.data.success) {
        setCustomers(customersRes.data.data);
        setFilteredCustomers(customersRes.data.data);
      }
      if (productsRes.data.success) {
        setProducts(productsRes.data.data);
      }
    } catch (error) {
      setError('Failed to load customers or products');
    } finally {
      setFetching(false);
    }
  };

  const handleCustomerSearch = (e) => {
    const searchTerm = e.target.value.toLowerCase();
    setCustomerSearch(searchTerm);
    
    if (searchTerm === '') {
      setFilteredCustomers(customers);
    } else {
      const filtered = customers.filter(
        (c) =>
          c.name.toLowerCase().includes(searchTerm) ||
          c.entityName.toLowerCase().includes(searchTerm) ||
          c.phoneNumber.includes(searchTerm)
      );
      setFilteredCustomers(filtered);
    }
  };

  const handleCustomerSelect = async (customerId) => {
    setCustomerSearch('');

    if (customerId) {
      const customer = customers.find((c) => c.id === parseInt(customerId));
      if (customer) {
        setSelectedCustomer(customer);
        setOutstandingDue(parseFloat(customer.outstandingDue) || 0);
        
        // Refetch prices for all existing order items
        const updatedItems = await Promise.all(
          orderItems.map(async (item) => {
            if (item.productId) {
              try {
                const response = await api.get('/orders/resolve-price', {
                  params: {
                    customerId: customer.id,
                    productId: parseInt(item.productId)
                  }
                });
                if (response.data.success) {
                  return {
                    ...item,
                    pricePerUnit: response.data.price
                  };
                }
              } catch (error) {
                console.error('Failed to resolve price:', error);
              }
            }
            return item;
          })
        );
        setOrderItems(updatedItems);
      }
    } else {
      setSelectedCustomer(null);
      setOutstandingDue(0);
    }
  };

  const handleProductChange = async (index, productId) => {
    const updatedItems = [...orderItems];
    
    if (!selectedCustomer) {
      setError('Please select a customer first');
      return;
    }
    
    if (productId) {
      // Fetch resolved price from backend
      try {
        const response = await api.get('/orders/resolve-price', {
          params: {
            customerId: selectedCustomer.id,
            productId: parseInt(productId)
          }
        });
        
        if (response.data.success) {
          updatedItems[index] = {
            ...updatedItems[index],
            productId: productId,
            pricePerUnit: response.data.price,
            quantityUnits: updatedItems[index].quantityUnits || '',
          };
        } else {
          setError(response.data.message || 'Failed to resolve price');
          updatedItems[index] = {
            ...updatedItems[index],
            productId: '',
            pricePerUnit: 0,
          };
        }
      } catch (error) {
        setError(error.response?.data?.message || 'Failed to resolve price');
        updatedItems[index] = {
          ...updatedItems[index],
          productId: '',
          pricePerUnit: 0,
        };
      }
    } else {
      updatedItems[index] = {
        ...updatedItems[index],
        productId: '',
        pricePerUnit: 0,
      };
    }
    
    setOrderItems(updatedItems);
  };

  const handleQuantityChange = (index, quantity) => {
    const updatedItems = [...orderItems];
    updatedItems[index].quantityUnits = quantity;
    setOrderItems(updatedItems);
  };

  const addProductRow = () => {
    setOrderItems([...orderItems, { productId: '', quantityUnits: '', pricePerUnit: 0 }]);
  };

  const removeProductRow = (index) => {
    if (orderItems.length > 1) {
      setOrderItems(orderItems.filter((_, i) => i !== index));
    }
  };

  const calculateItemTotal = (item) => {
    const qty = parseInt(item.quantityUnits) || 0;
    return qty * item.pricePerUnit;
  };

  const calculateGrandTotal = () => {
    return orderItems.reduce((sum, item) => sum + calculateItemTotal(item), 0);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    // Validation
    if (!selectedCustomer) {
      setError('Please select a customer');
      setLoading(false);
      return;
    }

    // Validate all order items
    const validItems = orderItems.filter(item => 
      item.productId && item.quantityUnits && parseInt(item.quantityUnits) > 0
    );

    if (validItems.length === 0) {
      setError('Please add at least one product with quantity');
      setLoading(false);
      return;
    }

    // Check for invalid items
    const invalidItems = orderItems.some(item => 
      item.productId && (!item.quantityUnits || parseInt(item.quantityUnits) <= 0)
    );

    if (invalidItems) {
      setError('All products must have a quantity greater than 0');
      setLoading(false);
      return;
    }

    try {
      // Create orders for each product (include resolved price for validation)
      const orderPromises = validItems.map(item =>
        orderType === 'special'
          ? api.post('/orders/special', {
              customerId: selectedCustomer.id,
              productId: parseInt(item.productId),
              quantityUnits: parseInt(item.quantityUnits),
              pricePerUnit: item.pricePerUnit, // Include resolved price for backend validation
            })
          : api.post('/orders', {
              customerId: selectedCustomer.id,
              productId: parseInt(item.productId),
              quantityUnits: parseInt(item.quantityUnits),
              orderType: orderType,
              pricePerUnit: item.pricePerUnit, // Include resolved price for backend validation
            })
      );

      const results = await Promise.all(orderPromises);
      
      // Check if all orders were created successfully
      const allSuccess = results.every(result => result.data.success);
      
      if (allSuccess) {
        navigate('/dashboard/orders');
      } else {
        setError('Some orders failed to create. Please try again.');
      }
    } catch (error) {
      setError(
        error.response?.data?.message ||
          error.response?.data?.errors?.[0]?.message ||
          'Failed to create orders'
      );
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary-600 border-r-transparent"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Create Order</h1>
        <p className="mt-1 text-sm text-gray-600">Create a new order with multiple products</p>
      </div>

      <div className="rounded-lg bg-white shadow p-6 max-w-4xl">
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">
              {error}
            </div>
          )}

          {/* Customer Selection */}
          <div>
            <label htmlFor="customerSearch" className="block text-sm font-medium text-gray-700">
              Customer <span className="text-red-500">*</span>
            </label>
            {!selectedCustomer ? (
              <div className="relative">
                <input
                  type="text"
                  id="customerSearch"
                  name="customerSearch"
                  value={customerSearch}
                  onChange={handleCustomerSearch}
                  placeholder="Search by entity name, customer name, or phone..."
                  className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
                />
                {customerSearch && filteredCustomers.length > 0 && (
                  <div className="absolute z-10 mt-1 w-full bg-white border border-gray-300 rounded-md shadow-lg max-h-60 overflow-y-auto">
                    {filteredCustomers.map((customer) => (
                      <button
                        key={customer.id}
                        type="button"
                        onClick={() => handleCustomerSelect(customer.id.toString())}
                        className="w-full text-left px-4 py-2 hover:bg-gray-100 focus:bg-gray-100 focus:outline-none"
                      >
                        <div className="font-medium text-gray-900">{customer.name}</div>
                        <div className="text-sm text-gray-500">
                          {customer.entityName} - {customer.phoneNumber ? `+91 ${customer.phoneNumber}` : ''}
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-1 rounded-md border border-gray-300 p-3 bg-gray-50">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">{selectedCustomer.name}</p>
                    <p className="text-sm text-gray-600">{selectedCustomer.entityName}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCustomer(null);
                      setCustomerSearch('');
                      setOutstandingDue(0);
                    }}
                    className="text-sm text-primary-600 hover:text-primary-700"
                  >
                    Change
                  </button>
                </div>
              </div>
            )}
            {selectedCustomer && (
              <div className="mt-2 rounded-md bg-blue-50 p-3">
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div>
                    <span className="font-medium text-gray-700">Outstanding Due:</span>{' '}
                    <span className="text-blue-700 font-semibold">
                      ₹{outstandingDue.toFixed(2)}
                    </span>
                  </div>
                  <div>
                    <span className="font-medium text-gray-700">Phone:</span>{' '}
                    <span className="text-gray-600">
                      {selectedCustomer.phoneNumber ? `+91 ${selectedCustomer.phoneNumber}` : ''}
                    </span>
                  </div>
                  {selectedCustomer.address && (
                    <div className="col-span-2">
                      <span className="font-medium text-gray-700">Address:</span>{' '}
                      <span className="text-gray-600">{selectedCustomer.address}</span>
                    </div>
                  )}
                  <div className="col-span-2">
                    <span className="font-medium text-gray-700">Delivery Days:</span>{' '}
                    <span className="text-gray-600">
                      {selectedCustomer.deliveryDays?.map(d => d.deliveryDay).join(', ') || 'N/A'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Order Type Selection */}
          <div>
            <label htmlFor="orderType" className="block text-sm font-medium text-gray-700">
              Order Type <span className="text-red-500">*</span>
            </label>
            <select
              id="orderType"
              name="orderType"
              required
              value={orderType}
              onChange={(e) => setOrderType(e.target.value)}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
            >
              <option value="daily">Daily Order</option>
              <option value="special">Special Order</option>
            </select>
            <p className="mt-1 text-xs text-gray-500">
              Select "Daily" for regular orders or "Special" for one-time orders
            </p>
          </div>

          {/* Products Section */}
          <div>
            <div className="flex items-center justify-between mb-4">
              <label className="block text-sm font-medium text-gray-700">
                Products <span className="text-red-500">*</span>
              </label>
              <button
                type="button"
                onClick={addProductRow}
                className="flex items-center space-x-1 text-sm text-primary-600 hover:text-primary-700 font-medium"
              >
                <PlusIcon className="h-4 w-4" />
                <span>Add Product</span>
              </button>
            </div>

            <div className="space-y-4">
              {orderItems.map((item, index) => (
                <div key={index} className="border border-gray-200 rounded-lg p-4 bg-gray-50">
                  <div className="flex items-start justify-between mb-3">
                    <span className="text-sm font-medium text-gray-700">Product {index + 1}</span>
                    {orderItems.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeProductRow(index)}
                        className="text-red-600 hover:text-red-700"
                      >
                        <TrashIcon className="h-5 w-5" />
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Product Selection */}
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Product
                      </label>
                      <select
                        value={item.productId}
                        onChange={(e) => handleProductChange(index, e.target.value)}
                        className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
                      >
                        <option value="">Select a product</option>
                        {products.map((product) => (
                          <option key={product.id} value={product.id}>
                            {product.name} (Qty Unit: {product.qtyUnit}, ₹{parseFloat(product.pricePerUnit).toFixed(2)}/unit)
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Quantity */}
                    <div>
                      <label className="block text-xs font-medium text-gray-700 mb-1">
                        Quantity Units
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={item.quantityUnits}
                        onChange={(e) => handleQuantityChange(index, e.target.value)}
                        className="block w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
                        placeholder="Enter quantity"
                      />
                    </div>
                  </div>

                  {/* Product Details and Total */}
                  {item.productId && item.quantityUnits && parseInt(item.quantityUnits) > 0 && (
                    <div className="mt-3 rounded-md bg-green-50 p-3">
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="font-medium text-gray-700">Price/Unit:</span>{' '}
                          <span className="text-green-700">₹{item.pricePerUnit.toFixed(2)}</span>
                        </div>
                        <div>
                          <span className="font-medium text-gray-700">Quantity:</span>{' '}
                          <span className="text-gray-600">{item.quantityUnits}</span>
                        </div>
                        <div className="col-span-2">
                          <span className="font-medium text-gray-700">Item Total:</span>{' '}
                          <span className="text-green-700 font-semibold">
                            ₹{calculateItemTotal(item).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Grand Total Display */}
          {calculateGrandTotal() > 0 && (
            <div className="rounded-md bg-primary-50 border-2 border-primary-200 p-4">
              <div className="flex items-center justify-between">
                <span className="text-lg font-medium text-gray-700">Grand Total:</span>
                <span className="text-3xl font-bold text-primary-700">
                  ₹{calculateGrandTotal().toFixed(2)}
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-2">
                Total for {orderItems.filter(item => item.productId && item.quantityUnits).length} product(s)
              </p>
            </div>
          )}

          {/* Submit Buttons */}
          <div className="flex items-center justify-end space-x-4 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={() => navigate('/dashboard/orders')}
              className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || calculateGrandTotal() === 0 || !selectedCustomer}
              className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Creating Orders...' : `Create ${orderType === 'special' ? 'Special ' : ''}Order${orderItems.filter(item => item.productId && item.quantityUnits).length > 1 ? 's' : ''}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}


