import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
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
  Edit3, PenTool, Hash, Info, Edit, Trash, Check
} from 'lucide-react';
import TableFooter from '../../components/TableFooter';
import { format } from 'date-fns';
import { extractError, mapUnit } from '../../utils/formatters';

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
  const [localLines, setLocalLines] = useState<any[]>([]);

  useEffect(() => {
    if (linesData?.items) {
      setLocalLines(linesData.items);
    }
  }, [linesData]);

  const isEditable = inv?.status?.toLowerCase() === 'in_progress' || inv?.status?.toLowerCase() === 'inprogress';
  const totalCount = linesData?.totalCount || 0;

  const handleComplete = async () => {
    if (!confirm('Завершити перевірку? Це оновить залишки на складі.')) return;
    try {
      await complete.mutateAsync(invId);
      toast.success('Перевірку завершено.');
    } catch (err: any) {
      toast.error(extractError(err, 'Помилка завершення.'));
    }
  };

  const handleCancel = async () => {
    if (!confirm('Анулювати цю сесію аудиту? Усі незафіксовані дані будуть видалені.')) return;
    try {
      await cancelInv.mutateAsync(invId);
      toast.success('Перевірку скасовано.');
    } catch (err: any) {
      toast.error(extractError(err, 'Помилка скасування.'));
    }
  };

  const handleSaveLine = async (lineId: number, actualQty: number) => {
    try {
      await updateLine.mutateAsync({ inventoryId: invId, lineId, actualQty });
      toast.success('Залишок збережено.');
      
      // Update local state reactively
      setLocalLines(prev => prev.map(l => {
        if (l.id === lineId) {
          return { 
            ...l, 
            actualQty, 
            discrepancy: actualQty - (l.expectedQty || 0) 
          };
        }
        return l;
      }));

      setEditing(prev => {
        const next = { ...prev };
        delete next[lineId];
        return next;
      });
    } catch (err: any) {
      toast.error(extractError(err, 'Не вдалося зберегти дані.'));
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
      case 'inprogress': return 'У ПРОЦЕСІ';
      case 'completed': return 'ЗАВЕРШЕНО';
      case 'cancelled': return 'СКАСОВАНО';
      default: return status?.toUpperCase() || 'ПОМИЛКА';
    }
  };

  if (isInvLoading && !inv) return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', padding: '2rem' }}>
       <div className="page-header" style={{ marginBottom: '3rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
             <div style={{ width: '48px', height: '48px', background: '#f1f5f9', borderRadius: '12px', animation: 'pulse 2s infinite' }}></div>
             <div>
                <div style={{ width: '300px', height: '32px', background: '#f1f5f9', borderRadius: '8px', animation: 'pulse 2s infinite' }}></div>
                <div style={{ width: '200px', height: '20px', background: '#f1f5f9', borderRadius: '6px', animation: 'pulse 2s infinite', marginTop: '0.5rem' }}></div>
             </div>
          </div>
       </div>
       <div style={{ display: 'grid', gridTemplateColumns: '1fr 400px', gap: '3rem' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '3rem' }}>
             <div style={{ height: '300px', background: '#f8fafc', borderRadius: '16px', border: '1px solid #f1f5f9', animation: 'pulse 2s infinite' }}></div>
             <div style={{ height: '500px', background: '#f8fafc', borderRadius: '16px', border: '1px solid #f1f5f9', animation: 'pulse 2s infinite' }}></div>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
             <div style={{ height: '200px', background: '#f8fafc', borderRadius: '16px', border: '1px solid #f1f5f9', animation: 'pulse 2s infinite' }}></div>
             <div style={{ height: '150px', background: '#f8fafc', borderRadius: '16px', border: '1px solid #f1f5f9', animation: 'pulse 2s infinite' }}></div>
          </div>
       </div>
    </div>
  );

  if (!inv) return (
     <div className="card" style={{ padding: '6rem 4rem', textAlign: 'center', maxWidth: '600px', margin: '6rem auto', border: '1px solid #e2e8f0' }}>
        <ShieldAlert size={80} style={{ color: '#ef4444', opacity: 0.2, marginBottom: '2.5rem', margin: '0 auto' }} />
        <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e293b', marginBottom: '1rem' }}>Перевірку не знайдено</h2>
        <p style={{ color: '#64748b', fontSize: '1.125rem', lineHeight: 1.6 }}>Перевірку <span style={{ fontWeight: 800 }}>#{id}</span> не знайдено в системі.</p>
        <button className="btn btn-ghost" style={{ marginTop: '2.5rem', border: '1px solid #e2e8f0' }} onClick={() => navigate('/inventories')}>
           <ArrowLeft size={18} /> Повернутися до списку
        </button>
     </div>
  );

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', color: '#1e293b' }}>
      <div className="page-header" style={{ marginBottom: '3rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          <button className="btn btn-ghost" onClick={() => navigate('/inventories')} style={{ padding: '0.5rem', width: '48px', height: '48px', border: '1px solid #e2e8f0', borderRadius: '12px', background: '#fff' }}>
            <ArrowLeft size={24} style={{ color: '#64748b' }} />
          </button>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
               <h1 className="page-title" style={{ color: '#1e293b', fontWeight: 900 }}>Інвентаризація #{id}</h1>
               <span className={`badge ${getStatusClass(inv.status)}`} style={{ gap: '0.5rem', fontWeight: 800, padding: '0.4rem 0.8rem' }}>
                 <Signal size={14} className={isEditable ? 'pulse' : ''} /> {getStatusLabel(inv.status)}
               </span>
            </div>
            <div style={{ display: 'flex', gap: '2rem', fontSize: '0.9375rem', marginTop: '0.5rem' }}>
               <span style={{ color: '#64748b', display: 'flex', alignItems: 'center', gap: '0.625rem', fontWeight: 600 }}><MapPin size={18} style={{ color: '#94a3b8' }} /> {inv.warehouseName}</span>
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '1rem' }}>
          {isEditable && (
            <>
              <button className="btn btn-primary" onClick={handleComplete} disabled={complete.isPending} style={{ padding: '0.75rem 1.5rem', fontWeight: 800 }}>
                <CheckCircle2 size={18} /> Завершити перевірку
              </button>
              <button className="btn btn-ghost" onClick={handleCancel} disabled={cancelInv.isPending} style={{ color: '#ef4444', border: '1px solid #fee2e2', padding: '0.75rem 1.25rem' }}>
                <XCircle size={18} /> Скасувати перевірку
              </button>
            </>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 400px', gap: '3rem' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '3rem' }}>
          <div className="card" style={{ padding: '2.5rem', border: '1px solid #e2e8f0', background: '#fff' }}>
             <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '2.5rem' }}>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: '#1e293b' }}>Деталі інвентаризації</h2>
             </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '2.5rem' }}>
               <div>
                  <label className="form-label" style={{ color: '#64748b', fontWeight: 800, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Відповідальний</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                     <div style={{ width: '48px', height: '48px', borderRadius: '12px', backgroundColor: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', border: '1px solid #e2e8f0' }}>
                       <User size={24} />
                     </div>
                     <div style={{ fontWeight: 800, color: '#1e293b', fontSize: '1rem' }}>{inv.createdBy}</div>
                  </div>
               </div>
                <div>
                  <label className="form-label" style={{ color: '#64748b', fontWeight: 800, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Дата початку</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                     <div style={{ width: '48px', height: '48px', borderRadius: '12px', backgroundColor: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', border: '1px solid #e2e8f0' }}>
                       <Calendar size={24} />
                     </div>
                     <div style={{ fontWeight: 800, color: '#1e293b', fontSize: '1rem' }}>{format(new Date(inv.dateStarted), 'dd.MM.yyyy | HH:mm')}</div>
                  </div>
               </div>
               <div style={{ gridColumn: 'span 2' }}>
                  <label className="form-label" style={{ color: '#64748b', fontWeight: 800, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Примітки</label>
                  <div style={{ padding: '1.5rem', background: '#f8fafc', borderRadius: '12px', border: '1px solid #e2e8f0', minHeight: '80px' }}>
                     <div style={{ fontSize: '1rem', lineHeight: 1.6, color: inv.notes ? '#1e293b' : '#94a3b8', fontStyle: inv.notes ? 'italic' : 'normal' }}>
                       {inv.notes || 'Додаткові операційні примітки відсутні.'}
                     </div>
                  </div>
               </div>
            </div>
          </div>

          <div className="card" style={{ padding: 0, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
            {isLinesFetching && localLines.length === 0 ? (
              <div style={{ padding: '2rem', background: '#f8fafc' }}>
                <div style={{ height: '40px', background: '#f1f5f9', borderRadius: '8px', animation: 'pulse 2s infinite', marginBottom: '1rem' }}></div>
                <div style={{ height: '40px', background: '#f1f5f9', borderRadius: '8px', animation: 'pulse 2s infinite', marginBottom: '1rem' }}></div>
                <div style={{ height: '40px', background: '#f1f5f9', borderRadius: '8px', animation: 'pulse 2s infinite' }}></div>
              </div>
            ) : localLines.length > 0 ? (
              <>
                <div className="table-scroll">
                   <table className="table-premium">
                    <thead>
                      <tr>
                        <th style={{ width: 'auto' }}>Товар та комірка</th>
                        <th style={{ width: '100px', textAlign: 'center' }}>У системі</th>
                        <th style={{ width: '80px', textAlign: 'center' }}>Факт</th>
                        <th style={{ width: '110px', textAlign: 'center' }}>Розбіжність</th>
                        <th style={{ width: '60px', textAlign: 'right' }}>Дія</th>
                      </tr>
                    </thead>
                    <tbody>
                      {localLines.map((l: any) => {
                        const disc = l.discrepancy ?? 0;
                        const isModified = editing[l.id] !== undefined;
                        return (
                          <tr key={l.id}>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                                <div style={{ 
                                  height: '28px', 
                                  padding: '0 0.6rem', 
                                  minWidth: '45px', 
                                  borderRadius: '6px', 
                                  backgroundColor: '#f1f5f9', 
                                  display: 'flex', 
                                  alignItems: 'center', 
                                  justifyContent: 'center', 
                                  color: '#475569', 
                                  fontWeight: 900, 
                                  fontSize: '0.75rem', 
                                  border: '1px solid #e2e8f0',
                                  textTransform: 'uppercase'
                                }}>
                                    {l.cellName}
                                </div>
                                <div style={{ overflow: 'hidden', display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
                                  <div style={{ fontWeight: 800, color: '#1e293b', fontSize: '0.9375rem', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                                    {l.productName}
                                  </div>
                                  <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontFamily: 'monospace', flexShrink: 0 }}>
                                    {l.sku}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <span style={{ fontWeight: 800, fontSize: '1rem', color: '#475569' }}>{(l.expectedQty ?? 0).toLocaleString()}</span>
                            </td>
                             <td style={{ textAlign: 'center' }}>
                               <div style={{ display: 'flex', justifyContent: 'center' }}>
                                 <input
                                   className="filter-input"
                                   style={{ 
                                     height: '32px',
                                     width: '65px',
                                     fontWeight: 900,
                                     backgroundColor: isEditable ? '#fff' : '#f8fafc',
                                     border: isModified ? '1px solid #1e293b' : '1px solid #e2e8f0',
                                     fontSize: '0.875rem',
                                     textAlign: 'center',
                                     borderRadius: '6px',
                                     padding: '0'
                                   }}
                                   type="number"
                                   min="0"
                                   disabled={!isEditable}
                                   value={editing[l.id] ?? (l.actualQty ?? '')}
                                   onChange={e => setEditing(prev => ({ ...prev, [l.id]: e.target.value }))}
                                 />
                               </div>
                             </td>
                             <td style={{ textAlign: 'center' }}>
                               <span style={{ 
                                 fontWeight: 900,
                                 fontSize: '0.875rem',
                                 color: disc < 0 ? '#ef4444' : disc > 0 ? '#f59e0b' : '#94a3b8',
                                 background: disc < 0 ? '#fef2f2' : disc > 0 ? '#fffbeb' : '#f8fafc',
                                 padding: '0.2rem 0.5rem',
                                 borderRadius: '4px',
                                 border: disc === 0 ? '1px solid #f1f5f9' : 'none',
                                 display: 'inline-block',
                                 minWidth: '45px'
                               }}>
                                 {disc > 0 ? `+${disc}` : disc}
                               </span>
                             </td>
                             <td style={{ textAlign: 'right' }}>
                               {isModified && (
                                 <button
                                   className="btn btn-primary btn-sm"
                                   style={{ padding: '0', borderRadius: '6px', width: '32px', height: '32px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginLeft: 'auto' }}
                                   disabled={updateLine.isPending}
                                   onClick={() => handleSaveLine(l.id, parseFloat(editing[l.id] ?? l.actualQty ?? 0))}
                                 >
                                   {updateLine.isPending ? <div className="spinner-sm"></div> : <Check size={18} />}
                                 </button>
                               )}
                               {!isModified && l.actualQty !== null && (
                                 <div style={{ color: '#10b981', display: 'flex', justifyContent: 'flex-end' }}>
                                   <CheckCircle2 size={20} />
                                 </div>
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
                   <div style={{ color: '#94a3b8', fontSize: '1.125rem', fontWeight: 700 }}>Товарів не знайдено.</div>
                </div>
              )
            )}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
           <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem', padding: '2.5rem', border: '1px solid #e2e8f0' }}>
              <div>
                 <div style={{ fontSize: '0.8125rem', textTransform: 'uppercase', fontWeight: 800, color: '#64748b', marginBottom: '1.25rem', letterSpacing: '0.1em' }}>Прогрес звірки</div>
                 <div style={{ display: 'flex', alignItems: 'center', gap: '2rem' }}>
                    <div style={{ fontSize: '3.5rem', fontWeight: 950, color: '#1e293b', letterSpacing: '-0.02em', lineHeight: 1 }}>
                      {localLines.length > 0 ? Math.round((localLines.filter(l => l.actualQty !== null).length / localLines.length) * 100) : 0}%
                    </div>
                    <div style={{ fontSize: '0.9375rem', lineHeight: 1.5, color: '#64748b' }}>
                       <div style={{ fontWeight: 800, color: '#1e293b' }}>{localLines.filter(l => l.actualQty !== null).length} позицій</div>
                       опрацьовано з {totalCount} записів
                    </div>
                 </div>
              </div>
              
              <div style={{ padding: '2rem', background: '#fef2f2', borderRadius: '16px', border: '1px solid #fee2e2' }}>
                 <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem', color: '#b91c1c', fontWeight: 900, fontSize: '0.8125rem', marginBottom: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                     <ShieldAlert size={18} /> Виявлені розбіжності
                  </div>
                  <div style={{ fontSize: '2rem', fontWeight: 950, display: 'flex', alignItems: 'baseline', gap: '0.75rem', color: '#b91c1c' }}>
                    {localLines.filter(l => l.discrepancy !== 0 && l.discrepancy !== null).length}
                    <span style={{ fontWeight: 800, fontSize: '1rem', color: '#ef4444', textTransform: 'uppercase' }}>позицій</span>
                  </div>
              </div>
           </div>
           
           <div className="card" style={{ padding: '2rem', border: '1px solid #e2e8f0', background: '#f8fafc' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.25rem' }}>
                 <Info size={22} style={{ color: '#1e293b' }} />
                  <span style={{ fontSize: '0.9375rem', fontWeight: 800, color: '#1e293b' }}>Інструкції</span>
               </div>
               <p style={{ fontSize: '0.9375rem', color: '#64748b', margin: 0, lineHeight: 1.7, fontWeight: 500 }}>
                  Після завершення звірки залишки товарів оновляться автоматично.
               </p>
           </div>
        </div>
      </div>
    </div>
  );
}
