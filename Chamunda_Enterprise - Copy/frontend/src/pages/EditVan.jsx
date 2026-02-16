import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../services/api';

export default function EditVan() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    driverName: '',
    vanNumber: '',
    capacityUnits: '',
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    fetchVan();
  }, [id]);

  const fetchVan = async () => {
    try {
      setFetching(true);
      const response = await api.get(`/vans/${id}`);
      if (response.data.success) {
        const van = response.data.data;
        setFormData({
          driverName: van.driverName,
          vanNumber: van.vanNumber,
          capacityUnits: van.capacityUnits.toString(),
        });
      }
    } catch (error) {
      setError(error.response?.data?.message || 'Failed to fetch van');
    } finally {
      setFetching(false);
    }
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    // Validation
    if (!formData.driverName.trim()) {
      setError('Driver name is required');
      setLoading(false);
      return;
    }

    if (!formData.vanNumber.trim()) {
      setError('Van number is required');
      setLoading(false);
      return;
    }

    if (!formData.capacityUnits || parseFloat(formData.capacityUnits) <= 0) {
      setError('Capacity units must be greater than 0');
      setLoading(false);
      return;
    }

    try {
      const response = await api.put(`/vans/${id}`, {
        driverName: formData.driverName.trim(),
        vanNumber: formData.vanNumber.trim(),
        capacityUnits: parseInt(formData.capacityUnits),
      });

      if (response.data.success) {
        navigate('/dashboard/vans');
      }
    } catch (error) {
      setError(error.response?.data?.message || 'Failed to update van');
    } finally {
      setLoading(false);
    }
  };

  if (fetching) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary-600 border-r-transparent"></div>
          <p className="mt-4 text-gray-600">Loading van...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Edit Van</h1>
        <p className="mt-1 text-sm text-gray-600">Update van information</p>
      </div>

      <div className="rounded-lg bg-white shadow p-6 max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-6">
          {error && (
            <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="vanNumber" className="block text-sm font-medium text-gray-700">
              Van Number <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="vanNumber"
              name="vanNumber"
              required
              value={formData.vanNumber}
              onChange={handleChange}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
              placeholder="Enter van number (e.g., VAN-001)"
            />
            <p className="mt-1 text-xs text-gray-500">Unique identifier for the van</p>
          </div>

          <div>
            <label htmlFor="driverName" className="block text-sm font-medium text-gray-700">
              Driver Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              id="driverName"
              name="driverName"
              required
              value={formData.driverName}
              onChange={handleChange}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
              placeholder="Enter driver name"
            />
          </div>

          <div>
            <label htmlFor="capacityUnits" className="block text-sm font-medium text-gray-700">
              Capacity Units <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              id="capacityUnits"
              name="capacityUnits"
              required
              min="1"
              value={formData.capacityUnits}
              onChange={handleChange}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
              placeholder="Enter capacity units"
            />
            <p className="mt-1 text-xs text-gray-500">Maximum capacity of the van in units</p>
          </div>

          <div className="flex items-center justify-end space-x-4 pt-4">
            <button
              type="button"
              onClick={() => navigate('/dashboard/vans')}
              className="px-4 py-2 border border-gray-300 rounded-md shadow-sm text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-primary-600 hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {loading ? 'Updating...' : 'Update Van'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}




