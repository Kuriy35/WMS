import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import api from '../api/client';
import type { 
  LoginRequest, CreateProductRequest, CreateDocumentRequest, StartInventoryRequest,
  PagedResult, ProductSummary, WarehouseSummary, CategoryResponse, CounterpartyResponse,
  DocumentSummary, InventorySummary, UserSummary, LogItemDto
} from '../types';

// ── Auth ──────────────────────────────────────────────────────────────────────
export const useLogin = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: LoginRequest) => api.post('/auth/login', data),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['me'] }); }
  });
};

export const useRegister = () => {
  return useMutation({
    mutationFn: (data: any) => api.post('/auth/register', data),
  });
};

export const useMe = () =>
  useQuery({
    queryKey: ['me'],
    queryFn: () => api.get('/auth/me').then(r => r.data),
    retry: false,
    staleTime: Infinity,   // don't re-fetch in background once we have the user
    enabled: false,        // only called manually (via refetch()) — not on mount
  });

export const useLogout = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post('/auth/logout'),
    onSuccess: () => { qc.clear(); }
  });
};

// ── Dashboard ─────────────────────────────────────────────────────────────────
export const useDashboard = (warehouseId?: number) =>
  useQuery({ queryKey: ['dashboard', warehouseId], queryFn: () => api.get('/dashboard/summary', { params: { warehouseId } }).then(r => r.data) });

// ── Warehouses ────────────────────────────────────────────────────────────────
export const useWarehouses = (page = 1, pageSize = 20, city?: string, managerId?: number, occupancy?: string, search?: string) =>
  useQuery<PagedResult<WarehouseSummary>>({ 
    queryKey: ['warehouses', page, pageSize, city, managerId, occupancy, search], 
    queryFn: () => api.get('/warehouses', { params: { page, pageSize, city, managerId, occupancy, search } }).then(r => r.data),
    placeholderData: keepPreviousData
  });

export const useWarehouse = (id: number) =>
  useQuery({ queryKey: ['warehouses', id], queryFn: () => api.get(`/warehouses/${id}`).then(r => r.data), enabled: !!id });

export const useCreateWarehouse = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post('/warehouses', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['warehouses'] });
      qc.invalidateQueries({ queryKey: ['warehouseCities'] });
    }
  });
};

export const useUpdateWarehouse = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => api.put(`/warehouses/${id}`, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['warehouses'] });
      qc.invalidateQueries({ queryKey: ['warehouseCities'] });
    }
  });
};

export const useDeleteWarehouse = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/warehouses/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['warehouses'] })
  });
};

export const useAddCell = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ warehouseId, data }: { warehouseId: number; data: any }) => api.post(`/warehouses/${warehouseId}/cells`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['warehouses'] })
  });
};

export const useUpdateCell = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ cellId, data }: { cellId: number; data: any }) => api.put(`/warehouses/cells/${cellId}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['warehouses'] })
  });
};

export const useDeleteCell = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (cellId: number) => api.delete(`/warehouses/cells/${cellId}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['warehouses'] })
  });
};

export const useCellLoads = (warehouseId: number) =>
  useQuery({ queryKey: ['cellLoads', warehouseId], queryFn: () => api.get(`/warehouses/${warehouseId}/cell-loads`).then(r => r.data) });

export const useWarehouseCities = () =>
  useQuery({ queryKey: ['warehouseCities'], queryFn: () => api.get('/warehouses/cities').then(r => r.data) });

export const useStorekeepers = () =>
  useQuery({ queryKey: ['storekeepers'], queryFn: () => api.get('/warehouses/storekeepers').then(r => r.data) });

// ── Categories ────────────────────────────────────────────────────────────────
export const useCategories = (page = 1, pageSize = 25, search?: string) =>
  useQuery<PagedResult<CategoryResponse>>({ 
    queryKey: ['categories', page, pageSize, search], 
    queryFn: () => api.get('/categories', { params: { page, pageSize, search } }).then(r => r.data),
    placeholderData: keepPreviousData
  });

export const useCreateCategory = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post('/categories', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['categories'] })
  });
};

export const useDeleteCategory = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/categories/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['categories'] })
  });
};

export const useUpdateCategory = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => api.put(`/categories/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['categories'] })
  });
};

// ── Products ──────────────────────────────────────────────────────────────────
export const useProducts = (page = 1, pageSize = 20, categoryId?: number, search?: string, status?: string) =>
  useQuery<PagedResult<ProductSummary>>({ 
    queryKey: ['products', page, pageSize, categoryId, search, status], 
    queryFn: () => api.get('/products', { params: { page, pageSize, categoryId, search, status } }).then(r => r.data),
    placeholderData: keepPreviousData
  });

export const useProduct = (id: number) =>
  useQuery({ queryKey: ['products', id], queryFn: () => api.get(`/products/${id}`).then(r => r.data), enabled: !!id });

export const useCreateProduct = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateProductRequest) => api.post('/products', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] })
  });
};

export const useUpdateProduct = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: CreateProductRequest }) => api.put(`/products/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] })
  });
};

export const useProductFullDetail = (id: number) =>
  useQuery({ queryKey: ['products', 'details', id], queryFn: () => api.get(`/products/${id}/details`).then(r => r.data), enabled: !!id });

export const useWarehouseInventory = (id: number) =>
  useQuery({ queryKey: ['warehouses', 'inventory', id], queryFn: () => api.get(`/warehouses/${id}/inventory`).then(r => r.data), enabled: !!id });

export const useDeleteProduct = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/products/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['products'] })
  });
};

// ── Stock & Batches ─────────────────────────────────────────────────────────────
export const useBatches = (productId?: number, warehouseId?: number) =>
  useQuery({ 
    queryKey: ['batches', productId, warehouseId], 
    queryFn: () => api.get('/batches', { params: { productId, warehouseId } }).then(r => r.data),
    enabled: productId !== undefined || warehouseId !== undefined
  });

export const useStock = (warehouseId?: number, productId?: number, status?: string, page = 1, pageSize = 25, search?: string) =>
  useQuery<PagedResult<any>>({ 
    queryKey: ['stock', warehouseId, productId, status, page, pageSize, search], 
    queryFn: () => api.get('/stock', { params: { warehouseId, productId, status, page, pageSize, search } }).then(r => r.data),
    placeholderData: keepPreviousData
  });

export const useLowStock = (warehouseId?: number, page = 1, pageSize = 10) =>
  useQuery<PagedResult<any>>({ 
    queryKey: ['stock', 'low', warehouseId, page, pageSize], 
    queryFn: () => api.get('/stock/low', { params: { warehouseId, page, pageSize } }).then(r => r.data),
    placeholderData: keepPreviousData
  });

// ── Counterparties ────────────────────────────────────────────────────────────
export const useCounterparties = (page = 1, pageSize = 25, type?: string, search?: string) =>
  useQuery<PagedResult<CounterpartyResponse>>({ 
    queryKey: ['counterparties', page, pageSize, type, search], 
    queryFn: () => api.get('/counterparties', { params: { page, pageSize, type, search } }).then(r => r.data),
    placeholderData: keepPreviousData
  });

export const useCreateCounterparty = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post('/counterparties', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['counterparties'] })
  });
};

export const useDeleteCounterparty = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/counterparties/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['counterparties'] })
  });
};

export const useUpdateCounterparty = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number, data: any }) => api.put(`/counterparties/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['counterparties'] })
  });
};

// ── Documents ─────────────────────────────────────────────────────────────────
export const useDocuments = (page = 1, pageSize = 25, search?: string, type?: string, status?: string, warehouseId?: number) =>
  useQuery<PagedResult<DocumentSummary>>({ 
    queryKey: ['documents', page, pageSize, search, type, status, warehouseId], 
    queryFn: () => api.get('/documents', { params: { page, pageSize, search, type, status, warehouseId } }).then(r => r.data),
    placeholderData: keepPreviousData
  });

export const useDocument = (id: number) =>
  useQuery({ queryKey: ['documents', id], queryFn: () => api.get(`/documents/${id}`).then(r => r.data), enabled: !!id });

export const useCreateDocument = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateDocumentRequest) => api.post('/documents', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['documents'] })
  });
};

export const useCompleteDocument = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.patch(`/documents/${id}/complete`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['documents'] });
      qc.invalidateQueries({ queryKey: ['stock'] }); // trigger mutates stock!
    }
  });
};

export const useCancelDocument = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.patch(`/documents/${id}/cancel`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['documents'] });
      qc.invalidateQueries({ queryKey: ['stock'] }); // reversal mutates stock!
    }
  });
};

export const useDeleteDocument = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/documents/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['documents'] })
  });
};

// ── Inventory ─────────────────────────────────────────────────────────────────
export const useInventories = (page = 1, pageSize = 25, search?: string, warehouseId?: number, status?: string) =>
  useQuery<PagedResult<InventorySummary>>({ 
    queryKey: ['inventories', page, pageSize, search, warehouseId, status], 
    queryFn: () => api.get('/inventories', { params: { page, pageSize, search, warehouseId, status } }).then(r => r.data),
    placeholderData: keepPreviousData
  });

export const useInventory = (id: number) =>
  useQuery({ queryKey: ['inventories', id], queryFn: () => api.get(`/inventories/${id}`).then(r => r.data), enabled: !!id });

export const useInventoryLines = (inventoryId: number, page = 1, pageSize = 50) =>
  useQuery<PagedResult<any>>({ 
    queryKey: ['inventory', inventoryId, 'lines', page, pageSize], 
    queryFn: () => api.get(`/inventories/${inventoryId}/lines`, { params: { page, pageSize } }).then(r => r.data), 
    enabled: !!inventoryId,
    placeholderData: keepPreviousData
  });

export const useStartInventory = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: StartInventoryRequest) => api.post('/inventories', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['inventories'] })
  });
};

export const useCompleteInventory = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.patch(`/inventories/${id}/complete`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inventories'] });
      qc.invalidateQueries({ queryKey: ['stock'] }); // stock adjusted!
    }
  });
};

export const useCancelInventory = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.patch(`/inventories/${id}/cancel`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['inventories'] });
    }
  });
};

export const useUpdateInventoryLine = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ inventoryId, lineId, actualQty }: { inventoryId: number; lineId: number; actualQty: number }) =>
      api.put(`/inventories/${inventoryId}/lines/${lineId}`, { actualQty }),
    onSuccess: (_data, vars) => qc.invalidateQueries({ queryKey: ['inventory', vars.inventoryId, 'lines'] })
  });
};

// ── Users (admin) ─────────────────────────────────────────────────────────────
export const useUsers = (page = 1, pageSize = 25, role?: string, search?: string) =>
  useQuery<PagedResult<UserSummary>>({ 
    queryKey: ['users', page, pageSize, role, search], 
    queryFn: () => api.get('/users', { params: { page, pageSize, role, search } }).then(r => r.data),
    placeholderData: keepPreviousData
  });

export const useCreateUser = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.post('/users', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] })
  });
};

export const useDeleteUser = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete(`/users/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] })
  });
};

export const useUpdateUser = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: number; data: any }) => api.put(`/users/${id}`, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] })
  });
};

export const useUpdateProfile = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => api.put('/users/profile', data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['me'] })
  });
};

export const useChangePassword = () => {
  return useMutation({
    mutationFn: (data: any) => api.post('/users/change-password', data),
  });
};

export const useRoles = () =>
  useQuery({ queryKey: ['roles'], queryFn: () => api.get('/roles').then(r => r.data) });

// ── Reports ───────────────────────────────────────────────────────────────────
export const useStockSummary = (warehouseId?: number, search?: string, categoryId?: number, page = 1, pageSize = 20) =>
  useQuery<PagedResult<any>>({ 
    queryKey: ['reports', 'stock-summary', warehouseId, search, categoryId, page, pageSize], 
    queryFn: () => api.get('/reports/stock-summary', { params: { warehouseId, search, categoryId, page, pageSize } }).then(r => r.data),
    placeholderData: keepPreviousData
  });

export const useExpiringBatches = (daysAhead = 30, warehouseId?: number, search?: string, categoryId?: number, page = 1, pageSize = 20) =>
  useQuery<PagedResult<any>>({ 
    queryKey: ['reports', 'expiring', daysAhead, warehouseId, search, categoryId, page, pageSize], 
    queryFn: () => api.get('/reports/expiring-batches', { params: { daysAhead, warehouseId, search, categoryId, page, pageSize } }).then(r => r.data),
    placeholderData: keepPreviousData
  });

export const useCellUtilization = (warehouseId?: number) =>
  useQuery({ queryKey: ['reports', 'cell-utilization', warehouseId], queryFn: () => api.get('/reports/cell-utilization', { params: { warehouseId } }).then(r => r.data) });

export const useDocumentHistory = (warehouseId?: number, dateFrom?: string, dateTo?: string, page = 1, pageSize = 20) =>
  useQuery<PagedResult<any>>({ 
    queryKey: ['reports', 'document-history', warehouseId, dateFrom, dateTo, page, pageSize], 
    queryFn: () => api.get('/reports/document-history', { params: { warehouseId, dateFrom, dateTo, page, pageSize } }).then(r => r.data),
    placeholderData: keepPreviousData
  });

export const useInventoryDiscrepancy = (inventoryId: number) =>
  useQuery({ queryKey: ['reports', 'inventory-discrepancy', inventoryId], queryFn: () => api.get('/reports/inventory-discrepancy', { params: { inventoryId } }).then(r => r.data), enabled: !!inventoryId });

export const useExpiredBatchesReport = (warehouseId?: number, search?: string, categoryId?: number, page = 1, pageSize = 20) =>
  useQuery<PagedResult<any>>({ 
    queryKey: ['reports', 'expired-batches', warehouseId, search, categoryId, page, pageSize], 
    queryFn: () => api.get('/reports/expired-batches', { params: { warehouseId, search, categoryId, page, pageSize } }).then(r => r.data),
    placeholderData: keepPreviousData
  });

// ── Logs (admin) ──────────────────────────────────────────────────────────────
export const useLogs = (page = 1, pageSize = 50, search?: string, tableName?: string, actionType?: string, dateFrom?: string, dateTo?: string) =>
  useQuery<PagedResult<LogItemDto>>({ 
    queryKey: ['logs', page, pageSize, search, tableName, actionType, dateFrom, dateTo], 
    queryFn: () => api.get('/logs', { params: { page, pageSize, searchQuery: search, tableName, actionType, dateFrom, dateTo } }).then(r => r.data),
    placeholderData: keepPreviousData
  });
