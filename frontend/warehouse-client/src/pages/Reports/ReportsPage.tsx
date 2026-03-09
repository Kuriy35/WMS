import { useState, useEffect } from 'react';
import { 
  useStockSummary, useExpiringBatches, useExpiredBatchesReport, 
  useCellUtilization, useDocumentHistory, 
  useWarehouses, useCategories 
} from '../../hooks/queries';
import { useDebounce } from '../../hooks/useDebounce';
import { format } from 'date-fns';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import api from '../../api/client';
import toast from 'react-hot-toast';
import { 
  Download, Search, Warehouse, AlertTriangle, 
  Clock, BarChart3, Filter, Calendar, Activity, 
  Layers, FileText, MapPin, ShieldAlert,
  ArrowRight, History, Box
} from 'lucide-react';
import TableSkeleton from '../../components/TableSkeleton';
import TableFooter from '../../components/TableFooter';

export default function ReportsPage() {
  const [warehouseId, setWarehouseId] = useState<string>('');
  
  const [stockSearch, setStockSearch] = useState('');
  const debouncedStockSearch = useDebounce(stockSearch, 300);
  const [stockCategory, setStockCategory] = useState('');
  const [stockPage, setStockPage] = useState(1);
  const [stockPageSize, setStockPageSize] = useState(10); // Standardized to 10

  const [expiredSearch, setExpiredSearch] = useState('');
  const debouncedExpiredSearch = useDebounce(expiredSearch, 300);
  const [expiredCategory, setExpiredCategory] = useState('');
  const [expiredPage, setExpiredPage] = useState(1);
  const [expiredPageSize, setExpiredPageSize] = useState(10); 

  const [expiringSearch, setExpiringSearch] = useState('');
  const debouncedExpiringSearch = useDebounce(expiringSearch, 300);
  const [expiringCategory, setExpiringCategory] = useState('');
  const [expiringPage, setExpiringPage] = useState(1);
  const [expiringPageSize, setExpiringPageSize] = useState(10);

  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  const [docPage, setDocPage] = useState(1);
  const [docPageSize, setDocPageSize] = useState(10); // Standardized to 10

  const { data: stockData, isFetching: isStockFetching } = useStockSummary(
    warehouseId ? Number(warehouseId) : undefined,
    debouncedStockSearch || undefined,
    stockCategory ? Number(stockCategory) : undefined,
    stockPage,
    stockPageSize
  );

  const { data: expiredData, isFetching: isExpiredFetching } = useExpiredBatchesReport(
    warehouseId ? Number(warehouseId) : undefined,
    debouncedExpiredSearch || undefined,
    expiredCategory ? Number(expiredCategory) : undefined,
    expiredPage,
    expiredPageSize
  );

  const { data: expiringData, isFetching: isExpiringFetching } = useExpiringBatches(
    30,
    warehouseId ? Number(warehouseId) : undefined,
    debouncedExpiringSearch || undefined,
    expiringCategory ? Number(expiringCategory) : undefined,
    expiringPage,
    expiringPageSize
  );

  const { data: docData, isFetching: isDocFetching } = useDocumentHistory(
    warehouseId ? Number(warehouseId) : undefined,
    dateFrom || undefined,
    dateTo || undefined,
    docPage,
    docPageSize
  );

  const { data: cellUtil = [] } = useCellUtilization(warehouseId ? Number(warehouseId) : undefined);
  const { data: rawWarehouses } = useWarehouses(1, 100);
  const warehouses = rawWarehouses?.items || [];
  const { data: rawCategories } = useCategories(1, 100);
  const categories = rawCategories?.items || [];

  useEffect(() => { setStockPage(1); }, [debouncedStockSearch, stockCategory, warehouseId]);
  useEffect(() => { setExpiredPage(1); }, [debouncedExpiredSearch, expiredCategory, warehouseId]);
  useEffect(() => { setExpiringPage(1); }, [debouncedExpiringSearch, expiringCategory, warehouseId]);
  useEffect(() => { setDocPage(1); }, [dateFrom, dateTo, warehouseId]);

  const handleExport = async (endpoint: string, filename: string, params: any) => {
    const loadingToast = toast.loading(`Генерація ${filename}...`);
    try {
      const response = await api.get(endpoint, { params, responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('Звіт успішно експортовано', { id: loadingToast });
    } catch (err) {
      toast.error('Експорт не вдався', { id: loadingToast });
    }
  };

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', color: '#1e293b' }}>
      <div className="page-header" style={{ marginBottom: '2.5rem' }}>
        <div>
          <h1 className="page-title" style={{ color: '#1e293b' }}>Операційна аналітика</h1>
          <p style={{ color: '#64748b', fontSize: '1rem', marginTop: '0.5rem' }}>
            Аналітика запасів підприємства та глобальний аудит рухів товарів.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
          <button className="btn btn-primary" onClick={() => window.print()}>
            <Download size={18} /> Друкувати аналітику
          </button>
        </div>
      </div>

      <div className="filter-bar" style={{ marginBottom: '2.5rem' }}>
         <div style={{ flex: 1, minWidth: '300px' }}>
            <label className="filter-label" style={{ color: '#64748b' }}>Топологія мережі</label>
            <div style={{ position: 'relative' }}>
              <Warehouse size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <select
                className="filter-input"
                style={{ paddingLeft: '32px' }}
                value={warehouseId}
                onChange={e => setWarehouseId(e.target.value)}
              >
                <option value="">Вся мережа дистрибуції</option>
                {warehouses.map((w: any) => <option key={w.id} value={w.id}>{w.name.toUpperCase()}</option>)}
              </select>
            </div>
         </div>
         <div style={{ display: 'flex', alignItems: 'flex-end', height: '100%', paddingBottom: '0.125rem' }}>
            {warehouseId && (
              <button
                className="btn btn-ghost"
                onClick={() => setWarehouseId('')}
                style={{ fontSize: '0.8125rem', color: '#64748b' }}
              >
                Скинути топологію
              </button>
            )}
         </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '3rem' }}>

        {/* 1. Stock Summary Section */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '1.5rem 2rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc' }}>
             <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: '#fff', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #e2e8f0' }}>
                    <BarChart3 size={20} />
                </div>
                <div>
                   <h2 style={{ fontSize: '1.125rem', fontWeight: 700, margin: 0, color: '#1e293b' }}>Глобальний нексус запасів</h2>
                </div>
             </div>
             <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
               <div style={{ position: 'relative' }}>
                 <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
                 <input
                    className="filter-input"
                    placeholder="Фільтрувати товари..."
                    style={{ paddingLeft: '30px', width: '220px', height: '36px', fontSize: '0.8125rem', border: '1px solid #e2e8f0' }}
                    value={stockSearch}
                    onChange={e => setStockSearch(e.target.value)}
                 />
               </div>
               <button className="btn btn-ghost" style={{ height: '36px', padding: '0 1rem', fontSize: '0.8125rem', color: '#64748b', backgroundColor: '#fff', border: '1px solid #e2e8f0' }} onClick={() => handleExport('/reports/stock-summary/export', `stock_report_${format(new Date(), 'yyyyMMdd')}.csv`, { warehouseId, search: stockSearch, categoryId: stockCategory })}>
                 <Download size={14} /> Експорт CSV
               </button>
             </div>
          </div>

          <div style={{ border: 'none', borderRadius: 0 }}>
            {isStockFetching && (!stockData || (stockData?.items || []).length === 0) ? (
              <TableSkeleton rows={10} />
            ) : (stockData?.items || []).length > 0 ? (
              <>
                <div className="table-scroll">
                  {isStockFetching && (
                    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2px', background: 'var(--accent)', opacity: 0.5, zIndex: 20 }}>
                      <div className="animate-pulse" style={{ height: '100%', background: 'var(--accent)' }}></div>
                    </div>
                  )}
                  <table className="table-premium">
                    <thead>
                      <tr>
                        <th>Товар</th>
                        <th>Ідентифікатор (SKU)</th>
                        <th>Розміщення</th>
                        <th>Кількість</th>
                        <th style={{ textAlign: 'right' }}>Статус поповнення</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(stockData?.items || []).map((s: any, i: number) => (
                        <tr key={i}>
                          <td>
                            <div className="truncate" style={{ fontWeight: 700, maxWidth: '300px', color: '#1e293b' }}>{s.productName}</div>
                          </td>
                          <td><span style={{ color: '#64748b', fontSize: '0.8125rem', fontWeight: 500 }}>{s.sku}</span></td>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8125rem', color: '#475569' }}>
                               <MapPin size={14} style={{ color: '#94a3b8' }} /> {s.warehouseName}
                            </div>
                          </td>
                          <td>
                             <div style={{ fontWeight: 700, color: '#1e293b' }}>
                                {(s.totalQty ?? 0).toLocaleString()} <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 400 }}>{s.unit}</span>
                             </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            {s.isLowStock ? (
                              <span className="badge" style={{ background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca', gap: '0.35rem' }}>
                                <ShieldAlert size={12} /> Критично мало
                              </span>
                            ) : (
                              <span className="badge" style={{ background: '#f0fdf4', color: '#15803d', border: '1px solid #dcfce7' }}>Достатньо</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <TableFooter page={stockPage} pageSize={stockPageSize} totalCount={stockData?.totalCount || 0} onPageChange={setStockPage} onPageSizeChange={setStockPageSize} />
              </>
            ) : (
              <div className="empty-state-container" style={{ padding: '6rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <BarChart3 size={48} style={{ color: '#94a3b8', opacity: 0.2, marginBottom: '1.5rem' }} />
                <div className="empty-state-message" style={{ color: '#94a3b8' }}>Записів про запаси не знайдено за вказаними параметрами.</div>
              </div>
            )}
          </div>
        </div>

        {/* 2. Capacity Visualization */}
        <div className="card" style={{ padding: '2rem' }}>
           <div style={{ marginBottom: '2rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                 <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: '#f8fafc', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #e2e8f0' }}>
                    <Activity size={20} />
                 </div>
                 <div>
                    <h2 style={{ fontSize: '1.125rem', fontWeight: 700, margin: 0, color: '#1e293b' }}>Утилізація матриці зберігання</h2>
                    <p style={{ color: '#64748b', fontSize: '0.875rem', marginTop: '0.2rem' }}>Аналіз просторової щільності в реальному часі для кожного сектора.</p>
                 </div>
              </div>
           </div>

          <div style={{ height: '350px' }}>
            {warehouseId ? (
              cellUtil.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={cellUtil}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="cellName"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#64748b', fontSize: 11 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: '#64748b', fontSize: 11 }}
                      unit="%"
                    />
                    <Tooltip
                      contentStyle={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: '8px', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                    />
                    <Bar dataKey="utilizationPct" radius={[4, 4, 0, 0]} barSize={40}>
                       {cellUtil.map((entry: any, index: number) => (
                         <Cell key={`cell-${index}`} fill={entry.utilizationPct > 85 ? '#ef4444' : entry.utilizationPct > 65 ? '#f59e0b' : '#3b82f6'} />
                       ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', border: '1px dashed #e2e8f0', borderRadius: '12px' }}>
                   <Layers size={48} style={{ color: '#94a3b8', opacity: 0.2, marginBottom: '1.5rem' }} />
                   <div style={{ color: '#94a3b8', fontWeight: 600 }}>Просторове картографування не визначено для цього вузла.</div>
                </div>
              )
            ) : (
              <div style={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', border: '1px dashed #e2e8f0', borderRadius: '12px', background: '#f8fafc' }}>
                <p style={{ color: '#94a3b8', fontWeight: 600 }}>Виберіть топологію складу для візуалізації щільності.</p>
              </div>
            )}
          </div>
        </div>

        {/* 3. Risks & Lifecycle */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '3rem' }}>

          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '1.5rem 2rem', borderBottom: '1px solid #e2e8f0', background: '#fef2f2' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <AlertTriangle size={20} style={{ color: '#dc2626' }} />
                <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: 0, color: '#991b1b' }}>Завершення життєвого циклу (Прострочено)</h3>
              </div>
            </div>
            <div style={{ border: 'none', borderRadius: 0 }}>
              {isExpiredFetching && (!expiredData || (expiredData?.items || []).length === 0) ? (
                <TableSkeleton rows={10} />
              ) : (expiredData?.items || []).length > 0 ? (
                <>
                  <div className="table-scroll" style={{ minHeight: '400px' }}>
                    {isExpiredFetching && (
                        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2px', background: 'var(--accent)', opacity: 0.5, zIndex: 20 }}>
                          <div className="animate-pulse" style={{ height: '100%', background: 'var(--accent)' }}></div>
                        </div>
                    )}
                    <table className="table-premium">
                      <thead>
                        <tr>
                          <th>Тип активу</th>
                          <th>Дата закінчення</th>
                          <th style={{ textAlign: 'right' }}>Кількість</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(expiredData?.items || []).map((b: any, idx: number) => (
                          <tr key={idx}>
                            <td>
                              <div className="truncate" style={{ fontWeight: 600, maxWidth: '200px', color: '#1e293b' }}>
                                {b.productName}
                              </div>
                            </td>
                            <td>
                              <span style={{ color: '#dc2626', fontWeight: 600 }}>
                                {b.expiryDate && !isNaN(new Date(b.expiryDate).getTime())
                                  ? format(new Date(b.expiryDate), 'MMM dd, yyyy')
                                  : '—'
                                }
                              </span>
                            </td>
                            <td style={{ textAlign: 'right' }}><strong style={{ color: '#1e293b' }}>{(b.quantity ?? 0).toLocaleString()}</strong></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <TableFooter page={expiredPage} pageSize={expiredPageSize} totalCount={expiredData?.totalCount || 0} onPageChange={setExpiredPage} onPageSizeChange={setExpiredPageSize} />
                </>
              ) : (
                <div className="empty-state-container" style={{ padding: '4rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <AlertTriangle size={48} style={{ color: '#94a3b8', opacity: 0.2, marginBottom: '1rem' }} />
                  <div className="empty-state-message" style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Прострочених партій активів не виявлено.</div>
                </div>
              )}
            </div>
          </div>

          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '1.5rem 2rem', borderBottom: '1px solid #e2e8f0', background: '#fffbeb' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <Clock size={20} style={{ color: '#d97706' }} />
                <h3 style={{ fontSize: '1rem', fontWeight: 700, margin: 0, color: '#92400e' }}>Наближення терміну придатності</h3>
              </div>
            </div>
            <div style={{ border: 'none', borderRadius: 0 }}>
              {isExpiringFetching && (!expiringData || (expiringData?.items || []).length === 0) ? (
                 <TableSkeleton rows={10} />
              ) : (expiringData?.items || []).length > 0 ? (
                <>
                  <div className="table-scroll" style={{ minHeight: '400px' }}>
                    {isExpiringFetching && (
                        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2px', background: 'var(--accent)', opacity: 0.5, zIndex: 20 }}>
                          <div className="animate-pulse" style={{ height: '100%', background: 'var(--accent)' }}></div>
                        </div>
                    )}
                    <table className="table-premium">
                      <thead>
                        <tr>
                          <th>Тип активу</th>
                          <th>Термін</th>
                          <th style={{ textAlign: 'right' }}>Кількість</th>
                        </tr>
                      </thead>
                      <tbody>
                        {(expiringData?.items || []).map((b: any, idx: number) => (
                          <tr key={idx}>
                            <td>
                              <div className="truncate" style={{ fontWeight: 600, maxWidth: '200px', color: '#1e293b' }}>
                                {b.productName}
                              </div>
                            </td>
                            <td>
                              <div style={{ display: 'flex', flexDirection: 'column' }}>
                                 <span style={{ fontWeight: 600, color: '#1e293b' }}>
                                   {b.expiryDate && !isNaN(new Date(b.expiryDate).getTime())
                                     ? format(new Date(b.expiryDate), 'MMM dd, yyyy')
                                     : '—'
                                   }
                                 </span>
                                 <span style={{ fontSize: '0.75rem', color: '#d97706', fontWeight: 500 }}>Залишилося днів: {b.daysLeft}</span>
                              </div>
                            </td>
                            <td style={{ textAlign: 'right' }}><strong style={{ color: '#1e293b' }}>{(b.totalQty ?? 0).toLocaleString()}</strong></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <TableFooter page={expiringPage} pageSize={expiringPageSize} totalCount={expiringData?.totalCount || 0} onPageChange={setExpiringPage} onPageSizeChange={setExpiringPageSize} />
                </>
              ) : (
                <div className="empty-state-container" style={{ padding: '4rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <Clock size={48} style={{ color: '#94a3b8', opacity: 0.2, marginBottom: '1rem' }} />
                  <div className="empty-state-message" style={{ color: '#94a3b8', fontSize: '0.875rem' }}>Стабільність життєвого циклу оптимальна для всіх активів.</div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 4. Document History Log */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '1.5rem 2rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc' }}>
             <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <div style={{ width: '40px', height: '40px', borderRadius: '8px', background: '#fff', color: '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #e2e8f0' }}>
                   <History size={20} />
                </div>
                <div>
                   <h2 style={{ fontSize: '1.125rem', fontWeight: 700, margin: 0, color: '#1e293b' }}>Історія дистрибуції</h2>
                </div>
             </div>
             <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
               <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', background: '#fff', border: '1px solid #e2e8f0', padding: '0 0.75rem', borderRadius: '8px', height: '36px' }}>
                  <Calendar size={14} style={{ color: '#94a3b8' }} />
                  <input type="date" style={{ width: '110px', border: 'none', background: 'transparent', padding: 0, fontSize: '0.8125rem', color: '#1e293b', fontWeight: 600, outline: 'none' }} value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
                  <span style={{ color: '#cbd5e1' }}>–</span>
                  <input type="date" style={{ width: '110px', border: 'none', background: 'transparent', padding: 0, fontSize: '0.8125rem', color: '#1e293b', fontWeight: 600, outline: 'none' }} value={dateTo} onChange={e => setDateTo(e.target.value)} />
               </div>
               <button className="btn btn-ghost" style={{ height: '36px', padding: '0 1rem', fontSize: '0.8125rem', color: '#64748b', backgroundColor: '#fff', border: '1px solid #e2e8f0' }} onClick={() => handleExport('/reports/document-history/export', `movement_report_${format(new Date(), 'yyyyMMdd')}.csv`, { warehouseId, dateFrom, dateTo })}>
                 <Download size={14} /> Експорт CSV
               </button>
             </div>
          </div>

          <div style={{ border: 'none', borderRadius: 0 }}>
            {isDocFetching && (!docData || (docData?.items || []).length === 0) ? (
               <TableSkeleton rows={10} />
            ) : (docData?.items || []).length > 0 ? (
              <>
                <div className="table-scroll">
                   {isDocFetching && (
                        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2px', background: 'var(--accent)', opacity: 0.5, zIndex: 20 }}>
                          <div className="animate-pulse" style={{ height: '100%', background: 'var(--accent)' }}></div>
                        </div>
                    )}
                  <table className="table-premium">
                    <thead>
                      <tr>
                        <th>Класифікація транзакції</th>
                        <th>Статус</th>
                        <th>Часова мітка</th>
                        <th>Оператор</th>
                        <th style={{ textAlign: 'right' }}>Вартість</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(docData?.items || []).map((d: any) => (
                        <tr key={d.id}>
                          <td style={{ textTransform: 'capitalize', color: '#1e293b', fontWeight: 500 }}>{d.type.replace('_', ' ')}</td>
                          <td>
                            <span className="badge" style={{
                              background: d.status === 'completed' ? '#f0fdf4' : '#f1f5f9',
                              color: d.status === 'completed' ? '#15803d' : '#475569',
                              border: d.status === 'completed' ? '1px solid #dcfce7' : '1px solid #e2e8f0'
                            }}>
                               {d.status === 'completed' ? 'ЗАВЕРШЕНО' : d.status === 'pending' ? 'ОЧІКУЄТЬСЯ' : 'СКАСОВАНО'}
                            </span>
                          </td>
                          <td>
                            <div style={{ fontSize: '0.8125rem', color: '#64748b' }}>
                              {d.dateCreated && !isNaN(new Date(d.dateCreated).getTime())
                                ? format(new Date(d.dateCreated), 'MMM dd, HH:mm')
                                : '—'
                              }
                            </div>
                          </td>
                          <td style={{ color: '#1e293b' }}>{d.createdBy}</td>
                          <td style={{ textAlign: 'right' }}>
                            <span style={{ fontWeight: 700, color: '#1e293b' }}>${(d.totalValue ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2 })}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <TableFooter page={docPage} pageSize={docPageSize} totalCount={docData?.totalCount || 0} onPageChange={setDocPage} onPageSizeChange={setDocPageSize} />
              </>
            ) : (
              <div className="empty-state-container" style={{ padding: '6rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                 <History size={48} style={{ color: '#94a3b8', opacity: 0.2, marginBottom: '1.5rem' }} />
                 <div className="empty-state-message" style={{ color: '#94a3b8' }}>Логістичних рухів не знайдено за вказаними параметрами.</div>
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
