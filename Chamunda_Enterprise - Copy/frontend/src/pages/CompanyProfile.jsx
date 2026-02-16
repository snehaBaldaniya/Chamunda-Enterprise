import { useState, useEffect } from 'react';
import api from '../services/api';
import { useAuth } from '../contexts/AuthContext';

export default function CompanyProfile() {
  const { isOwner } = useAuth();
  const [profile, setProfile] = useState({
    companyName: '',
    address: '',
    city: '',
    state: '',
    pincode: '',
    gstin: '',
    termsAndConditions: '',
    fssaiLicenseNumber: '',
    customerCareMobile: '',
    customerCareEmail: '',
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      const res = await api.get('/company-profile');
      if (res.data.success && res.data.data) {
        const d = res.data.data;
        setProfile({
          companyName: d.companyName || '',
          address: d.address || '',
          city: d.city || '',
          state: d.state || '',
          pincode: d.pincode || '',
          gstin: d.gstin || '',
          termsAndConditions: d.termsAndConditions || '',
          fssaiLicenseNumber: d.fssaiLicenseNumber || '',
          customerCareMobile: d.customerCareMobile || '',
          customerCareEmail: d.customerCareEmail || '',
        });
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setProfile((prev) => ({ ...prev, [name]: value }));
    setError('');
    setMessage('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isOwner()) {
      setError('Only owner can update company profile');
      return;
    }
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const res = await api.put('/company-profile', profile);
      if (res.data.success) {
        setMessage('Profile saved successfully');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save profile');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary-600 border-r-transparent" />
          <p className="mt-4 text-gray-600">Loading profile...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Company Profile</h1>
        <p className="mt-1 text-sm text-gray-600">Chamunda Enterprise – details used on invoices and bills</p>
      </div>

      <div className="rounded-lg bg-white shadow p-6 max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-md bg-red-50 p-4 text-sm text-red-800">{error}</div>
          )}
          {message && (
            <div className="rounded-md bg-green-50 p-4 text-sm text-green-800">{message}</div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700">Name of the Company <span className="text-red-500">*</span></label>
            <input
              type="text"
              name="companyName"
              value={profile.companyName}
              onChange={handleChange}
              required
              disabled={!isOwner()}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm disabled:bg-gray-50 disabled:text-gray-600"
              placeholder="Chamunda Enterprise"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Address <span className="text-red-500">*</span></label>
            <textarea
              name="address"
              value={profile.address}
              onChange={handleChange}
              required
              disabled={!isOwner()}
              rows={2}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm disabled:bg-gray-50 disabled:text-gray-600"
              placeholder="Full address"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">City <span className="text-red-500">*</span></label>
              <input
                type="text"
                name="city"
                value={profile.city}
                onChange={handleChange}
                required
                disabled={!isOwner()}
                className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm disabled:bg-gray-50 disabled:text-gray-600"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">State <span className="text-red-500">*</span></label>
              <input
                type="text"
                name="state"
                value={profile.state}
                onChange={handleChange}
                required
                disabled={!isOwner()}
                className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm disabled:bg-gray-50 disabled:text-gray-600"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Pincode <span className="text-red-500">*</span></label>
              <input
                type="text"
                name="pincode"
                value={profile.pincode}
                onChange={handleChange}
                required
                disabled={!isOwner()}
                className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm disabled:bg-gray-50 disabled:text-gray-600"
                placeholder="e.g. 380001"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">GSTIN</label>
            <input
              type="text"
              name="gstin"
              value={profile.gstin}
              onChange={handleChange}
              disabled={!isOwner()}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm disabled:bg-gray-50 disabled:text-gray-600"
              placeholder="e.g. 24AAAAA0000A1Z5"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">Terms and Conditions</label>
            <textarea
              name="termsAndConditions"
              value={profile.termsAndConditions}
              onChange={handleChange}
              disabled={!isOwner()}
              rows={5}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm disabled:bg-gray-50 disabled:text-gray-600"
              placeholder="One line per bullet point"
            />
            <p className="mt-1 text-xs text-gray-500">Multiple lines; each line can be shown as a bullet on the invoice.</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700">FSSAI License Number</label>
            <input
              type="text"
              name="fssaiLicenseNumber"
              value={profile.fssaiLicenseNumber}
              onChange={handleChange}
              disabled={!isOwner()}
              className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm disabled:bg-gray-50 disabled:text-gray-600"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700">Customer Care Mobile</label>
              <input
                type="text"
                name="customerCareMobile"
                value={profile.customerCareMobile}
                onChange={handleChange}
                disabled={!isOwner()}
                className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm disabled:bg-gray-50 disabled:text-gray-600"
                placeholder="e.g. 9876543210"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700">Customer Care Email</label>
              <input
                type="email"
                name="customerCareEmail"
                value={profile.customerCareEmail}
                onChange={handleChange}
                disabled={!isOwner()}
                className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 shadow-sm disabled:bg-gray-50 disabled:text-gray-600"
                placeholder="care@example.com"
              />
            </div>
          </div>

          {isOwner() && (
            <div className="pt-4">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 bg-primary-600 text-white rounded-md shadow-sm hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? 'Saving...' : 'Save Profile'}
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
