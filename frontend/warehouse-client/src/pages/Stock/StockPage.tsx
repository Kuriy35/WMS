import React, { useState, useMemo, useEffect } from 'react';
import { 
  Filter, Search, ChevronDown, ChevronUp, 
  Warehouse as WarehouseIcon, Package, AlertTriangle, 
  Info, BarChart3, Clock, AlertCircle, Zap, ShieldCheck,
  Activity, ArrowRight, Layers, LayoutGrid,
  MapPin, Box, ChevronRight, Signal, ShieldAlert,
  Hash, FileText, X
} from 'lucide-react';
import { useStock, useWarehouses, useBatches } from '../../hooks/queries';
import { useDebounce } from '../../hooks/useDebounce';
import TableSkeleton from '../../components/TableSkeleton';
import TableFooter from '../../components/TableFooter';

function BatchDetails({ productId, warehouseId }: { productId: number, warehouseId?: number, productName: string, sku: string }) {
  const { data, isLoading } = useBatches(productId, warehouseId);
  const batches = data?.items || [];
  
  if (isLoading) return (
    <div style={{ padding: '3rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1rem', background: 'var(--bg-muted)' }}>
       <div className="spinner-sm"></div>
       <span style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>Завантаження партій...</span>
    </div>
  );
  
  if (batches.length === 0) return (
    <div style={{ padding: '4rem 2rem', textAlign: 'center', color: 'var(--text-muted)', background: 'var(--bg-muted)', borderBottom: '1px solid var(--border)' }}>
       <Package size={32} style={{ marginBottom: '1rem', opacity: 0.2 }} />
       <div style={{ fontSize: '0.9375rem', fontWeight: 600 }}>Активних партій не знайдено</div>
       <p style={{ fontSize: '0.8125rem', marginTop: '0.25rem' }}>У даному розрізі запаси відсутні.</p>
    </div>
  );
  
  return (
    <div style={{ padding: '2rem', backgroundColor: 'var(--bg-slate-50)', borderBottom: '1px solid var(--border)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
         <Clock size={18} className="text-muted" />
         <h4 style={{ margin: 0, fontSize: '0.9375rem', fontWeight: 700 }}>Деталі інвентаризації за партіями</h4>
      </div>
      <div className="table-container" style={{ background: '#fff' }}>
        <table className="table-premium">
          <thead>
            <tr>
              <th>Дата виготовлення</th>
              <th>Термін придатності</th>
              <th>Ціна за одиницю</th>
              <th style={{ textAlign: 'right' }}>Поточна кількість</th>
            </tr>
          </thead>
          <tbody>
            {batches.map((b: any) => {
              const isExpired = b.expiryDate && new Date(b.expiryDate) < new Date();
              return (
                <tr key={b.id}>
                  <td>{b.manufactureDate || '—'}</td>
                  <td>
                    {b.expiryDate ? (
                       <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: isExpired ? 'var(--danger)' : 'inherit', fontWeight: isExpired ? 600 : 400 }}>
                         {b.expiryDate}
                         {isExpired && <span className="badge badge-cancelled" style={{ fontSize: '0.7rem', padding: '0.1rem 0.4rem' }}>Прострочено</span>}
                       </div>
                    ) : (
                       <span style={{ color: 'var(--text-muted)', fontSize: '0.8125rem' }}>Термін необмежений</span>
                    )}
                  </td>
                  <td style={{ fontWeight: 600, color: 'var(--success)' }}>
                     {b.purchasePrice?.toFixed(2)} ₴
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <span style={{ fontWeight: 700, fontSize: '1.125rem' }}>{(b.quantity ?? 0).toLocaleString()}</span>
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
          <h1 className="page-title" style={{ color: '#1e293b' }}>Книга життєвого циклу запасів</h1>
          <p style={{ color: '#64748b', fontSize: '1rem', marginTop: '0.5rem' }}>
            Логістичне відстеження в реальному часі та аудит партій на всіх вузлах.
          </p>
        </div>
      </div>

      <div className="filter-bar" style={{ marginBottom: '2rem', border: '1px solid #e2e8f0' }}>
         <div style={{ flex: 1, minWidth: '250px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Пошук у книзі</label>
            <div style={{ position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                className="filter-input"
                placeholder="Артикул або ключове слово..."
                style={{ paddingLeft: '32px', border: '1px solid #e2e8f0' }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
         </div>
         <div style={{ flexShrink: 0, width: '220px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Ідентифікатор вузла</label>
            <select
              className="filter-input"
              style={{ border: '1px solid #e2e8f0' }}
              value={warehouseId ?? ''}
              onChange={e => setWarehouseId(e.target.value ? Number(e.target.value) : undefined)}
            >
              <option value="">Глобальна мережа</option>
              {warehouses.map((w: any) => (
                <option key={w.id} value={w.id}>{w.name}</option>
              ))}
            </select>
         </div>
         <div style={{ flexShrink: 0, width: '200px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Цілісність запасів</label>
            <select className="filter-input" style={{ border: '1px solid #e2e8f0' }} value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
              <option value="all">Повний спектр</option>
              <option value="OK">Оптимальний стан</option>
              <option value="Low">Критичний поріг</option>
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
                <thead>
                  <tr>
                    <th style={{ width: '400px' }}>Категорія активу</th>
                    <th>Складський вузол</th>
                    <th style={{ textAlign: 'right' }}>Поточний запас</th>
                    <th style={{ textAlign: 'center' }}>Стан</th>
                    <th style={{ textAlign: 'right' }}>Дії</th>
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
                               <div style={{ width: '36px', height: '36px', background: '#fff', borderRadius: '6px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', border: '1px solid #e2e8f0', boxShadow: '0 1px 2px 0 rgba(0, 0, 0, 0.05)' }}>
                                 <Package size={18} />
                               </div>
                               <div>
                                  <div style={{ fontWeight: 700, fontSize: '0.9375rem', color: '#1e293b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '350px' }}>{row.productName}</div>
                                   <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem', color: '#64748b' }}>
                                      <span style={{ fontWeight: 600, color: '#3b82f6' }}>{row.sku}</span>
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
                                <Box size={14} style={{ color: '#94a3b8' }} />
                                <span>Одиниця: {row.unit}</span>
                             </div>
                          </td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600, color: '#1e293b', fontSize: '0.8125rem' }}>
                               <MapPin size={14} style={{ color: '#94a3b8' }} />
                               {row.warehouseName}
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                               <span style={{ fontSize: '1.125rem', fontWeight: 700, color: '#1e293b' }}>{(row.totalQty ?? 0).toLocaleString()}</span>
                               <span style={{ fontSize: '0.65rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 600 }}>{row.unit}</span>
                            </div>
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            {row.isExpired ? (
                              <span className="badge" style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}>Прострочено</span>
                            ) : row.isLowStock ? (
                              <span className="badge" style={{ background: '#fffbeb', color: '#d97706', border: '1px solid #fef3c7' }}>Низький запас</span>
                            ) : (
                              <span className="badge" style={{ background: '#f0fdf4', color: '#15803d', border: '1px solid #dcfce7' }}>В наявності</span>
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
                               {isExpanded ? 'Аналізувати партії' : 'Переглянути партії'}
                               {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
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
            <Package size={48} style={{ color: '#94a3b8', opacity: 0.2, marginBottom: '1.5rem' }} />
            <div className="empty-state-message" style={{ color: '#94a3b8' }}>Записів про запаси не знайдено за вибраними логістичними параметрами.</div>
          </div>
        )}
      </div>
    </div>
  );
}
