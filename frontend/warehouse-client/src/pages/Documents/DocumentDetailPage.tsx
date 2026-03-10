import { useParams, useNavigate } from 'react-router-dom';
import { useDocument, useCompleteDocument, useCancelDocument } from '../../hooks/queries';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import {
  ArrowLeft, CheckCircle2, XCircle, FileText,
  Calendar, User, Package, AlertCircle,
  Warehouse, ArrowRight, Printer, Share2, Layers,
  Briefcase, ArrowUpRight, ArrowDownLeft, ArrowLeftRight, X,
  ExternalLink, Download, ShieldAlert,
  Binary, MapPin, Boxes, Box,
  ChevronRight, Radio, Hash,
  Edit, Trash, Check, Info, Eye, Clock, LayoutGrid
} from 'lucide-react';
import { mapUnit, extractError } from '../../utils/formatters';
import api from '../../api/client';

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

export default function DocumentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const docId = Number(id);

  const { data: doc, isFetching } = useDocument(docId);
  const complete = useCompleteDocument();
  const cancel = useCancelDocument();

  const handleComplete = async () => {
    if (!confirm('Завершити цей документ? Ця операція оновить залишки на складах.')) return;
    try {
      await complete.mutateAsync(docId);
      toast.success('Документ завершено.');
    } catch (err: any) {
      toast.error(extractError(err, 'Не вдалося завершити документ.'));
    }
  };

  const handleCancel = async () => {
    if (!confirm('Скасувати цей документ? Операція незворотна.')) return;
    try {
      await cancel.mutateAsync(docId);
      toast.success('Документ скасовано.');
    } catch (err: any) {
      toast.error(extractError(err, 'Не вдалося скасувати документ.'));
    }
  };

  if (isFetching && !doc) return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', padding: '2rem' }}>
       <div style={{ height: '40px', width: '200px', background: '#e2e8f0', borderRadius: '8px', marginBottom: '2.5rem', animation: 'pulse 2s infinite' }}></div>
       <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4rem' }}>
          <div style={{ display: 'flex', gap: '2rem' }}>
             <div style={{ width: '72px', height: '72px', background: '#e2e8f0', borderRadius: '16px', animation: 'pulse 2s infinite' }}></div>
             <div>
                <div style={{ height: '48px', width: '400px', background: '#e2e8f0', borderRadius: '8px', animation: 'pulse 2s infinite' }}></div>
                <div style={{ height: '20px', width: '250px', background: '#e2e8f0', borderRadius: '4px', marginTop: '1rem', animation: 'pulse 2s infinite' }}></div>
             </div>
          </div>
          <div style={{ display: 'flex', gap: '1rem' }}>
             <div style={{ height: '44px', width: '180px', background: '#e2e8f0', borderRadius: '8px', animation: 'pulse 2s infinite' }}></div>
             <div style={{ height: '44px', width: '180px', background: '#e2e8f0', borderRadius: '8px', animation: 'pulse 2s infinite' }}></div>
          </div>
       </div>
       <div style={{ display: 'grid', gridTemplateColumns: '1fr 400px', gap: '3rem' }}>
          <div style={{ height: '500px', background: '#e2e8f0', borderRadius: '12px', animation: 'pulse 2s infinite' }}></div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
             <div style={{ height: '300px', background: '#e2e8f0', borderRadius: '12px', animation: 'pulse 2s infinite' }}></div>
             <div style={{ height: '200px', background: '#e2e8f0', borderRadius: '12px', animation: 'pulse 2s infinite' }}></div>
          </div>
       </div>
    </div>
  );

  if (!doc) return (
     <div className="card" style={{ padding: '6rem 4rem', textAlign: 'center', maxWidth: '600px', margin: '6rem auto', border: '1px solid #e2e8f0' }}>
        <ShieldAlert size={80} style={{ color: '#ef4444', opacity: 0.2, marginBottom: '2.5rem', margin: '0 auto' }} />
        <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e293b', marginBottom: '1rem' }}>Документ не знайдено</h2>
        <p style={{ color: '#64748b', fontSize: '1.125rem', lineHeight: 1.6 }}>Документ за номером <strong>#{docId}</strong> не знайдено в базі даних.</p>
        <button className="btn btn-ghost" style={{ marginTop: '2.5rem', border: '1px solid #e2e8f0' }} onClick={() => navigate('/documents')}>
           <ArrowLeft size={18} /> Повернутися до списку
        </button>
     </div>
  );

  const s = STATUS_CONFIG[doc.status.toLowerCase()] || STATUS_CONFIG.draft;
  const t = TYPE_CONFIG[doc.type.toLowerCase()] || { label: doc.type, icon: FileText, class: '' };
  const isDraft = doc.status.toLowerCase() === 'draft';
  const isWriteOff = doc.type.toLowerCase() === 'write_off';
  const isInbound = doc.type.toLowerCase() === 'inbound';

  const hasShortage = !isInbound && doc.details?.some((item: any) => item.quantity > item.availableQty);

  let writeOffReasonBadge = null;
  if (isWriteOff && doc.notes) {
    const reasonCodeMatch = doc.notes.match(/^(EXP|DMG|INV|DEF)/);
    if (reasonCodeMatch) {
      const reasonCode = reasonCodeMatch[1];
      const reasonMap: Record<string, { label: string, bg: string, color: string, border: string }> = {
        'EXP': { label: 'Прострочення', bg: '#fefce8', color: '#854d0e', border: '#fef08a' }, // yellow
        'DMG': { label: 'Пошкодження', bg: '#fef2f2', color: '#991b1b', border: '#fecaca' }, // red
        'INV': { label: 'Інвентаризація', bg: '#eff6ff', color: '#1e40af', border: '#bfdbfe' }, // blue
        'DEF': { label: 'Брак', bg: '#f8fafc', color: '#475569', border: '#e2e8f0' }, // grey
      };
      const badgeData = reasonMap[reasonCode];
      if (badgeData) {
         writeOffReasonBadge = (
            <span className="badge" style={{ background: badgeData.bg, color: badgeData.color, border: `1px solid ${badgeData.border}`, fontWeight: 800, fontSize: '0.75rem', padding: '0.5rem 1rem' }}>
              {badgeData.label}
            </span>
         );
      }
    }
  }

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', color: '#1e293b' }}>
      <button className="btn btn-ghost" style={{ marginBottom: '2.5rem', color: '#64748b', border: '1px solid #e2e8f0' }} onClick={() => navigate('/documents')}>
        <ArrowLeft size={18} /> Повернутися до списку
      </button>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '4rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '2rem' }}>
           <div style={{ width: '72px', height: '72px', borderRadius: '16px', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #e2e8f0' }} className={t.class}>
             <t.icon size={36} />
           </div>
           <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
                 <h1 style={{ fontSize: '2.75rem', fontWeight: 900, margin: 0, color: '#1e293b', letterSpacing: '-0.025em' }}>Документ #{doc.id}</h1>
                  <span className={`badge ${s.class}`} style={{ gap: '0.5rem', fontWeight: 800, fontSize: '0.75rem', padding: '0.5rem 1rem' }}>
                     <s.icon size={16} />
                     {s.label?.toUpperCase() || 'UNKNOWN'}
                  </span>
                   {isDraft && hasShortage && (
                      <span className="badge" style={{ background: '#fef2f2', color: '#ef4444', border: '1px solid #fecaca', gap: '0.5rem', fontWeight: 800, fontSize: '0.75rem', padding: '0.5rem 1rem' }}>
                        <AlertCircle size={14} /> Очікує поповнення
                      </span>
                   )}
                  {writeOffReasonBadge}
               </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '2rem', color: '#64748b', fontSize: '0.9375rem', marginTop: '0.75rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
                     <Calendar size={18} style={{ color: '#94a3b8' }} /> {(() => {
                        const dateToUse = doc.date || doc.dateCreated;
                        if (dateToUse && !isNaN(new Date(dateToUse).getTime())) {
                          const d = new Date(dateToUse);
                          const months = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
                          return (
                            <>
                              <span>{`${d.getDate().toString().padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`}</span>
                              <span style={{ opacity: 0.6, fontSize: '0.8125rem', marginLeft: '0.5rem' }}>{format(d, 'HH:mm')}</span>
                            </>
                          );
                        }
                        return 'НЕ ВИЗНАЧЕНО';
                     })()}
                  </div>
              </div>
           </div>
        </div>

        <div style={{ display: 'flex', gap: '1rem' }}>
          {isDraft && (
            <>
              <button 
                className="btn btn-primary" 
                onClick={handleComplete} 
                disabled={complete.isPending || hasShortage} 
                style={{ padding: '0.75rem 1.5rem', opacity: hasShortage ? 0.6 : 1, cursor: hasShortage ? 'not-allowed' : 'pointer' }}
              >
                <Check size={18} /> Завершити документ
              </button>
              <button className="btn btn-ghost" onClick={handleCancel} disabled={cancel.isPending} style={{ color: '#ef4444', border: '1px solid #fee2e2', padding: '0.75rem 1.25rem' }}>
                <XCircle size={18} /> Скасувати документ
              </button>
            </>
          )}

        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 400px', gap: '3rem', alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '3rem' }}>
          <div className="card" style={{ padding: 0, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
            <div style={{ padding: '2rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc' }}>
               <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <Boxes size={24} style={{ color: '#64748b' }} />
                   <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 800, color: '#1e293b' }}>Перелік позицій</h3>
               </div>
               <span style={{ fontSize: '0.875rem', color: '#64748b', fontWeight: 700, background: '#fff', padding: '0.4rem 0.8rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>{doc.details?.length || 0} ТОВАРІВ ІДЕНТИФІКОВАНО</span>
            </div>
            <div className="table-scroll">
              <table className="table-premium">
                <thead>
                  <tr>
                    <th>Назва товару</th>
                    <th>Партія</th>
                    <th>Логістичний потік</th>
                    <th style={{ textAlign: 'right' }}>Об'єм</th>
                    <th style={{ textAlign: 'right' }}>Вартість</th>
                  </tr>
                </thead>
                <tbody>
                  {doc.details?.map((item: any, idx: number) => (
                    <tr key={idx}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                            <div style={{ width: '36px', height: '36px', borderRadius: '8px', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #e2e8f0' }}>
                                <Package size={18} style={{ color: '#94a3b8' }} />
                            </div>
                            <div>
                               <div style={{ fontWeight: 800, color: '#1e293b', fontSize: '0.9375rem' }}>{item.productName}</div>
                                <div style={{ fontSize: '0.75rem', color: '#64748b', fontFamily: 'monospace', marginTop: '0.1rem' }}>Артикул: {item.sku}</div>
                            </div>
                        </div>
                      </td>
                      <td><code style={{ fontSize: '0.8125rem', color: '#64748b', fontWeight: 700 }}>#{item.batchId}</code></td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.8125rem' }}>
                          {(() => {
                            const type = doc.type.toLowerCase();
                            if (type === 'transfer') {
                              return (
                                <>
                                  <span style={{ color: '#64748b' }}>З</span>
                                  <span style={{ fontWeight: 700, color: '#1e293b' }}>{item.cellSrc || doc.warehouseSrc}</span>
                                  <span style={{ color: '#64748b' }}>до</span>
                                  <span style={{ fontWeight: 700, color: '#1e293b' }}>{item.cellDst || doc.warehouseDst}</span>
                                </>
                              );
                            }
                            if (type === 'write_off' || type === 'writeoff') {
                              return (
                                <>
                                  <span style={{ color: '#64748b' }}>З</span>
                                  <span style={{ fontWeight: 700, color: '#1e293b' }}>{item.cellSrc || doc.warehouseSrc}</span>
                                  <span style={{ color: '#64748b' }}>[СПИСАННЯ]</span>
                                </>
                              );
                            }
                            if (type === 'inbound') {
                              return (
                                <>
                                  <span style={{ color: '#64748b' }}>Від</span>
                                  <span style={{ fontWeight: 700, color: '#1e293b' }}>{doc.counterparty || 'постачальника'}</span>
                                  <span style={{ color: '#64748b' }}>до</span>
                                  <span style={{ fontWeight: 700, color: '#1e293b' }}>{item.cellDst || 'складу'}</span>
                                </>
                              );
                            }
                            if (type === 'outbound') {
                              return (
                                <>
                                  <span style={{ color: '#64748b' }}>З</span>
                                  <span style={{ fontWeight: 700, color: '#1e293b' }}>{item.cellSrc || 'складу'}</span>
                                  <span style={{ color: '#64748b' }}>до</span>
                                  <span style={{ fontWeight: 700, color: '#1e293b' }}>{doc.counterparty || 'клієнта'}</span>
                                </>
                              );
                            }
                            return (
                               <span style={{ fontWeight: 700, color: '#1e293b' }}>{item.cellSrc || item.cellDst || doc.warehouseSrc || doc.warehouseDst}</span>
                            );
                          })()}
                        </div>
                      </td>
                       <td style={{ textAlign: 'right' }}>
                         <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                            <span style={{ 
                              fontWeight: 800, 
                              fontSize: '1.125rem', 
                              color: (!isInbound && isDraft && item.quantity > item.availableQty) ? '#ef4444' : '#1e293b' 
                            }}>
                              {(item.quantity ?? 0).toLocaleString()}
                            </span>
                            {!isInbound && isDraft && item.quantity > item.availableQty && (
                              <div style={{ color: '#ef4444', fontSize: '0.65rem', fontWeight: 900, textTransform: 'uppercase', display: 'flex', alignItems: 'center', gap: '0.2rem' }}>
                                <AlertCircle size={10} /> Нестача: {(item.quantity - item.availableQty).toLocaleString()}
                              </div>
                            )}
                         </div>
                        <span style={{ fontSize: '0.75rem', color: '#64748b', marginLeft: '0.4rem', fontWeight: 700 }}> {mapUnit(item.unit)}</span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 800, color: '#10b981', fontSize: '1.0625rem' }}>
                             {((item.quantity || 0) * (item.pricePerUnit || 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })} ₴
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.1rem' }}>{item.pricePerUnit.toFixed(2)} ₴ / од.</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          
          {doc.notes && (
            <div className="card" style={{ background: '#f8fafc', border: '1px solid #e2e8f0', padding: '2rem' }}>
               <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.25rem' }}>
                  <FileText size={20} style={{ color: '#64748b' }} />
                  <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Примітки</span>
               </div>
               <p style={{ margin: 0, fontSize: '1.0625rem', color: '#475569', lineHeight: 1.7, fontStyle: 'italic' }}>"{doc.notes}"</p>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
          <div className="card" style={{ border: '1px solid #e2e8f0', padding: '2rem' }}>
             <h3 style={{ margin: '0 0 2rem 0', fontSize: '0.875rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Інформація про операцію</h3>
             
             <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center' }}>
                   <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', border: '1px solid #e2e8f0' }}>
                      <Warehouse size={24} />
                   </div>
                   <div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Склад</div>
                      <div style={{ fontWeight: 800, color: '#1e293b', fontSize: '1rem' }}>{doc.warehouseSrc || doc.warehouseDst}</div>
                   </div>
                </div>

                 {!isWriteOff && (
                   <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center' }}>
                     <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', border: '1px solid #e2e8f0' }}>
                        <Briefcase size={24} />
                     </div>
                     <div>
                        <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Контрагент</div>
                         <div style={{ fontWeight: 800, color: '#1e293b', fontSize: '1rem' }}>{doc.counterparty || 'Внутрішня операція'}</div>
                     </div>
                  </div>
                 )}

                <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center' }}>
                   <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', border: '1px solid #e2e8f0' }}>
                      <User size={24} />
                   </div>
                   <div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Відповідальний</div>
                      <div style={{ fontWeight: 800, color: '#1e293b', fontSize: '1rem' }}>{doc.createdBy}</div>
                   </div>
                </div>
             </div>
          </div>

          <div className="card" style={{ background: '#1e293b', color: '#fff', border: 'none', padding: '2.5rem', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)' }}>
             <h3 style={{ margin: '0 0 2rem 0', fontSize: '0.875rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Фінансові дані</h3>
             
             <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                   <span style={{ fontSize: '1rem', color: '#cbd5e1' }}>{isWriteOff ? 'Загальна сума збитків' : 'Загальна вартість'}</span>
                    <span style={{ fontSize: '1.875rem', fontWeight: 900, color: '#10b981' }}>
                       {(doc.totalAmount ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })} ₴
                    </span>
                </div>
                <div style={{ height: '1px', background: 'rgba(255,255,255,0.05)' }}></div>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
}
