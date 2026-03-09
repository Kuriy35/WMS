import { useParams, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useInventory, useInventoryLines, useUpdateInventoryLine, useCompleteInventory, useCancelInventory } from '../../hooks/queries';
import toast from 'react-hot-toast';
import { 
  ArrowLeft, CheckCircle2, XCircle, Save, 
  ClipboardCheck, Warehouse as WarehouseIcon, 
  Clock, Calendar, User, FileText, AlertTriangle, 
  ChevronRight, Database, Activity, ShieldCheck,
  Zap, BarChart3, Calculator, Terminal, Binary,
  Scan, Fingerprint, MapPin, Cpu, Boxes, Box,
  ChevronLeft, Signal, ShieldAlert, Radio, Laptop,
  Edit3, PenTool, Hash, Info, Edit, Trash
} from 'lucide-react';
import TableFooter from '../../components/TableFooter';
import { format } from 'date-fns';

export default function InventoryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const invId = Number(id);
  const navigate = useNavigate();

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const { data: inv, isLoading: isInvLoading } = useInventory(invId);
  const { data: linesData, isFetching: isLinesFetching } = useInventoryLines(invId, page, pageSize);

  const updateLine = useUpdateInventoryLine();
  const complete = useCompleteInventory();
  const cancelInv = useCancelInventory();

  const [editing, setEditing] = useState<Record<number, string>>({});

  const isEditable = inv?.status?.toLowerCase() === 'in_progress' || inv?.status?.toLowerCase() === 'inprogress';
  const lines = linesData?.items || [];
  const totalCount = linesData?.totalCount || 0;

  const handleComplete = async () => {
    if (!confirm('Виконати синхронізацію протоколу? Це назавжди зафіксує коригування розбіжностей у системному реєстрі.')) return;
    try {
      await complete.mutateAsync(invId);
      toast.success('Протокол синхронізовано.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Помилка протоколу синхронізації.');
    }
  };

  const handleCancel = async () => {
    if (!confirm('Анулювати цю сесію аудиту? Усі незафіксовані дані будуть видалені.')) return;
    try {
      await cancelInv.mutateAsync(invId);
      toast.success('Сесію аудиту анульовано.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Помилка протоколу анулювання.');
    }
  };

  const handleSaveLine = async (lineId: number, actualQty: number) => {
    try {
      await updateLine.mutateAsync({ inventoryId: invId, lineId, actualQty });
      toast.success('Залишок збережено.');
      setEditing(prev => {
        const next = { ...prev };
        delete next[lineId];
        return next;
      });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Persistence failure.');
    }
  };

  const getStatusClass = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'in_progress':
      case 'inprogress': return 'badge-warning';
      case 'completed': return 'badge-completed';
      case 'cancelled': return 'badge-cancelled';
      default: return 'badge-default';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'in_progress':
      case 'inprogress': return 'ПРОТОКОЛ_АКТИВНИЙ';
      case 'completed': return 'СИНХРОНІЗАЦІЯ_УСПІШНА';
      case 'cancelled': return 'АНУЛЬОВАНО';
      default: return status?.toUpperCase() || 'ПОМИЛКА_ДАНИХ';
    }
  };

  if (isInvLoading && !inv) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: '2rem' }}>
       <div style={{ position: 'relative' }}>
          <div className="spinner" style={{ width: '80px', height: '80px' }}></div>
          <Scan size={32} style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)', color: '#64748b' }} />
       </div>
       <div style={{ textAlign: 'center' }}>
          <h2 style={{ fontSize: '1.25rem', fontWeight: 950, margin: 0, textTransform: 'uppercase', letterSpacing: '4px', color: '#1e293b' }}>СИНХРОНІЗАЦІЯ_ПОТОКУ_АУДИТУ</h2>
          <p style={{ color: '#64748b', fontSize: '0.9rem', fontWeight: 700, marginTop: '1rem', letterSpacing: '1px' }}>Доступ до розподіленого фізичного реєстру...</p>
       </div>
    </div>
  );

  if (!inv) return (
     <div className="card" style={{ padding: '6rem 4rem', textAlign: 'center', maxWidth: '600px', margin: '6rem auto', border: '1px solid #e2e8f0' }}>
        <ShieldAlert size={80} style={{ color: '#ef4444', opacity: 0.2, marginBottom: '2.5rem', margin: '0 auto' }} />
        <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e293b', marginBottom: '1rem' }}>Протокол аудиту відсутній</h2>
        <p style={{ color: '#64748b', fontSize: '1.125rem', lineHeight: 1.6 }}>Протокол аудиту <span style={{ fontWeight: 800 }}>#{id}</span> не вдалося отримати з основного реєстру.</p>
        <button className="btn btn-ghost" style={{ marginTop: '2.5rem', border: '1px solid #e2e8f0' }} onClick={() => navigate('/inventories')}>
           <ArrowLeft size={18} /> Переглянути аудити
        </button>
     </div>
  );

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', color: '#1e293b' }}>
      <div className="page-header" style={{ marginBottom: '3rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          <button className="btn btn-ghost" onClick={() => navigate('/inventories')} style={{ padding: '0.5rem', width: '48px', height: '48px', border: '1px solid #e2e8f0', borderRadius: '12px' }}>
            <ArrowLeft size={24} style={{ color: '#64748b' }} />
          </button>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
               <h1 className="page-title" style={{ color: '#1e293b', fontWeight: 900 }}>Протокол аудиту інвентаризації #{id}</h1>
               <span className={`badge ${getStatusClass(inv.status)}`} style={{ gap: '0.5rem', fontWeight: 800, padding: '0.4rem 0.8rem' }}>
                 <Signal size={14} className={isEditable ? 'pulse' : ''} /> {getStatusLabel(inv.status)}
               </span>
            </div>
            <div style={{ display: 'flex', gap: '2rem', fontSize: '0.9375rem', marginTop: '0.5rem' }}>
               <span style={{ color: '#64748b', display: 'flex', alignItems: 'center', gap: '0.625rem', fontWeight: 600 }}><MapPin size={18} style={{ color: '#94a3b8' }} /> {inv.warehouseName}</span>
               <span style={{ color: '#64748b', display: 'flex', alignItems: 'center', gap: '0.625rem', fontWeight: 600 }}><Calculator size={18} style={{ color: '#94a3b8' }} /> Стандартний режим роботи</span>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '1rem' }}>
          {isEditable && (
            <>
              <button className="btn btn-primary" onClick={handleComplete} disabled={complete.isPending} style={{ padding: '0.75rem 1.5rem', fontWeight: 800 }}>
                <CheckCircle2 size={18} /> Синхронізувати фізичний реєстр
              </button>
              <button className="btn btn-ghost" onClick={handleCancel} disabled={cancelInv.isPending} style={{ color: '#ef4444', border: '1px solid #fee2e2', padding: '0.75rem 1.25rem' }}>
                <XCircle size={18} /> Анулювати сесію
              </button>
            </>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 400px', gap: '3rem' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '3rem' }}>
          <div className="card" style={{ padding: '2.5rem', border: '1px solid #e2e8f0' }}>
             <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2.5rem' }}>
                <ShieldCheck size={24} style={{ color: '#10b981' }} />
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: '#1e293b' }}>Огляд інтелекту аудиту</h2>
             </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '2.5rem' }}>
               <div>
                  <label className="form-label" style={{ color: '#64748b', fontWeight: 800, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Відповідальний за огляд</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                     <div style={{ width: '48px', height: '48px', borderRadius: '12px', backgroundColor: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', border: '1px solid #e2e8f0' }}>
                       <User size={24} />
                     </div>
                     <div style={{ fontWeight: 800, color: '#1e293b', fontSize: '1rem' }}>{inv.createdBy}</div>
                  </div>
               </div>
               <div>
                  <label className="form-label" style={{ color: '#64748b', fontWeight: 800, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Початок сесії</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                     <div style={{ width: '48px', height: '48px', borderRadius: '12px', backgroundColor: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', border: '1px solid #e2e8f0' }}>
                       <Calendar size={24} />
                     </div>
                     <div style={{ fontWeight: 800, color: '#1e293b', fontSize: '1rem' }}>{format(new Date(inv.dateStarted), 'MMM dd, yyyy | HH:mm')}</div>
                  </div>
               </div>
               <div style={{ gridColumn: 'span 2' }}>
                  <label className="form-label" style={{ color: '#64748b', fontWeight: 800, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Примітки протоколу</label>
                  <div style={{ padding: '1.5rem', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0', minHeight: '80px' }}>
                     <div style={{ fontSize: '1rem', lineHeight: 1.6, color: inv.notes ? '#1e293b' : '#94a3b8', fontStyle: inv.notes ? 'italic' : 'normal' }}>
                       {inv.notes || 'Додаткові операційні примітки відсутні.'}
                     </div>
                  </div>
               </div>
            </div>
          </div>

          <div className="card" style={{ padding: 0, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
            {lines.length > 0 ? (
              <>
                <div className="table-scroll">
                  <table className="table-premium">
                    <thead>
                      <tr>
                        <th>Специфікація активу та сектор</th>
                        <th>Кількість у реєстрі</th>
                        <th>Фізична кількість</th>
                        <th>Стратегія дельти</th>
                        <th style={{ textAlign: 'right' }}>Дія</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lines.map((l: any) => {
                        const disc = l.discrepancy ?? 0;
                        const isModified = editing[l.id] !== undefined;
                        return (
                          <tr key={l.id}>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
                                <div style={{ width: '42px', height: '42px', borderRadius: '10px', backgroundColor: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontWeight: 800, fontSize: '0.8125rem', border: '1px solid #e2e8f0' }}>
                                    {l.cellName}
                                </div>
                                <div>
                                  <div style={{ fontWeight: 800, color: '#1e293b', fontSize: '0.9375rem' }}>{l.productName}</div>
                                  <div style={{ fontSize: '0.75rem', color: '#64748b', fontFamily: 'monospace', marginTop: '0.1rem' }}>ID: {l.sku}</div>
                                </div>
                              </div>
                            </td>
                            <td>
                              <span style={{ fontWeight: 800, fontSize: '1.125rem' }}>{(l.expectedQty ?? 0).toLocaleString()}</span>
                            </td>
                            <td>
                              <div style={{ position: 'relative', width: '130px' }}>
                                <input
                                  className="filter-input"
                                  style={{ 
                                    height: '42px',
                                    fontWeight: 900,
                                    backgroundColor: isEditable ? '#fff' : '#f8fafc',
                                    border: isModified ? '1px solid #1e293b' : '1px solid #e2e8f0',
                                    fontSize: '1rem',
                                    textAlign: 'center',
                                    borderRadius: '8px'
                                  }}
                                  type="number"
                                  min="0"
                                  disabled={!isEditable}
                                  value={editing[l.id] ?? (l.actualQty ?? '')}
                                  onChange={e => setEditing(prev => ({ ...prev, [l.id]: e.target.value }))}
                                />
                              </div>
                            </td>
                            <td>
                              <span style={{ 
                                fontWeight: 900,
                                fontSize: '1rem',
                                color: disc < 0 ? '#ef4444' : disc > 0 ? '#f59e0b' : '#10b981',
                                background: disc < 0 ? '#fef2f2' : disc > 0 ? '#fffbeb' : '#f0fdf4',
                                padding: '0.4rem 0.8rem',
                                borderRadius: '6px'
                              }}>
                                {disc > 0 ? `+${disc}` : disc}
                              </span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              {isModified && (
                                <button
                                  className="btn btn-primary btn-sm"
                                  style={{ padding: '0.4rem 1rem', fontWeight: 800 }}
                                  disabled={updateLine.isPending}
                                  onClick={() => handleSaveLine(l.id, parseFloat(editing[l.id] ?? l.actualQty ?? 0))}
                                >
                                  {updateLine.isPending ? <div className="spinner-sm"></div> : <><Save size={16} style={{ marginRight: '0.4rem' }} /> Зберегти</>}
                                </button>
                              )}
                              {!isModified && l.actualQty !== null && (
                                <span style={{ color: '#10b981', fontSize: '0.8125rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.4rem', justifyContent: 'flex-end' }}>
                                  <CheckCircle2 size={16} /> VERIFIED
                                </span>
                              )}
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
              !isLinesFetching && (
                <div className="empty-state-container" style={{ padding: '10rem 2rem', background: '#f8fafc' }}>
                  <ShieldAlert size={64} style={{ color: '#94a3b8', opacity: 0.2, marginBottom: '1.5rem' }} />
                   <div style={{ color: '#94a3b8', fontSize: '1.125rem', fontWeight: 700 }}>Жодних записів реєстру не ідентифіковано для цієї сесії аудиту.</div>
                </div>
              )
            )}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
           <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem', padding: '2.5rem', border: '1px solid #e2e8f0' }}>
              <div>
                 <div style={{ fontSize: '0.8125rem', textTransform: 'uppercase', fontWeight: 800, color: '#64748b', marginBottom: '1.25rem', letterSpacing: '0.1em' }}>Прогрес заповнення аудиту</div>
                 <div style={{ display: 'flex', alignItems: 'center', gap: '2rem' }}>
                    <div style={{ fontSize: '3.5rem', fontWeight: 950, color: '#1e293b', letterSpacing: '-0.02em', lineHeight: 1 }}>
                      {lines.length > 0 ? Math.round((lines.filter(l => l.actualQty !== null).length / lines.length) * 100) : 0}%
                    </div>
                    <div style={{ fontSize: '0.9375rem', lineHeight: 1.5, color: '#64748b' }}>
                       <div style={{ fontWeight: 800, color: '#1e293b' }}>{lines.filter(l => l.actualQty !== null).length} позицій</div>
                       опрацьовано з {totalCount} загальних записів
                    </div>
                 </div>
              </div>
              
              <div style={{ padding: '2rem', background: '#fef2f2', borderRadius: '16px', border: '1px solid #fee2e2' }}>
                 <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', color: '#b91c1c', fontWeight: 900, fontSize: '0.8125rem', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    <ShieldAlert size={18} /> Системні розбіжності
                 </div>
                 <div style={{ fontSize: '2rem', fontWeight: 950, display: 'flex', alignItems: 'baseline', gap: '0.75rem', color: '#b91c1c' }}>
                   {lines.filter(l => l.discrepancy !== 0 && l.discrepancy !== null).length}
                   <span style={{ fontWeight: 800, fontSize: '1rem', color: '#ef4444', textTransform: 'uppercase' }}>невідповідностей</span>
                 </div>
              </div>
           </div>
           
           <div className="card" style={{ padding: '2rem', border: '1px solid #e2e8f0', background: '#f8fafc' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.25rem' }}>
                 <Info size={22} style={{ color: '#1e293b' }} />
                 <span style={{ fontSize: '0.9375rem', fontWeight: 800, color: '#1e293b' }}>Інструкції для аудитора</span>
              </div>
              <p style={{ fontSize: '0.9375rem', color: '#64748b', margin: 0, lineHeight: 1.7, fontWeight: 500 }}>
                 Коригування розбіжностей будуть внесені до головного реєстру після фіналізації. Будь ласка, підтвердіть усі фізичні підрахунки фотодоказами, якщо це вимагається протоколами вузла.
              </p>
           </div>
        </div>
      </div>
    </div>
  );
}
