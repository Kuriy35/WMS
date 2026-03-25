import React, { useState, useEffect } from 'react';
import { useCategories, useCreateCategory, useDeleteCategory, useUpdateCategory } from '../../hooks/queries';
import { useDebounce } from '../../hooks/useDebounce';
import toast from 'react-hot-toast';
import { 
  Trash2, Search, X, Pencil, Check
} from 'lucide-react';
import TableSkeleton from '../../components/TableSkeleton';
import TableFooter from '../../components/TableFooter';
import { extractError } from '../../utils/formatters';

export default function CategoriesPage() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10); // Standardized density: 10

  const { data, isFetching } = useCategories(page, pageSize, debouncedSearch);
  
  const categoryItems = data?.items || [];
  const totalCount = data?.totalCount || 0;

  const createCategory = useCreateCategory();
  const updateCategory = useUpdateCategory();
  const deleteCategory = useDeleteCategory();

  const [form, setForm] = useState({ name: '', description: '-' });
  const [editingCategory, setEditingCategory] = useState<any>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingCategory) {
        await updateCategory.mutateAsync({ id: editingCategory.id, data: form });
        toast.success('Категорію оновлено');
      } else {
        await createCategory.mutateAsync(form);
        toast.success('Категорію створено');
      }
      setForm({ name: '', description: '-' });
      setEditingCategory(null);
      setIsModalOpen(false);
    } catch (err: any) {
      toast.error(extractError(err, 'Не вдалося зберегти категорію.'));
    }
  };

  const handleDelete = async (id: number, productCount: number) => {
    if (productCount > 0) {
      toast.error(`Неможливо видалити категорію: вона містить ${productCount} товарів. Спочатку видаліть або змініть категорію для цих товарів.`, { id: 'cat-delete-err' });
      return;
    }
    if (!confirm('Ви впевнені, що хочете видалити цю порожню категорію?')) return;
    try {
      await deleteCategory.mutateAsync(id);
      toast.success('Категорію видалено');
    } catch (err: any) {
      toast.error(extractError(err, 'Не вдалося видалити категорію.'));
    }
  };

  const openEdit = (c: any) => {
    setEditingCategory(c);
    setForm({ name: c.name, description: c.description || '' });
    setIsModalOpen(true);
  };

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', color: '#1e293b' }}>
      <div className="page-header" style={{ marginBottom: '2.5rem' }}>
        <div>
          <h1 className="page-title" style={{ color: '#1e293b' }}>Категорії товарів</h1>
          <p style={{ color: '#64748b', fontSize: '1rem', marginTop: '0.5rem' }}>
            Всього <strong>{totalCount} категорій</strong>
          </p>
        </div>
        
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <button className="btn btn-primary" onClick={() => { setEditingCategory(null); setForm({ name: '', description: '' }); setIsModalOpen(true); }}>
            Додати категорію
          </button>
        </div>
      </div>

      <div className="filter-bar" style={{ marginBottom: '2.5rem', border: '1px solid #e2e8f0' }}>
         <div style={{ flex: 1, minWidth: '300px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Пошук категорії</label>
            <div style={{ position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input 
                className="filter-input" 
                placeholder="Введіть назву категорії..." 
                style={{ paddingLeft: '32px', border: '1px solid #e2e8f0' }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
         </div>
         <div style={{ display: 'flex', alignItems: 'flex-end', height: '100%', paddingBottom: '0.125rem' }}>
            {search && (
              <button 
                className="filter-btn-clear" 
                onClick={() => setSearch('')}
                style={{ fontSize: '0.8125rem', color: '#64748b' }}
              >
                <X size={14} /> Скинути
              </button>
            )}
         </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden', border: '1px solid #e2e8f0' }}>
        {isFetching && (!data || categoryItems.length === 0) ? (
          <TableSkeleton rows={10} />
        ) : categoryItems.length > 0 ? (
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
                    <th>Назва категорії</th>
                    <th>Опис</th>
                    <th style={{ textAlign: 'center' }}>Кількість товарів</th>
                    <th style={{ textAlign: 'right' }}>Дії</th>
                  </tr>
                </thead>
                <tbody>
                  {categoryItems.map((c: any) => (
                    <tr key={c.id}>
                      <td>
                        <span className="truncate" style={{ fontWeight: 700, color: '#1e293b', maxWidth: '300px', display: 'block' }}>{c.name}</span>
                      </td>
                      <td>
                        <div className="truncate" style={{ color: '#64748b', fontSize: '0.8125rem', maxWidth: '400px' }}>
                          {c.description || "-"}
                        </div>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                         <div className="badge" style={{ gap: '0.5rem', padding: '0.35rem 0.75rem', color: '#64748b', background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '0.75rem', fontWeight: 600 }}>
                            {c.productCount} Товарів
                         </div>
                      </td>
                      <td>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.4rem' }}>
                          <button 
                            className="btn btn-ghost"
                            style={{ color: '#64748b', fontSize: '0.75rem', fontWeight: 600, padding: '0 0.5rem', height: '32px' }}
                            onClick={() => openEdit(c)}
                            title="Редагувати"
                          >
                            <Pencil size={16} />
                          </button>
                          <button 
                            className="btn btn-ghost"
                            style={{ color: '#dc2626', fontSize: '0.75rem', fontWeight: 600, padding: '0 0.5rem', height: '32px' }}
                            onClick={() => handleDelete(c.id, c.productCount)}
                            disabled={deleteCategory.isPending}
                            title="Видалити"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TableFooter 
              page={page} 
              pageSize={pageSize} 
              totalCount={totalCount} 
              onPageChange={setPage} 
              onPageSizeChange={setPageSize} 
            />
          </>
        ) : (
          <div className="empty-state-container" style={{ padding: '6rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <p>Записів не знайдено</p>
            <button className="btn btn-primary" onClick={() => setIsModalOpen(true)} style={{ marginTop: '2rem' }}>
               Додати категорію
            </button>
          </div>
        )}
      </div>

      {isModalOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(8px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="card" style={{ width: '100%', maxWidth: '500px', padding: '2.5rem', background: '#fff', border: '1px solid #e2e8f0', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.15)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem' }}>
               <div>
                  <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0, color: '#1e293b', letterSpacing: '-0.025em' }}>
                    {editingCategory ? 'Редагування категорії' : 'Створення категорії'}
                  </h2>
                  <p style={{ fontSize: '0.875rem', color: '#64748b', marginTop: '0.25rem' }}>
                    {editingCategory ? 'Оновіть параметри існуючої категорії' : 'Додайте нову категорію товарів'}
                  </p>
               </div>
               <button onClick={() => setIsModalOpen(false)} className="btn btn-ghost" style={{ padding: '0.5rem', color: '#94a3b8', fontWeight: 700 }}>
                 <X size={20} />
               </button>
            </div>
            
            <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
              <div>
                <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Назва категорії</label>
                <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} placeholder="напр. Електроніка, Одяг..." required value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))} />
              </div>
              <div>
                <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Опис</label>
                <textarea 
                  className="input" 
                  placeholder="Додайте опис категорії..."
                  style={{ minHeight: '140px', resize: 'none', width: '100%', border: '1px solid #e2e8f0', lineHeight: 1.6 }}
                  value={form.description} 
                  onChange={e => setForm(f => ({...f, description: e.target.value}))} 
                />
              </div>
              <div style={{ display: 'flex', gap: '1.25rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
                <button type="button" className="btn btn-ghost" onClick={() => setIsModalOpen(false)}>Скасувати</button>
                <button className="btn btn-primary" type="submit" style={{ padding: '0 2rem' }} disabled={createCategory.isPending || updateCategory.isPending}>
                  <Check size={16} /> {createCategory.isPending || updateCategory.isPending ? 'Збереження...' : 'Зберегти'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
