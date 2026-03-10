import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { useInventories, useStartInventory, useWarehouses, useStock } from '../../hooks/queries';
import { useDebounce } from '../../hooks/useDebounce';
import toast from 'react-hot-toast';
import { extractError } from '../../utils/formatters';
import { 
  Plus, Search, ClipboardCheck, 
  ArrowRight, Calendar, User, Warehouse as WarehouseIcon,
  CheckCircle2, XCircle, Clock, Zap, Activity,
  Info, MapPin, ChevronRight, History,
  Filter as ListFilter, X, Filter, Package
} from 'lucide-react';
import TableFooter from '../../components/TableFooter';
import TableSkeleton from '../../components/TableSkeleton';

export default function InventoryPage() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10); // Standardized density: 10
  
  const [warehouseId, setWarehouseId] = useState('');
  const [status, setStatus] = useState('');

  const { data, isFetching } = useInventories(
    page, 
    pageSize, 
    debouncedSearch, 
    warehouseId ? Number(warehouseId) : undefined, 
    status || undefined
  );

  const { data: listWarehouses } = useWarehouses(1, 100);
  const warehouses = listWarehouses?.items || [];
  const startInventory = useStartInventory();
  const navigate = useNavigate();

  const inventoryItems = data?.items || [];
  const totalCount = data?.totalCount || 0;

  const [newWarehouseId, setNewWarehouseId] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [selectionMode, setSelectionMode] = useState<'full' | 'selective'>('full');
  const [selectedProductIds, setSelectedProductIds] = useState<number[]>([]);
  const [productSearch, setProductSearch] = useState('');
  const [productPage, setProductPage] = useState(1);

  // Fetch products in selected warehouse for selective mode
  const { data: stockData, isFetching: isStockFetching } = useStock(
    newWarehouseId ? Number(newWarehouseId) : undefined,
    undefined,
    undefined,
    productPage,
    10, // Smaller page size for selection list
    productSearch
  );
  const availableProducts = stockData?.items || [];
  const totalStockCount = stockData?.totalCount || 0;

  useEffect(() => {
    setProductPage(1);
  }, [productSearch, newWarehouseId]);

  useEffect(() => {
     setPage(1);
  }, [debouncedSearch, warehouseId, status]);

  const handleStart = async () => {
    if (!newWarehouseId) {
       toast.error('Виберіть склад.');
       return;
    }
    if (selectionMode === 'selective' && selectedProductIds.length === 0) {
       toast.error('Виберіть хоча б один товар для перевірки.');
       return;
    }
    try {
      const result: any = await startInventory.mutateAsync({
        warehouseId: Number(newWarehouseId),
        notes: newNotes,
        cellIds: [],
        categoryIds: [],
        productIds: selectionMode === 'selective' ? selectedProductIds : null
      });
      toast.success('Перевірку розпочато.');
      navigate(`/inventories/${result.id || result.data?.id}`);
    } catch (err: any) {
      toast.error(extractError(err, 'Не вдалося почати перевірку.'));
    }
  };

  const toggleProductSelection = (id: number) => {
    setSelectedProductIds(prev => 
      prev.includes(id) ? prev.filter(pid => pid !== id) : [...prev, id]
    );
  };

  const getStatusClass = (s: string) => {
    switch (s.toLowerCase()) {
      case 'completed': return 'badge-completed';
      case 'cancelled': return 'badge-cancelled';
      case 'in_progress': return 'badge-warning';
      default: return 'badge-default';
    }
  };

  const statusStyles: Record<string, any> = {
    completed: { bg: '#f0fdf4', color: '#15803d', border: '1px solid #dcfce7' },
    cancelled: { bg: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' },
    in_progress: { bg: '#fffbeb', color: '#d97706', border: '1px solid #fef3c7' }
  };

  const getStatusIcon = (s: string) => {
    switch (s.toLowerCase()) {
      case 'completed': return <CheckCircle2 size={14} />;
      case 'cancelled': return <XCircle size={14} />;
      case 'in_progress': return <Clock size={14} />;
      default: return <Info size={14} />;
    }
  };

  const getStatusLabel = (s: string) => s.split('_').join(' ').toUpperCase();

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', color: '#1e293b' }}>
      <div className="page-header" style={{ marginBottom: '2.5rem' }}>
        <div>
          <h1 className="page-title" style={{ color: '#1e293b' }}>Інвентаризація</h1>
          <p style={{ color: '#64748b', fontSize: '1rem', marginTop: '0.5rem' }}>Проведення планових перевірок залишків на складах.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
        </div>
      </div>

      <div className="filter-bar" style={{ marginBottom: '2.5rem', border: '1px solid #e2e8f0' }}>
         <div style={{ flex: 1, minWidth: '250px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Пошук</label>
            <div style={{ position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input 
                className="filter-input" 
                placeholder="Номер перевірки або склад..." 
                style={{ paddingLeft: '32px', border: '1px solid #e2e8f0' }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
         </div>
         <div style={{ flexShrink: 0, width: '220px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Склад</label>
            <select className="filter-input" style={{ border: '1px solid #e2e8f0' }} value={warehouseId} onChange={e => setWarehouseId(e.target.value)}>
              <option value="">Усі склади</option>
              {warehouses.map((w: any) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
         </div>
         <div style={{ flexShrink: 0, width: '200px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Статус</label>
            <select className="filter-input" style={{ border: '1px solid #e2e8f0' }} value={status} onChange={e => setStatus(e.target.value)}>
              <option value="">Повний життєвий цикл</option>
              <option value="in_progress">Активна звірка</option>
              <option value="completed">Завершено</option>
              <option value="cancelled">Скасовано</option>
            </select>
         </div>
         <div style={{ display: 'flex', alignItems: 'flex-end', gap: '0.5rem', height: '100%', paddingBottom: '0.125rem' }}>
            {(search || warehouseId !== '' || status !== '') && (
              <button 
                className="filter-btn-clear" 
                onClick={() => { setWarehouseId(''); setStatus(''); setSearch(''); }}
              >
                Скинути
              </button>
            )}
         </div>
      </div>

      <div className="card" style={{ marginBottom: '3rem', padding: '2.5rem', border: '1px solid #e2e8f0' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem', marginBottom: '2rem' }}>
           <div style={{ width: '56px', height: '56px', borderRadius: '14px', background: '#f8fafc', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #e2e8f0' }}>
              <Plus size={28} />
           </div>
           <div>
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0, color: '#1e293b' }}>Почати перевірку</h3>
              <p style={{ fontSize: '0.875rem', color: '#64748b', margin: '0.25rem 0 0 0' }}>Розпочати нову перевірку залишків для вибраного складу.</p>
           </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(250px, 1fr) 2fr', gap: '2rem' }}>
            <div>
              <label className="form-label" style={{ color: '#64748b' }}>Склад</label>
              <select className="filter-input" style={{ width: '100%', border: '1px solid #e2e8f0' }} value={newWarehouseId} onChange={e => { setNewWarehouseId(e.target.value); setSelectedProductIds([]); }}>
                <option value="">Виберіть склад</option>
                {warehouses.map((w: any) => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
            </div>
            <div>
              <label className="form-label" style={{ color: '#64748b' }}>Технічні примітки</label>
              <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} placeholder="Примітки до перевірки..." value={newNotes} onChange={e => setNewNotes(e.target.value)} />
            </div>
          </div>

          {newWarehouseId && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', padding: '1.5rem', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0' }}>
              <div>
                <label className="form-label" style={{ fontWeight: 700, marginBottom: '1rem', display: 'block' }}>Режим перевірки</label>
                <div style={{ display: 'flex', gap: '1.5rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', padding: '0.75rem 1.25rem', background: selectionMode === 'full' ? '#fff' : 'transparent', borderRadius: '8px', border: '1px solid', borderColor: selectionMode === 'full' ? '#2563eb' : '#e2e8f0', boxShadow: selectionMode === 'full' ? '0 4px 6px -1px rgba(37, 99, 235, 0.1)' : 'none' }}>
                    <input type="radio" checked={selectionMode === 'full'} onChange={() => setSelectionMode('full')} style={{ cursor: 'pointer' }} />
                    <span style={{ fontWeight: 600, color: selectionMode === 'full' ? '#2563eb' : '#475569' }}>Повна інвентаризація</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer', padding: '0.75rem 1.25rem', background: selectionMode === 'selective' ? '#fff' : 'transparent', borderRadius: '8px', border: '1px solid', borderColor: selectionMode === 'selective' ? '#2563eb' : '#e2e8f0', boxShadow: selectionMode === 'selective' ? '0 4px 6px -1px rgba(37, 99, 235, 0.1)' : 'none' }}>
                    <input type="radio" checked={selectionMode === 'selective'} onChange={() => setSelectionMode('selective')} style={{ cursor: 'pointer' }} />
                    <span style={{ fontWeight: 600, color: selectionMode === 'selective' ? '#2563eb' : '#475569' }}>Вибіркова перевірка</span>
                  </label>
                </div>
              </div>

              {selectionMode === 'selective' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div style={{ position: 'relative' }}>
                    <Search size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                    <input 
                      className="input" 
                      placeholder="Пошук товарів на складі..." 
                      style={{ paddingLeft: '40px', background: '#fff' }}
                      value={productSearch}
                      onChange={e => setProductSearch(e.target.value)}
                    />
                  </div>
                  
                  <div style={{ 
                    border: '1px solid #e2e8f0', 
                    borderRadius: '8px', 
                    background: '#fff',
                    minHeight: '400px', // Fixed min-height to prevent jumping
                    display: 'flex',
                    flexDirection: 'column'
                  }}>
                    <div style={{ flex: 1, maxHeight: '400px', overflowY: 'auto' }}>
                      {isStockFetching && availableProducts.length === 0 ? (
                        <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>Завантаження товарів...</div>
                      ) : availableProducts.length > 0 ? (
                        <table className="table-premium" style={{ marginBottom: 0 }}>
                          <thead style={{ position: 'sticky', top: 0, zIndex: 5, background: '#f8fafc' }}>
                            <tr>
                              <th style={{ width: '40px' }}>
                                <input 
                                  type="checkbox" 
                                  checked={selectedProductIds.length > 0 && availableProducts.every(p => selectedProductIds.includes(p.productId))}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      const newIds = [...selectedProductIds];
                                      availableProducts.forEach(p => {
                                        if (!newIds.includes(p.productId)) newIds.push(p.productId);
                                      });
                                      setSelectedProductIds(newIds);
                                    } else {
                                      const currentBatchIds = availableProducts.map(p => p.productId);
                                      setSelectedProductIds(selectedProductIds.filter(id => !currentBatchIds.includes(id)));
                                    }
                                  }}
                                />
                              </th>
                              <th>Товар</th>
                              <th>Артикул</th>
                              <th style={{ textAlign: 'right' }}>Залишок</th>
                            </tr>
                          </thead>
                          <tbody>
                            {availableProducts.map((p: any) => (
                              <tr key={p.productId} onClick={() => toggleProductSelection(p.productId)} style={{ cursor: 'pointer' }}>
                                <td onClick={e => e.stopPropagation()}>
                                  <input 
                                    type="checkbox" 
                                    checked={selectedProductIds.includes(p.productId)} 
                                    onChange={() => toggleProductSelection(p.productId)}
                                  />
                                </td>
                                <td style={{ fontWeight: 600 }}>{p.productName}</td>
                                <td><code style={{ fontSize: '0.75rem' }}>{p.sku}</code></td>
                                <td style={{ textAlign: 'right' }}>{p.totalQty} {p.unit}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      ) : (
                        <div style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>
                          Товарів не знайдено.
                        </div>
                      )}
                    </div>
                    {totalStockCount > 10 && (
                      <div style={{ borderTop: '1px solid #e2e8f0' }}>
                        <TableFooter 
                          page={productPage} 
                          pageSize={10} 
                          totalCount={totalStockCount} 
                          onPageChange={setProductPage} 
                          compact // Custom compact prop if supported, or just hide labels manually
                        />
                      </div>
                    )}
                  </div>
                  {selectedProductIds.length > 0 && (
                    <div style={{ fontSize: '0.875rem', color: '#2563eb', fontWeight: 600 }}>
                      Вибрано товарів: {selectedProductIds.length}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '1rem', borderTop: '1px solid #f1f5f9' }}>
            <button className="btn btn-primary" onClick={handleStart} disabled={startInventory.isPending || !newWarehouseId} style={{ height: '48px', padding: '0 3rem', fontSize: '1rem', fontWeight: 700 }}>
               {startInventory.isPending ? 'Запуск...' : 'Почати перевірку'}
            </button>
          </div>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden', border: '1px solid #e2e8f0' }}>
        {isFetching && (!data || inventoryItems.length === 0) ? (
          <TableSkeleton rows={10} />
        ) : inventoryItems.length > 0 ? (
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
                    <th>Склад</th>
                    <th>Дата початку</th>
                    <th>Ініціатор</th>
                    <th>Статус</th>
                    <th style={{ textAlign: 'right' }}>Дії</th>
                  </tr>
                </thead>
                <tbody>
                  {inventoryItems.map((i: any) => {
                    const statusStyle = statusStyles[i.status.toLowerCase()] || { bg: '#f1f5f9', color: '#475569', border: '1px solid #e2e8f0' };
                    return (
                      <tr key={i.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/inventories/${i.id}`)}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                            <WarehouseIcon size={18} style={{ color: '#64748b' }} />
                            <span style={{ fontWeight: 700, color: '#1e293b' }}>{i.warehouseName}</span>
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: '0.8125rem' }}>
                            {i.dateStarted && !isNaN(new Date(i.dateStarted).getTime()) ? (
                              <>
                                <div style={{ fontWeight: 700, color: '#1e293b' }}>
                                  {(() => {
                                    const d = new Date(i.dateStarted);
                                    const months = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
                                    return `${d.getDate().toString().padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
                                  })()}
                                </div>
                                <div style={{ color: '#64748b' }}>{format(new Date(i.dateStarted), 'HH:mm')}</div>
                              </>
                            ) : (
                              <span style={{ color: '#94a3b8' }}>—</span>
                            )}
                          </div>
                        </td>
                        <td style={{ color: '#1e293b', fontWeight: 500 }}>{i.createdBy}</td>
                        <td>
                          <span className="badge" style={{ 
                            ...statusStyle,
                            gap: '0.5rem',
                            fontSize: '0.65rem',
                            fontWeight: 700
                          }}>
                            {getStatusIcon(i.status)}
                            {i.status === 'completed' ? 'Завершено' : i.status === 'in_progress' ? 'В процесі' : i.status === 'cancelled' ? 'Скасовано' : i.status.toUpperCase()}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                           <button className="btn btn-ghost" style={{ padding: '0.5rem', color: '#94a3b8' }}>
                              <ChevronRight size={20} />
                           </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <TableFooter page={page} pageSize={pageSize} totalCount={totalCount} onPageChange={setPage} onPageSizeChange={setPageSize} />
          </>
        ) : (
          <div className="empty-state-container" style={{ padding: '6rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <Package size={48} style={{ color: '#94a3b8', opacity: 0.2, marginBottom: '1.5rem' }} />
            <div className="empty-state-message" style={{ color: '#94a3b8' }}>Перевірок не знайдено для вибраних фільтрів.</div>
          </div>
        )}
      </div>
    </div>
  );
}
