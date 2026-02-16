# Chamunda Enterprise - Frontend

React + Tailwind CSS frontend for Chamunda Enterprise management system.

## Features

- ✅ Modern React 18 with Vite
- ✅ Tailwind CSS for styling
- ✅ Authentication (Login/Register)
- ✅ Protected routes with role-based access control
- ✅ Dashboard with sidebar navigation
- ✅ Responsive design

## Getting Started

### Install Dependencies

```bash
npm install
```

### Development

```bash
npm run dev
```

The app will be available at `http://localhost:3000`

### Build for Production

```bash
npm run build
```

### Preview Production Build

```bash
npm run preview
```

## Environment Variables

Create a `.env` file in the frontend directory:

```env
VITE_API_URL=http://localhost:5000
```

## Project Structure

```
frontend/
├── src/
│   ├── components/
│   │   ├── Layout/
│   │   │   ├── Sidebar.jsx
│   │   │   ├── Header.jsx
│   │   │   └── DashboardLayout.jsx
│   │   └── ProtectedRoute.jsx
│   ├── contexts/
│   │   └── AuthContext.jsx
│   ├── pages/
│   │   ├── Login.jsx
│   │   ├── Register.jsx
│   │   ├── Dashboard.jsx
│   │   ├── Products.jsx
│   │   ├── Customers.jsx
│   │   ├── Orders.jsx
│   │   ├── Vans.jsx
│   │   ├── Challans.jsx
│   │   └── Reports.jsx
│   ├── services/
│   │   └── api.js
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css
├── package.json
├── vite.config.js
└── tailwind.config.js
```

## Authentication

The app uses JWT tokens stored in localStorage. The authentication context provides:
- `login(email, password)` - Login user
- `register(name, email, password, role)` - Register new user
- `logout()` - Logout user
- `user` - Current user object
- `isAuthenticated` - Boolean indicating if user is logged in
- `isOwner()` - Check if user is OWNER
- `isEmployee()` - Check if user is EMPLOYEE

## Protected Routes

Routes are protected using the `ProtectedRoute` component. You can specify allowed roles:

```jsx
<ProtectedRoute allowedRoles={['OWNER']}>
  <AdminPage />
</ProtectedRoute>
```

## API Integration

The API service is configured in `src/services/api.js` and automatically:
- Adds JWT token to requests
- Handles token expiration
- Redirects to login on 401 errors




