import { useParams, useNavigate } from 'react-router-dom';
import { useState, useEffect } from 'react';
import { useInventory, useInventoryLines, useUpdateInventoryLine, useCompleteInventory, useCancelInventory } from '../../hooks/queries';
import { useAuthStore } from '../../stores/authStore';
import toast from 'react-hot-toast';
import { 
  ArrowLeft, Check 
} from 'lucide-react';
import TableFooter from '../../components/TableFooter';
import { extractError, mapUnit, formatDate } from '../../utils/formatters';

export default function InventoryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const invId = Number(id);
  const navigate = useNavigate();
  const user = useAuthStore(s => s.user);

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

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

  const isOwned = user?.role !== 'storekeeper' || user?.warehouseIds?.includes(inv?.warehouseId || 0);
  const isEditable = (inv?.status?.toLowerCase() === 'in_progress' || inv?.status?.toLowerCase() === 'inprogress') && isOwned;
  const totalCount = linesData?.totalCount || 0;

  const handleComplete = async () => {
    if (!confirm('Завершити перевірку? Це оновить залишки на складі')) return;
    try {
      await complete.mutateAsync(invId);
      toast.success('Перевірку завершено');
    } catch (err: any) {
      toast.error(extractError(err, 'Помилка завершення'));
    }
  };

  const handleCancel = async () => {
    if (!confirm('Анулювати цю сесію аудиту? Усі незафіксовані дані будуть видалені')) return;
    try {
      await cancelInv.mutateAsync(invId);
      toast.success('Перевірку скасовано');
    } catch (err: any) {
      toast.error(extractError(err, 'Помилка скасування'));
    }
  };

  const handleSaveLine = async (lineId: number, actualQty: number) => {
    try {
      await updateLine.mutateAsync({ inventoryId: invId, lineId, actualQty });
      toast.success('Залишок збережено');
      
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
      toast.error(extractError(err, 'Не вдалося зберегти дані'));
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
      case 'inprogress': return 'В ПРОЦЕСІ';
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
    </div>
  );

  if (!inv) return (
     <div className="card" style={{ padding: '6rem 4rem', textAlign: 'center', maxWidth: '600px', margin: '6rem auto', border: '1px solid #e2e8f0' }}>
          <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e293b', marginBottom: '1rem' }}>Перевірку не знайдено</h2>
          <p style={{ color: '#64748b', fontSize: '1.125rem', lineHeight: 1.6 }}>Перевірку <span style={{ fontWeight: 800 }}>#{id}</span> не знайдено в системі</p>
        <button className="btn btn-ghost" style={{ marginTop: '2.5rem', border: '1px solid #e2e8f0' }} onClick={() => navigate('/inventories')}>
           <ArrowLeft size={18} /> Повернутися до списку
        </button>
     </div>
  );

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', color: '#1e293b' }}>
      <div className="page-header" style={{ marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
          <button className="btn btn-ghost" onClick={() => navigate('/inventories')} style={{ padding: '0.5rem', width: '36px', height: '36px', border: '1px solid #e2e8f0', borderRadius: '8px', background: '#fff' }}>
            <ArrowLeft size={18} style={{ color: '#64748b' }} />
          </button>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
             <h1 className="page-title" style={{ color: '#1e293b', fontWeight: 900, margin: 0 }}>Інвентаризація #{id}</h1>
             <span className={`badge ${getStatusClass(inv.status)}`} style={{ gap: '0.5rem', fontWeight: 800, padding: '0.25rem 0.6rem', fontSize: '0.6rem' }}>
               {getStatusLabel(inv.status)}
             </span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem' }}>
          {isEditable && user?.role !== 'accountant' && (
            <>
              <button className="btn btn-primary" onClick={handleComplete} disabled={complete.isPending} style={{ height: '32px', padding: '0 1rem', fontWeight: 800, fontSize: '0.75rem' }}>
                Завершити перевірку
              </button>
              <button className="btn btn-ghost" onClick={handleCancel} disabled={cancelInv.isPending} style={{ height: '32px', padding: '0 1rem', color: '#ef4444', border: '1px solid #fee2e2', fontSize: '0.75rem' }}>
                Скасувати сесію
              </button>
            </>
          )}
          {!isOwned && (
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#ef4444', border: '1px solid #fee2e2', padding: '0.4rem 0.8rem', borderRadius: '6px' }}>
              ТІЛЬКИ ДЛЯ ЧИТАННЯ (ЧУЖИЙ СКЛАД)
            </span>
          )}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 400px', gap: '1.5rem', alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          <div className="card" style={{ padding: '1.25rem 1.75rem', border: '1px solid #e2e8f0', background: '#fff' }}>
             <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 2fr', gap: '2rem', alignItems: 'center' }}>
                <div>
                   <label className="form-label" style={{ color: '#64748b', fontWeight: 800, fontSize: '0.6rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.2rem' }}>Склад</label>
                   <div style={{ fontWeight: 800, color: '#1e293b', fontSize: '0.875rem' }}>{inv.warehouseName}</div>
                </div>
                <div>
                   <label className="form-label" style={{ color: '#64748b', fontWeight: 800, fontSize: '0.6rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.2rem' }}>Дата початку</label>
                   <div style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.8125rem' }}>{formatDate(inv.dateStarted, 'dd.MM.yyyy - HH:mm')}</div>
                </div>
                <div>
                   <label className="form-label" style={{ color: '#64748b', fontWeight: 800, fontSize: '0.6rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.2rem' }}>Примітки</label>
                   <div style={{ fontSize: '0.8125rem', color: inv.notes ? '#1e293b' : '#cbd5e1', fontWeight: 500, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                     {inv.notes || 'Стандартний режим роботи'}
                   </div>
                </div>
             </div>
          </div>

          <div className="card" style={{ padding: 0, border: '1px solid #e2e8f0', overflow: 'hidden', height: '610px', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '0.75rem 1.25rem', borderBottom: '1px solid #f1f5f9', background: '#f8fafc', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
               <h3 style={{ fontSize: '0.7rem', fontWeight: 800, color: '#1e293b', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>Таблиця перевірки залишків</h3>
            </div>
            {isLinesFetching && localLines.length === 0 ? (
               <div style={{ padding: '2rem' }}><div className="spinner"></div></div>
            ) : (
              <>
                <div style={{ flex: 1, overflowY: 'auto' }}>
                  <table className="table-premium" style={{ tableLayout: 'fixed' }}>
                    <thead style={{ position: 'sticky', top: 0, zIndex: 10, background: '#fff', boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
                      <tr>
                        <th style={{ width: 'auto', fontSize: '0.7rem' }}>Товар та Комірка</th>
                        <th style={{ width: '75px', textAlign: 'center', fontSize: '0.7rem' }}>Система</th>
                        <th style={{ width: '85px', textAlign: 'center', fontSize: '0.7rem' }}>Факт</th>
                        <th style={{ width: '90px', textAlign: 'center', fontSize: '0.7rem' }}>Різниця</th>
                        <th style={{ width: '50px', textAlign: 'right', fontSize: '0.7rem' }}>Дія</th>
                      </tr>
                    </thead>
                    <tbody>
                      {localLines.map((l: any) => {
                        const disc = l.discrepancy ?? 0;
                        const isModified = editing[l.id] !== undefined;
                        const u = mapUnit(l.unit);
                        return (
                          <tr key={l.id} style={{ height: '48px' }}>
                            <td style={{ verticalAlign: 'middle', padding: '0 1rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', maxWidth: '100%' }}>
                                <div style={{ height: '22px', padding: '0 0.4rem', minWidth: '36px', borderRadius: '4px', backgroundColor: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', fontWeight: 900, fontSize: '0.6rem', border: '1px solid #e2e8f0' }}>
                                    {l.cellName}
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
                                  <div style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.8125rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                    {l.productName}
                                  </div>
                                  <div style={{ fontSize: '0.6rem', color: '#94a3b8', fontFamily: 'monospace' }}>{l.sku}</div>
                                </div>
                              </div>
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                <span style={{ fontWeight: 800, fontSize: '0.75rem', color: '#64748b' }}>{(l.expectedQty ?? 0).toLocaleString()}</span>
                                {u !== '-' && <span style={{ fontSize: '0.55rem', color: '#94a3b8', fontWeight: 600 }}>{u}</span>}
                              </div>
                            </td>
                            <td style={{ textAlign: 'center' }}>
                               <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.2rem' }}>
                                 <input
                                   className="filter-input"
                                   style={{ 
                                     height: '26px', width: '55px', fontWeight: 900, fontSize: '0.75rem', textAlign: 'center', borderRadius: '4px', padding: '0',
                                     background: isEditable ? '#fff' : '#f8fafc', border: isModified ? '1px solid #2563eb' : '1px solid #e2e8f0'
                                   }}
                                   type="number" min="0" disabled={!isEditable || user?.role === 'accountant'} 
                                   value={editing[l.id] ?? (l.actualQty ?? '')}
                                   onChange={e => setEditing(prev => ({ ...prev, [l.id]: e.target.value }))}
                                 />
                               </div>
                            </td>
                            <td style={{ textAlign: 'center' }}>
                               {l.actualQty !== null || isModified ? (
                                  <span style={{ 
                                    fontWeight: 800, 
                                    fontSize: '0.75rem',
                                    color: disc < 0 ? '#ef4444' : disc > 0 ? '#10b981' : '#94a3b8'
                                  }}>
                                    {disc === 0 ? '-' : `${disc > 0 ? '+' : ''}${disc} ${u !== '-' ? u : ''}`}
                                  </span>
                               ) : <span style={{ color: '#cbd5e1' }}>-</span>}
                            </td>
                            <td style={{ textAlign: 'right', paddingRight: '1rem' }}>
                               {isModified ? (
                                 <button className="btn btn-primary" style={{ width: '24px', height: '24px', padding: 0, borderRadius: '5px' }} onClick={() => handleSaveLine(l.id, parseFloat(editing[l.id]))}>
                                    <Check size={14} />
                                 </button>
                               ) : (
                                 <button className="btn btn-ghost" style={{ width: '24px', height: '24px', padding: 0, color: '#cbd5e1' }} title="Готово">
                                    <Check size={14} />
                                 </button>
                               )}
                            </td>
                          </tr>
                        );
                      })}
                      {localLines.length < pageSize && Array.from({ length: pageSize - localLines.length }).map((_, i) => (
                        <tr key={`empty-${i}`} style={{ height: '48px' }}>
                          <td colSpan={5} style={{ borderBottom: '1px solid #f1f5f9' }}></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div style={{ borderTop: '1px solid #f1f5f9', background: '#fff' }}>
                  <TableFooter 
                    page={page} 
                    pageSize={pageSize} 
                    totalCount={totalCount} 
                    onPageChange={setPage} 
                    onPageSizeChange={(newSize) => { setPageSize(newSize); setPage(1); }} 
                  />
                </div>
              </>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
           <div className="card" style={{ padding: '1.75rem', border: '1px solid #e2e8f0', height: '610px', display: 'flex', flexDirection: 'column' }}>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '0.65rem', textTransform: 'uppercase', fontWeight: 800, color: '#64748b', marginBottom: '2rem', letterSpacing: '0.08em' }}>Підсумок аудиту</div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
                   <div>
                      <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem', marginBottom: '0.5rem' }}>
                         <span style={{ fontSize: '0.875rem', fontWeight: 800, color: '#1e293b' }}>Прогрес:</span>
                         <span style={{ fontSize: '2rem', fontWeight: 950, color: '#1e293b', letterSpacing: '-0.02em' }}>
                           {inv.totalLinesCount > 0 ? Math.round((inv.checkedLinesCount / inv.totalLinesCount) * 100) : 0}%
                         </span>
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600 }}>
                        Перевірено {inv.checkedLinesCount} із {inv.totalLinesCount} позицій
                      </div>
                   </div>

                   <div style={{ paddingTop: '2rem', borderTop: '1px solid #f1f5f9' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                         <span style={{ fontSize: '0.875rem', fontWeight: 800, color: '#1e293b' }}>Знайдено розбіжностей:</span>
                         <span style={{ 
                           fontSize: '1.5rem', 
                           fontWeight: 950, 
                           color: inv.discrepancyCount > 0 ? '#ef4444' : '#10b981' 
                         }}>
                           {inv.discrepancyCount}
                         </span>
                      </div>
                   </div>
                </div>
              </div>
           </div>
        </div>
      </div>
    </div>
  );
}
