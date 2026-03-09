import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDocuments, useCompleteDocument, useCancelDocument, useDeleteDocument, useWarehouses } from '../../hooks/queries';
import { useDebounce } from '../../hooks/useDebounce';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { 
  CheckCircle2, Trash2, XCircle, Filter, 
  Search, Plus, FileText, ArrowRight, 
  ArrowLeftRight, Download, Inbox, 
  RefreshCw, ClipboardList, Clock, User, Warehouse,
  Zap, ShieldCheck, Activity, Layers, ListFilter,
  ArrowUpRight, ArrowDownLeft, X, Terminal, 
  Binary, Scan, Fingerprint, MapPinned, Cpu, Boxes, Box,
  ChevronRight, Radio, Laptop, Signal, ShieldAlert,
  Edit, Trash, Check, Info, Eye, ShieldQuestion
} from 'lucide-react';
import TableSkeleton from '../../components/TableSkeleton';
import TableFooter from '../../components/TableFooter';

const STATUS_CONFIG: Record<string, { label: string, icon: any, class: string }> = { 
  draft: { label: 'Чернетка', icon: Clock, class: 'badge-warning' }, 
  completed: { label: 'Завершено', icon: CheckCircle2, class: 'badge-completed' }, 
  cancelled: { label: 'Скасовано', icon: XCircle, class: 'badge-cancelled' } 
};

const TYPE_CONFIG: Record<string, { label: string, icon: any, class: string }> = {
  inbound: { label: 'Прихід', icon: ArrowDownLeft, class: 'text-success' },
  outbound: { label: 'Розхід', icon: ArrowUpRight, class: 'text-danger' },
  transfer: { label: 'Переміщення', icon: ArrowLeftRight, class: 'text-primary' },
  write_off: { label: 'Списання', icon: X, class: 'text-warning' }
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
    if (!confirm('Виконати фіналізацію цього логістичного протоколу? Ця операція синхронізує рівні запасів у реальному часі.')) return;
    try {
      await completeDoc.mutateAsync(id);
      toast.success('Протокол синхронізовано.');
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Не вдалося завершити протокол.');
    }
  };

  const handleCancel = async (id: number) => {
    if (!confirm('Припинити цей логістичний протокол? Скасування документа анулює послідовність транзакцій.')) return;
    try {
      await cancelDoc.mutateAsync(id);
      toast.success('Протокол анульовано.');
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Не вдалося анулювати протокол.');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Видалити цей транзакційний запис із логістичного реєстру?')) return;
    try {
      await deleteDoc.mutateAsync(id);
      toast.success('Запис видалено.');
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Не вдалося видалити запис.');
    }
  };

  const docItems = data?.items || [];
  const totalCount = data?.totalCount || 0;

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', color: '#1e293b' }}>
      <div className="page-header" style={{ marginBottom: '2.5rem' }}>
        <div>
          <h1 className="page-title" style={{ color: '#1e293b' }}>Логістичний транзакційний реєстр</h1>
          <p style={{ color: '#64748b', fontSize: '1rem', marginTop: '0.5rem' }}>
            Аудит <strong>{totalCount} стратегічних логістичних протоколів</strong> у ядрі.
          </p>
        </div>
        
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
          <button className="btn btn-primary" onClick={() => navigate('/documents/new')}>
            <Plus size={18} /> Почати ініціацію документа
          </button>
        </div>
      </div>

      <div className="filter-bar" style={{ marginBottom: '2.5rem', border: '1px solid #e2e8f0' }}>
         <div style={{ flex: 1, minWidth: '250px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Інтелект пошуку</label>
            <div style={{ position: 'relative' }}>
              <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input 
                className="filter-input" 
                placeholder="ID протоколу або індекс маніфесту..." 
                style={{ paddingLeft: '32px', border: '1px solid #e2e8f0' }}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
         </div>
         <div style={{ flexShrink: 0, width: '200px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Клас транзакції</label>
            <select className="filter-input" style={{ border: '1px solid #e2e8f0' }} value={type} onChange={e => setType(e.target.value)}>
              <option value="">Повний спектр</option>
              <option value="inbound">Прихід товарів</option>
              <option value="outbound">Розхід товарів</option>
              <option value="transfer">Міжскладське переміщення</option>
              <option value="write_off">Списання / Виведення</option>
            </select>
         </div>
         <div style={{ flexShrink: 0, width: '200px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Стан життєвого циклу</label>
            <select className="filter-input" style={{ border: '1px solid #e2e8f0' }} value={status} onChange={e => setStatus(e.target.value)}>
              <option value="">Усі стани</option>
              <option value="draft">Протокол-чернетка</option>
              <option value="completed">Завершений маніфест</option>
              <option value="cancelled">Анульований документ</option>
            </select>
         </div>
         <div style={{ flexShrink: 0, width: '200px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Логістичний вузол</label>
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
                    <th>Класифікація протоколу</th>
                    <th>Дата синхронізації</th>
                    <th>Контекст розподілу</th>
                    <th>Статус життєвого циклу</th>
                    <th style={{ textAlign: 'right' }}>Управління</th>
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
                                <div style={{ fontWeight: 800, color: '#1e293b', fontSize: '0.9375rem' }}>{t.label}</div>
                                <div style={{ fontSize: '0.75rem', color: '#64748b', fontFamily: 'monospace', marginTop: '0.1rem' }}>{doc.number}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: '0.875rem' }}>
                            {doc.date && !isNaN(new Date(doc.date).getTime()) ? (
                              <>
                                <div style={{ fontWeight: 700, color: '#1e293b' }}>{format(new Date(doc.date), 'dd MMM yyyy')}</div>
                                <div style={{ color: '#94a3b8', fontSize: '0.75rem', marginTop: '0.1rem' }}>{format(new Date(doc.date), 'HH:mm')}</div>
                              </>
                            ) : (
                              <span style={{ color: '#94a3b8' }}>ОЧІКУЄТЬСЯ</span>
                            )}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontSize: '0.875rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, color: '#1e293b' }}>
                                <Warehouse size={14} style={{ color: '#94a3b8' }} /> {doc.warehouseName}
                            </div>
                            <div style={{ color: '#64748b', marginTop: '0.2rem', fontSize: '0.8125rem' }}>
                                {doc.counterpartyName || 'Домен внутрішнього розподілу'}
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={`badge ${s.class}`} style={{ gap: '0.5rem', fontWeight: 800, fontSize: '0.65rem' }}>
                            <s.icon size={12} />
                            {s.label.toUpperCase()}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                            <button className="btn btn-ghost" onClick={() => navigate(`/documents/${doc.id}`)} title="Аналіз маніфесту" style={{ color: '#64748b', width: '36px', height: '36px', padding: 0 }}>
                              <Eye size={18} />
                            </button>
                            {isDraft && (
                              <>
                                <button className="btn btn-ghost" onClick={() => handleComplete(doc.id)} disabled={completeDoc.isPending} title="Синхронізувати протокол" style={{ color: '#10b981', width: '36px', height: '36px', padding: 0 }}>
                                  <CheckCircle2 size={18} />
                                </button>
                                <button className="btn btn-ghost" onClick={() => handleCancel(doc.id)} disabled={cancelDoc.isPending} title="Анулювати протокол" style={{ color: '#f59e0b', width: '36px', height: '36px', padding: 0 }}>
                                  <XCircle size={18} />
                                </button>
                              </>
                            )}
                            <button className="btn btn-ghost" onClick={() => handleDelete(doc.id)} disabled={deleteDoc.isPending} title="Видалити запис" style={{ color: '#ef4444', width: '36px', height: '36px', padding: 0 }}>
                              <Trash2 size={18} />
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
            <div style={{ color: '#94a3b8', fontSize: '1.125rem', fontWeight: 600 }}>У активному реєстрі не ідентифіковано жодного логістичного протоколу.</div>
            <button className="btn btn-primary" onClick={() => navigate('/documents/new')} style={{ marginTop: '2.5rem', padding: '0.75rem 2.5rem' }}>
              Ініціювати перший протокол
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
