import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { useInventories, useStartInventory, useWarehouses, useStock } from '../../hooks/queries';
import { useAuthStore } from '../../stores/authStore';
import { useDebounce } from '../../hooks/useDebounce';
import toast from 'react-hot-toast';
import { extractError } from '../../utils/formatters';
import { 
  Search, CheckCircle2, XCircle, Clock,
  ChevronRight, Package
} from 'lucide-react';
import TableFooter from '../../components/TableFooter';
import TableSkeleton from '../../components/TableSkeleton';

export default function InventoryPage() {
  const user = useAuthStore(s => s.user);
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
  const { data: stockData } = useStock(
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
  }, [warehouseId, status]);

  useEffect(() => {
    if (user?.warehouseIds && user.warehouseIds.length > 0 && !newWarehouseId) {
      // Prefill with first owned warehouse but don't lock the selector
      setNewWarehouseId(user.warehouseIds[0].toString());
    }
  }, [user]);

  const isOwnerOfSelected = !newWarehouseId || user?.role !== 'storekeeper' || user?.warehouseIds?.includes(Number(newWarehouseId));

  const handleStart = async () => {
    if (!newWarehouseId) {
       toast.error('Виберіть склад');
       return;
    }
    if (selectionMode === 'selective' && selectedProductIds.length === 0) {
       toast.error('Виберіть хоча б один товар для перевірки');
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
      const id = result.id || result.data?.id || result.data;
      toast.success('Перевірку розпочато');
      navigate(`/inventories/${id}`);
    } catch (err: any) {
      toast.error(extractError(err, 'Не вдалося почати перевірку'));
    }
  };

  const toggleProductSelection = (id: number) => {
    setSelectedProductIds(prev => 
      prev.includes(id) ? prev.filter(pid => pid !== id) : [...prev, id]
    );
  };

  const getStatusIcon = (s: string) => {
    switch (s.toLowerCase()) {
      case 'completed': return <CheckCircle2 size={14} />;
      case 'cancelled': return <XCircle size={14} />;
      case 'in_progress': return <Clock size={14} />;
      default: return null;
    }
  };

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', color: '#1e293b' }}>
      <div className="page-header" style={{ marginBottom: '2rem' }}>
        <div>
          <h1 className="page-title" style={{ color: '#1e293b' }}>Інвентаризація</h1>
          <p style={{ color: '#64748b', fontSize: '0.875rem', marginTop: '0.25rem' }}>Проведення планових перевірок залишків на складах</p>
        </div>
      </div>

      <div className="filter-bar" style={{ marginBottom: '2rem', border: '1px solid #e2e8f0', display: 'flex', gap: '1.5rem', padding: '1rem 1.5rem', alignItems: 'flex-end', background: '#fff' }}>
         <div style={{ flex: 1 }}>
            <label className="filter-label" style={{ color: '#64748b', fontSize: '0.75rem', fontWeight: 800 }}>Склад</label>
            <select className="filter-input" style={{ border: '1px solid #e2e8f0', width: '100%' }} value={warehouseId} onChange={e => setWarehouseId(e.target.value)}>
              <option value="">Усі склади</option>
              {warehouses.map((w: any) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
         </div>
         <div style={{ flex: 1 }}>
            <label className="filter-label" style={{ color: '#64748b', fontSize: '0.75rem', fontWeight: 800 }}>Статус</label>
            <select className="filter-input" style={{ border: '1px solid #e2e8f0', width: '100%' }} value={status} onChange={e => setStatus(e.target.value)}>
              <option value="">Усі статуси</option>
              <option value="in_progress">В процесі</option>
              <option value="completed">Завершено</option>
              <option value="cancelled">Скасовано</option>
            </select>
         </div>
         {(warehouseId !== '' || status !== '') && (
            <button 
              className="filter-btn-clear" 
              onClick={() => { setWarehouseId(''); setStatus(''); setSearch(''); }}
              style={{ padding: '0.5rem 1rem', fontSize: '0.8125rem', color: '#64748b', fontWeight: 700 }}
            >
              Скинути
            </button>
         )}
      </div>

      <div className="card" style={{ marginBottom: '2rem', padding: '1.5rem', border: '1px solid #e2e8f0', background: '#f8fafc' }}>
        <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div style={{ flex: '1 1 250px' }}>
            <label className="form-label" style={{ color: '#1e293b', fontWeight: 800, fontSize: '0.75rem', textTransform: 'uppercase', marginBottom: '0.5rem', display: 'block' }}>Вибір складу</label>
            <select 
              className="input" 
              style={{ width: '100%', border: '1px solid #e2e8f0', background: '#fff' }} 
              value={newWarehouseId} 
              onChange={e => { setNewWarehouseId(e.target.value); setSelectedProductIds([]); }} 
            >
              <option value="">Виберіть склад для перевірки</option>
              {warehouses.map((w: any) => {
                const isOwned = user?.role !== 'storekeeper' || user?.warehouseIds?.includes(w.id);
                return (
                  <option key={w.id} value={w.id}>
                    {w.name} {isOwned ? '' : '(Тільки для читання)'}
                  </option>
                );
              })}
            </select>
          </div>
          <div style={{ flex: '2 1 400px' }}>
            <label className="form-label" style={{ color: '#1e293b', fontWeight: 800, fontSize: '0.75rem', textTransform: 'uppercase', marginBottom: '0.5rem', display: 'block' }}>Примітки</label>
            <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0', background: '#fff' }} placeholder="Додайте технічні примітки..." value={newNotes} onChange={e => setNewNotes(e.target.value)} />
          </div>
          <button 
            className="btn btn-primary" 
            onClick={handleStart} 
            disabled={startInventory.isPending || !newWarehouseId || !isOwnerOfSelected} 
            style={{ 
              height: '42px', 
              padding: '0 2rem', 
              fontWeight: 800,
              opacity: isOwnerOfSelected ? 1 : 0.5,
              cursor: isOwnerOfSelected ? 'pointer' : 'not-allowed'
            }}
            title={isOwnerOfSelected ? '' : 'Ви не є керуючим цього складу'}
          >
             {startInventory.isPending ? 'Запуск...' : isOwnerOfSelected ? 'Почати перевірку' : 'Немає доступу'}
          </button>
        </div>

        {newWarehouseId && (
          <div style={{ marginTop: '1.5rem', paddingTop: '1.5rem', borderTop: '1px solid #e2e8f0' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '2rem' }}>
               <div style={{ display: 'flex', gap: '1.25rem' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                    <input type="radio" checked={selectionMode === 'full'} onChange={() => setSelectionMode('full')} />
                    <span style={{ fontWeight: 700, fontSize: '0.875rem', color: selectionMode === 'full' ? '#2563eb' : '#64748b' }}>Повна інвентаризація</span>
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                    <input type="radio" checked={selectionMode === 'selective'} onChange={() => setSelectionMode('selective')} />
                    <span style={{ fontWeight: 700, fontSize: '0.875rem', color: selectionMode === 'selective' ? '#2563eb' : '#64748b' }}>Вибіркова перевірка</span>
                  </label>
               </div>
               {selectionMode === 'selective' && selectedProductIds.length > 0 && (
                  <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#2563eb' }}>ВИБРАНО ТОВАРІВ: {selectedProductIds.length}</span>
               )}
            </div>

            {selectionMode === 'selective' && (
              <div style={{ marginTop: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div style={{ position: 'relative' }}>
                  <Search size={14} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                  <input className="input" placeholder="Швидкий пошук товарів..." style={{ paddingLeft: '36px', height: '36px', fontSize: '0.875rem', background: '#fff' }} value={productSearch} onChange={e => setProductSearch(e.target.value)} />
                </div>
                
                <div className="card" style={{ padding: 0, overflow: 'hidden', border: '1px solid #e2e8f0', background: '#fff' }}>
                  <div style={{ maxHeight: '300px', overflowY: 'auto' }}>
                    <table className="table-premium" style={{ marginBottom: 0 }}>
                      <thead style={{ position: 'sticky', top: 0, zIndex: 10, background: '#f8fafc' }}>
                        <tr>
                          <th style={{ width: '40px' }}>
                            <input type="checkbox" checked={availableProducts.length > 0 && availableProducts.every(p => selectedProductIds.includes(p.productId))} onChange={(e) => {
                                if (e.target.checked) {
                                  const newIds = [...selectedProductIds];
                                  availableProducts.forEach(p => { if (!newIds.includes(p.productId)) newIds.push(p.productId); });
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
                          <tr key={p.productId} onClick={() => toggleProductSelection(p.productId)} style={{ cursor: 'pointer', height: '40px' }}>
                            <td onClick={e => e.stopPropagation()}><input type="checkbox" checked={selectedProductIds.includes(p.productId)} onChange={() => toggleProductSelection(p.productId)} /></td>
                            <td style={{ fontWeight: 700, fontSize: '0.875rem' }}>{p.productName}</td>
                            <td><code style={{ fontSize: '0.75rem', color: '#64748b' }}>{p.sku}</code></td>
                            <td style={{ textAlign: 'right', fontWeight: 700, fontSize: '0.875rem' }}>{p.totalQty} {p.unit}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {totalStockCount > 10 && (
                    <div style={{ borderTop: '1px solid #e2e8f0', padding: '0.5rem' }}>
                      <TableFooter page={productPage} pageSize={10} totalCount={totalStockCount} onPageChange={setProductPage} />
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden', border: '1px solid #e2e8f0' }}>
        {isFetching && (!data || inventoryItems.length === 0) ? (
          <TableSkeleton rows={10} />
        ) : inventoryItems.length > 0 ? (
          <>
            <div className="table-scroll" style={{ minHeight: '520px' }}>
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
                    const st = i.status.toLowerCase();
                    const statusStyle = st === 'completed' ? { background: '#f0fdf4', color: '#15803d', border: '1px solid #dcfce7' }
                      : st === 'cancelled' ? { background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }
                      : st === 'in_progress' ? { background: '#fffbeb', color: '#d97706', border: '1px solid #fef3c7' }
                      : { background: '#f1f5f9', color: '#475569', border: '1px solid #e2e8f0' };
                    return (
                      <tr key={i.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/inventories/${i.id}`)}>
                        <td><span style={{ fontWeight: 800, color: '#1e293b' }}>{i.warehouseName}</span></td>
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
                            ) : <span style={{ color: '#94a3b8' }}>—</span>}
                          </div>
                        </td>
                        <td style={{ color: '#1e293b', fontWeight: 600 }}>{i.createdBy}</td>
                        <td>
                          <span className="badge" style={{ ...statusStyle, gap: '0.5rem', fontSize: '0.65rem', fontWeight: 800, textTransform: 'uppercase' }}>
                            {getStatusIcon(i.status)}
                            {st === 'completed' ? 'Завершено' : st === 'in_progress' ? 'В процесі' : st === 'cancelled' ? 'Скасовано' : i.status.toUpperCase()}
                          </span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                           <button className="btn btn-ghost" style={{ padding: '0.4rem', color: '#94a3b8' }}>
                              <ChevronRight size={18} />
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
            <div className="empty-state-message" style={{ color: '#94a3b8' }}>Перевірок не знайдено за вибраними критеріями</div>
          </div>
        )}
      </div>
    </div>
  );
}
