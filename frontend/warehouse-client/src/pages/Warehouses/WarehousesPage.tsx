import React, { useState, useEffect } from 'react';
import { 
  useWarehouses, useCreateWarehouse, useUpdateWarehouse, 
  useDeleteWarehouse, useWarehouseCities, useStorekeepers, useWarehouse 
} from '../../hooks/queries';
import { useDebounce } from '../../hooks/useDebounce';
import toast from 'react-hot-toast';
import { 
  Trash2, Plus, Search, Filter, Warehouse, 
  MapPin, User, Layers, Check, X, Edit, Trash,
  Cpu, Activity, Radio
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import TableSkeleton from '../../components/TableSkeleton';
import TableFooter from '../../components/TableFooter';

export default function WarehousesPage() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10); // Standardized density: 10
  
  const [filterCity, setFilterCity] = useState('');
  const [filterManagerId, setFilterManagerId] = useState('');
  const [filterOccupancy, setFilterOccupancy] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingWarehouse, setEditingWarehouse] = useState<any>(null);
  const [selectedId, setSelectedId] = useState<number | 0>(0);
  const { data: warehouseDetail } = useWarehouse(selectedId);
  
  const navigate = useNavigate();

  const { data, isFetching } = useWarehouses(
    page, 
    pageSize, 
    filterCity || undefined, 
    filterManagerId ? Number(filterManagerId) : undefined, 
    filterOccupancy || undefined,
    debouncedSearch || undefined
  );
  
  const { data: cities = [] } = useWarehouseCities();
  const { data: storekeepers = [] } = useStorekeepers();

  const warehouseItems = data?.items || [];
  const totalCount = data?.totalCount || 0;

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, filterCity, filterManagerId, filterOccupancy]);

  const [form, setForm] = useState({ 
    name: '', city: '', address: '', totalCapacity: '', managerId: '' 
  });

  useEffect(() => {
    if (warehouseDetail && editingWarehouse && warehouseDetail.id === editingWarehouse.id) {
      setForm(prev => ({
        ...prev,
        managerId: warehouseDetail.manager?.id?.toString() || ''
      }));
    }
  }, [warehouseDetail, editingWarehouse]);

  const handleOpenCreate = () => {
    setEditingWarehouse(null);
    setForm({ name: '', city: '', address: '', totalCapacity: '', managerId: '' });
    setIsModalOpen(true);
  };

  const handleOpenEdit = (e: React.MouseEvent, w: any) => {
    e.stopPropagation();
    setEditingWarehouse(w);
    setSelectedId(w.id);
    setForm({ 
      name: w.name, 
      city: w.city, 
      address: w.address, 
      totalCapacity: String(w.totalCapacity), 
      managerId: '' // Will be updated by useEffect once detail is fetched
    });
    setIsModalOpen(true);
  };

  const createWarehouse = useCreateWarehouse();
  const updateWarehouse = useUpdateWarehouse();
  const deleteWarehouse = useDeleteWarehouse();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = { 
        ...form, 
        totalCapacity: Number(form.totalCapacity),
        managerId: form.managerId ? Number(form.managerId) : null
      };
      if (editingWarehouse) {
        await updateWarehouse.mutateAsync({ id: editingWarehouse.id, data: payload });
        toast.success('Характеристики об\'єкта оновлено.');
      } else {
        await createWarehouse.mutateAsync(payload);
        toast.success('Логістичний вузол синхронізовано.');
      }
      setIsModalOpen(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Помилка синхронізації об\'єкта.');
    }
  };

  const handleDelete = async (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    if (!confirm('Виконати видалення цього логістичного вузла? Видалення розподільчого центру призведе до видалення всіх локальних даних секторів.')) return;
    try {
      await deleteWarehouse.mutateAsync(id);
      toast.success('Логістичний вузол видалено.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Не вдалося видалити вузол.');
    }
  };

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', color: '#1e293b' }}>
      <div className="page-header" style={{ marginBottom: '2.5rem' }}>
        <div>
          <h1 className="page-title" style={{ color: '#1e293b' }}>Директорія логістичних вузлів</h1>
          <p style={{ color: '#64748b', fontSize: '1rem', marginTop: '0.5rem' }}>
            Управління <strong>{totalCount} стратегічними логістичними хабами</strong> на геополітичній території.
          </p>
        </div>
        
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <button className="btn btn-primary" onClick={handleOpenCreate}>
            <Plus size={18} /> Створити новий об'єкт
          </button>
        </div>
      </div>

      <div className="filter-bar" style={{ marginBottom: '2.5rem', border: '1px solid #e2e8f0' }}>
         <div style={{ flex: 1, minWidth: '250px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Інтелектуальний пошук</label>
            <div style={{ position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input 
                className="filter-input" 
                placeholder="Назва об'єкта або адреса..." 
                style={{ paddingLeft: '32px', border: '1px solid #e2e8f0' }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
         </div>
         <div style={{ flexShrink: 0, width: '200px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Геопросторовий район</label>
            <select className="filter-input" style={{ border: '1px solid #e2e8f0' }} value={filterCity} onChange={e => setFilterCity(e.target.value)}>
              <option value="">Усі міста</option>
              {cities.map((c: string) => <option key={c} value={c}>{c.toUpperCase()}</option>)}
            </select>
         </div>
         <div style={{ flexShrink: 0, width: '200px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Профіль заповненості</label>
            <select className="filter-input" style={{ border: '1px solid #e2e8f0' }} value={filterOccupancy} onChange={e => setFilterOccupancy(e.target.value)}>
               <option value="">Усі профілі</option>
               <option value="Empty">Вільний (0-10%)</option>
               <option value="Low">Низька (10-40%)</option>
               <option value="Medium">Оптимальна (40-70%)</option>
               <option value="High">Насичена (70-90%)</option>
               <option value="Full">Повний (90%+)</option>
            </select>
         </div>
         <div style={{ flexShrink: 0, width: '200px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Технічний керівник</label>
            <select className="filter-input" style={{ border: '1px solid #e2e8f0' }} value={filterManagerId} onChange={e => setFilterManagerId(e.target.value)}>
               <option value="">Будь-який персонал</option>
               {storekeepers.map((s: any) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
            </select>
         </div>
         <div style={{ display: 'flex', alignItems: 'flex-end', height: '100%', paddingBottom: '0.125rem' }}>
            {(search || filterCity !== '' || filterOccupancy !== '' || filterManagerId !== '') && (
              <button 
                className="filter-btn-clear" 
                onClick={() => { setFilterCity(''); setFilterOccupancy(''); setFilterManagerId(''); setSearch(''); }}
                style={{ fontSize: '0.8125rem', color: '#64748b' }}
              >
                Скинути
              </button>
            )}
         </div>
      </div>

      <div style={{ padding: 0, marginBottom: '2.5rem', minHeight: '600px' }}>
        {isFetching && (!data || warehouseItems.length === 0) ? (
          <TableSkeleton rows={10} />
        ) : warehouseItems.length > 0 ? (
          <>
            <div className="grid-responsive" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(400px, 1fr))', gap: '2rem' }}>
              {isFetching && (
                <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2px', background: 'var(--accent)', opacity: 0.5, zIndex: 20 }}>
                  <div className="animate-pulse" style={{ height: '100%', background: 'var(--accent)' }}></div>
                </div>
              )}
              {warehouseItems.map((w: any) => {
                const occupancy = w.occupancyRate || 0;
                let statusColor = '#3b82f6';
                if (occupancy > 90) statusColor = '#dc2626';
                else if (occupancy > 70) statusColor = '#f59e0b';

                return (
                  <div key={w.id} className="card" onClick={() => navigate(`/warehouses/${w.id}`)} style={{ cursor: 'pointer', padding: 0, overflow: 'hidden', border: '1px solid #e2e8f0', transition: 'transform 0.2s ease, box-shadow 0.2s ease' }}>
                    <div style={{ padding: '2rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.75rem' }}>
                        <div style={{ display: 'flex', gap: '1.5rem', alignItems: 'center' }}>
                            <div style={{ width: '56px', height: '56px', borderRadius: '14px', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', border: '1px solid #e2e8f0' }}>
                              <Warehouse size={28} />
                            </div>
                            <div>
                              <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#1e293b', letterSpacing: '-0.01em' }}>{w.name}</h3>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#64748b', fontSize: '0.8125rem', marginTop: '0.2rem' }}>
                                <MapPin size={14} style={{ color: '#94a3b8' }} /> {w.city}, {w.address}
                              </div>
                            </div>
                        </div>
                        <span style={{ fontSize: '0.65rem', fontWeight: 700, color: '#94a3b8', background: '#f8fafc', padding: '0.35rem 0.75rem', borderRadius: '6px', border: '1px solid #f1f5f9', letterSpacing: '0.05em' }}>
                            WH-{w.id.toString().padStart(3, '0')}
                        </span>
                      </div>

                      <div style={{ marginBottom: '2rem' }}>
                         <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.75rem', alignItems: 'baseline' }}>
                            <span style={{ fontSize: '0.65rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Рівень заповненості</span>
                            <span style={{ fontSize: '0.875rem', fontWeight: 800, color: statusColor }}>{occupancy.toFixed(1)}%</span>
                        </div>
                        <div style={{ height: '8px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                            <div style={{ width: `${occupancy}%`, height: '100%', background: statusColor, transition: 'width 1s cubic-bezier(0.4, 0, 0.2, 1)' }}></div>
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem', marginBottom: '2.5rem' }}>
                         <div style={{ padding: '1rem', borderRadius: '12px', background: '#f8fafc', display: 'flex', alignItems: 'center', gap: '1rem', border: '1px solid #f1f5f9' }}>
                            <Layers size={20} style={{ color: '#94a3b8' }} />
                            <div>
                               <div style={{ fontSize: '0.65rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Комірки</div>
                               <div style={{ fontWeight: 800, fontSize: '0.9375rem', color: '#1e293b' }}>{w.cellsCount || 0} одиниць</div>
                            </div>
                        </div>
                         <div style={{ padding: '1rem', borderRadius: '12px', background: '#f8fafc', display: 'flex', alignItems: 'center', gap: '1rem', border: '1px solid #f1f5f9' }}>
                            <User size={20} style={{ color: '#94a3b8' }} />
                            <div>
                               <div style={{ fontSize: '0.65rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Технічний керівник</div>
                               <div className="truncate" style={{ fontWeight: 800, fontSize: '0.9375rem', color: '#1e293b', maxWidth: '100px' }}>{w.managerName?.split(' ')[0] || 'Не призначено'}</div>
                            </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '1rem' }}>
                        <button className="btn btn-primary" style={{ flex: 1, height: '44px', fontWeight: 700 }} onClick={() => navigate(`/warehouses/${w.id}`)}>Увійти до об'єкта</button>
                        <button className="btn btn-ghost" onClick={(e) => handleOpenEdit(e, w)} style={{ width: '44px', height: '44px', padding: 0, color: '#64748b', border: '1px solid #e2e8f0' }}><Edit size={18} /></button>
                        <button className="btn btn-ghost" onClick={(e) => handleDelete(e, w.id)} disabled={deleteWarehouse.isPending} style={{ width: '44px', height: '44px', padding: 0, color: '#dc2626', border: '1px solid #fee2e2' }}><Trash size={18} /></button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={{ marginTop: '3rem' }}>
              <TableFooter page={page} pageSize={pageSize} totalCount={totalCount} onPageChange={setPage} onPageSizeChange={setPageSize} />
            </div>
          </>
        ) : (
           <div className="card" style={{ padding: '8rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', border: '1px dashed #e2e8f0', background: 'transparent' }}>
            <Warehouse size={64} style={{ color: '#94a3b8', opacity: 0.2, marginBottom: '2rem' }} />
            <div style={{ color: '#94a3b8', fontSize: '1.125rem', fontWeight: 600 }}>У логістичному ядрі не виявлено жодного центру розподілу.</div>
            <button className="btn btn-primary" onClick={handleOpenCreate} style={{ marginTop: '2.5rem', padding: '0.75rem 2.5rem' }}>
              Додати перший об'єкт
            </button>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(8px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="card" style={{ width: '100%', maxWidth: '550px', padding: '3rem', background: '#fff', border: '1px solid #e2e8f0', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.15)' }}>
             <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem' }}>
               <div>
                  <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0, color: '#1e293b', letterSpacing: '-0.025em' }}>{editingWarehouse ? 'Редагування об\'єкта' : 'Створення об\'єкта'}</h2>
                  <p style={{ fontSize: '0.875rem', color: '#64748b', marginTop: '0.25rem' }}>Налаштуйте параметри логістичного вузла та відповідальність.</p>
               </div>
               <button onClick={() => setIsModalOpen(false)} className="btn btn-ghost" style={{ padding: '0.5rem', color: '#94a3b8' }}><X size={24} /></button>
            </div>
            
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
              <div>
                <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Назва об'єкта</label>
                <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} required value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))} placeholder="напр. Північний хаб, Термінал Альфа-7" />
              </div>
              
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                <div>
                  <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Місто</label>
                  <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} required value={form.city} onChange={e => setForm(f => ({...f, city: e.target.value}))} placeholder="Назва міста" />
                </div>
                 <div>
                  <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Проектна місткість (м³)</label>
                  <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0', backgroundColor: '#f8fafc' }} type="number" readOnly required value={form.totalCapacity} placeholder="Розраховується автоматично..." />
                  <p style={{ fontSize: '0.65rem', color: '#94a3b8', marginTop: '0.4rem' }}>Автоматично розраховується на основі комірок.</p>
                </div>
              </div>

              <div>
                <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Фізична адреса</label>
                <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} required value={form.address} onChange={e => setForm(f => ({...f, address: e.target.value}))} placeholder="Адреса об'єкта..." />
              </div>

              <div>
                <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Технічне керівництво</label>
                <select className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} value={form.managerId} onChange={e => setForm(f => ({...f, managerId: e.target.value}))}>
                  <option value="">Статус: Не призначено</option>
                  {storekeepers.map((s: any) => <option key={s.id} value={s.id}>{s.fullName}</option>)}
                </select>
              </div>
              
              <div style={{ display: 'flex', gap: '1.25rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                <button type="button" className="btn btn-ghost" onClick={() => setIsModalOpen(false)}>Скасувати</button>
                <button className="btn btn-primary" type="submit" style={{ padding: '0 2.5rem' }} disabled={createWarehouse.isPending || updateWarehouse.isPending}>
                   {createWarehouse.isPending || updateWarehouse.isPending ? 'Запис...' : (editingWarehouse ? 'Зберегти зміни' : 'Зареєструвати')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
