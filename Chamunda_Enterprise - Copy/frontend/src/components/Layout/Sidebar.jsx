import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  HomeIcon,
  ShoppingBagIcon,
  UsersIcon,
  ClipboardDocumentListIcon,
  TruckIcon,
  DocumentTextIcon,
  ChartBarIcon,
  BanknotesIcon,
  UserCircleIcon,
  TrashIcon,
  DocumentDuplicateIcon,
  BuildingOffice2Icon,
} from '@heroicons/react/24/outline';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: HomeIcon },
  { name: 'Products', href: '/dashboard/products', icon: ShoppingBagIcon },
  { name: 'Customers', href: '/dashboard/customers', icon: UsersIcon },
  { name: 'Orders', href: '/dashboard/orders', icon: ClipboardDocumentListIcon },
  { name: 'Vans', href: '/dashboard/vans', icon: TruckIcon },
  { name: 'Challans', href: '/dashboard/challans', icon: DocumentTextIcon },
  { name: 'Payments', href: '/dashboard/payments', icon: BanknotesIcon },
  { name: 'Sales Invoice', href: '/dashboard/sales-invoice/new', icon: DocumentTextIcon },
  { name: 'Bills', href: '/dashboard/bills', icon: DocumentDuplicateIcon },
  { name: 'Profile', href: '/dashboard/profile', icon: BuildingOffice2Icon },
  { name: 'Reports', href: '/dashboard/reports', icon: ChartBarIcon },
  { name: 'User Management', href: '/dashboard/users', icon: UserCircleIcon, ownerOnly: true },
  { name: 'Recycle Bin', href: '/dashboard/recycle-bin', icon: TrashIcon, ownerOnly: true },
];

export default function Sidebar({ onClose }) {
  const location = useLocation();
  const { isOwner, isEmployee, isAccountant, user } = useAuth();

  return (
    <div className="flex h-full w-64 flex-col bg-gray-900">
      <div className="flex h-16 items-center justify-between px-4 border-b border-gray-800">
        <h1 className="text-xl font-bold text-white">Chamunda Enterprise</h1>
        {onClose && (
          <button
            onClick={onClose}
            className="lg:hidden text-gray-400 hover:text-white"
          >
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
      <nav className="flex-1 space-y-1 px-2 py-4">
        {navigation.map((item) => {
          // Only show owner-only items to owners
          if (item.ownerOnly && !isOwner()) {
            return null;
          }

          // Block employees from Sales Invoice, Bills, and Profile
          if (isEmployee() && !isOwner()) {
            const blockedPages = ['Sales Invoice', 'Bills', 'Profile'];
            if (blockedPages.includes(item.name)) {
              return null;
            }
          }

          // Accountant can only access Sales Invoice and Bills
          if (isAccountant() && !isOwner()) {
            const allowedPages = ['Sales Invoice', 'Bills'];
            if (!allowedPages.includes(item.name)) {
              return null;
            }
          }

          const isActive = location.pathname === item.href;
          return (
            <Link
              key={item.name}
              to={item.href}
              onClick={onClose}
              className={`
                group flex items-center rounded-md px-3 py-2 text-sm font-medium transition-colors
                ${
                  isActive
                    ? 'bg-primary-600 text-white'
                    : 'text-gray-300 hover:bg-gray-800 hover:text-white'
                }
              `}
            >
              <item.icon
                className={`mr-3 h-5 w-5 flex-shrink-0 ${
                  isActive ? 'text-white' : 'text-gray-400 group-hover:text-gray-300'
                }`}
              />
              {item.name}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}




