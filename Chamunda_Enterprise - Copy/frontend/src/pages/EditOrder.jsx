import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';

export default function EditOrder() {
  const navigate = useNavigate();
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [products, setProducts] = useState([]);
  const [formData, setFormData] = useState({
    productId: '',
    quantityUnits: '',
    orderType: 'daily'
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    fetchOrder();
    fetchProducts();
  }, [id]);

  const fetchOrder = async () => {
    try {
      setFetching(true);
      const response = await api.get(`/orders/${id}`);
      if (response.data.success) {
        const orderData = response.data.data.order;
        setOrder(orderData);
        setFormData({
          productId: orderData.productId.toString(),
          quantityUnits: orderData.quantityUnits.toString(),
          orderType: orderData.orderType
        });
      }
    } catch (error) {
      setError(error.response?.data?.message || 'Failed to fetch order');
    } finally {
      setFetching(false);
    }
  };

  const fetchProducts = async () => {
    try {
      const response = await api.get('/products');
      if (response.data.success) {
        setProducts(response.data.data);
      }
    } catch (error) {
      console.error('Failed to fetch products:', error);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (!formData.productId || !formData.quantityUnits || parseInt(formData.quantityUnits) <= 0) {
      setError('Please select a product and enter a valid quantity');
      setLoading(false);
      return;
    }

    try {
      const response = await api.put(`/orders/${id}`, {
        productId: parseInt(formData.productId),
        quantityUnits: parseInt(formData.quantityUnits),
        orderType: formData.orderType
      });

      if (response.data.success) {
        navigate('/dashboard/orders');
      }
    } catch (error) {
      setError(
        error.response?.data?.message ||
          error.response?.data?.errors?.[0]?.message ||
          'Failed to update order'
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
          <p className="mt-4 text-gray-600">Loading order...</p>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="rounded-lg bg-white shadow p-6">
        <p className="text-gray-500">Order not found.</p>
      </div>
    );
  }

  const selectedProduct = products.find(p => p.id === parseInt(formData.productId));
  const pricePerUnit = selectedProduct ? parseFloat(selectedProduct.pricePerUnit) : 0;
  const totalAmount = pricePerUnit * (parseInt(formData.quantityUnits) || 0);

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Edit Order</h1>
        <p className="mt-1 text-sm text-gray-600">Edit order #{order.id}</p>
      </div>

      <div className="rounded-lg bg-white shadow p-6 max-w-2xl">
        {/* Order Info */}
        <div className="mb-6 p-4 bg-gray-50 rounded-md">
          <h3 className="text-sm font-medium text-gray-700 mb-2">Order Information</h3>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div>
              <span className="text-gray-600">Customer:</span>{' '}
              <span className="font-medium text-gray-900">{order.customer?.name || 'N/A'}</span>
            </div>
            <div>
              <span className="text-gray-600">Entity:</span>{' '}
              <span className="font-medium text-gray-900">{order.customer?.entityName || 'N/A'}</span>
            </div>
            <div>
              <span className="text-gray-600">Status:</span>{' '}
              <span className={`px-2 py-1 text-xs rounded-full ${
                order.status === 'COMPLETED' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
              }`}>
                {order.status}
              </span>
            </div>
            <div>
              <span className="text-gray-600">Created:</span>{' '}
              <span className="font-medium text-gray-900">
                {new Date(order.createdAt).toLocaleDateString('en-IN')}
              </span>
            </div>
          </div>
        </div>

        {order.status === 'COMPLETED' && (
          <div className="mb-4 rounded-md bg-yellow-50 p-4 text-sm text-yellow-800">
            This order has been completed and assigned to a challan. Editing may affect challan records.
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">
              {error}
            </div>
          )}

          {/* Product Selection */}
          <div>
            <label htmlFor="productId" className="block text-sm font-medium text-gray-700">
              Product <span className="text-red-500">*</span>
            </label>
            <select
              id="productId"
              name="productId"
              value={formData.productId}
              onChange={handleChange}
              required
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
            >
              <option value="">Select a product</option>
              {products.map((product) => (
                <option key={product.id} value={product.id}>
                  {product.name} (₹{parseFloat(product.pricePerUnit).toFixed(2)}/unit)
                </option>
              ))}
            </select>
          </div>

          {/* Quantity */}
          <div>
            <label htmlFor="quantityUnits" className="block text-sm font-medium text-gray-700">
              Quantity Units <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              id="quantityUnits"
              name="quantityUnits"
              min="1"
              value={formData.quantityUnits}
              onChange={handleChange}
              required
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
              placeholder="Enter quantity"
            />
          </div>

          {/* Order Type */}
          <div>
            <label htmlFor="orderType" className="block text-sm font-medium text-gray-700">
              Order Type <span className="text-red-500">*</span>
            </label>
            <select
              id="orderType"
              name="orderType"
              value={formData.orderType}
              onChange={handleChange}
              required
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
            >
              <option value="daily">Daily Order</option>
              <option value="special">Special Order</option>
            </select>
          </div>

          {/* Total Amount Preview */}
          {formData.productId && formData.quantityUnits && parseInt(formData.quantityUnits) > 0 && (
            <div className="rounded-md bg-primary-50 border-2 border-primary-200 p-4">
              <div className="flex items-center justify-between">
                <span className="text-lg font-medium text-gray-700">Total Amount:</span>
                <span className="text-2xl font-bold text-primary-700">
                  ₹{totalAmount.toFixed(2)}
                </span>
              </div>
              <div className="mt-2 text-sm text-gray-600">
                <span>Price/Unit: ₹{pricePerUnit.toFixed(2)}</span>
                <span className="mx-2">×</span>
                <span>Quantity: {formData.quantityUnits}</span>
              </div>
            </div>
          )}

          {/* Submit Buttons */}
          <div className="flex items-center justify-end space-x-4 pt-4 border-t border-gray-200">
            <button
              type="button"
              onClick={() => navigate('/dashboard/orders')}
              className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !formData.productId || !formData.quantityUnits}
              className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Updating...' : 'Update Order'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

