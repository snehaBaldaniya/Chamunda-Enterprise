import { useState, useEffect } from 'react';
import api from '../services/api';
import { ArrowPathIcon, TrashIcon, PencilIcon, PlusIcon, CheckCircleIcon, XCircleIcon, CalendarIcon } from '@heroicons/react/24/outline';

export default function RecycleBin() {
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [filters, setFilters] = useState({
    action: '',
    entityType: '',
    reverted: '',
    startDate: '',
    endDate: ''
  });
  const [revertingId, setRevertingId] = useState(null);
  const [expandedLog, setExpandedLog] = useState(null);

  useEffect(() => {
    fetchAuditLogs();
  }, [currentPage, filters]);

  const fetchAuditLogs = async () => {
    try {
      setLoading(true);
      const params = {
        page: currentPage,
        limit: 20
      };
      if (filters.action) params.action = filters.action;
      if (filters.entityType) params.entityType = filters.entityType;
      if (filters.reverted !== '') params.reverted = filters.reverted;
      if (filters.startDate) params.startDate = filters.startDate;
      if (filters.endDate) params.endDate = filters.endDate;

      const response = await api.get('/audit', { params });
      if (response.data.success) {
        setAuditLogs(response.data.data);
        setTotalPages(response.data.pagination.totalPages);
        setTotalCount(response.data.pagination.total);
      }
    } catch (error) {
      setError(error.response?.data?.message || 'Failed to fetch audit logs');
    } finally {
      setLoading(false);
    }
  };

  const handleRevert = async (logId) => {
    if (!window.confirm('Are you sure you want to revert this change? This action cannot be undone.')) {
      return;
    }

    try {
      setRevertingId(logId);
      const response = await api.post(`/audit/${logId}/revert`);
      if (response.data.success) {
        fetchAuditLogs();
        alert('Change reverted successfully');
      }
    } catch (error) {
      alert(error.response?.data?.message || 'Failed to revert change');
    } finally {
      setRevertingId(null);
    }
  };

  const getActionIcon = (action) => {
    switch (action) {
      case 'CREATE':
        return <PlusIcon className="h-5 w-5 text-green-600" />;
      case 'UPDATE':
        return <PencilIcon className="h-5 w-5 text-blue-600" />;
      case 'DELETE':
        return <TrashIcon className="h-5 w-5 text-red-600" />;
      default:
        return null;
    }
  };

  const getActionColor = (action) => {
    switch (action) {
      case 'CREATE':
        return 'bg-green-100 text-green-800';
      case 'UPDATE':
        return 'bg-blue-100 text-blue-800';
      case 'DELETE':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const parseData = (dataString) => {
    if (!dataString) return null;
    try {
      return JSON.parse(dataString);
    } catch {
      return null;
    }
  };

  if (loading && auditLogs.length === 0) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-primary-600 border-r-transparent"></div>
          <p className="mt-4 text-gray-600">Loading audit logs...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Recycle Bin</h1>
      </div>

      {error && (
        <div className="mb-4 rounded-md bg-red-50 p-4 text-sm text-red-800">
          {error}
        </div>
      )}

      {/* Filters */}
      <div className="mb-4 rounded-lg bg-white shadow p-4">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
          <div>
            <label htmlFor="startDateFilter" className="block text-sm font-medium text-gray-700 mb-2">
              <CalendarIcon className="inline h-4 w-4 mr-1" />
              From Date
            </label>
            <input
              type="date"
              id="startDateFilter"
              value={filters.startDate}
              onChange={(e) => {
                setFilters({ ...filters, startDate: e.target.value });
                setCurrentPage(1);
              }}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
            />
          </div>
          <div>
            <label htmlFor="endDateFilter" className="block text-sm font-medium text-gray-700 mb-2">
              <CalendarIcon className="inline h-4 w-4 mr-1" />
              To Date
            </label>
            <input
              type="date"
              id="endDateFilter"
              value={filters.endDate}
              min={filters.startDate || undefined}
              onChange={(e) => {
                setFilters({ ...filters, endDate: e.target.value });
                setCurrentPage(1);
              }}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
            />
          </div>
          <div>
            <label htmlFor="actionFilter" className="block text-sm font-medium text-gray-700 mb-2">
              Action
            </label>
            <select
              id="actionFilter"
              value={filters.action}
              onChange={(e) => {
                setFilters({ ...filters, action: e.target.value });
                setCurrentPage(1);
              }}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
            >
              <option value="">All Actions</option>
              <option value="CREATE">Create</option>
              <option value="UPDATE">Update</option>
              <option value="DELETE">Delete</option>
            </select>
          </div>
          <div>
            <label htmlFor="entityFilter" className="block text-sm font-medium text-gray-700 mb-2">
              Entity Type
            </label>
            <select
              id="entityFilter"
              value={filters.entityType}
              onChange={(e) => {
                setFilters({ ...filters, entityType: e.target.value });
                setCurrentPage(1);
              }}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
            >
              <option value="">All Entities</option>
              <option value="PRODUCT">Product</option>
              <option value="CUSTOMER">Customer</option>
              <option value="ORDER">Order</option>
              <option value="VAN">Van</option>
              <option value="CHALLAN">Challan</option>
              <option value="PAYMENT">Payment</option>
              <option value="ROUTE">Route</option>
              <option value="USER">User</option>
            </select>
          </div>
          <div>
            <label htmlFor="revertedFilter" className="block text-sm font-medium text-gray-700 mb-2">
              Status
            </label>
            <select
              id="revertedFilter"
              value={filters.reverted}
              onChange={(e) => {
                setFilters({ ...filters, reverted: e.target.value });
                setCurrentPage(1);
              }}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-primary-500 focus:outline-none focus:ring-primary-500"
            >
              <option value="">All</option>
              <option value="false">Not Reverted</option>
              <option value="true">Reverted</option>
            </select>
          </div>
          <div className="flex items-end">
            <button
              type="button"
              onClick={() => {
                setFilters({
                  action: '',
                  entityType: '',
                  reverted: '',
                  startDate: '',
                  endDate: ''
                });
                setCurrentPage(1);
              }}
              className="w-full px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 border border-gray-300 rounded-md hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500"
            >
              Clear filters
            </button>
          </div>
        </div>
      </div>

      {/* Audit Logs Table */}
      <div className="rounded-lg bg-white shadow overflow-hidden">
        {auditLogs.length === 0 ? (
          <div className="p-6 text-center text-gray-500">
            No audit logs found.
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Action
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Entity
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      User
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Description
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Date
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {auditLogs.map((log) => {
                    const oldData = parseData(log.oldData);
                    const newData = parseData(log.newData);
                    const isExpanded = expandedLog === log.id;

                    return (
                      <tr key={log.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center">
                            {getActionIcon(log.action)}
                            <span className={`ml-2 inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getActionColor(log.action)}`}>
                              {log.action}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {log.entityType} #{log.entityId}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          <div>
                            <div className="font-medium">{log.userName}</div>
                            <div className="text-xs text-gray-400">{log.userEmail}</div>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500">
                          {log.description || `${log.action} ${log.entityType} #${log.entityId}`}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {formatDate(log.createdAt)}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          {log.reverted ? (
                            <span className="inline-flex items-center text-green-600">
                              <CheckCircleIcon className="h-5 w-5 mr-1" />
                              Reverted
                            </span>
                          ) : (
                            <span className="inline-flex items-center text-gray-600">
                              <XCircleIcon className="h-5 w-5 mr-1" />
                              Active
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                          <div className="flex items-center justify-end space-x-2">
                            <button
                              onClick={() => setExpandedLog(isExpanded ? null : log.id)}
                              className="text-primary-600 hover:text-primary-900"
                              title="View Details"
                            >
                              {isExpanded ? 'Hide' : 'View'} Details
                            </button>
                            {!log.reverted && (log.action === 'UPDATE' || log.action === 'DELETE') && (
                              <button
                                onClick={() => handleRevert(log.id)}
                                disabled={revertingId === log.id}
                                className="text-green-600 hover:text-green-900 disabled:opacity-50 disabled:cursor-not-allowed"
                                title="Revert Change"
                              >
                                {revertingId === log.id ? (
                                  <div className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-solid border-green-600 border-r-transparent"></div>
                                ) : (
                                  <ArrowPathIcon className="h-5 w-5" />
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Expanded Details */}
            {expandedLog && (
              <div className="border-t border-gray-200 p-4 bg-gray-50">
                {auditLogs
                  .filter(log => log.id === expandedLog)
                  .map((log) => {
                    const oldData = parseData(log.oldData);
                    const newData = parseData(log.newData);

                    return (
                      <div key={log.id} className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          {oldData && (
                            <div>
                              <h4 className="text-sm font-semibold text-gray-700 mb-2">Old Data:</h4>
                              <pre className="bg-white p-3 rounded border border-gray-200 text-xs overflow-auto max-h-64">
                                {JSON.stringify(oldData, null, 2)}
                              </pre>
                            </div>
                          )}
                          {newData && (
                            <div>
                              <h4 className="text-sm font-semibold text-gray-700 mb-2">New Data:</h4>
                              <pre className="bg-white p-3 rounded border border-gray-200 text-xs overflow-auto max-h-64">
                                {JSON.stringify(newData, null, 2)}
                              </pre>
                            </div>
                          )}
                        </div>
                        {log.reverted && (
                          <div className="mt-4 p-3 bg-green-50 rounded border border-green-200">
                            <p className="text-sm text-green-800">
                              <strong>Reverted by:</strong> {log.revertedByName} on {formatDate(log.revertedAt)}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="bg-gray-50 px-4 py-3 flex items-center justify-between border-t border-gray-200">
                <div className="text-sm text-gray-700">
                  Showing {((currentPage - 1) * 20) + 1} to {Math.min(currentPage * 20, totalCount)} of {totalCount} results
                </div>
                <div className="flex space-x-2">
                  <button
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="px-3 py-1 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="px-3 py-1 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

