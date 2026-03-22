import { useParams, useNavigate } from 'react-router-dom';
import { 
  useWarehouse, useStock, useAddCell, useUpdateCell, useDeleteCell, useWarehouseInventory 
} from '../../hooks/queries';
import { mapUnit, extractError } from '../../utils/formatters';
import { 
  ArrowLeft, Warehouse as WarehouseIcon, MapPin, Box, Database, 
  AlertCircle, Users, Pencil, Trash2, Plus, X, Search, 
  Activity, Layers, Info, CheckCircle2, Package, 
  User, BarChart3, Settings, ShieldCheck, 
  ArrowUpRight, AlertTriangle, Zap, Terminal,
  Maximize2, LayoutGrid, Gauge, BoxSelect,
  MoreVertical, Share2, MapPinned,
  UserCheck, ShieldAlert,
  ArrowRight, FileText, Layout, Check
} from 'lucide-react';
import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { useDebounce } from '../../hooks/useDebounce';
import TableSkeleton from '../../components/TableSkeleton';
import TableFooter from '../../components/TableFooter';

function CompactProductList({ products }: { products: any[] }) {
  const displayItems = products.slice(0, 2);
  const remainingCount = products.length - 2;

  if (products.length === 0) {
    return <span style={{ fontSize: '0.8125rem', fontStyle: 'italic', color: '#94a3b8' }}>Запаси відсутні</span>;
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'nowrap' }}>
      {displayItems.map((p: any, i: number) => (
        <span key={i} style={{ 
          fontSize: '0.75rem', 
          fontWeight: 600, 
          background: '#f1f5f9', 
          color: '#334155', 
          padding: '0.2rem 0.6rem', 
          borderRadius: '4px',
          whiteSpace: 'nowrap',
          maxWidth: '120px',
          overflow: 'hidden',
          textOverflow: 'ellipsis'
        }}>
          {p.productName}
        </span>
      ))}
      {remainingCount > 0 && (
        <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#2563eb', whiteSpace: 'nowrap' }}>
          + ще {remainingCount}
        </span>
      )}
    </div>
  );
}

export default function WarehouseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const warehouseId = Number(id);

  const [stockPage, setStockPage] = useState(1);
  const [stockSearch, setStockSearch] = useState('');
  const debouncedStockSearch = useDebounce(stockSearch, 300);

  const { data: warehouse, isFetching: isWarehouseFetching, error: warehouseError } = useWarehouse(warehouseId);
  const { data: stockData, isFetching: isStockFetching } = useStock(warehouseId, undefined, undefined, stockPage, 10, debouncedStockSearch);
  const { data: inventory = [], isFetching: isInventoryFetching } = useWarehouseInventory(warehouseId);

  const [cellPage, setCellPage] = useState(1);
  const cellPageSize = 10;
  const paginatedInventory = inventory.slice((cellPage - 1) * cellPageSize, cellPage * cellPageSize);

  const [isCellModalOpen, setIsCellModalOpen] = useState(false);
  const [editingCell, setEditingCell] = useState<any>(null);
  const [cellForm, setCellForm] = useState({ name: '', maxCapacity: '' });

  const addCell = useAddCell();
  const updateCell = useUpdateCell();
  const deleteCell = useDeleteCell();

  useEffect(() => {
    setStockPage(1);
  }, [debouncedStockSearch]);

  if (isWarehouseFetching && !warehouse) return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: '1.5rem' }}>
       <div className="spinner"></div>
       <span style={{ color: '#64748b', fontWeight: 600, fontSize: '0.875rem' }}>Синхронізація телеметрії об'єкта...</span>
    </div>
  );
  
  if (warehouseError || !warehouse) return (
    <div className="card" style={{ padding: '6rem 4rem', textAlign: 'center', maxWidth: '600px', margin: '6rem auto', border: '1px solid #e2e8f0' }}>
        <h2 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: '1rem', color: '#1e293b' }}>Склад не знайдено</h2>
        <p style={{ color: '#64748b', fontSize: '1rem', lineHeight: 1.6 }}>Склад з таким ідентифікатором не існує.</p>
        <button className="btn btn-ghost" style={{ marginTop: '2.5rem', border: '1px solid #e2e8f0' }} onClick={() => navigate('/warehouses')}>
           Повернутися до списку
        </button>
     </div>
  );

  const stockItems = stockData?.items || [];
  const stockCount = stockData?.totalCount || 0;

  const handleCellSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingCell) {
        const loadInfo = inventory.find((cl: any) => cl.cellId === editingCell.id);
        const currentLoad = loadInfo?.currentLoad || 0;
        if (Number(cellForm.maxCapacity) < currentLoad) {
          toast.error(`Constraint Violation: Capacity cannot be adjusted below current volumetric load (${currentLoad} m³).`);
          return;
        }

        await updateCell.mutateAsync({
          cellId: editingCell.id,
          data: { name: cellForm.name, maxCapacity: Number(cellForm.maxCapacity) }
        });
        toast.success('Комірку оновлено.');
      } else {
        await addCell.mutateAsync({
          warehouseId,
          data: { name: cellForm.name, maxCapacity: Number(cellForm.maxCapacity) }
        });
        toast.success('Нову комірку створено.');
      }
      setIsCellModalOpen(false);
      setEditingCell(null);
      setCellForm({ name: '', maxCapacity: '' });
    } catch (err: any) {
      toast.error(extractError(err, 'Не вдалося зберегти дані комірки.'));
    }
  };

  const openEditCell = (e: React.MouseEvent, cell: any) => {
    e.stopPropagation();
    setEditingCell(cell);
    setCellForm({ name: cell.name, maxCapacity: cell.maxCapacity.toString() });
    setIsCellModalOpen(true);
  };

  const handleDeleteCell = async (e: React.MouseEvent, cellId: number) => {
    e.stopPropagation();
    const loadInfo = inventory.find((cl: any) => cl.cellId === cellId);
    if (loadInfo && loadInfo.currentLoad > 0) {
      toast.error('Видалення заборонено: Сектор містить активні запаси.');
      return;
    }

    if (!confirm('Виконати видалення цієї комірки зберігання? Дані будуть видалені назавжди.')) return;
    try {
      await deleteCell.mutateAsync(cellId);
      toast.success('Комірку видалено.');
    } catch (err: any) {
      toast.error(extractError(err, 'Не вдалося видалити комірку.'));
    }
  };

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', color: '#1e293b' }}>
      <div className="page-header" style={{ marginBottom: '2.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '2rem' }}>
          <button className="btn btn-ghost" onClick={() => navigate('/warehouses')} style={{ padding: '0 1rem', height: '48px', border: '1px solid #e2e8f0', borderRadius: '12px', fontWeight: 600 }}>
            Назад
          </button>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
               <h1 className="page-title" style={{ margin: 0, fontSize: '2rem', fontWeight: 800 }}>{warehouse.name}</h1>
            </div>
            <p style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#64748b', fontSize: '1rem', marginTop: '0.4rem' }}>
              {warehouse.city} • <span style={{ fontWeight: 500 }}>{warehouse.address}</span>
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '1rem' }}>
           <button className="btn btn-primary" onClick={() => navigate('/documents/new')} style={{ height: '40px', padding: '0 1.25rem', fontWeight: 700, fontSize: '0.875rem' }}>
              Новий документ
           </button>
        </div>
      </div>

      <div className="grid-responsive" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.5rem', marginBottom: '3rem' }}>
        <div className="card" style={{ padding: '2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: '1px solid #e2e8f0' }}>
           <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1rem' }}>
                 <div style={{ fontSize: '0.65rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Заповненість</div>
              </div>
              <div style={{ fontSize: '1.875rem', fontWeight: 800, color: '#1e293b', letterSpacing: '-0.02em' }}>
                 {inventory.reduce((acc, c) => acc + (c.currentLoad || 0), 0).toFixed(1)} 
                 <span style={{ fontSize: '1rem', color: '#94a3b8', fontWeight: 500, margin: '0 0.5rem' }}>/</span>
                 {(warehouse.totalCapacity ?? 0).toLocaleString()} <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 700 }}>м³</span>
              </div>
           </div>
           
            <div style={{ flex: 1, marginLeft: '2rem' }}>
              <div style={{ height: '8px', background: '#f1f5f9', borderRadius: '4px', overflow: 'hidden', marginBottom: '0.5rem' }}>
                <div style={{ 
                  width: `${Math.min((inventory.reduce((acc, c) => acc + (c.currentLoad || 0), 0) / (warehouse.totalCapacity || 1)) * 100, 100)}%`, 
                  height: '100%', 
                  background: '#2563eb', 
                  transition: 'width 1s ease' 
                }}></div>
              </div>
              <div style={{ textAlign: 'right', fontSize: '0.875rem', fontWeight: 800, color: '#1e293b' }}>
                {((inventory.reduce((acc, c) => acc + (c.currentLoad || 0), 0) / (warehouse.totalCapacity || 1)) * 100).toFixed(0)}%
              </div>
            </div>
        </div>
        <div className="card" style={{ padding: '2rem', border: '1px solid #e2e8f0' }}>
           <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
              <div style={{ fontSize: '0.65rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Кількість комірок</div>
           </div>
           <div style={{ fontSize: '1.875rem', fontWeight: 800, color: '#1e293b' }}>{warehouse.cells?.length || 0}</div>
        </div>
        <div className="card" style={{ padding: '2rem', border: '1px solid #e2e8f0' }}>
           <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
              <div style={{ fontSize: '0.65rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Різноманіття товарів</div>
           </div>
           <div style={{ fontSize: '1.875rem', fontWeight: 800, color: '#2563eb' }}>{stockCount}</div>
        </div>
        <div className="card" style={{ padding: '2rem', border: '1px solid #e2e8f0' }}>
           <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
              <div style={{ fontSize: '0.65rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Керівник</div>
           </div>
           <div className="truncate" style={{ fontSize: '1.125rem', fontWeight: 800, height: '40px', display: 'flex', alignItems: 'center', color: '#1e293b' }}>
              {warehouse.manager?.fullName || '-'}
           </div>
        </div>
      </div>

      <div className="card" style={{ padding: 0, height: '700px', marginBottom: '3rem', border: '1px solid #e2e8f0', overflow: 'hidden', display: 'flex', flexDirection: 'column', background: '#fff', boxSizing: 'border-box' }}>
        <div style={{ padding: '0 2rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', flexShrink: 0, height: '84px', boxSizing: 'border-box' }}>
           <div style={{ padding: '2rem 0' }}>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: '#1e293b' }}>Список комірок</h2>
              <p style={{ margin: 0, fontSize: '0.8125rem', color: '#64748b', marginTop: '0.2rem' }}>Статус та завантаження комірок складу.</p>
           </div>
           <div style={{ background: '#fff', padding: '0.6rem 1.25rem', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '0.65rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginRight: '0.75rem' }}>Завантаження:</span>
              <strong style={{ fontSize: '1.125rem', color: '#1e293b' }}>{inventory.reduce((acc, c) => acc + (c.currentLoad || 0), 0).toFixed(1)} м³.</strong>
           </div>
        </div>
        
        <div className="table-container" style={{ border: 'none', borderRadius: 0, flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {isInventoryFetching && (!inventory || inventory.length === 0) ? (
            <div style={{ flex: 1, overflow: 'hidden' }}>
              <TableSkeleton rows={10} />
            </div>
          ) : (
            <div className="table-scroll" style={{ flex: 1, overflow: 'hidden', position: 'relative' }}>
              {isInventoryFetching && (
                <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2px', background: 'var(--accent)', opacity: 0.5, zIndex: 20 }}>
                  <div className="animate-pulse" style={{ height: '100%', background: 'var(--accent)' }}></div>
                </div>
              )}
              <table className="table-premium">
                <thead>
                  <tr style={{ height: '42px' }}>
                    <th style={{ padding: '0 1.5rem', width: '20%' }}>Комірка</th>
                    <th style={{ padding: '0 1.5rem', width: '25%' }}>Заповненість</th>
                    <th style={{ padding: '0 1.5rem', width: '20%' }}>Завантаження</th>
                    <th style={{ padding: '0 1.5rem', width: '20%' }}>Товари</th>
                    <th style={{ textAlign: 'right', padding: '0 1.5rem', width: '15%' }}>Вільне місце</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedInventory.map((c: any) => {
                     const usage = c.maxCapacity > 0 ? (Number(c.currentLoad) / Number(c.maxCapacity)) * 100 : 0;
                     const isCritical = usage > 85;
                     return (
                      <tr key={c.cellId} style={{ height: '52px' }}>
                        <td style={{ padding: '0 1.5rem' }}>
                           <span style={{ fontWeight: 800, color: '#1e293b' }}>{c.cellName}</span>
                        </td>
                        <td style={{ padding: '0 1.5rem' }}>
                           <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                              <div style={{ flex: 1, height: '6px', backgroundColor: '#f1f5f9', borderRadius: '3px', overflow: 'hidden' }}>
                                <div style={{ 
                                   height: '100%', 
                                   width: `${Math.min(usage, 100)}%`, 
                                   backgroundColor: isCritical ? '#dc2626' : '#2563eb',
                                   transition: 'width 0.8s cubic-bezier(0.4, 0, 0.2, 1)'
                                 }} />
                              </div>
                              <span style={{ color: isCritical ? '#dc2626' : '#1e293b', fontWeight: 800, fontSize: '0.75rem', width: '45px', textAlign: 'right' }}>{usage.toFixed(1)}%</span>
                           </div>
                        </td>
                        <td style={{ padding: '0 1.5rem' }}>
                          <span style={{ fontWeight: 800, color: '#1e293b', fontSize: '1rem' }}>{(c.currentLoad ?? 0).toLocaleString(undefined, { minimumFractionDigits: 1 })}</span>
                          <span style={{ fontSize: '0.75rem', color: '#94a3b8', marginLeft: '0.4rem', fontWeight: 600 }}>/ {c.maxCapacity} м³.</span>
                        </td>
                        <td style={{ padding: '0 1.5rem' }}>
                          <CompactProductList products={c.products} />
                        </td>
                        <td style={{ padding: '0 1.5rem', textAlign: 'right' }}>
                          <div style={{ fontWeight: 800, fontSize: '1rem', color: c.freeCapacity < 0.5 ? '#dc2626' : '#15803d' }}>
                            {(c.freeCapacity ?? 0).toLocaleString(undefined, { minimumFractionDigits: 1 })} <span style={{ fontSize: '0.75rem', fontWeight: 500 }}>м³</span>
                          </div>
                        </td>
                      </tr>
                     );
                  })}
                  {paginatedInventory.length === 0 && (
                     <tr style={{ height: '520px' }}>
                        <td colSpan={5} style={{ textAlign: 'center', color: '#94a3b8' }}>Комірок не знайдено.</td>
                     </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div style={{ borderTop: '1px solid #e2e8f0', background: '#fff', marginTop: 'auto', flexShrink: 0 }}>
           <TableFooter page={cellPage} pageSize={10} totalCount={inventory.length} onPageChange={setCellPage} />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2.5rem', marginBottom: '4rem' }}>
        <div className="card" style={{ padding: 0, height: '650px', border: '1px solid #e2e8f0', overflow: 'hidden', display: 'flex', flexDirection: 'column', background: '#fff', boxSizing: 'border-box' }}>
          <div style={{ padding: '0 2rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', flexShrink: 0, height: '80px', boxSizing: 'border-box' }}>
             <div style={{ padding: '1.25rem 0' }}>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#1e293b' }}>Список комірок</h3>
                <p style={{ margin: 0, fontSize: '0.75rem', color: '#64748b', marginTop: '0.15rem' }}>Управління комірками зберігання складу.</p>
             </div>
             <button className="btn btn-primary btn-sm" onClick={() => setIsCellModalOpen(true)} style={{ fontWeight: 700, height: '32px', fontSize: '0.75rem' }}>
               Створити комірку
             </button>
          </div>
          <div className="table-container" style={{ border: 'none', borderRadius: 0, flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: '#fff' }}>
            <div className="table-scroll" style={{ flex: 1, overflow: 'hidden', background: '#fff' }}>
              <table className="table-premium" style={{ tableLayout: 'fixed', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ height: '41px' }}>
                     <th style={{ width: '40%', padding: '0 1rem', fontSize: '0.7rem' }}>Комірка</th>
                     <th style={{ width: '30%', padding: '0 1rem', fontSize: '0.7rem' }}>Місткість</th>
                     <th style={{ textAlign:'right', width: '30%', padding: '0 1rem', fontSize: '0.7rem' }}>Дії</th>
                  </tr>
                </thead>
                <tbody>
                    {warehouse.cells?.slice((cellPage - 1) * 10, cellPage * 10).map((cell: any) => (
                    <tr key={cell.id} style={{ height: '47.5px' }}>
                      <td style={{ padding: '0 1rem' }}><span style={{ fontWeight: 700, color: '#1e293b' }}>{cell.name}</span></td>
                      <td style={{ padding: '0 1rem', color: '#2563eb', fontWeight: 800 }}>{cell.maxCapacity} <span style={{ fontSize: '0.75rem', fontWeight: 500, color: '#94a3b8' }}>м³.</span></td>
                      <td style={{ padding: '0 1rem', textAlign:'right' }}>
                        <div style={{ display: 'flex', gap: '0.4rem', justifyContent: 'flex-end' }}>
                          <button className="btn btn-ghost btn-sm" style={{ color: '#64748b', fontSize: '0.75rem', fontWeight: 600, padding: '0 0.5rem', height: '28px' }} onClick={(e) => openEditCell(e, cell)}>
                            <Pencil size={14} />
                          </button>
                          <button className="btn btn-ghost btn-sm" style={{ color: '#dc2626', fontSize: '0.75rem', fontWeight: 600, padding: '0 0.5rem', height: '28px' }} onClick={(e) => handleDeleteCell(e, cell.id)}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {warehouse.cells?.length === 0 && (
                     <tr>
                        <td colSpan={3} style={{ textAlign: 'center', padding: '4rem', color: '#94a3b8' }}>Секторів не знайдено.</td>
                     </tr>
                  )}
                </tbody>
              </table>
            </div>
            <div style={{ borderTop: '1px solid #e2e8f0', background: '#fff', marginTop: 'auto', flexShrink: 0, height: '54px', boxSizing: 'border-box', display: 'flex', alignItems: 'center' }}>
              <TableFooter compact page={cellPage} pageSize={10} totalCount={warehouse.cells?.length || 0} onPageChange={setCellPage} />
            </div>
          </div>
        </div>

        <div className="card" style={{ padding: 0, height: '650px', border: '1px solid #e2e8f0', overflow: 'hidden', display: 'flex', flexDirection: 'column', background: '#fff', boxSizing: 'border-box' }}>
          <div style={{ padding: '0 2rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc', flexShrink: 0, height: '80px', boxSizing: 'border-box' }}>
             <div style={{ padding: '1.25rem 0' }}>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#1e293b' }}>Список товарів</h3>
                <p style={{ margin: 0, fontSize: '0.75rem', color: '#64748b', marginTop: '0.15rem' }}>Актуальні залишки товарів у комірках.</p>
             </div>
             <div style={{ position: 'relative' }}>
                <div style={{ position: 'relative' }}>
                  <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                  <input 
                    className="input" 
                    placeholder="Пошук товарів..." 
                    style={{ height: '32px', fontSize: '0.75rem', width: '180px', border: '1px solid #e2e8f0', paddingLeft: '2.2rem' }}
                    value={stockSearch}
                    onChange={e => setStockSearch(e.target.value)}
                  />
                </div>
             </div>
          </div>
          <div className="table-container" style={{ border: 'none', borderRadius: 0, flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: '#fff' }}>
            {isStockFetching && (!stockData || stockItems.length === 0) ? (
               <div style={{ flex: 1, overflow: 'hidden' }}>
                 <TableSkeleton rows={10} />
               </div>
            ) : (
              <div className="table-scroll" style={{ flex: 1, overflow: 'hidden', position: 'relative' }}>
                {isStockFetching && (
                  <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2px', background: 'var(--accent)', opacity: 0.5, zIndex: 20 }}>
                    <div className="animate-pulse" style={{ height: '100%', background: 'var(--accent)' }}></div>
                  </div>
                )}
                <table className="table-premium" style={{ tableLayout: 'fixed', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ height: '41px' }}>
                       <th style={{ width: '35%', padding: '0 1rem', fontSize: '0.7rem' }}>Товар</th>
                      <th style={{ width: '20%', padding: '0 1rem', fontSize: '0.7rem' }}>Артикул</th>
                      <th style={{ textAlign: 'right', width: '20%', padding: '0 1rem', fontSize: '0.7rem' }}>Кількість</th>
                      <th style={{ textAlign: 'right', width: '25%', padding: '0 1rem', fontSize: '0.7rem' }}>Наявність</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stockItems.map((item: any) => (
                      <tr key={`${item.productId}-${item.warehouseId}`} style={{ height: '47.5px' }}>
                        <td style={{ padding: '0 1rem' }}><span style={{ fontWeight: 800, color: '#1e293b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', display: 'block' }}>{item.productName}</span></td>
                        <td style={{ padding: '0 1rem' }}><code style={{ fontSize: '0.8125rem', color: '#64748b', fontWeight: 700 }}>{item.sku || '-'}</code></td>
                        <td style={{ padding: '0 1rem', textAlign: 'right' }}>
                           <span style={{ fontWeight: 800, color: '#1e293b', fontSize: '1rem' }}>{(item.totalQty ?? 0).toLocaleString()}</span>
                           {item.unit && <span style={{ fontSize: '0.75rem', color: '#94a3b8', marginLeft: '0.1rem', fontWeight: 600 }}> {mapUnit(item.unit)}</span>}
                        </td>
                        <td style={{ padding: '0 1rem', textAlign: 'right' }}>
                          {item.isLowStock 
                            ? <span className="badge" style={{ background: '#fffbeb', color: '#d97706', border: '1px solid #fef3c7', fontSize: '0.6rem', fontWeight: 700, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Низький запас</span>
                            : <span className="badge" style={{ background: '#f0fdf4', color: '#15803d', border: '1px solid #dcfce7', fontSize: '0.6rem', fontWeight: 800, textTransform: 'uppercase', whiteSpace: 'nowrap' }}>Оптимально</span>}
                        </td>
                      </tr>
                    ))}
                    {stockItems.length === 0 && (
                       <tr style={{ height: '475px' }}>
                          <td colSpan={4} style={{ textAlign: 'center', color: '#94a3b8' }}>Товарів не знайдено.</td>
                       </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
            <div style={{ borderTop: '1px solid #e2e8f0', background: '#fff', marginTop: 'auto', flexShrink: 0, height: '54px', boxSizing: 'border-box', display: 'flex', alignItems: 'center' }}>
               <TableFooter compact page={stockPage} pageSize={10} totalCount={stockCount} onPageChange={setStockPage} />
            </div>
          </div>
        </div>
      </div>

      {isCellModalOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(8px)', zIndex: 3000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="card" style={{ width: '100%', maxWidth: '450px', padding: '3rem', position: 'relative', background: '#fff', border: '1px solid #e2e8f0', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.15)' }}>
             <button onClick={() => { setIsCellModalOpen(false); setEditingCell(null); }} style={{ position: 'absolute', top: '1.5rem', right: '1.5rem', border: 'none', background: 'transparent', cursor: 'pointer', color: '#64748b', fontWeight: 700 }}>
                <X size={20} />
             </button>
             <div style={{ marginBottom: '2.5rem' }}>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0, color: '#1e293b', letterSpacing: '-0.025em' }}>{editingCell ? 'Редагування комірки' : 'Створення комірки'}</h2>
                <p style={{ fontSize: '0.875rem', color: '#64748b', marginTop: '0.25rem' }}>Встановіть параметри комірки зберігання.</p>
             </div>
             
             <form onSubmit={handleCellSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                <div>
                   <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Назва комірки</label>
                   <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} required value={cellForm.name} onChange={e => setCellForm(f => ({...f, name: e.target.value}))} placeholder="напр. SEC-042" />
                </div>
                <div>
                   <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Місткість (м³)</label>
                   <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} type="number" step="0.1" min="0" required value={cellForm.maxCapacity} onChange={e => setCellForm(f => ({...f, maxCapacity: e.target.value}))} placeholder="Макс. навантаження" />
                </div>
                <div style={{ display: 'flex', gap: '1.25rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                   <button type="button" className="btn btn-ghost" style={{ border: '1px solid #e2e8f0' }} onClick={() => { setIsCellModalOpen(false); setEditingCell(null); }}>Скасувати</button>
                   <button className="btn btn-primary" type="submit" style={{ padding: '0 2rem', fontWeight: 700 }}>
                      <Check size={16} /> Зберегти
                   </button>
                </div>
             </form>
          </div>
        </div>
      )}
    </div>
  );
}
