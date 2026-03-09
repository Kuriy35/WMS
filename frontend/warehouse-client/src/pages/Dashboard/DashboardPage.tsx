import { useState } from 'react';
import { useDashboard, useLowStock, useExpiredBatchesReport, useExpiringBatches, useWarehouses } from '../../hooks/queries';
import { useNavigate } from 'react-router-dom';
import { 
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, 
  Cell as BarCell, CartesianGrid
} from 'recharts';
import { format } from 'date-fns';
import { 
  Warehouse, Package, Clock, Activity, Zap, Calendar,
  ArrowRight, ShieldCheck, Cpu, LayoutGrid, Globe, 
  Terminal, ShieldAlert, BarChart3, Settings, Bell, 
  ExternalLink, Signal, MapPin, ArrowUpRight, CheckCircle2, History
} from 'lucide-react';
import TableSkeleton from '../../components/TableSkeleton';
import TableFooter from '../../components/TableFooter';

const STATUS_CONFIG: Record<string, { label: string, class: string }> = { 
  draft: { label: 'Чернетка', class: 'badge-warning' }, 
  completed: { label: 'Завершено', class: 'badge-completed' }, 
  cancelled: { label: 'Скасовано', class: 'badge-cancelled' },
  in_progress: { label: 'В процесі', class: 'badge-default' }
};

export default function DashboardPage() {
  const navigate = useNavigate();
  
  const { data: dashboardData, isFetching: isDashboardFetching } = useDashboard();
  
  const [alertPage, setAlertPage] = useState(1);
  const { data: alertsData, isFetching: isAlertsFetching } = useLowStock(undefined, alertPage, 10);
  
  const [expiredPage, setExpiredPage] = useState(1);
  const { data: expiredData, isFetching: isExpiredFetching } = useExpiredBatchesReport(undefined, undefined, undefined, expiredPage, 10);
  
  const [expiringPage, setExpiringPage] = useState(1);
  const { data: expiringData, isFetching: isExpiringFetching } = useExpiringBatches(30, undefined, undefined, undefined, expiringPage, 10);

  if (isDashboardFetching && !dashboardData) {
    return (
      <div style={{ height: '80vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1.5rem' }}>
        <div className="spinner-lg"></div>
        <div style={{ textAlign: 'center' }}>
           <h2 style={{ fontSize: '1.125rem', fontWeight: 700, margin: 0, color: '#1e293b' }}>Синхронізація глобальних метрик</h2>
           <p style={{ color: '#64748b', fontSize: '0.875rem', marginTop: '0.5rem' }}>Встановлення безпечного з'єднання з системними ресурсами...</p>
        </div>
      </div>
    );
  }
  
  if (!dashboardData) return null;

  const lowStockItems = alertsData?.items ?? (alertPage === 1 ? dashboardData.lowStockItems : []) ?? [];
  const lowStockTotal = alertsData?.totalCount ?? dashboardData.lowStockCount;

  const expiredItems = expiredData?.items ?? (expiredPage === 1 ? dashboardData.expiredBatches.items : []) ?? [];
  const expiredTotal = expiredData?.totalCount ?? dashboardData.expiredCount;

  const expiringItems = expiringData?.items ?? (expiringPage === 1 ? dashboardData.expiringSoonBatches.items : []) ?? [];
  const expiringTotal = expiringData?.totalCount ?? dashboardData.expiringSoonCount;

  const ukLocale = {
    months: ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'],
    monthsShort: ['січ', 'лют', 'бер', 'квіт', 'трав', 'черв', 'лип', 'серп', 'вер', 'жовт', 'лист', 'груд']
  };

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', color: '#1e293b' }}>
      <div className="page-header" style={{ marginBottom: '2.5rem' }}>
        <div>
          <h1 className="page-title" style={{ color: '#1e293b' }}>Панель управління</h1>
          <p style={{ color: '#64748b', fontSize: '1rem', marginTop: '0.5rem' }}>
             Моніторинг підприємства: <strong>{dashboardData.totalWarehouses} об'єктів</strong> синхронізовано.
          </p>
        </div>
        
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
           <div className="card" style={{ padding: '0.5rem 1rem', display: 'flex', alignItems: 'center', gap: '1rem', background: '#fff' }}>
              <Calendar size={18} style={{ color: '#64748b' }} />
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '0.7rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>Системна дата</span>
                  <div style={{ fontSize: '0.875rem', fontWeight: 700 }}>
                    {(() => {
                      const d = new Date();
                      const day = d.getDate().toString().padStart(2, '0');
                      const month = ukLocale.months[d.getMonth()];
                      const year = d.getFullYear();
                      return `${day} ${month} ${year}`;
                    })()}
                  </div>
              </div>
           </div>
        </div>
      </div>

      <div className="stats-grid" style={{ marginBottom: '3rem' }}>
        <button className="card premium-stat" onClick={() => navigate('/warehouses')}>
           <div className="stat-icon-wrapper" style={{ background: 'rgba(59, 130, 246, 0.1)', color: '#2563eb' }}>
              <Warehouse size={20} />
           </div>
           <div className="stat-label">Всього складів</div>
           <div className="stat-value">{dashboardData.totalWarehouses}</div>
        </button>
        
        <button className="card premium-stat" onClick={() => navigate('/products')}>
           <div className="stat-icon-wrapper" style={{ background: 'rgba(99, 102, 241, 0.1)', color: '#4f46e5' }}>
              <Package size={20} />
           </div>
           <div className="stat-label">Одиниці запасів</div>
           <div className="stat-value">{dashboardData?.totalProducts || 0}</div>
        </button>

        <button className="card premium-stat" onClick={() => navigate('/documents')}>
           <div className="stat-icon-wrapper" style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#059669' }}>
              <Activity size={20} />
           </div>
           <div className="stat-label">Довідкові документи</div>
           <div className="stat-value">{dashboardData?.totalDraftDocuments || 0}</div>
        </button>

        <button className="card premium-stat" onClick={() => navigate('/stock?status=Low')} style={{ borderLeft: '4px solid #ef4444' }}>
           <div className="stat-icon-wrapper" style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444' }}>
              <ShieldAlert size={20} />
           </div>
           <div className="stat-label">Попередження про низький запас</div>
           <div className="stat-value" style={{ color: '#ef4444' }}>{dashboardData?.lowStockCount || 0}</div>
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '3rem', marginBottom: '5rem' }}>
        
        {/* Row 1: Попередження про низький запас (Full-width) */}
        <div className="card" style={{ padding: 0 }}>
          <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
             <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <ShieldAlert size={22} style={{ color: '#ef4444' }} />
                <h2 style={{ fontSize: '1.125rem', fontWeight: 700, margin: 0, color: '#1e293b' }}>Попередження про низький запас</h2>
             </div>
             <button className="btn btn-ghost" style={{ fontSize: '0.75rem' }} onClick={() => navigate('/stock?status=Low')}>Повний перегляд запасів</button>
          </div>
          <div className="table-container" style={{ border: 'none', borderRadius: 0, boxShadow: 'none' }}>
            {isAlertsFetching && (!alertsData || lowStockItems.length === 0) ? (
               <TableSkeleton rows={10} />
            ) : lowStockTotal > 0 ? (
              <>
                <div className="table-scroll">
                  {isAlertsFetching && (
                    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2px', background: 'var(--accent)', opacity: 0.5, zIndex: 20 }}>
                      <div className="animate-pulse" style={{ height: '100%', background: 'var(--accent)' }}></div>
                    </div>
                  )}
                  <table className="table-premium">
                    <thead>
                      <tr>
                        <th>Специфікація товару</th>
                        <th>Поточна кількість</th>
                        <th style={{ textAlign: 'right' }}>Цільовий поріг</th>
                      </tr>
                    </thead>
                    <tbody>
                      {lowStockItems.slice(0, 10).map((s: any, idx: number) => (
                        <tr key={idx}>
                          <td>
                             <div style={{ display: 'flex', flexDirection: 'column' }}>
                                <span className="truncate" style={{ fontWeight: 600, color: '#1e293b', maxWidth: '600px' }}>{s.productName}</span>
                                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{s.sku}</span>
                             </div>
                          </td>
                          <td>
                             <span style={{ color: '#ef4444', fontWeight: 700, fontSize: '0.925rem' }}>{(s.totalQty ?? 0).toLocaleString()} {s.unit}</span>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                             <span style={{ color: '#94a3b8', fontWeight: 600 }}>{s.minStockLevel || 0}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <TableFooter page={alertPage} pageSize={10} totalCount={lowStockTotal} onPageChange={setAlertPage} />
              </>
            ) : (
              <div className="empty-state-container" style={{ padding: '6rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <ShieldCheck size={48} style={{ color: '#10b981', opacity: 0.2, marginBottom: '1.5rem' }} />
                <div className="empty-state-message" style={{ color: '#94a3b8', fontSize: '1rem' }}>Всі рівні запасів оптимальні згідно з цільовими порогами.</div>
              </div>
            )}
          </div>
        </div>

        {/* Row 2: Expired & Термін закінчується незабаром (2-column) */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2.5rem' }}>
          <div className="card" style={{ padding: 0 }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
               <ShieldAlert size={18} style={{ color: '#ef4444' }} />
               <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: 0, color: '#1e293b' }}>Прострочені запаси</h2>
            </div>
            <div className="table-container" style={{ border: 'none', borderRadius: 0, boxShadow: 'none' }}>
              {isExpiredFetching && (!expiredData || expiredItems.length === 0) ? (
                <TableSkeleton rows={10} />
              ) : expiredTotal > 0 ? (
                <>
                  <div className="table-scroll">
                    {isExpiredFetching && (
                        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2px', background: 'var(--accent)', opacity: 0.5, zIndex: 20 }}>
                          <div className="animate-pulse" style={{ height: '100%', background: 'var(--accent)' }}></div>
                        </div>
                    )}
                    <table className="table-premium">
                      <thead>
                        <tr>
                          <th>Назва активу</th>
                          <th style={{ textAlign: 'right' }}>Дата припинення</th>
                        </tr>
                      </thead>
                      <tbody>
                        {expiredItems.slice(0, 10).map((b: any, idx: number) => (
                          <tr key={idx}>
                            <td>
                              <div style={{ display: 'flex', flexDirection: 'column' }}>
                                <span className="truncate" style={{ fontWeight: 600, color: '#1e293b', maxWidth: '300px' }}>{b.productName}</span>
                                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Партія # {b.batchId}</span>
                              </div>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <span style={{ color: '#ef4444', fontWeight: 700, fontSize: '0.875rem' }}>
                                {b.expiryDate ? (() => {
                                  const d = new Date(b.expiryDate);
                                  const day = d.getDate().toString().padStart(2, '0');
                                  const month = ukLocale.monthsShort[d.getMonth()];
                                  const year = d.getFullYear();
                                  return `${day} ${month} ${year}`;
                                })() : '—'}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <TableFooter page={expiredPage} pageSize={10} totalCount={expiredTotal} onPageChange={setExpiredPage} />
                </>
              ) : (
                <div className="empty-state-container" style={{ padding: '6rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <Package size={48} style={{ color: '#94a3b8', opacity: 0.1, marginBottom: '1.5rem' }} />
                  <div className="empty-state-message" style={{ color: '#94a3b8' }}>Прострочених активів не ідентифіковано.</div>
                </div>
              )}
            </div>
          </div>

          <div className="card" style={{ padding: 0 }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
               <Clock size={18} style={{ color: '#f59e0b' }} />
               <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: 0, color: '#1e293b' }}>Термін закінчується незабаром</h2>
            </div>
            <div className="table-container" style={{ border: 'none', borderRadius: 0, boxShadow: 'none' }}>
              {isExpiringFetching && (!expiringData || expiringItems.length === 0) ? (
                <TableSkeleton rows={10} />
              ) : expiringTotal > 0 ? (
                <>
                  <div className="table-scroll">
                    {isExpiringFetching && (
                        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2px', background: 'var(--accent)', opacity: 0.5, zIndex: 20 }}>
                          <div className="animate-pulse" style={{ height: '100%', background: 'var(--accent)' }}></div>
                        </div>
                    )}
                    <table className="table-premium">
                      <thead>
                        <tr>
                          <th>SKU активу</th>
                          <th style={{ textAlign: 'right' }}>Вікно стабільності</th>
                        </tr>
                      </thead>
                      <tbody>
                        {expiringItems.slice(0, 10).map((b: any, idx: number) => (
                          <tr key={idx}>
                            <td>
                              <div style={{ display: 'flex', flexDirection: 'column' }}>
                                <span className="truncate" style={{ fontWeight: 600, color: '#1e293b', maxWidth: '300px' }}>{b.productName}</span>
                                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Артикул: {b.sku}</span>
                              </div>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                                <span style={{ color: '#f59e0b', fontWeight: 700 }}>{b.daysLeft} днів</span>
                                <span style={{ fontSize: '0.7rem', color: '#94a3b8' }}>{(b.totalQty ?? 0).toLocaleString()} од.</span>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <TableFooter page={expiringPage} pageSize={10} totalCount={expiringTotal} onPageChange={setExpiringPage} />
                </>
              ) : (
                <div className="empty-state-container" style={{ padding: '6rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <CheckCircle2 size={48} style={{ color: '#10b981', opacity: 0.1, marginBottom: '1.5rem' }} />
                  <div className="empty-state-message" style={{ color: '#94a3b8' }}>Всі розподіли партій безпечні.</div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Row 3: Global Logistics & Audit Data */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: '2.5rem' }}>
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem' }}>
              <div>
                <h2 style={{ fontSize: '1.125rem', fontWeight: 700, margin: 0, color: '#1e293b' }}>Завантаження потужностей об'єктів</h2>
                <p style={{ fontSize: '0.875rem', color: '#64748b', marginTop: '0.25rem' }}>Глобальна щільність зберігання в активних топологіях.</p>
              </div>
            </div>
            <div style={{ height: '380px' }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dashboardData.warehouseLoads} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="#f1f5f9" strokeDasharray="3 3" />
                  <XAxis dataKey="warehouseName" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} dy={10} />
                  <YAxis domain={[0, 100]} axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 11 }} tickFormatter={(v) => `${v}%`} />
                  <Tooltip 
                    cursor={{ fill: 'rgba(241, 245, 249, 0.5)' }}
                    contentStyle={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', borderRadius: '12px', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                    labelStyle={{ color: '#1e293b', fontWeight: 700, marginBottom: '6px' }}
                  />
                  <Bar dataKey="utilization" radius={[6, 6, 0, 0]} barSize={48}>
                     {dashboardData.warehouseLoads.map((entry: any, index: number) => (
                        <BarCell 
                          key={`cell-${index}`} 
                          fill={entry.utilization > 85 ? '#ef4444' : entry.utilization > 65 ? '#f59e0b' : '#334155'} 
                        />
                     ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card" style={{ padding: 0, display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: 0, color: '#1e293b' }}>Операційний журнал</h2>
              <button className="btn btn-ghost" style={{ fontSize: '0.75rem' }} onClick={() => navigate('/documents')}>Аудит-логи</button>
            </div>
            {(dashboardData.recentDocuments || []).length > 0 ? (
              <div style={{ flex: 1, overflow: 'hidden' }}>
                <table className="table-premium">
                  <thead>
                    <tr>
                      <th>ID посилання</th>
                      <th>Статус</th>
                      <th style={{ textAlign: 'right' }}>Час синхронізації</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(dashboardData.recentDocuments || []).map(d => {
                      const s = STATUS_CONFIG[d.status.toLowerCase()] || STATUS_CONFIG.draft;
                      return (
                        <tr key={d.id} onClick={() => navigate(`/documents/${d.id}`)} style={{ cursor: 'pointer' }}>
                          <td>
                             <div style={{ display: 'flex', flexDirection: 'column' }}>
                                 <span style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.875rem' }}>ПРОТОКОЛ-{d.id}</span>
                                 <span style={{ fontSize: '0.65rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.025em' }}>{d.type === 'inbound' ? 'Прихід' : d.type === 'outbound' ? 'Розхід' : d.type === 'transfer' ? 'Переміщення' : 'Списання'}</span>
                             </div>
                          </td>
                          <td>
                            <span className={`badge ${s.class}`} style={{ fontSize: '0.65rem', fontWeight: 700 }}>{s.label}</span>
                          </td>
                          <td style={{ textAlign: 'right', color: '#64748b', fontSize: '0.8125rem' }}>
                            {d.dateCreated ? format(new Date(d.dateCreated), 'HH:mm') : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="empty-state-container" style={{ padding: '4rem 1.5rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <History size={40} style={{ color: '#94a3b8', opacity: 0.1, marginBottom: '1rem' }} />
                <div className="empty-state-message" style={{ color: '#94a3b8' }}>Точок даних в інтервалі не виявлено.</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
