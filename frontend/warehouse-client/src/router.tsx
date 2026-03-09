import { createBrowserRouter } from 'react-router-dom';
import Layout from './components/Layout/Layout';
import RequireAuth from './components/Layout/RequireAuth';
import LoginPage from './pages/Auth/LoginPage';
import RegisterPage from './pages/Auth/RegisterPage';
import DashboardPage from './pages/Dashboard/DashboardPage';
import DocumentsPage from './pages/Documents/DocumentsPage';
import DocumentEditPage from './pages/Documents/DocumentEditPage';
import DocumentDetailPage from './pages/Documents/DocumentDetailPage';
import InventoryPage from './pages/Inventory/InventoryPage';
import InventoryDetailPage from './pages/Inventory/InventoryDetailPage';
import ReportsPage from './pages/Reports/ReportsPage';
import AdminPage from './pages/Admin/AdminPage';
import StockPage from './pages/Stock/StockPage';
import WarehousesPage from './pages/Warehouses/WarehousesPage';
import ProductsPage from './pages/Products/ProductsPage';
import LogsPage from './pages/Logs/LogsPage';
import CategoriesPage from './pages/Categories/CategoriesPage';
import CounterpartiesPage from './pages/Counterparties/CounterpartiesPage';
import WarehouseDetailPage from './pages/Warehouses/WarehouseDetailPage';

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  {
    path: '/',
    element: <RequireAuth><Layout /></RequireAuth>,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'warehouses', element: <WarehousesPage /> },
      { path: 'warehouses/:id', element: <WarehouseDetailPage /> },
      { path: 'categories', element: <CategoriesPage /> },
      { path: 'counterparties', element: <CounterpartiesPage /> },
      { path: 'products', element: <ProductsPage /> },
      { path: 'documents', element: <DocumentsPage /> },
      { path: 'documents/new', element: <DocumentEditPage /> },
      { path: 'documents/:id', element: <DocumentDetailPage /> },
      { path: 'inventories', element: <InventoryPage /> },
      { path: 'inventories/:id', element: <InventoryDetailPage /> },
      { path: 'stock', element: <StockPage /> },
      { path: 'reports', element: <ReportsPage /> },
      { path: 'admin', element: <AdminPage /> },
      { path: 'admin/logs', element: <LogsPage /> }
    ],
  },
]);
