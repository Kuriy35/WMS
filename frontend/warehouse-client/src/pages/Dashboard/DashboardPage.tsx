import { useState, useEffect } from 'react';
import { useDashboard, useLowStock, useExpiredBatchesReport, useExpiringBatches, useDocuments } from '../../hooks/queries';
import { useNavigate } from 'react-router-dom';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell as BarCell, CartesianGrid } from 'recharts';
import { format } from 'date-fns';
import { Warehouse, Package, Calendar, ShieldCheck, ShieldAlert, CheckCircle2, History, FileText } from 'lucide-react';
import { mapUnit } from '../../utils/formatters';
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

  const [docPage, setDocPage] = useState(1);
  const { data: docsData, isFetching: isDocsFetching } = useDocuments(docPage, 5);

  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  if (isDashboardFetching && !dashboardData) {
    return (
      <div style={{ height: '80vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1.5rem' }}>
        <div className="spinner-lg"></div>
        <div style={{ textAlign: 'center' }}>
         <h2 style={{ fontSize: '1.125rem', fontWeight: 700, margin: 0, color: '#1e293b' }}>Завантаження панелі</h2>
         <p style={{ color: '#64748b', fontSize: '0.875rem', marginTop: '0.5rem' }}>Отримання актуальних даних зі складів</p>
        </div>
      </div>
    );
  }
  
  if (!dashboardData) return null;

  const lowStockItems = alertsData?.items ?? (alertPage === 1 ? dashboardData.lowStockItems : []) ?? [];
  const lowStockTotal = alertsData?.totalCount ?? dashboardData.lowStockCount;

  const expiredItems = expiredData?.items ?? (expiredPage === 1 ? dashboardData.expiredBatches?.items : []) ?? [];
  const expiredTotal = expiredData?.totalCount ?? dashboardData.expiredCount;

  const expiringItems = expiringData?.items ?? (expiringPage === 1 ? dashboardData.expiringBatches?.items : []) ?? [];
  const expiringTotal = expiringData?.totalCount ?? dashboardData.expiringCount;

  const docItems = docsData?.items ?? (docPage === 1 ? dashboardData.recentDocs : []) ?? [];
  const docTotal = docsData?.totalCount ?? 0;

  const months = ['січня', 'лютого', 'березня', 'квітня', 'травня', 'червня', 'липня', 'серпня', 'вересня', 'жовтня', 'листопада', 'грудня'];

  const formatDateUA = (datePath?: string) => {
    if (!datePath) return '-';
    const d = new Date(datePath);
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  };

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', color: '#1e293b' }}>
      <div className="page-header" style={{ marginBottom: '2.5rem' }}>
        <div>
          <h1 className="page-title" style={{ color: '#1e293b' }}>Панель управління</h1>
          <p style={{ color: '#64748b', fontSize: '1rem', marginTop: '0.5rem' }}>
             Моніторинг підприємства: <strong>
               {dashboardData?.warehouseCount ?? 0} {(() => {
                 const count = dashboardData?.warehouseCount ?? 0;
                 const lastDigit = count % 10;
                 const lastTwoDigits = count % 100;
                 if (lastTwoDigits >= 11 && lastTwoDigits <= 19) return 'складів';
                 if (lastDigit === 1) return 'склад';
                 if (lastDigit >= 2 && lastDigit <= 4) return 'склади';
                 return 'складів';
               })()}
             </strong> синхронізовано
          </p>
        </div>
        
        <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
           <div className="card" style={{ padding: '0.5rem 1rem', display: 'flex', alignItems: 'center', gap: '1rem', background: '#fff' }}>
              <Calendar size={18} style={{ color: '#64748b' }} />
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '0.7rem', fontWeight: 600, color: '#64748b', textTransform: 'uppercase' }}>Поточна дата</span>
                  <div style={{ fontSize: '0.875rem', fontWeight: 700 }}>
                    {(() => { const d = new Date(); return `${d.getDate().toString().padStart(2,'0')} ${months[d.getMonth()]} ${d.getFullYear()}`; })()}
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
            <div className="stat-value">
              {(isDashboardFetching && !dashboardData) || dashboardData?.warehouseCount === undefined ? (
                <div className="animate-pulse" style={{ height: '1.75rem', width: '3rem', backgroundColor: '#e2e8f0', borderRadius: '0.375rem' }} />
              ) : (
                dashboardData.warehouseCount
              )}
            </div>
        </button>
        
        <button className="card premium-stat" onClick={() => navigate('/products')}>
           <div className="stat-icon-wrapper" style={{ background: 'rgba(99, 102, 241, 0.1)', color: '#4f46e5' }}>
              <Package size={20} />
           </div>
           <div className="stat-label">Усього товарів</div>
            <div className="stat-value">
              {(isDashboardFetching && !dashboardData) || dashboardData?.productCount === undefined ? (
                <div className="animate-pulse" style={{ height: '1.75rem', width: '3rem', backgroundColor: '#e2e8f0', borderRadius: '0.375rem' }} />
              ) : (
                dashboardData.productCount
              )}
            </div>
        </button>

        <button className="card premium-stat" onClick={() => navigate('/documents')}>
           <div className="stat-icon-wrapper" style={{ background: 'rgba(16, 185, 129, 0.1)', color: '#059669' }}>
              <FileText size={20} />
           </div>
           <div className="stat-label">Довідкові документи</div>
            <div className="stat-value">
              {(isDashboardFetching && !dashboardData) || dashboardData?.totalDocsCount === undefined ? (
                <div className="animate-pulse" style={{ height: '1.75rem', width: '3rem', backgroundColor: '#e2e8f0', borderRadius: '0.375rem' }} />
              ) : (
                dashboardData.totalDocsCount
              )}
            </div>
        </button>

        <button className="card premium-stat" onClick={() => navigate('/stock?status=Low')} style={{ borderLeft: '4px solid #ef4444' }}>
           <div className="stat-icon-wrapper" style={{ background: 'rgba(239, 68, 68, 0.1)', color: '#ef4444' }}>
              <ShieldAlert size={20} />
           </div>
           <div className="stat-label">Низький запас</div>
            <div className="stat-value" style={{ color: '#ef4444' }}>
              {isDashboardFetching && !dashboardData ? (
                <div className="animate-pulse" style={{ height: '1.75rem', width: '3rem', backgroundColor: '#fee2e2', borderRadius: '0.375rem' }} />
              ) : (
                dashboardData?.lowStockCount ?? 0
              )}
            </div>
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '3rem', marginBottom: '5rem' }}>
        
        {/* Row 1: Expired & Expiring Soon (Side-by-side) */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2.5rem' }}>
          {/* Expired Table */}
          <div className="card" style={{ padding: 0, minHeight: '520px', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
               <h2 style={{ fontSize: '1.125rem', fontWeight: 700, margin: 0, color: '#1e293b' }}>Прострочені товари</h2>
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              {isExpiredFetching && (!expiredData || expiredItems.length === 0) ? (
                <div style={{ padding: '1rem' }}><TableSkeleton rows={10} /></div>
              ) : expiredTotal > 0 ? (
                <>
                  <div className="table-scroll" style={{ flex: 1, minHeight: '400px' }}>
                    <table className="table-premium">
                      <thead>
                        <tr>
                          <th>Назва товару</th>
                          <th>ТЕРМІН</th>
                          <th style={{ textAlign: 'right' }}>КІЛЬКІСТЬ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {expiredItems.map((b: any, idx: number) => (
                          <tr key={idx}>
                            <td>
                              <div style={{ display: 'flex', flexDirection: 'column' }}>
                                <span className="truncate" style={{ fontWeight: 600, color: '#1e293b', maxWidth: '200px' }}>{b.productName}</span>
                                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Партія # {b.batchId}</span>
                              </div>
                            </td>
                            <td>
                              <span style={{ color: '#ef4444', fontWeight: 700, fontSize: '0.875rem' }}>
                                {formatDateUA(b.expiryDate)}
                              </span>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <span style={{ fontWeight: 600, color: '#1e293b' }}>
                                {b.totalQty?.toLocaleString() || 0} {mapUnit(b.unit || 'шт')}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <TableFooter 
                    page={expiredPage} 
                    pageSize={10} 
                    totalCount={expiredTotal} 
                    onPageChange={setExpiredPage} 
                    pageSizeLabel="Показати по"
                  />
                </>
              ) : (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '4rem 2rem' }}>
                  <ShieldCheck size={48} style={{ color: '#94a3b8', opacity: 0.2, marginBottom: '1rem' }} />
                   <div style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Прострочених товарів не знайдено</div>
                </div>
              )}
            </div>
          </div>

          {/* Expiring Soon Table */}
          <div className="card" style={{ padding: 0, minHeight: '520px', display: 'flex', flexDirection: 'column' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
               <h2 style={{ fontSize: '1.125rem', fontWeight: 700, margin: 0, color: '#1e293b' }}>Товари з коротким терміном</h2>
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              {isExpiringFetching && (!expiringData || expiringItems.length === 0) ? (
                <div style={{ padding: '1rem' }}><TableSkeleton rows={10} /></div>
              ) : expiringTotal > 0 ? (
                <>
                  <div className="table-scroll" style={{ flex: 1, minHeight: '400px' }}>
                    <table className="table-premium">
                      <thead>
                        <tr>
                          <th>Назва товару</th>
                          <th>ТЕРМІН</th>
                          <th style={{ textAlign: 'right' }}>КІЛЬКІСТЬ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {expiringItems.map((b: any, idx: number) => (
                          <tr key={idx}>
                            <td>
                              <div style={{ display: 'flex', flexDirection: 'column' }}>
                                <span className="truncate" style={{ fontWeight: 600, color: '#1e293b', maxWidth: '200px' }}>{b.productName}</span>
                                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>{b.sku}</span>
                              </div>
                            </td>
                            <td>
                              <div style={{ display: 'flex', flexDirection: 'column' }}>
                                <span style={{ color: '#f59e0b', fontWeight: 700, fontSize: '0.875rem' }}>
                                  {formatDateUA(b.expiryDate)}
                                </span>
                                <span style={{ fontSize: '0.7rem', color: '#64748b' }}>Залишилося днів: {b.daysLeft}</span>
                              </div>
                            </td>
                            <td style={{ textAlign: 'right' }}>
                              <span style={{ fontWeight: 600, color: '#1e293b' }}>
                                {b.totalQty?.toLocaleString() || 0} {mapUnit(b.unit || 'шт')}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <TableFooter 
                    page={expiringPage} 
                    pageSize={10} 
                    totalCount={expiringTotal} 
                    onPageChange={setExpiringPage}
                    pageSizeLabel="Показати по"
                  />
                </>
              ) : (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '4rem 2rem' }}>
                  <CheckCircle2 size={48} style={{ color: '#10b981', opacity: 0.1, marginBottom: '1rem' }} />
                  <div style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Товарів з коротким терміном не знайдено</div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Row 2: Попередження про низький запас (Full-width) */}
        <div className="card" style={{ padding: 0 }}>
          <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
             <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <h2 style={{ fontSize: '1.125rem', fontWeight: 700, margin: 0, color: '#1e293b' }}>Низький запас</h2>
             </div>
             <button className="btn btn-ghost" style={{ fontSize: '0.75rem' }} onClick={() => navigate('/stock?status=Low')}>Повний перегляд запасів</button>
          </div>
          <div className="table-container" style={{ border: 'none', borderRadius: 0, boxShadow: 'none' }}>
            {isAlertsFetching && (!alertsData || lowStockItems.length === 0) ? (
               <div style={{ padding: '1rem' }}><TableSkeleton rows={10} /></div>
            ) : lowStockTotal > 0 ? (
              <>
                <div className="table-scroll" style={{ minHeight: '400px' }}>
                  <table className="table-premium">
                    <thead>
                      <tr>
                        <th>Назва товару</th>
                        <th>Склад</th>
                        <th>Поточна кількість</th>
                        <th style={{ textAlign: 'right' }}>Мінімальна кількість</th>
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
                             <span className="truncate" style={{ fontWeight: 600, color: '#1e293b', maxWidth: '200px' }}>{s.warehouseName || 'Не вказано'}</span>
                          </td>
                          <td>
                             <span style={{ color: '#ef4444', fontWeight: 700, fontSize: '0.925rem' }}>{(s.totalQty ?? 0).toLocaleString()} {mapUnit(s.unit || 'шт')}</span>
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
                 <div className="empty-state-message" style={{ color: '#94a3b8', fontSize: '1rem' }}>Всі рівні запасів оптимальні згідно з цільовими порогами</div>
              </div>
            )}
          </div>
        </div>

        {/* Row 3: Global Logistics & Audit Data */}
        <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: '2.5rem' }}>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', height: '510px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2.5rem' }}>
              <div>
                <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: 0, color: '#1e293b' }}>Завантаження складів</h2>
                <p style={{ fontSize: '0.875rem', color: '#64748b', marginTop: '0.25rem' }}>Моніторинг вільного місця на кожному складі</p>
              </div>
            </div>
            <div className="chart-wrapper" style={{ flex: 1, minHeight: '380px', width: '100%', position: 'relative' }}>
              {mounted && (
                <ResponsiveContainer width="100%" height="100%" minHeight={300}>
                  <BarChart 
                    data={dashboardData.warehouseLoads || []} 
                    margin={{ top: 20, right: 30, left: 0, bottom: 10 }}
                    barGap={8}
                  >
                    <CartesianGrid vertical={false} stroke="#f1f5f9" strokeDasharray="3 3" />
                    <XAxis 
                      dataKey="warehouseName" 
                      tick={{ fill: '#64748b', fontSize: 10, fontWeight: 500 }} 
                      axisLine={false} 
                      tickLine={false} 
                      dy={10} 
                      interval={0}
                    />
                    <YAxis 
                      domain={[0, 100]} 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fill: '#64748b', fontSize: 10 }} 
                      tickFormatter={(v) => `${v}%`} 
                    />
                    <Tooltip 
                      cursor={{ fill: '#f8fafc' }}
                      contentStyle={{ 
                        backgroundColor: '#fff', 
                        border: '1px solid #e2e8f0', 
                        borderRadius: '12px', 
                        boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)', 
                        padding: '12px' 
                      }}
                      labelStyle={{ color: '#1e293b', fontWeight: 800, marginBottom: '4px', fontSize: '0.875rem' }}
                      itemStyle={{ fontSize: '0.8125rem', fontWeight: 600 }}
                      formatter={(value: number) => [`${value}%`, 'Завантаження']}
                    />
                    <Bar 
                      dataKey="utilization" 
                      radius={[4, 4, 0, 0]} 
                      barSize={32}
                    >
                       {(dashboardData.warehouseLoads || []).map((entry: any, index: number) => (
                          <BarCell 
                            key={`cell-${index}`} 
                            fill={entry.utilization > 85 ? '#ef4444' : entry.utilization > 65 ? '#f59e0b' : '#1e293b'} 
                            fillOpacity={0.9}
                          />
                       ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          <div className="card" style={{ padding: 0, display: 'flex', flexDirection: 'column', height: '510px' }}>
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '1rem', fontWeight: 700, margin: 0, color: '#1e293b' }}>Операційний журнал</h2>
              <button className="btn btn-ghost" style={{ fontSize: '0.75rem' }} onClick={() => navigate('/documents')}>Історія документів</button>
            </div>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
              {isDocsFetching && (!docsData || docItems.length === 0) ? (
                <div style={{ padding: '1rem' }}><TableSkeleton rows={5} /></div>
              ) : docItems.length > 0 ? (
                <>
                  <div className="table-scroll" style={{ flex: 1, minHeight: '320px' }}>
                    <table className="table-premium">
                      <thead>
                        <tr>
                          <th>Документ</th>
                          <th>Статус</th>
                          <th style={{ textAlign: 'right' }}>Час операції</th>
                        </tr>
                      </thead>
                      <tbody>
                        {docItems.map((d: any) => {
                          const s = STATUS_CONFIG[d.status.toLowerCase()] || STATUS_CONFIG.draft;
                          const isClosed = d.status.toLowerCase() === 'completed' || d.status.toLowerCase() === 'cancelled';
                          return (
                            <tr key={d.id} onClick={() => navigate(`/documents/${d.id}`)} style={{ cursor: 'pointer' }}>
                              <td>
                                 <div style={{ display: 'flex', flexDirection: 'column' }}>
                                     <span style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.875rem' }}>ДОКУМЕНТ-{d.id}</span>
                                     <span style={{ fontSize: '0.65rem', color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.025em' }}>
                                       {(d.type === 'write_off' || d.type === 'writeoff') ? 'Списання' : d.type === 'inbound' ? 'Прихід' : d.type === 'outbound' ? 'Відвантаження' : d.type === 'transfer' ? 'Переміщення' : d.type}
                                     </span>
                                 </div>
                              </td>
                               <td>
                                 <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', alignItems: 'flex-start' }}>
                                   <span className={`badge ${s.class}`} style={{ fontSize: '0.65rem', fontWeight: 700 }}>{s.label}</span>
                                 </div>
                               </td>
                              <td style={{ textAlign: 'right', color: '#64748b', fontSize: '0.8125rem' }}>
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                                  <span style={{ fontSize: '0.65rem', fontWeight: 600, color: '#94a3b8' }}>
                                    {isClosed ? 'Час закриття' : 'Час відкриття'}
                                  </span>
                                  <span style={{ fontWeight: 700 }}>
                                    {isClosed && d.closedAt ? format(new Date(d.closedAt), 'HH:mm') : format(new Date(d.dateCreated), 'HH:mm')}
                                  </span>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <TableFooter 
                    page={docPage} 
                    pageSize={5} 
                    totalCount={docTotal} 
                    onPageChange={setDocPage}
                    pageSizeLabel="Показати по"
                  />
                </>
              ) : (
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '4rem 1.5rem' }}>
                  <History size={40} style={{ color: '#94a3b8', opacity: 0.1, marginBottom: '1rem' }} />
                  <div style={{ color: '#94a3b8' }}>Точок даних в інтервалі не виявлено</div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
