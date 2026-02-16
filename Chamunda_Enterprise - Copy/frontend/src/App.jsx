import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import RootRedirect from './components/RootRedirect';
import DashboardLayout from './components/Layout/DashboardLayout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Products from './pages/Products';
import AddProduct from './pages/AddProduct';
import EditProduct from './pages/EditProduct';
import Customers from './pages/Customers';
import AddCustomer from './pages/AddCustomer';
import EditCustomer from './pages/EditCustomer';
import Orders from './pages/Orders';
import CreateOrder from './pages/CreateOrder';
import EditOrder from './pages/EditOrder';
import Vans from './pages/Vans';
import AddVan from './pages/AddVan';
import EditVan from './pages/EditVan';
import Challans from './pages/Challans';
import PaymentEntry from './pages/PaymentEntry';
import Reports from './pages/Reports';
import UserManagement from './pages/UserManagement';
import RecycleBin from './pages/RecycleBin';
import CompanyProfile from './pages/CompanyProfile';
import SalesInvoice from './pages/SalesInvoice';
import Bills from './pages/Bills';
import BillView from './pages/BillView';

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute allowedRoles={['OWNER']}>
                <DashboardLayout>
                  <Dashboard />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/products"
            element={
              <ProtectedRoute allowedRoles={['OWNER']}>
                <DashboardLayout>
                  <Products />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/products/add"
            element={
              <ProtectedRoute allowedRoles={['OWNER']}>
                <DashboardLayout>
                  <AddProduct />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/products/edit/:id"
            element={
              <ProtectedRoute allowedRoles={['OWNER']}>
                <DashboardLayout>
                  <EditProduct />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/customers"
            element={
              <ProtectedRoute>
                <DashboardLayout>
                  <Customers />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/customers/add"
            element={
              <ProtectedRoute allowedRoles={['OWNER']}>
                <DashboardLayout>
                  <AddCustomer />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/customers/edit/:id"
            element={
              <ProtectedRoute allowedRoles={['OWNER']}>
                <DashboardLayout>
                  <EditCustomer />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/orders"
            element={
              <ProtectedRoute>
                <DashboardLayout>
                  <Orders />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/orders/create"
            element={
              <ProtectedRoute>
                <DashboardLayout>
                  <CreateOrder />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/orders/edit/:id"
            element={
              <ProtectedRoute>
                <DashboardLayout>
                  <EditOrder />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/vans"
            element={
              <ProtectedRoute allowedRoles={['OWNER']}>
                <DashboardLayout>
                  <Vans />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/vans/add"
            element={
              <ProtectedRoute allowedRoles={['OWNER']}>
                <DashboardLayout>
                  <AddVan />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/vans/edit/:id"
            element={
              <ProtectedRoute allowedRoles={['OWNER']}>
                <DashboardLayout>
                  <EditVan />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/challans"
            element={
              <ProtectedRoute>
                <DashboardLayout>
                  <Challans />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/payments"
            element={
              <ProtectedRoute>
                <DashboardLayout>
                  <PaymentEntry />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/reports"
            element={
              <ProtectedRoute allowedRoles={['OWNER']}>
                <DashboardLayout>
                  <Reports />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/users"
            element={
              <ProtectedRoute allowedRoles={['OWNER']}>
                <DashboardLayout>
                  <UserManagement />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/recycle-bin"
            element={
              <ProtectedRoute allowedRoles={['OWNER']}>
                <DashboardLayout>
                  <RecycleBin />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/profile"
            element={
              <ProtectedRoute allowedRoles={['OWNER', 'ACCOUNTANT']}>
                <DashboardLayout>
                  <CompanyProfile />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/sales-invoice/new"
            element={
              <ProtectedRoute allowedRoles={['OWNER', 'ACCOUNTANT']}>
                <DashboardLayout>
                  <SalesInvoice />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/sales-invoice/:id"
            element={
              <ProtectedRoute allowedRoles={['OWNER', 'ACCOUNTANT']}>
                <DashboardLayout>
                  <SalesInvoice />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/bills"
            element={
              <ProtectedRoute allowedRoles={['OWNER', 'ACCOUNTANT']}>
                <DashboardLayout>
                  <Bills />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/bills/:id"
            element={
              <ProtectedRoute allowedRoles={['OWNER', 'ACCOUNTANT']}>
                <DashboardLayout>
                  <BillView />
                </DashboardLayout>
              </ProtectedRoute>
            }
          />
          <Route path="/" element={<RootRedirect />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;

