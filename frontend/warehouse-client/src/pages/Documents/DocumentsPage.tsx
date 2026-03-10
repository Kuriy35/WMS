import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDocuments, useCompleteDocument, useCancelDocument, useDeleteDocument, useWarehouses } from '../../hooks/queries';
import { useDebounce } from '../../hooks/useDebounce';
import { format } from 'date-fns';
import { uk } from 'date-fns/locale';
import toast from 'react-hot-toast';
import { 
  CheckCircle2, XCircle, Filter, 
  Search, Plus, FileText, ArrowRight, 
  ArrowLeftRight, Download, Inbox, 
  RefreshCw, ClipboardList, Clock, User, Warehouse,
  Zap, ShieldCheck, Activity, Layers, ListFilter,
  ArrowUpRight, ArrowDownLeft, X, Terminal, 
  Binary, Scan, Fingerprint, MapPinned, Cpu, Boxes, Box,
  ChevronRight, Radio, Laptop, Signal, ShieldAlert,
  Edit, Trash, Check, Info, Eye, ShieldQuestion, AlertCircle
} from 'lucide-react';
import TableSkeleton from '../../components/TableSkeleton';
import TableFooter from '../../components/TableFooter';
import { extractError } from '../../utils/formatters';

const STATUS_CONFIG: Record<string, { label: string, icon: any, class: string }> = { 
  draft: { label: 'Чернетка', icon: Clock, class: 'badge-warning' }, 
  completed: { label: 'Завершено', icon: CheckCircle2, class: 'badge-completed' }, 
  cancelled: { label: 'Скасовано', icon: XCircle, class: 'badge-cancelled' } 
};

const TYPE_CONFIG: Record<string, { label: string, icon: any, class: string }> = {
  inbound: { label: 'Прихід', icon: ArrowDownLeft, class: 'text-success' },
  outbound: { label: 'Відвантаження', icon: ArrowUpRight, class: 'text-danger' },
  transfer: { label: 'Переміщення', icon: ArrowLeftRight, class: 'text-primary' },
  write_off: { label: 'Списання', icon: X, class: 'text-warning' },
  writeoff: { label: 'Списання', icon: X, class: 'text-warning' }
};

export default function DocumentsPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10); // Standardized density: 10
  
  const [type, setType] = useState<string>('');
  const [status, setStatus] = useState<string>('');
  const [warehouseId, setWarehouseId] = useState<string>('');

  const { data, isFetching } = useDocuments(
    page, 
    pageSize, 
    debouncedSearch, 
    type || undefined, 
    status || undefined, 
    warehouseId ? Number(warehouseId) : undefined
  );

  const { data: warehousesList } = useWarehouses(1, 100);
  const warehouses = warehousesList?.items || [];

  const completeDoc = useCompleteDocument();
  const cancelDoc = useCancelDocument();
  const deleteDoc = useDeleteDocument();

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, type, status, warehouseId]);

  const handleComplete = async (id: number) => {
    if (!confirm('Завершити цей документ? Ця операція оновить залишки на складі.')) return;
    try {
      await completeDoc.mutateAsync(id);
      toast.success('Документ завершено.');
    } catch (err: any) {
      toast.error(extractError(err, 'Не вдалося завершити документ.'));
    }
  };

  const handleCancel = async (id: number) => {
    if (!confirm('Скасувати цей складський документ?')) return;
    try {
      await cancelDoc.mutateAsync(id);
      toast.success('Документ скасовано.');
    } catch (err: any) {
      toast.error(extractError(err, 'Не вдалося скасувати документ.'));
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Видалити цей документ зі списку?')) return;
    try {
      await deleteDoc.mutateAsync(id);
      toast.success('Запис видалено.');
    } catch (err: any) {
      toast.error(extractError(err, 'Не вдалося видалити запис.'));
    }
  };

  const docItems = data?.items || [];
  const totalCount = data?.totalCount || 0;

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', color: '#1e293b' }}>
      <div className="page-header" style={{ marginBottom: '2.5rem' }}>
        <div>
          <h1 className="page-title" style={{ color: '#1e293b' }}>Список документів</h1>
          <p style={{ color: '#64748b', fontSize: '1rem', marginTop: '0.5rem' }}>
            Всього <strong>{totalCount} документів</strong>.
          </p>
        </div>
        
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <button className="btn btn-primary" onClick={() => navigate('/documents/new')}>
            <Plus size={18} /> Створити документ
          </button>
        </div>
      </div>

      <div className="filter-bar" style={{ marginBottom: '2.5rem', border: '1px solid #e2e8f0' }}>
         <div style={{ flex: 1, minWidth: '250px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Пошук документа</label>
            <div style={{ position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input 
                className="filter-input" 
                placeholder="Введіть номер документа..." 
                style={{ paddingLeft: '32px', border: '1px solid #e2e8f0' }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
         </div>
         <div style={{ flexShrink: 0, width: '200px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Тип документа</label>
            <select className="filter-input" style={{ border: '1px solid #e2e8f0' }} value={type} onChange={e => setType(e.target.value)}>
              <option value="">Повний спектр</option>
              <option value="inbound">Прихід товарів</option>
              <option value="outbound">Відвантаження товарів</option>
              <option value="transfer">Міжскладське переміщення</option>
              <option value="write_off">Списання</option>
            </select>
         </div>
         <div style={{ flexShrink: 0, width: '200px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Статус</label>
            <select className="filter-input" style={{ border: '1px solid #e2e8f0' }} value={status} onChange={e => setStatus(e.target.value)}>
              <option value="">Усі стани</option>
              <option value="draft">Чернетка</option>
              <option value="completed">Завершений документ</option>
              <option value="cancelled">Анульований документ</option>
            </select>
         </div>
         <div style={{ flexShrink: 0, width: '200px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Склад</label>
            <select className="filter-input" style={{ border: '1px solid #e2e8f0' }} value={warehouseId} onChange={e => setWarehouseId(e.target.value)}>
              <option value="">Глобальна мережа</option>
              {warehouses.map((w: any) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </select>
         </div>
         <div style={{ display: 'flex', alignItems: 'flex-end', height: '100%', paddingBottom: '0.125rem' }}>
            {(search || type !== '' || status !== '' || warehouseId !== '') && (
              <button 
                className="filter-btn-clear" 
                onClick={() => { setType(''); setStatus(''); setWarehouseId(''); setSearch(''); }}
                style={{ fontSize: '0.8125rem', color: '#64748b' }}
              >
                Скинути
              </button>
            )}
         </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden', border: '1px solid #e2e8f0' }}>
        {isFetching && (!data || docItems.length === 0) ? (
          <TableSkeleton rows={10} />
        ) : docItems.length > 0 ? (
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
                    <th>Тип</th>
                    <th>Дата</th>
                    <th>Статус</th>
                    <th style={{ textAlign: 'right' }}>Дії</th>
                  </tr>
                </thead>
                <tbody>
                  {docItems.map((doc: any) => {
                    const s = STATUS_CONFIG[doc.status.toLowerCase()] || STATUS_CONFIG.draft;
                    const t = TYPE_CONFIG[doc.type.toLowerCase()] || { label: doc.type, icon: FileText, class: '' };
                    const isDraft = doc.status.toLowerCase() === 'draft';

                    return (
                      <tr key={doc.id}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                            <div style={{ width: '42px', height: '42px', borderRadius: '10px', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #e2e8f0' }} className={t.class}>
                              <t.icon size={20} />
                            </div>
                            <div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 800, color: '#1e293b', fontSize: '0.9375rem' }}>
                                   {t.label}
                                   {doc.type.toLowerCase() === 'write_off' && doc.notes && (() => {
                                      const m = doc.notes.match(/^(EXP|DMG|INV|DEF|WRT)/);
                                      if (!m) return null;
                                      const code = m[1];
                                      const icon = code === 'DMG' ? '🔴' : code === 'EXP' ? '🟡' : code === 'INV' ? '🔵' : '⚫';
                                      return (
                                        <span style={{ fontSize: '0.75rem', fontWeight: 700, background: '#f8fafc', padding: '0.1rem 0.4rem', borderRadius: '4px', border: '1px solid #e2e8f0', color: '#64748b' }}>
                                           {icon} {code}
                                        </span>
                                      );
                                   })()}
                                </div>
                                <div style={{ fontSize: '0.75rem', color: '#64748b', fontFamily: 'monospace', marginTop: '0.1rem' }}>{doc.number || doc.id}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: '0.875rem' }}>
                            {(() => {
                              const dateToUse = doc.date || doc.dateCreated;
                              if (dateToUse && !isNaN(new Date(dateToUse).getTime())) {
                                const d = new Date(dateToUse);
                                return (
                                  <>
                                    <div style={{ fontWeight: 700, color: '#1e293b' }}>{format(d, 'dd MMMM yyyy', { locale: uk })}</div>
                                    <div style={{ color: '#94a3b8', fontSize: '0.75rem', marginTop: '0.1rem' }}>{format(d, 'HH:mm')}</div>
                                  </>
                                );
                              }
                              return <span style={{ color: '#94a3b8' }}>Не вказано</span>;
                            })()}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', alignItems: 'flex-start' }}>
                            <span className={`badge ${s.class}`} style={{ gap: '0.5rem', fontWeight: 800, fontSize: '0.65rem' }}>
                              <s.icon size={12} />
                              {s.label.toUpperCase()}
                            </span>
                            {isDraft && doc.hasShortage && (
                              <span className="badge" style={{ background: '#fef2f2', color: '#ef4444', border: '1px solid #fecaca', fontWeight: 800, fontSize: '0.6rem', gap: '0.3rem', padding: '0.2rem 0.5rem' }}>
                                <AlertCircle size={10} /> ОЧІКУЄ ПОПОВНЕННЯ
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                            <button className="btn btn-ghost" onClick={() => navigate(`/documents/${doc.id}`)} title="Деталі" style={{ color: '#64748b', width: '36px', height: '36px', padding: 0 }}>
                              <Eye size={18} />
                            </button>
                            {isDraft && (
                              <>
                                <button 
                                  className="btn btn-ghost" 
                                  onClick={() => handleComplete(doc.id)} 
                                  disabled={completeDoc.isPending || doc.hasShortage} 
                                  title={doc.hasShortage ? "Неможливо завершити (нестача товару)" : "Завершити документ"} 
                                  style={{ color: '#10b981', width: '36px', height: '36px', padding: 0, opacity: doc.hasShortage ? 0.3 : 1, cursor: doc.hasShortage ? 'not-allowed' : 'pointer' }}
                                >
                                  <CheckCircle2 size={18} />
                                </button>
                                <button className="btn btn-ghost" onClick={() => handleCancel(doc.id)} disabled={cancelDoc.isPending} title="Скасувати документ" style={{ color: '#f59e0b', width: '36px', height: '36px', padding: 0 }}>
                                  <XCircle size={18} />
                                </button>
                              </>
                            )}
                            <button className="btn btn-ghost" onClick={() => handleDelete(doc.id)} disabled={deleteDoc.isPending} title="Видалити запис" style={{ color: '#ef4444', width: '36px', height: '36px', padding: 0 }}>
                              <Trash size={18} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div style={{ borderTop: '1px solid #e2e8f0' }}>
               <TableFooter page={page} pageSize={pageSize} totalCount={totalCount} onPageChange={setPage} onPageSizeChange={setPageSize} />
            </div>
          </>
        ) : (
          <div className="empty-state-container" style={{ padding: '8rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <FileText size={64} style={{ color: '#94a3b8', opacity: 0.15, marginBottom: '2rem' }} />
            <div style={{ color: '#94a3b8', fontSize: '1.125rem', fontWeight: 600 }}>Документів не знайдено.</div>
            <button className="btn btn-primary" onClick={() => navigate('/documents/new')} style={{ marginTop: '2.5rem', padding: '0.75rem 2.5rem' }}>
              Створити перший документ
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
