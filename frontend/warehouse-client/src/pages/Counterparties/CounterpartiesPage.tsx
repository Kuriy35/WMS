import React, { useState, useEffect } from 'react';
import { useCounterparties, useCreateCounterparty, useDeleteCounterparty, useUpdateCounterparty } from '../../hooks/queries';
import { useDebounce } from '../../hooks/useDebounce';
import toast from 'react-hot-toast';
import { 
  Trash2, Plus, Search, Filter, X, 
  Users, User, Phone, Mail, MapPin, 
  Building2, Briefcase, Pencil, Trash, Check, Info
} from 'lucide-react';
import TableSkeleton from '../../components/TableSkeleton';
import TableFooter from '../../components/TableFooter';
import { extractError } from '../../utils/formatters';

export default function CounterpartiesPage() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10); // Standardized density: 10
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingCounterparty, setEditingCounterparty] = useState<any>(null);
  const [filterType, setFilterType] = useState<string>('');

  const { data, isFetching } = useCounterparties(page, pageSize, filterType || undefined, debouncedSearch);
  
  const partnerItems = data?.items || [];
  const totalCount = data?.totalCount || 0;

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, filterType]);

  const createCounterparty = useCreateCounterparty();
  const updateCounterparty = useUpdateCounterparty();
  const deleteCounterparty = useDeleteCounterparty();

  const [form, setForm] = useState({ name: '', type: 'supplier', contactPerson: '', phone: '', email: '', address: '' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingCounterparty) {
        await updateCounterparty.mutateAsync({
          id: editingCounterparty.id,
          data: form
        });
        toast.success('Дані контрагента оновлено.');
      } else {
        await createCounterparty.mutateAsync({
          ...form,
          contactPerson: form.contactPerson || null,
          phone: form.phone || null,
          email: form.email || null,
          address: form.address || null,
        });
        toast.success('Контрагента зареєстровано.');
      }
      setForm({ name: '', type: 'supplier', contactPerson: '', phone: '', email: '', address: '' });
      setEditingCounterparty(null);
      setIsCreateModalOpen(false);
    } catch (err: any) {
      toast.error(extractError(err, 'Не вдалося зберегти дані.'));
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Видалити цей запис?')) return;
    try {
      await deleteCounterparty.mutateAsync(id);
      toast.success('Запис видалено.');
    } catch (err: any) {
      toast.error(extractError(err, 'Не вдалося видалити запис.'));
    }
  };

  const openEdit = (p: any) => {
    setEditingCounterparty(p);
    setForm({
      name: p.name,
      type: p.type,
      contactPerson: p.contactPerson || '',
      phone: p.phone || '',
      email: p.email || '',
      address: p.address || ''
    });
    setIsCreateModalOpen(true);
  };

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', color: '#1e293b' }}>
      <div className="page-header" style={{ marginBottom: '2.5rem' }}>
        <div>
          <h1 className="page-title" style={{ color: '#1e293b' }}>Список контрагентів</h1>
          <p style={{ color: '#64748b', fontSize: '1rem', marginTop: '0.5rem' }}>
            Керування списком постачальників та отримувачів товарів.
          </p>
        </div>
        
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <button className="btn btn-primary" onClick={() => { setEditingCounterparty(null); setForm({ name: '', type: 'supplier', contactPerson: '', phone: '', email: '', address: '' }); setIsCreateModalOpen(true); }}>
            <Plus size={18} /> Додати контрагента
          </button>
        </div>
      </div>

      <div className="filter-bar" style={{ marginBottom: '2.5rem', border: '1px solid #e2e8f0' }}>
         <div style={{ flex: 1, minWidth: '250px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Пошук контрагентів</label>
            <div style={{ position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input 
                className="filter-input" 
                placeholder="Ідентифікатор, контакт або юридична назва..." 
                style={{ paddingLeft: '32px', border: '1px solid #e2e8f0' }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
         </div>
         <div style={{ flexShrink: 0, width: '250px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Тип партнерства</label>
            <select className="filter-input" style={{ border: '1px solid #e2e8f0' }} value={filterType} onChange={e => setFilterType(e.target.value)}>
               <option value="">Весь довідник</option>
               <option value="supplier">Постачальник</option>
               <option value="customer">Замовник</option>
            </select>
         </div>
         <div style={{ display: 'flex', alignItems: 'flex-end', height: '100%', paddingBottom: '0.125rem' }}>
            {(search || filterType !== '') && (
              <button 
                className="filter-btn-clear" 
                onClick={() => { setFilterType(''); setSearch(''); }}
                style={{ fontSize: '0.8125rem', color: '#64748b' }}
              >
                Скинути
              </button>
            )}
         </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden', border: '1px solid #e2e8f0' }}>
        {isFetching && (!data || partnerItems.length === 0) ? (
          <TableSkeleton rows={10} />
        ) : partnerItems.length > 0 ? (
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
                    <th>Назва</th>
                    <th>Контакти</th>
                    <th>Тип партнерства</th>
                    <th>Адреса</th>
                    <th style={{ textAlign: 'right' }}>Дії</th>
                  </tr>
                </thead>
                <tbody>
                  {partnerItems.map((p: any) => (
                    <tr key={p.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                          <div style={{ width: '40px', height: '40px', borderRadius: '10px', background: '#f8fafc', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #e2e8f0' }}>
                              <Building2 size={20} />
                          </div>
                          <div>
                              <div style={{ fontWeight: 700, color: '#1e293b' }}>{p.name}</div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.75rem', color: '#94a3b8' }}>
                                <User size={12} /> {p.contactPerson || 'Контакт не призначено'}
                              </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem', fontSize: '0.8125rem' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#1e293b' }}>
                              <Mail size={14} style={{ color: '#94a3b8' }} /> {p.email || '—'}
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', color: '#64748b' }}>
                              <Phone size={14} style={{ color: '#94a3b8' }} /> {p.phone || '—'}
                          </div>
                        </div>
                      </td>
                      <td>
                          <span 
                            className="badge"
                            style={{ 
                              background: p.type === 'supplier' ? '#eff6ff' : '#f0fdf4',
                              color: p.type === 'supplier' ? '#1d4ed8' : '#15803d', 
                              border: p.type === 'supplier' ? '1px solid #dbeafe' : '1px solid #dcfce7',
                              fontSize: '0.65rem', 
                              fontWeight: 700,
                              textTransform: 'uppercase'
                            }}
                          >
                            {p.type === 'supplier' ? 'Постачальник' : 'Замовник'}
                          </span>
                      </td>
                      <td>
                        <div style={{ fontSize: '0.8125rem', color: '#64748b', maxWidth: '200px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {p.address || 'Віддалений термінал'}
                        </div>
                      </td>
                      <td>
                          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem' }}>
                            <button className="btn btn-ghost" onClick={() => openEdit(p)} style={{ color: '#64748b' }}>
                                <Pencil size={16} />
                            </button>
                            <button className="btn btn-ghost" onClick={() => handleDelete(p.id)} disabled={deleteCounterparty.isPending} style={{ color: '#dc2626' }}>
                                <Trash size={16} />
                            </button>
                          </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TableFooter page={page} pageSize={pageSize} totalCount={totalCount} onPageChange={setPage} onPageSizeChange={setPageSize} />
          </>
        ) : (
          <div className="empty-state-container" style={{ padding: '6rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <Users size={48} style={{ color: '#94a3b8', opacity: 0.2, marginBottom: '1.5rem' }} />
            <div className="empty-state-message" style={{ color: '#94a3b8' }}>У довіднику не ідентифіковано жодного бізнес-суб'єкта.</div>
            <button className="btn btn-primary" onClick={() => setIsCreateModalOpen(true)} style={{ marginTop: '2rem' }}>
              Зареєструвати першого партнера
            </button>
          </div>
        )}
      </div>

      {isCreateModalOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(8px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="card" style={{ width: '100%', maxWidth: '600px', padding: '2.5rem', background: '#fff', border: '1px solid #e2e8f0', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.15)' }}>
             <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem' }}>
               <div>
                  <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0, color: '#1e293b', letterSpacing: '-0.025em' }}>{editingCounterparty ? 'Редагування контрагента' : 'Реєстрація контрагента'}</h2>
                  <p style={{ fontSize: '0.875rem', color: '#64748b', marginTop: '0.25rem' }}>{editingCounterparty ? 'Оновіть дані діючого партнера.' : 'Внесіть дані нового контрагента до системи.'}</p>
               </div>
               <button onClick={() => { setIsCreateModalOpen(false); setEditingCounterparty(null); }} className="btn btn-ghost" style={{ padding: '0.5rem', color: '#94a3b8' }}><X size={24} /></button>
            </div>
            
            <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
              <div style={{ gridColumn: 'span 2' }}>
                <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Назва контрагента</label>
                <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} required value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))} placeholder="напр. ТОВ Енерджи Динамікс" />
              </div>
              
              <div>
                <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Тип партнерства</label>
                <select className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} required value={form.type} onChange={e => setForm(f => ({...f, type: e.target.value}))}>
                   <option value="supplier">Постачальник</option>
                   <option value="customer">Замовник</option>
                </select>
              </div>

              <div>
                <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Основний представник</label>
                <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} value={form.contactPerson} onChange={e => setForm(f => ({...f, contactPerson: e.target.value}))} placeholder="ПІБ представника" />
              </div>

              <div>
                <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Електронна пошта</label>
                <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} type="email" value={form.email} onChange={e => setForm(f => ({...f, email: e.target.value}))} placeholder="comms@entity.global" />
              </div>

              <div>
                <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Контактний телефон</label>
                <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} value={form.phone} onChange={e => setForm(f => ({...f, phone: e.target.value}))} placeholder="+380 (XX) XXX-XXXX" />
              </div>

              <div style={{ gridColumn: 'span 2' }}>
                <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Географічна адреса</label>
                <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} value={form.address} onChange={e => setForm(f => ({...f, address: e.target.value}))} placeholder="Фізична адреса головного офісу..." />
              </div>
              
              <div style={{ display: 'flex', gap: '1.25rem', justifyContent: 'flex-end', marginTop: '2rem', gridColumn: 'span 2' }}>
                <button type="button" className="btn btn-ghost" onClick={() => setIsCreateModalOpen(false)}>Скасувати</button>
                <button className="btn btn-primary" type="submit" style={{ padding: '0 2rem' }} disabled={createCounterparty.isPending || updateCounterparty.isPending}>
                  {createCounterparty.isPending || updateCounterparty.isPending ? 'Збереження...' : (editingCounterparty ? 'Зберегти зміни' : 'Зареєструвати')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
