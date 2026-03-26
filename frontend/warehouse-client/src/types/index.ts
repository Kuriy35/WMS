// Auth
export interface LoginRequest { username: string; password: string; }
export interface CurrentUserResponse { id: number; username: string; fullName: string; email: string; role: string; isSystem: boolean; phone: string | null; warehouseIds: number[] | null; }

// Pagination helper
export interface PagedResult<T> { 
  items: T[]; 
  totalCount: number; 
  pageCount: number; // calculated if needed, but backend gives totalCount
  page: number; 
  pageSize: number; 
}

// Warehouses
export interface WarehouseSummary { id: number; name: string; city: string; address: string; totalCapacity: number; managerName: string | null; cellsCount: number; totalLoad: number; occupancyRate: number; }
export interface StorageCellSummary { id: number; name: string; maxCapacity: number; warehouseId: number; }
export interface CreateWarehouseRequest { name: string; address: string; city: string; managerId: number | null; }

// Products
export interface ProductSummary { id: number; name: string; sku: string; unit: string; minStockLevel: number; category: string; categoryId: number; unitVolume: number; isDeleted: boolean; isLowStock: boolean; isExpired: boolean; }
export interface ProductDetailResponse { id: number; name: string; sku: string; barcode: string | null; unit: string; unitVolume: number; minStockLevel: number; category: { id: number; name: string }; description: string | null; }
export interface CreateProductRequest { name: string; sku: string; barcode: string | null; unit: string; unitVolume: number; minStockLevel: number; categoryId: number; description: string | null; }
export interface BatchDto { id: number; productId: number; productName: string; purchasePrice: number; manufactureDate: string | null; expiryDate: string | null; createdAt: string; }
export interface CreateBatchRequest { productId: number; purchasePrice: number; manufactureDate: string | null; expiryDate: string | null; }

// Categories
export interface CategoryResponse { id: number; name: string; description: string | null; productCount: number; }
export interface CreateCategoryRequest { name: string; description: string | null; }

// Counterparties
export interface CounterpartyResponse { id: number; name: string; type: string; contactPerson: string | null; phone: string | null; email: string | null; address: string | null; }
export interface CreateCounterpartyRequest { name: string; type: string; contactPerson: string | null; phone: string | null; email: string | null; address: string | null; }

// Documents
export interface DocumentSummary { id: number; type: string; status: string; dateCreated: string; closedAt: string | null; warehouseSrcId: number | null; warehouseSrc: string | null; warehouseDstId: number | null; warehouseDst: string | null; counterparty: string | null; createdBy: string; }
export interface DocumentDetailDto { id: number; batchId: number; productName: string; sku: string; cellSrcId: number | null; cellSrc: string | null; cellDstId: number | null; cellDst: string | null; quantity: number; pricePerUnit: number; }
export interface DocumentDetailResponse { id: number; type: string; status: string; dateCreated: string; closedAt: string | null; warehouseSrcId: number | null; warehouseSrc: string | null; warehouseDstId: number | null; warehouseDst: string | null; counterpartyId: number | null; counterparty: string | null; userId: number; createdBy: string; notes: string | null; details: DocumentDetailDto[]; }
export interface CreateDocumentRequest { type: string; warehouseSrcId: number | null; warehouseDstId: number | null; counterpartyId: number | null; notes: string | null; details: CreateDetailRequest[]; inboundDetails?: InboundDetailRequest[]; }
export interface CreateDetailRequest { batchId: number; cellSrcId: number | null; cellDstId: number | null; quantity: number; pricePerUnit: number; }
export interface InboundDetailRequest { productId: number; purchasePrice: number; manufactureDate: string | null; expiryDate: string | null; cellDstId: number; quantity: number; }

// Inventory
export interface InventorySummary { id: number; warehouseName: string; warehouseId: number; dateStarted: string; dateCompleted: string | null; status: string; createdBy: string; }
export interface InventoryDetailResponse { id: number; warehouseId: number; warehouseName: string; dateStarted: string; dateCompleted: string | null; status: string; createdBy: string; notes: string | null; totalLinesCount: number; checkedLinesCount: number; discrepancyCount: number; }
export interface InventoryLineDto { id: number; batchId: number; productName: string; sku: string; cellId: number; cellName: string; expectedQty: number; actualQty: number | null; discrepancy: number | null; }
export interface StartInventoryRequest { warehouseId: number; notes: string | null; cellIds: number[] | null; categoryIds: number[] | null; productIds: number[] | null; }

// Stock
export interface ProductStockDto { productId: number; productName: string; sku: string; unit: string; minStockLevel: number; warehouseId: number; warehouseName: string; totalQty: number; isLowStock: boolean; }
export interface CellLoadDto { cellId: number; warehouseId: number; cellName: string; maxCapacity: number; currentLoad: number; freeCapacity: number; }

// Reports
export interface ExpiringBatchDto { batchId: number; productName: string; sku: string; unit: string; expiryDate: string; daysLeft: number; totalQty: number; }
export interface ExpiredBatchDto { batchId: number; productName: string; sku: string; unit: string; warehouseName: string; cellName: string; expiryDate: string; quantity: number; }

// Dashboard
export interface DashboardSummary { 
  warehouseCount: number; 
  productCount: number; 
  totalDocsCount: number; 
  lowStockCount: number; 
  expiringCount: number; 
  expiredCount: number; 
  warehouseLoads: { warehouseName: string; utilization: number }[]; 
  recentDocs: { id: number; type: string; status: string; dateCreated: string; closedAt: string | null; createdBy: string }[]; 
  lowStockItems: any[];
  expiringBatches: PagedResult<ExpiringBatchDto>;
  expiredBatches: PagedResult<ExpiringBatchDto>; // backend maps to same DTO for simplicity in summary
}

// Users
export interface UserSummary { id: number; username: string; fullName: string; email: string; role: string; isActive: boolean; createdAt: string; }
export interface CreateUserRequest { username: string; password: string; fullName: string; email: string; roleId: number; }
export interface UpdateUserRequest { fullName: string; email: string; roleId: number; }
export interface UpdateProfileRequest { fullName: string; email: string; }

// Logs
export interface LogItemDto { id: number; userId: number | null; userFullName: string | null; actionType: string; tableName: string; recordId: string; actionTime: string; ipAddress: string | null; details: string | null; }

