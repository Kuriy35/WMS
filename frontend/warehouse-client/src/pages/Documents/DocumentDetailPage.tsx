import { useParams, useNavigate } from 'react-router-dom';
import { useDocument, useCompleteDocument, useCancelDocument } from '../../hooks/queries';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { 
  ArrowLeft, CheckCircle2, XCircle, FileText, 
  Calendar, User, Package, 
  Warehouse, ArrowRight, ShieldCheck, 
  Printer, Share2, Layers, 
  Briefcase, Activity, Zap,
  ArrowUpRight, ArrowDownLeft, ArrowLeftRight, X,
  ExternalLink, Download, ShieldAlert,
  Binary, MapPin, Boxes, Box,
  ChevronRight, Radio, Hash,
  Edit, Trash, Check, Info, Eye, Clock
} from 'lucide-react';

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

export default function DocumentDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const docId = Number(id);
  
  const { data: doc, isFetching } = useDocument(docId);
  const complete = useCompleteDocument();
  const cancel = useCancelDocument();

  const handleComplete = async () => {
    if (!confirm('Виконати фіналізацію цього логістичного протоколу? Ця операція синхронізує рівні запасів у реальному часі.')) return;
    try {
      await complete.mutateAsync(docId);
      toast.success('Протокол синхронізовано.');
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Не вдалося завершити протокол.');
    }
  };

  const handleCancel = async () => {
    if (!confirm('Припинити цей логістичний протокол? Скасування документа анулює послідовність транзакцій.')) return;
    try {
      await cancel.mutateAsync(docId);
      toast.success('Протокол анульовано.');
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Не вдалося анулювати протокол.');
    }
  };

  if (isFetching && !doc) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: '1.5rem' }}>
       <div className="spinner"></div>
       <span style={{ color: '#64748b', fontWeight: 600 }}>Розшифровка деталей логістичного протоколу...</span>
    </div>
  );

  if (!doc) return (
     <div className="card" style={{ padding: '6rem 4rem', textAlign: 'center', maxWidth: '600px', margin: '6rem auto', border: '1px solid #e2e8f0' }}>
        <ShieldAlert size={80} style={{ color: '#ef4444', opacity: 0.2, marginBottom: '2.5rem', margin: '0 auto' }} />
        <h2 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e293b', marginBottom: '1rem' }}>Індекс протоколу відсутній</h2>
        <p style={{ color: '#64748b', fontSize: '1.125rem', lineHeight: 1.6 }}>Логістичний протокол, ідентифікований як <strong>#{docId}</strong>, не існує в основній книзі.</p>
        <button className="btn btn-ghost" style={{ marginTop: '2.5rem', border: '1px solid #e2e8f0' }} onClick={() => navigate('/documents')}>
           <ArrowLeft size={18} /> Повернутися до реєстру
        </button>
     </div>
  );

  const s = STATUS_CONFIG[doc.status.toLowerCase()] || STATUS_CONFIG.draft;
  const t = TYPE_CONFIG[doc.type.toLowerCase()] || { label: doc.type, icon: FileText, class: '' };
  const isDraft = doc.status.toLowerCase() === 'draft';

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', color: '#1e293b' }}>
      <button className="btn btn-ghost" style={{ marginBottom: '2.5rem', color: '#64748b', border: '1px solid #e2e8f0' }} onClick={() => navigate('/documents')}>
        <ArrowLeft size={18} /> Повернутися до реєстру
      </button>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '4rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '2rem' }}>
           <div style={{ width: '72px', height: '72px', borderRadius: '16px', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #e2e8f0' }} className={t.class}>
             <t.icon size={36} />
           </div>
           <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem' }}>
                 <h1 style={{ fontSize: '2.75rem', fontWeight: 900, margin: 0, color: '#1e293b', letterSpacing: '-0.025em' }}>Протокол #{doc.id}</h1>
                 <span className={`badge ${s.class}`} style={{ gap: '0.5rem', fontWeight: 800, fontSize: '0.75rem', padding: '0.5rem 1rem' }}>
                    <s.icon size={16} />
                    {s.label?.toUpperCase() || 'UNKNOWN'}
                 </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '2rem', color: '#64748b', fontSize: '0.9375rem', marginTop: '0.75rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
                     <Calendar size={18} style={{ color: '#94a3b8' }} /> {doc.date && !isNaN(new Date(doc.date).getTime()) ? (() => {
                        const d = new Date(doc.date);
                        const months = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];
                        return `${d.getDate().toString().padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`;
                     })() : 'НЕ ВИЗНАЧЕНО'}
                     <span style={{ opacity: 0.6, fontSize: '0.8125rem' }}>{doc.date && !isNaN(new Date(doc.date).getTime()) ? format(new Date(doc.date), 'HH:mm') : ''}</span>
                  </div>
                 <div style={{ display: 'flex', alignItems: 'center', gap: '0.625rem' }}>
                    <Hash size={18} style={{ color: '#94a3b8' }} /> ІНДЕКС: {doc.id}
                 </div>
              </div>
           </div>
        </div>

        <div style={{ display: 'flex', gap: '1rem' }}>
          {isDraft && (
            <>
              <button className="btn btn-primary" onClick={handleComplete} disabled={complete.isPending} style={{ padding: '0.75rem 1.5rem' }}>
                <Check size={18} /> Синхронізувати логістичний протокол
              </button>
              <button className="btn btn-ghost" onClick={handleCancel} disabled={cancel.isPending} style={{ color: '#ef4444', border: '1px solid #fee2e2', padding: '0.75rem 1.25rem' }}>
                <XCircle size={18} /> Анулювати протокол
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
               <span style={{ fontSize: '0.875rem', color: '#64748b', fontWeight: 700, background: '#fff', padding: '0.4rem 0.8rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>{doc.details?.length || 0} АКТИВІВ ІДЕНТИФІКОВАНО</span>
            </div>
            <div className="table-scroll">
              <table className="table-premium">
                <thead>
                  <tr>
                    <th>Специфікація активу</th>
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
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.8125rem' }}>
                           <span style={{ fontWeight: 700, color: item.cellSrcName ? '#1e293b' : '#94a3b8' }}>{item.cellSrcName || 'ЗОВНІШНЄ ДЖЕРЕЛО'}</span>
                           <ArrowRight size={14} style={{ color: '#cbd5e1' }} />
                           <span style={{ fontWeight: 700, color: item.cellDstName ? '#1e293b' : '#94a3b8' }}>Склад: {item.cellDstName || 'ЗОВНІШНІЙ ПРИЙМАЧ'}</span>
                        </div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <span style={{ fontWeight: 800, fontSize: '1.125rem', color: '#1e293b' }}>{(item.quantity ?? 0).toLocaleString()}</span>
                        <span style={{ fontSize: '0.75rem', color: '#64748b', marginLeft: '0.4rem', fontWeight: 700 }}>{item.unit?.toUpperCase() || 'OD.'}</span>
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
                  <span style={{ fontSize: '0.8125rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Примітки операційної розвідки</span>
               </div>
               <p style={{ margin: 0, fontSize: '1.0625rem', color: '#475569', lineHeight: 1.7, fontStyle: 'italic' }}>"{doc.notes}"</p>
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem' }}>
          <div className="card" style={{ border: '1px solid #e2e8f0', padding: '2rem' }}>
             <h3 style={{ margin: '0 0 2rem 0', fontSize: '0.875rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Контекст протоколу</h3>
             
             <div style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center' }}>
                   <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', border: '1px solid #e2e8f0' }}>
                      <Warehouse size={24} />
                   </div>
                   <div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Логістичний вузол</div>
                      <div style={{ fontWeight: 800, color: '#1e293b', fontSize: '1rem' }}>{doc.warehouseSrc || doc.warehouseDst}</div>
                   </div>
                </div>

                <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center' }}>
                   <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', border: '1px solid #e2e8f0' }}>
                      <Briefcase size={24} />
                   </div>
                   <div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Стратегічний контрагент</div>
                      <div style={{ fontWeight: 800, color: '#1e293b', fontSize: '1rem' }}>{doc.counterparty || 'ОПЕРАЦІЯ ВНУТРІШНЬОГО ДОМЕНУ'}</div>
                   </div>
                </div>

                <div style={{ display: 'flex', gap: '1.25rem', alignItems: 'center' }}>
                   <div style={{ width: '48px', height: '48px', borderRadius: '12px', background: '#f8fafc', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b', border: '1px solid #e2e8f0' }}>
                      <User size={24} />
                   </div>
                   <div>
                      <div style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 700, textTransform: 'uppercase' }}>Операційний керівник</div>
                      <div style={{ fontWeight: 800, color: '#1e293b', fontSize: '1rem' }}>{doc.createdBy}</div>
                   </div>
                </div>
             </div>
          </div>

          <div className="card" style={{ background: '#1e293b', color: '#fff', border: 'none', padding: '2.5rem', boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)' }}>
             <h3 style={{ margin: '0 0 2rem 0', fontSize: '0.875rem', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Фінансова резолюція</h3>
             
             <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                   <span style={{ fontSize: '1rem', color: '#cbd5e1' }}>Загальна валова вартість</span>
                    <span style={{ fontSize: '1.875rem', fontWeight: 900, color: '#10b981' }}>
                       {(doc.totalAmount ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })} ₴
                    </span>
                </div>
                <div style={{ height: '1px', background: 'rgba(255,255,255,0.05)' }}></div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                   <span style={{ fontSize: '0.875rem', color: '#94a3b8' }}>Довідковий індекс протоколу</span>
                   <code style={{ fontSize: '0.875rem', color: '#38bdf8', fontWeight: 700 }}>LG-DOC-{docId}</code>
                </div>
             </div>
          </div>
        </div>
      </div>
    </div>
  );
}
