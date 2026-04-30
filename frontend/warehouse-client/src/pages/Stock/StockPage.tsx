import React, { useState, useMemo, useEffect } from 'react';
import { useStock, useWarehouses, useBatches } from '../../hooks/queries';
import { useDebounce } from '../../hooks/useDebounce';
import TableFooter from '../../components/TableFooter';
import TableSkeleton from '../../components/TableSkeleton';
import { mapUnit, formatDate } from '../../utils/formatters';

function BatchDetails({ productId, warehouseId }: { productId: number, warehouseId?: number, productName: string, sku: string }) {
  const { data, isLoading } = useBatches(productId, warehouseId);
  const batches = data?.items || [];
  
  if (isLoading) return (
    <div style={{ padding: '3rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1rem', background: 'var(--bg-muted)' }}>
       <div className="spinner-sm"></div>
       <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Завантаження партій</span>
    </div>
  );
  
  if (batches.length === 0) return (
    <div style={{ padding: '4rem 2rem', textAlign: 'center', color: 'var(--text-muted)', background: 'var(--bg-muted)', borderBottom: '1px solid var(--border)' }}>
       <div style={{ fontSize: '0.9375rem', fontWeight: 600 }}>Активних партій не знайдено</div>
       <p style={{ fontSize: '0.8125rem', marginTop: '0.25rem' }}>У даному розрізі запаси відсутні</p>
    </div>
  );
  
  return (
    <div style={{ padding: '2rem', backgroundColor: 'var(--bg-slate-50)', borderBottom: '1px solid var(--border)' }}>
      <div style={{ marginBottom: '1.25rem' }}>
         <h4 style={{ margin: 0, fontSize: '0.875rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em', color: '#64748b' }}>Перелік партій</h4>
      </div>
      <div className="table-container" style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
        <table className="table-premium">
          <thead>
            <tr>
              <th style={{ width: '35%', fontSize: '0.75rem' }}>Термін придатності</th>
              <th style={{ width: '30%', textAlign: 'center', fontSize: '0.75rem' }}>Ціна за одиницю</th>
              <th style={{ width: '35%', textAlign: 'right', fontSize: '0.75rem' }}>Залишки (Доступно / Резерв / Фізично)</th>
            </tr>
          </thead>
          <tbody>
            {batches.map((b: any) => {
              const isExpired = b.expiryDate && new Date(b.expiryDate) < new Date();
              return (
                <tr key={b.id} style={{ height: '52px' }}>
                  <td style={{ verticalAlign: 'middle' }}>
                    {b.expiryDate ? (
                       <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: isExpired ? '#ef4444' : '#1e293b', fontWeight: isExpired ? 800 : 600, fontSize: '0.875rem' }}>
                         {formatDate(b.expiryDate, 'dd.MM.yyyy')}
                         {isExpired && <span className="badge" style={{ background: '#fef2f2', color: '#ef4444', border: '1px solid #fee2e2', fontSize: '0.65rem', padding: '0.1rem 0.4rem', fontWeight: 800 }}>ПРОСТРОЧЕНО</span>}
                       </div>
                    ) : (
                       <span style={{ color: '#94a3b8', fontSize: '0.8125rem', fontWeight: 500 }}>Термін необмежений</span>
                    )}
                  </td>
                  <td style={{ textAlign: 'center', verticalAlign: 'middle' }}>
                    <span style={{ fontWeight: 800, color: '#10b981', fontSize: '0.9375rem' }}>
                      {b.purchasePrice?.toFixed(2)} ₴
                    </span>
                  </td>
                  <td style={{ textAlign: 'right', verticalAlign: 'middle' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '0.1rem' }}>
                       <div style={{ fontSize: '1rem', fontWeight: 900, color: '#1e293b' }}>
                          {(b.availableQuantity ?? 0).toLocaleString()} <span style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: 700 }}>{mapUnit(b.unit)}</span>
                       </div>
                       <div style={{ fontSize: '0.725rem', color: '#64748b', fontWeight: 700 }}>В РЕЗЕРВІ: {(b.reservedQuantity ?? 0).toLocaleString()}</div>
                       <div style={{ fontSize: '0.65rem', color: '#94a3b8', fontWeight: 600 }}>ФІЗИЧНО: {(b.quantity ?? 0).toLocaleString()}</div>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function StockPage() {
  const [warehouseId, setWarehouseId] = useState<number | undefined>(undefined);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10); // Standardized density: 10

  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  const { data, isFetching } = useStock(
    warehouseId,
    undefined,
    filterStatus === 'all' ? undefined : filterStatus,
    page,
    pageSize,
    debouncedSearch
  );

  const { data: rawWarehouses } = useWarehouses(1, 100);
  const warehouses = rawWarehouses?.items || [];

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, warehouseId, filterStatus]);

  const groupedData = useMemo(() => {
    const items = data?.items || [];
    const result: any[] = [];
    let currentProductId: number | null = null;

    items.forEach((item: any) => {
      if (item.productId !== currentProductId) {
        result.push({ isHeader: true, ...item });
        currentProductId = item.productId;
      }
      result.push({ isHeader: false, ...item });
    });
    return result;
  }, [data]);

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', color: '#1e293b' }}>
      <div className="page-header" style={{ marginBottom: '2.5rem' }}>
        <div>
          <h1 className="page-title" style={{ color: '#1e293b' }}>Залишки товарів</h1>
          <p style={{ color: '#64748b', fontSize: '1rem', marginTop: '0.5rem' }}>
            Моніторинг запасів по всіх складах
          </p>
        </div>
      </div>

      <div className="filter-bar" style={{ marginBottom: '2rem', border: '1px solid #e2e8f0' }}>
         <div style={{ flex: 1, minWidth: '250px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Пошук</label>
            <div style={{ position: 'relative' }}>
              <input
                className="filter-input"
                placeholder="Пошук за артикулом або назвою..."
                style={{ border: '1px solid #e2e8f0' }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
         </div>
         <div style={{ flexShrink: 0, width: '220px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Склад</label>
            <select
              className="filter-input"
              style={{ border: '1px solid #e2e8f0' }}
              value={warehouseId ?? ''}
              onChange={e => setWarehouseId(e.target.value ? Number(e.target.value) : undefined)}
            >
              <option value="">Усі склади</option>
              {warehouses.map((w: any) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
         </div>
         <div style={{ flexShrink: 0, width: '200px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Статус</label>
            <select className="filter-input" style={{ border: '1px solid #e2e8f0' }} value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
              <option value="all">Усі стани</option>
              <option value="OK">Оптимальний рівень</option>
              <option value="Low">Низький запас</option>
              <option value="Expired">Прострочено</option>
            </select>
         </div>
         <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.5rem', height: '100%', paddingBottom: '0.125rem' }}>
            {(search || warehouseId !== undefined || filterStatus !== 'all') && (
              <button
                className="filter-btn-clear"
                onClick={() => { setWarehouseId(undefined); setSearch(''); setFilterStatus('all'); }}
              >
                Скинути
              </button>
            )}
         </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden', border: '1px solid #e2e8f0' }}>
        {isFetching && (!data || groupedData.length === 0) ? (
          <TableSkeleton rows={10} />
        ) : groupedData.length > 0 ? (
          <>
            <div className="table-scroll">
              {isFetching && (
                <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2px', background: 'var(--accent)', opacity: 0.5, zIndex: 20 }}>
                  <div className="animate-pulse" style={{ height: '100%', background: 'var(--accent)' }}></div>
                </div>
              )}
              <table className="table-premium">
                <thead style={{ position: 'sticky', top: 0, zIndex: 10, background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
                  <tr>
                    <th style={{ width: '400px' }}>Назва товару</th>
                    <th>Склад</th>
                    <th style={{ textAlign: 'right' }}>Залишок</th>
                    <th style={{ textAlign: 'center' }}>Статус</th>
                    <th style={{ textAlign: 'right' }}>Деталі</th>
                  </tr>
                </thead>
                <tbody>
                  {groupedData.map((row: any, idx: number) => {
                    const rowKey = `${row.productId}-${row.warehouseId}`;
                    const isExpanded = expandedRow === rowKey;

                    if (row.isHeader) {
                      return (
                        <tr key={`header-${row.productId}-${idx}`}>
                          <td colSpan={5} style={{ padding: '0.875rem 1.5rem', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                               <div>
                                  <div style={{ fontWeight: 700, fontSize: '0.9375rem', color: '#1e293b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '350px' }}>{row.productName}</div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', fontSize: '0.75rem', color: '#64748b' }}>
                                       <span style={{ fontWeight: 600, color: '#3b82f6' }}>{row.sku}</span>
                                       {row.barcode && <span>GTIN: <strong style={{ color: '#1e293b' }}>{row.barcode}</strong></span>}
                                    </div>
                               </div>
                            </div>
                          </td>
                        </tr>
                      );
                    }

                    return (
                      <React.Fragment key={rowKey}>
                        <tr className={isExpanded ? 'active' : ''}>
                          <td style={{ paddingLeft: '5rem' }}>
                             <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', color: '#64748b', fontSize: '0.8125rem' }}>
                                 <span>Одиниця: {mapUnit(row.unit)}</span>
                             </div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, color: '#1e293b', fontSize: '0.8125rem' }}>
                               {row.warehouseName}
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                               <span style={{ fontSize: '1.125rem', fontWeight: 700, color: '#1e293b' }}>{(row.totalQty ?? 0).toLocaleString()}</span>
                                <span style={{ fontSize: '0.65rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}> {mapUnit(row.unit)}</span>
                            </div>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            {row.isExpired ? (
                              <span className="badge" style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}>Прострочено</span>
                            ) : row.isLowStock ? (
                              <span className="badge" style={{ background: '#fffbeb', color: '#d97706', border: '1px solid #fef3c7' }}>Низький запас</span>
                            ) : (
                              <span className="badge" style={{ background: '#f0fdf4', color: '#15803d', border: '1px solid #dcfce7' }}>Оптимально</span>
                            )}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <button 
                              className="btn btn-ghost"
                              onClick={() => setExpandedRow(isExpanded ? null : rowKey)}
                              style={{ 
                                height: '32px', 
                                fontSize: '0.8125rem', 
                                color: isExpanded ? '#3b82f6' : '#64748b',
                                backgroundColor: isExpanded ? '#eff6ff' : 'transparent',
                                border: isExpanded ? '1px solid #dbeafe' : '1px solid transparent'
                              }}
                            >
                               {isExpanded ? 'Закрити деталі' : 'Деталі партій'}
                            </button>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr className="expanded-row">
                            <td colSpan={5} style={{ padding: 0 }}>
                              <BatchDetails productId={row.productId} warehouseId={row.warehouseId} productName={row.productName} sku={row.sku} />
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <TableFooter 
              page={page} 
              pageSize={pageSize} 
              totalCount={data?.totalCount || 0} 
              onPageChange={setPage} 
              onPageSizeChange={setPageSize} 
            />
          </>
        ) : (
          <div className="empty-state-container" style={{ padding: '6rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <p>Записів не знайдено</p>
          </div>
        )}
      </div>
    </div>
  );
}
