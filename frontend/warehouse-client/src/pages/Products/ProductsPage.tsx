import React, { useState, useEffect } from 'react';
import {
  useProducts, useDeleteProduct, useCreateProduct, useUpdateProduct,
  useCategories, useProductFullDetail
} from '../../hooks/queries';
import { ProductSummary } from '../../types';
import { useDebounce } from '../../hooks/useDebounce';
import toast from 'react-hot-toast';
import {
  Search, Plus, Filter, X, Box, Info, Package,
  Eye, Pencil, Trash, Tag, Layers, Activity,
  ShieldAlert, Calendar, Share2, ExternalLink,
  ChevronRight, Calculator, FileText,
  AlertTriangle, ShieldCheck, MapPin, Check, Clock
} from 'lucide-react';
import TableSkeleton from '../../components/TableSkeleton';
import { extractError } from '../../utils/formatters';
import TableFooter from '../../components/TableFooter';
import { format } from 'date-fns';

function ProductDetailsModal({ productId, onClose }: { productId: number, onClose: () => void }) {
  const { data, isLoading } = useProductFullDetail(productId);
  const [showEmptyEntities, setShowEmptyEntities] = useState(false);

  if (isLoading) return (
    <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.4)', zIndex: 3000, display: 'flex', alignItems: 'center', justifyContent: 'center', backdropFilter: 'blur(8px)' }}>
       <div className="spinner"></div>
    </div>
  );

  if (!data) return null;

  const { product, stock = [], batches = [] } = data;
  const totalStock = (stock || []).reduce((acc: number, s: any) => acc + (s.totalQty || s.quantity || 0), 0);
  const isLowStock = totalStock <= product.minStockLevel;

  const filteredStock = showEmptyEntities ? stock : stock.filter((s: any) => (s.quantity || 0) > 0);
  const filteredBatches = showEmptyEntities ? batches : batches.filter((b: any) => (b.quantity || 0) > 0);
  const activeBatchesCount = batches.filter((b: any) => (b.quantity || 0) > 0).length;

  return (
    <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(8px)', zIndex: 3000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div className="card" style={{ width: '100%', maxWidth: '1000px', margin: '1rem', position: 'relative', maxHeight: '90vh', overflowY: 'auto', padding: '3rem', background: '#fff', border: '1px solid #e2e8f0', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.15)' }}>
        <button onClick={onClose} className="btn btn-ghost" style={{ position: 'absolute', top: '1.5rem', right: '1.5rem', padding: '0.5rem', color: '#94a3b8' }}>
          <X size={24} />
        </button>
        
        <div style={{ marginBottom: '3rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '2rem', marginBottom: '1.5rem' }}>
            <div style={{ width: '80px', height: '80px', background: '#f8fafc', color: '#64748b', borderRadius: '16px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #e2e8f0' }}>
               <Package size={40} />
            </div>
            <div>
               <h2 style={{ fontSize: '2.25rem', fontWeight: 800, margin: 0, color: '#1e293b', letterSpacing: '-0.025em' }}>{product.name}</h2>
               <div style={{ display: 'flex', gap: '2rem', fontSize: '0.875rem', marginTop: '0.75rem' }}>
                 <span style={{ color: '#64748b' }}>Артикул: <strong style={{color: '#1e293b'}}>{product.sku}</strong></span>
                <span style={{ color: '#64748b' }}>Категорія: <strong style={{color: '#1e293b'}}>{product.category.name}</strong></span>
                {product.barcode && <span style={{ color: '#64748b' }}>Штрихкод: <strong style={{color: '#1e293b'}}>{product.barcode}</strong></span>}
               </div>
            </div>
          </div>
        </div>

        <div className="grid-responsive" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1.5rem', marginBottom: '3rem' }}>
           <div className="card" style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '0.65rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 800, marginBottom: '0.75rem', letterSpacing: '0.05em' }}>Загальний залишок</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: isLowStock ? '#dc2626' : '#1e293b' }}>
                {(totalStock ?? 0).toLocaleString()} <span style={{ fontSize: '1rem', fontWeight: 500, color: '#94a3b8' }}>{product.unit}</span>
              </div>
           </div>
           <div className="card" style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '0.65rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 800, marginBottom: '0.75rem', letterSpacing: '0.05em' }}>Мінімальний запас</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e293b' }}>
                {(product.minStockLevel ?? 0).toLocaleString()} <span style={{ fontSize: '1rem', fontWeight: 500, color: '#94a3b8' }}>{product.unit}</span>
              </div>
           </div>
           <div className="card" style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '0.65rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 800, marginBottom: '0.75rem', letterSpacing: '0.05em' }}>Об'єм одиниці (м³)</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e293b' }}>
                 {(product.unitVolume ?? 0).toLocaleString()} <span style={{ fontSize: '1rem', fontWeight: 500, color: '#94a3b8' }}>м³</span>
              </div>
           </div>
           <div className="card" style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '0.65rem', color: '#64748b', textTransform: 'uppercase', fontWeight: 800, marginBottom: '0.75rem', letterSpacing: '0.05em' }}>Активні партії</div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#2563eb' }}>
                {activeBatchesCount}
              </div>
           </div>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '3rem' }}>
          <div>
            <h3 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', color: '#1e293b' }}>
               <MapPin size={22} style={{ color: '#2563eb' }} /> Наявність на складах
            </h3>
            <div className="table-container" style={{ maxHeight: '400px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
              <table className="table-premium">
                <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
                  <tr>
                    <th>Склад</th>
                    <th>Комірка</th>
                    <th style={{ textAlign: 'right' }}>Кількість</th>
                    <th>Термін придатності</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStock.map((s: any, i: number) => (
                    <tr key={i} style={{ opacity: (s.quantity || 0) === 0 ? 0.5 : 1 }}>
                      <td><div style={{ fontWeight: 700, color: '#1e293b' }}>{s.warehouseName}</div></td>
                      <td><code style={{ fontSize: '0.8125rem', color: '#64748b' }}>{s.cellName}</code></td>
                      <td style={{ textAlign: 'right' }}><strong style={{ color: '#1e293b' }}>{(s.quantity ?? 0).toLocaleString()}</strong></td>
                      <td>
                         {s.expiryDate && !isNaN(new Date(s.expiryDate).getTime()) ? (
                           <span style={{ color: '#dc2626', fontWeight: 700, fontSize: '0.8125rem' }}>
                             {new Date(s.expiryDate).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })}
                           </span>
                         ) : <span style={{ color: '#94a3b8', fontSize: '0.8125rem' }}>—</span>}
                      </td>
                    </tr>
                  ))}
                  {stock.length === 0 && (
                     <tr>
                        <td colSpan={4} style={{ textAlign: 'center', padding: '4rem', color: '#94a3b8' }}>
                           Запасів на складах не знайдено.
                        </td>
                     </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div>
             <h3 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem', color: '#1e293b' }}>
                <Clock size={22} style={{ color: '#2563eb' }} /> Список партій <span style={{ fontSize: '0.875rem', fontWeight: 600, color: '#64748b' }}>(активних: {activeBatchesCount} із {batches.length})</span>
             </h3>
             <div style={{ marginBottom: '1.25rem' }}>
               <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.875rem', color: '#475569', cursor: 'pointer' }}>
                 <input 
                   type="checkbox" 
                   checked={showEmptyEntities} 
                   onChange={(e) => setShowEmptyEntities(e.target.checked)}
                   style={{ accentColor: '#2563eb', cursor: 'pointer' }}
                 />
                 Показати вичерпані партії
               </label>
             </div>
             
             <div className="table-container" style={{ maxHeight: '400px', overflowY: 'auto', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
               <table className="table-premium">
                 <thead style={{ position: 'sticky', top: 0, zIndex: 10 }}>
                   <tr>
                     <th>Партія №</th>
                     <th style={{ textAlign: 'right' }}>Кількість</th>
                     <th style={{ textAlign: 'right' }}>Ціна закупки</th>
                     <th>Статус</th>
                   </tr>
                 </thead>
                  <tbody>
                    {filteredBatches.map((b: any) => {
                      const qty = b.quantity || 0;
                      let statusBadge = null;
                      if (qty === 0) {
                        statusBadge = <span style={{ fontSize: '0.75rem', fontWeight: 700, background: '#f8fafc', padding: '0.25rem 0.5rem', borderRadius: '4px', border: '1px solid #e2e8f0', color: '#64748b' }}>Вичерпано</span>;
                      } else if (b.expiryDate && !isNaN(new Date(b.expiryDate).getTime())) {
                        const today = new Date();
                        today.setHours(0, 0, 0, 0);
                        const expDate = new Date(b.expiryDate);
                        expDate.setHours(0, 0, 0, 0);
                        const diffTime = expDate.getTime() - today.getTime();
                        if (diffTime < 0) {
                          statusBadge = <span style={{ fontSize: '0.75rem', fontWeight: 700, background: '#fef2f2', padding: '0.25rem 0.5rem', borderRadius: '4px', border: '1px solid #fecaca', color: '#dc2626' }}>Прострочено</span>;
                        } else if (diffTime < 30 * 24 * 60 * 60 * 1000) {
                          statusBadge = <span style={{ fontSize: '0.75rem', fontWeight: 700, background: '#fffbeb', padding: '0.25rem 0.5rem', borderRadius: '4px', border: '1px solid #fde68a', color: '#d97706' }}>Спливає</span>;
                        } else {
                          statusBadge = <span style={{ fontSize: '0.75rem', fontWeight: 700, background: '#ecfdf5', padding: '0.25rem 0.5rem', borderRadius: '4px', border: '1px solid #a7f3d0', color: '#059669' }}>OK</span>;
                        }
                      }

                      return (
                        <tr key={b.id} style={{ opacity: qty === 0 ? 0.5 : 1 }}>
                          <td><span style={{ fontWeight: 600, color: '#94a3b8' }}># {b.id}</span></td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: '#1e293b' }}>{qty.toLocaleString()}</td>
                          <td style={{ textAlign: 'right' }}>
                              <div style={{ fontWeight: 700, color: '#15803d' }}>{(b.purchasePrice ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })} ₴</div>
                          </td>
                          <td>{statusBadge}</td>
                        </tr>
                      );
                    })}
                  </tbody>
               </table>
             </div>

             <div className="card" style={{ marginTop: '2.5rem', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <h4 style={{ fontSize: '0.65rem', fontWeight: 800, marginBottom: '0.75rem', textTransform: 'uppercase', color: '#64748b', letterSpacing: '0.05em' }}>Технічний опис</h4>
                <p style={{ color: '#1e293b', fontSize: '0.9375rem', lineHeight: 1.6, margin: 0 }}>
                  {product.description || "Опис відсутній."}
                </p>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProductsPage() {
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10); // Standardized density: 10
  const [filterCategory, setFilterCategory] = useState<number | undefined>(undefined);
  const [filterStatus, setFilterStatus] = useState<string>('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [viewingProduct, setViewingProduct] = useState<number | null>(null);

  const { data, isFetching } = useProducts(page, pageSize, filterCategory, debouncedSearch, filterStatus || undefined);
  const { data: rawCategories } = useCategories(1, 200);

  const productItems = data?.items || [];
  const totalCount = data?.totalCount || 0;
  const categoryItems = rawCategories?.items || [];

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, filterCategory, filterStatus]);

  const createProduct = useCreateProduct();
  const updateProduct = useUpdateProduct();
  const deleteProduct = useDeleteProduct();

  const [form, setForm] = useState({
    name: '', sku: '', barcode: '', unit: 'pcs', unitVolume: '', minStockLevel: '', categoryId: '', description: ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.categoryId) {
      toast.error('Потрібно вибрати категорію.');
      return;
    }
    try {
      if (editingProduct) {
        await updateProduct.mutateAsync({
          id: editingProduct.id,
          data: {
            name: form.name,
            sku: form.sku,
            barcode: form.barcode || null,
            unit: form.unit,
            unitVolume: Number(form.unitVolume) || 0,
            minStockLevel: Number(form.minStockLevel) || 0,
            categoryId: Number(form.categoryId),
            description: form.description || null
          }
        });
        setEditingProduct(null);
        toast.success('Товар оновлено.');
      } else {
        await createProduct.mutateAsync({
          name: form.name,
          sku: form.sku,
          barcode: form.barcode || null,
          unit: form.unit,
          unitVolume: Number(form.unitVolume) || 0,
          minStockLevel: Number(form.minStockLevel) || 0,
          categoryId: Number(form.categoryId),
          description: form.description || null
        });
        setIsCreateModalOpen(false);
        toast.success("Товар створено.");
      }
      setForm({ name: '', sku: '', barcode: '', unit: 'pcs', unitVolume: '', minStockLevel: '', categoryId: '', description: '' });
    } catch (err: any) {
      toast.error(extractError(err, 'Спроба збереження завершилась помилкою.'));
    }
  };

  const openEdit = (p: ProductSummary) => {
    setEditingProduct(p);
    setForm({
      name: p.name, 
      sku: p.sku, 
      barcode: '', // Barcode not in summary, user can edit or we keep empty
      unit: p.unit.toLowerCase(),
      unitVolume: p.unitVolume?.toString() || '0', 
      minStockLevel: p.minStockLevel?.toString() || '0',
      categoryId: p.categoryId?.toString() || '', 
      description: '' // Description not in summary
    });
    setIsCreateModalOpen(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Видалити цей товар? Усі пов'язані дані будуть видалені.")) return;
    try {
      await deleteProduct.mutateAsync(id);
      toast.success('Товар видалено.');
    } catch (err: any) {
      toast.error(extractError(err, 'Не вдалося видалити товар.'));
    }
  };

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', color: '#1e293b' }}>
      <div className="page-header" style={{ marginBottom: '2.5rem' }}>
        <div>
          <h1 className="page-title" style={{ color: '#1e293b' }}>Каталог товарів</h1>
          <p style={{ color: '#64748b', fontSize: '1rem', marginTop: '0.5rem' }}>
            Управління <strong>{totalCount} товарами</strong> у глобальному каталозі.
          </p>
        </div>
        
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          <button className="btn btn-primary" onClick={() => { setEditingProduct(null); setForm({ name: '', sku: '', barcode: '', unit: 'pcs', unitVolume: '', minStockLevel: '', categoryId: '', description: '' }); setIsCreateModalOpen(true); }}>
            <Plus size={18} /> Додати товар
          </button>
        </div>
      </div>

      <div className="filter-bar" style={{ marginBottom: '2.5rem', border: '1px solid #e2e8f0' }}>
          <div style={{ flex: 1, minWidth: '250px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Пошук товарів</label>
            <div style={{ position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input 
                className="filter-input" 
                placeholder="Пошук за назвою або артикулом..." 
                style={{ paddingLeft: '32px', border: '1px solid #e2e8f0' }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
         </div>
          <div style={{ flexShrink: 0, width: '200px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Категорія</label>
            <select className="filter-input" style={{ border: '1px solid #e2e8f0' }} value={filterCategory ?? ''} onChange={(e) => setFilterCategory(e.target.value ? Number(e.target.value) : undefined)}>
              <option value="">Весь каталог</option>
              {categoryItems.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
         </div>
         <div style={{ flexShrink: 0, width: '200px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Статус запасів</label>
            <select className="filter-input" style={{ border: '1px solid #e2e8f0' }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
              <option value="">Усі стани</option>
              <option value="OK">Оптимально</option>
              <option value="Low">Низький запас</option>
            </select>
         </div>
         <div style={{ display: 'flex', alignItems: 'flex-end', height: '100%', paddingBottom: '0.125rem' }}>
            {(search || filterCategory !== undefined || filterStatus !== '') && (
              <button 
                className="filter-btn-clear" 
                onClick={() => { setFilterCategory(undefined); setFilterStatus(''); setSearch(''); }}
                style={{ fontSize: '0.8125rem', color: '#64748b' }}
              >
                Скинути
              </button>
            )}
         </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden', border: '1px solid #e2e8f0' }}>
        {isFetching && (!data || productItems.length === 0) ? (
          <TableSkeleton rows={10} />
        ) : productItems.length > 0 ? (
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
                    <th>Назва товару</th>
                    <th>Артикул</th>
                    <th>Категорія</th>
                    <th>Наявність</th>
                    <th style={{ textAlign: 'right' }}>Об'єм одиниці</th>
                    <th style={{ textAlign: 'right' }}>Дії</th>
                  </tr>
                </thead>
                <tbody>
                  {productItems.map((p: any) => (
                    <tr key={p.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                          <div style={{ width: '40px', height: '40px', background: '#f8fafc', color: '#64748b', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #e2e8f0' }}>
                            <Package size={20} />
                          </div>
                          <div style={{ minWidth: 0 }}>
                              <div className="truncate" style={{ fontWeight: 700, color: '#1e293b', maxWidth: '250px' }}>{p.name}</div>
                              <div style={{ fontSize: '0.75rem', color: '#94a3b8' }}>Одиниця виміру: {p.unit.toUpperCase()}</div>
                          </div>
                        </div>
                      </td>
                      <td><code style={{ fontSize: '0.875rem', color: '#1e293b', fontWeight: 700 }}>{p.sku}</code></td>
                      <td>
                        <div style={{ fontSize: '0.875rem', color: '#64748b' }}>
                          {p.category}
                        </div>
                      </td>
                      <td>
                        {p.isExpired 
                          ? <span className="badge" style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fee2e2', fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase' }}>Прострочено</span>
                          : p.isLowStock
                          ? <span className="badge" style={{ background: '#fffbeb', color: '#d97706', border: '1px solid #fef3c7', fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase' }}>Низький запас</span>
                          : <span className="badge" style={{ background: '#f0fdf4', color: '#15803d', border: '1px solid #dcfce7', fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase' }}>Оптимально</span>}
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 700, color: '#1e293b' }}>
                         {p.unitVolume} <span style={{ fontSize: '0.75rem', fontWeight: 500, color: '#94a3b8' }}>м³</span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
                          <button className="btn btn-ghost" onClick={() => setViewingProduct(p.id)} title="Деталі" style={{ color: '#64748b' }}><Eye size={16} /></button>
                          <button className="btn btn-ghost" onClick={() => openEdit(p)} title="Редагувати" style={{ color: '#64748b' }}><Pencil size={16} /></button>
                          <button className="btn btn-ghost" onClick={() => handleDelete(p.id)} disabled={deleteProduct.isPending} title="Видалити" style={{ color: '#dc2626' }}><Trash size={16} /></button>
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
            <Package size={48} style={{ color: '#94a3b8', opacity: 0.2, marginBottom: '1.5rem' }} />
            <div className="empty-state-message" style={{ color: '#94a3b8' }}>Товарів за вибраними параметрами не знайдено.</div>
          </div>
        )}
      </div>

      {isCreateModalOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(8px)', zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="card" style={{ width: '100%', maxWidth: '800px', padding: '2.5rem', background: '#fff', border: '1px solid #e2e8f0', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.15)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem' }}>
               <div>
                  <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0, color: '#1e293b', letterSpacing: '-0.025em' }}>
                    {editingProduct ? 'Редагування товару' : 'Створення товару'}
                  </h2>
                  <p style={{ fontSize: '0.875rem', color: '#64748b', marginTop: '0.25rem' }}>{editingProduct ? 'Оновіть характеристики існуючого товару.' : 'Зареєструйте новий товар у системі.'}</p>
               </div>
               <button onClick={() => setIsCreateModalOpen(false)} className="btn btn-ghost" style={{ padding: '0.5rem', color: '#94a3b8' }}><X size={24} /></button>
            </div>

            <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2rem' }}>
              <div style={{ gridColumn: 'span 2' }}>
                <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Назва товару</label>
                <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} required value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))} placeholder="Комерційна назва..." />
              </div>
              <div>
                   <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Артикул (SKU)</label>
                <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} required value={form.sku} onChange={e => setForm(f => ({...f, sku: e.target.value}))} placeholder="Логічний ідентифікатор" />
              </div>
              <div>
                <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Категорія</label>
                <select className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} required value={form.categoryId} onChange={e => setForm(f => ({...f, categoryId: e.target.value}))}>
                  <option value="">Виберіть категорію</option>
                  {categoryItems.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Одиниця виміру</label>
                <select className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} value={form.unit} onChange={e => setForm(f => ({...f, unit: e.target.value}))}>
                   {[{v:'шт',k:'pcs'}, {v:'кг',k:'kg'}, {v:'м³',k:'m3'}, {v:'м',k:'meters'}, {v:'палети',k:'pallets'}, {v:'ящики',k:'boxes'}].map(u => <option key={u.k} value={u.k}>{u.v}</option>)}
                </select>
              </div>
              <div>
                <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Мінімальний запас</label>
                <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} type="number" step="1" min="0" value={form.minStockLevel} onChange={e => setForm(f => ({...f, minStockLevel: e.target.value}))} />
              </div>
              <div>
                  <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Об'єм одиниці (м³)</label>
                  <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} type="number" step="0.001" min="0" value={form.unitVolume} onChange={e => setForm(f => ({...f, unitVolume: e.target.value}))} />
              </div>
              <div>
                 <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Штрихкод</label>
                 <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} value={form.barcode} onChange={e => setForm(f => ({...f, barcode: e.target.value}))} placeholder="GTIN / EAN" />
              </div>
              <div style={{ gridColumn: 'span 2' }}>
                <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Опис товару</label>
                <textarea className="input" style={{ width: '100%', minHeight: '120px', resize: 'vertical', border: '1px solid #e2e8f0', lineHeight: 1.6 }} value={form.description} onChange={e => setForm(f => ({...f, description: e.target.value}))} placeholder="Технічні характеристики товару..." />
              </div>
              <div style={{ display: 'flex', gap: '1.25rem', justifyContent: 'flex-end', marginTop: '2rem', gridColumn: 'span 2' }}>
                <button type="button" className="btn btn-ghost" onClick={() => setIsCreateModalOpen(false)}>Скасувати</button>
                <button className="btn btn-primary" type="submit" style={{ padding: '0 2rem' }} disabled={createProduct.isPending || updateProduct.isPending}>
                   {createProduct.isPending || updateProduct.isPending ? 'Поширення...' : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                         <Check size={18} />
                         <span>{editingProduct ? 'Зберегти зміни' : 'Виконати реєстрацію'}</span>
                      </div>
                   )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {viewingProduct && <ProductDetailsModal productId={viewingProduct} onClose={() => setViewingProduct(null)} />}
    </div>
  );
}
