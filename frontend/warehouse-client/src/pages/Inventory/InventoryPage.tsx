import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { format } from 'date-fns';
import { useInventories, useStartInventory, useWarehouses } from '../../hooks/queries';
import { useDebounce } from '../../hooks/useDebounce';
import toast from 'react-hot-toast';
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

  useEffect(() => {
     setPage(1);
  }, [debouncedSearch, warehouseId, status]);

  const handleStart = async () => {
    if (!newWarehouseId) {
       toast.error('Node selection required.');
       return;
    }
    try {
      const result: any = await startInventory.mutateAsync({
        warehouseId: Number(newWarehouseId),
        notes: newNotes,
        cellIds: [],
        categoryIds: []
      });
      toast.success('Послідовність аудиту інвентаризації активована.');
      navigate(`/inventories/${result.id || result.data?.id}`);
    } catch (err: any) {
      toast.error(err?.response?.data || 'Не вдалося ініціювати аудит.');
    }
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
          <h1 className="page-title" style={{ color: '#1e293b' }}>Інтелект звірки</h1>
          <p style={{ color: '#64748b', fontSize: '1rem', marginTop: '0.5rem' }}>Автоматизована синхронізація та фізична верифікація логістичних активів.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
        </div>
      </div>

      <div className="filter-bar" style={{ marginBottom: '2.5rem', border: '1px solid #e2e8f0' }}>
         <div style={{ flex: 1, minWidth: '250px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Пошук звірки</label>
            <div style={{ position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input 
                className="filter-input" 
                placeholder="ID аудиту, ім'я аудитора або вузол..." 
                style={{ paddingLeft: '32px', border: '1px solid #e2e8f0' }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
         </div>
         <div style={{ flexShrink: 0, width: '220px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Вузол розгортання</label>
            <select className="filter-input" style={{ border: '1px solid #e2e8f0' }} value={warehouseId} onChange={e => setWarehouseId(e.target.value)}>
              <option value="">Глобальна мережа</option>
              {warehouses.map((w: any) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
         </div>
         <div style={{ flexShrink: 0, width: '200px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Операційний статус</label>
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
              <h3 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0, color: '#1e293b' }}>Ініціювати послідовність звірки</h3>
              <p style={{ fontSize: '0.875rem', color: '#64748b', margin: '0.25rem 0 0 0' }}>Виконати фіксацію фізичного стану для конкретного логістичного вузла.</p>
           </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(250px, 1fr) 2fr auto', gap: '2rem', alignItems: 'flex-end' }}>
           <div>
            <label className="form-label" style={{ color: '#64748b' }}>Цільовий вузол</label>
            <select className="filter-input" style={{ width: '100%', border: '1px solid #e2e8f0' }} value={newWarehouseId} onChange={e => setNewWarehouseId(e.target.value)}>
              <option value="">Виберіть операційний хаб...</option>
              {warehouses.map((w: any) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
          </div>
          <div>
            <label className="form-label" style={{ color: '#64748b' }}>Технічні примітки</label>
            <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} placeholder="Операційні параметри або інструкції для аудитора..." value={newNotes} onChange={e => setNewNotes(e.target.value)} />
          </div>
          <button className="btn btn-primary" onClick={handleStart} disabled={startInventory.isPending || !newWarehouseId} style={{ height: '42px', padding: '0 2rem' }}>
             {startInventory.isPending ? 'Запуск...' : 'Розпочати операцію аудиту'}
          </button>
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
                    <th>Вузол складу</th>
                    <th>Часова мітка початку</th>
                    <th>Провідний аудитор</th>
                    <th>Статус звірки</th>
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
                                <div style={{ color: '#64748b' }}>{format(new Date(i.dateStarted), 'HH:mm')} UTC</div>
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
            <div className="empty-state-message" style={{ color: '#94a3b8' }}>Записів про звірку не знайдено для вибраних логістичних вузлів.</div>
          </div>
        )}
      </div>
    </div>
  );
}
