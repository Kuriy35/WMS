import { useParams, useNavigate } from 'react-router-dom';
import { 
  useWarehouse, useStock, useAddCell, useUpdateCell, useDeleteCell, useWarehouseInventory 
} from '../../hooks/queries';
import { 
  ArrowLeft, Warehouse as WarehouseIcon, MapPin, Box, Database, 
  AlertCircle, Users, Edit2, Trash2, Plus, X, Search, 
  Activity, Layers, Info, CheckCircle2, Package, 
  User, BarChart3, Settings, ShieldCheck, 
  ArrowUpRight, AlertTriangle, Zap, Terminal,
  Maximize2, LayoutGrid, Gauge, BoxSelect,
  MoreVertical, Share2, Printer, MapPinned,
  UserCheck, ShieldAlert
} from 'lucide-react';
import React, { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import { useDebounce } from '../../hooks/useDebounce';
import TableSkeleton from '../../components/TableSkeleton';
import TableFooter from '../../components/TableFooter';

function CollapsibleProductList({ products }: { products: any[] }) {
  const [isExpanded, setIsExpanded] = useState(false);
  const showMore = products.length > 3;
  const displayedProducts = isExpanded ? products : products.slice(0, 3);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
      {displayedProducts.length > 0 ? displayedProducts.map((p: any, i: number) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8125rem', color: '#1e293b' }}>
          <div style={{ width: '4px', height: '4px', borderRadius: '2px', backgroundColor: '#94a3b8' }}></div>
          <span style={{ fontWeight: 600 }}>{p.productName}</span> 
          <span style={{ color: '#64748b', fontWeight: 800 }}>({(p.quantity ?? 0).toLocaleString()})</span>
        </div>
      )) : <span style={{ fontSize: '0.8125rem', fontStyle: 'italic', color: '#94a3b8' }}>Zero stock</span>}
      
      {showMore && (
        <button 
          onClick={() => setIsExpanded(!isExpanded)}
          style={{ 
            background: 'none', 
            border: 'none', 
            padding: 0, 
            marginTop: '0.4rem',
            textAlign: 'left',
            cursor: 'pointer',
            fontSize: '0.75rem',
            fontWeight: 700,
            color: '#2563eb',
            transition: 'color 0.2s'
          }}
        >
          {isExpanded ? 'Згорнути' : `Показати всі (${products.length})`}
        </button>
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
  const cellPageSize = 5;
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
        <ShieldAlert size={64} style={{ color: '#dc2626', marginBottom: '2rem', margin: '0 auto' }} />
        <h2 style={{ fontSize: '1.75rem', fontWeight: 800, marginBottom: '1rem', color: '#1e293b' }}>Помилка ідентифікації вузла</h2>
        <p style={{ color: '#64748b', fontSize: '1rem', lineHeight: 1.6 }}>Вказаний ідентифікатор логістичного вузла не існує в реєстрі.</p>
        <button className="btn btn-ghost" style={{ marginTop: '2.5rem', border: '1px solid #e2e8f0' }} onClick={() => navigate('/warehouses')}>
           <ArrowLeft size={18} /> Повернутися до списку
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
        toast.success('Карту логічного сектора оновлено.');
      } else {
        await addCell.mutateAsync({
          warehouseId,
          data: { name: cellForm.name, maxCapacity: Number(cellForm.maxCapacity) }
        });
        toast.success('Новий сектор зберігання створено.');
      }
      setIsCellModalOpen(false);
      setEditingCell(null);
      setCellForm({ name: '', maxCapacity: '' });
    } catch (err: any) {
      toast.error(err?.response?.data || 'Не вдалося синхронізувати логічний сектор.');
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
      toast.error('Termination Prohibited: Logical sector contains active inventory.');
      return;
    }

    if (!confirm('Виконати видалення цього сектора зберігання? Дані секторів будуть видалені назавжди.')) return;
    try {
      await deleteCell.mutateAsync(cellId);
      toast.success('Сектор зберігання виведений з експлуатації.');
    } catch (err: any) {
      toast.error(err?.response?.data || 'Не вдалося вивести сектор з експлуатації.');
    }
  };

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', color: '#1e293b' }}>
      <div className="page-header" style={{ marginBottom: '2.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '2rem' }}>
          <button className="btn btn-ghost" onClick={() => navigate('/warehouses')} style={{ width: '48px', height: '48px', padding: 0, border: '1px solid #e2e8f0', borderRadius: '12px' }}>
            <ArrowLeft size={22} />
          </button>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.25rem' }}>
               <h1 className="page-title" style={{ margin: 0, fontSize: '2rem', fontWeight: 800 }}>{warehouse.name}</h1>
            </div>
            <p style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', color: '#64748b', fontSize: '1rem', marginTop: '0.4rem' }}>
              <MapPin size={18} style={{ color: '#94a3b8' }} /> {warehouse.city} • <span style={{ fontWeight: 500 }}>{warehouse.address}</span>
            </p>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '1rem' }}>
           <button className="btn btn-primary" onClick={() => navigate('/documents/new')} style={{ padding: '0 1.5rem', fontWeight: 700 }}>
              <Plus size={18} /> Створити новий документ
           </button>
        </div>
      </div>

      <div className="grid-responsive" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '1.5rem', marginBottom: '3rem' }}>
        <div className="card" style={{ padding: '2rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', border: '1px solid #e2e8f0' }}>
           <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '1rem' }}>
                 <Gauge size={18} style={{ color: '#94a3b8' }} />
                 <div style={{ fontSize: '0.65rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Волюметричне заповнення</div>
              </div>
              <div style={{ fontSize: '1.875rem', fontWeight: 800, color: '#1e293b', letterSpacing: '-0.02em' }}>
                 {inventory.reduce((acc, c) => acc + (c.currentLoad || 0), 0).toFixed(1)} 
                 <span style={{ fontSize: '1rem', color: '#94a3b8', fontWeight: 500, margin: '0 0.5rem' }}>/</span>
                 {(warehouse.totalCapacity ?? 0).toLocaleString()} <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontWeight: 700 }}>м³</span>
              </div>
           </div>
           
           <div style={{ position: 'relative', width: '72px', height: '72px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg style={{ transform: 'rotate(-90deg)', width: '72px', height: '72px' }}>
                <circle cx="36" cy="36" r="32" stroke="#f1f5f9" strokeWidth="8" fill="transparent" />
                <circle cx="36" cy="36" r="32" stroke="#2563eb" strokeWidth="8" fill="transparent" strokeDasharray={2 * Math.PI * 32} strokeDashoffset={2 * Math.PI * 32 * (1 - Math.min((inventory.reduce((acc, c) => acc + (c.currentLoad || 0), 0) / (warehouse.totalCapacity || 1)) , 1))} style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(0.4, 0, 0.2, 1)', strokeLinecap: 'round' }} />
              </svg>
              <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem', fontWeight: 900, color: '#1e293b' }}>
                {((inventory.reduce((acc, c) => acc + (c.currentLoad || 0), 0) / (warehouse.totalCapacity || 1)) * 100).toFixed(0)}%
              </div>
           </div>
        </div>
        <div className="card" style={{ padding: '2rem', border: '1px solid #e2e8f0' }}>
           <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
              <div style={{ fontSize: '0.65rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Інфраструктурні комірки</div>
              <LayoutGrid size={18} style={{ color: '#94a3b8' }} />
           </div>
           <div style={{ fontSize: '1.875rem', fontWeight: 800, color: '#1e293b' }}>{warehouse.cells?.length || 0}</div>
        </div>
        <div className="card" style={{ padding: '2rem', border: '1px solid #e2e8f0' }}>
           <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
              <div style={{ fontSize: '0.65rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Різноманіття товарів</div>
              <Package size={18} style={{ color: '#94a3b8' }} />
           </div>
           <div style={{ fontSize: '1.875rem', fontWeight: 800, color: '#2563eb' }}>{stockCount}</div>
        </div>
        <div className="card" style={{ padding: '2rem', border: '1px solid #e2e8f0' }}>
           <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
              <div style={{ fontSize: '0.65rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Керівник</div>
              <UserCheck size={18} style={{ color: '#94a3b8' }} />
           </div>
           <div className="truncate" style={{ fontSize: '1.125rem', fontWeight: 800, height: '40px', display: 'flex', alignItems: 'center', color: '#1e293b' }}>
              {warehouse.manager?.fullName || 'Не призначено'}
           </div>
        </div>
      </div>

      <div className="card" style={{ padding: 0, marginBottom: '3rem', border: '1px solid #e2e8f0', overflow: 'hidden' }}>
        <div style={{ padding: '2rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc' }}>
           <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
               <div style={{ padding: '0.5rem', background: '#fff', borderRadius: '8px', border: '1px solid #e2e8f0', color: '#2563eb' }}>
                <Activity size={22} />
              </div>
              <div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: 0, color: '#1e293b' }}>Статус комірок</h2>
                <p style={{ margin: 0, fontSize: '0.8125rem', color: '#64748b', marginTop: '0.2rem' }}>Волюметрична карта логічних одиниць зберігання.</p>
              </div>
           </div>
           <div style={{ background: '#fff', padding: '0.6rem 1.25rem', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
              <span style={{ fontSize: '0.65rem', fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.05em', marginRight: '0.75rem' }}>Загальне навантаження:</span>
              <strong style={{ fontSize: '1.125rem', color: '#1e293b' }}>{inventory.reduce((acc, c) => acc + (c.currentLoad || 0), 0).toFixed(1)} м³</strong>
           </div>
        </div>
        
        <div className="table-container" style={{ border: 'none', borderRadius: 0 }}>
          {isInventoryFetching && (!inventory || inventory.length === 0) ? (
            <TableSkeleton rows={5} />
          ) : (
            <div className="table-scroll" style={{ minHeight: '300px' }}>
              {isInventoryFetching && (
                <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2px', background: 'var(--accent)', opacity: 0.5, zIndex: 20 }}>
                  <div className="animate-pulse" style={{ height: '100%', background: 'var(--accent)' }}></div>
                </div>
              )}
              <table className="table-premium">
                <thead>
                  <tr>
                    <th>Логічна комірка</th>
                    <th>Профіль насиченості</th>
                    <th>Волюметричне навантаження</th>
                    <th>Активи</th>
                    <th style={{ textAlign: 'right' }}>Залишкова місткість</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedInventory.map((c: any) => {
                     const usage = c.maxCapacity > 0 ? (Number(c.currentLoad) / Number(c.maxCapacity)) * 100 : 0;
                     const isCritical = usage > 85;
                     return (
                      <tr key={c.cellId}>
                        <td>
                           <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                              <div style={{ width: '32px', height: '32px', borderRadius: '8px', background: '#f1f5f9', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#64748b' }}>
                                 <Layers size={16} />
                              </div>
                              <span style={{ fontWeight: 800, color: '#1e293b' }}>{c.cellName}</span>
                           </div>
                        </td>
                        <td>
                          <div style={{ width: '180px' }}>
                             <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '6px' }}>
                                <span style={{ color: isCritical ? '#dc2626' : '#1e293b', fontWeight: 800 }}>{usage.toFixed(1)}%</span>
                                {isCritical && <AlertTriangle size={14} style={{ color: '#dc2626' }} />}
                             </div>
                             <div style={{ height: '8px', backgroundColor: '#f1f5f9', borderRadius: '4px', overflow: 'hidden' }}>
                               <div style={{ 
                                  height: '100%', 
                                  width: `${Math.min(usage, 100)}%`, 
                                  backgroundColor: isCritical ? '#dc2626' : '#2563eb',
                                  transition: 'width 0.8s cubic-bezier(0.4, 0, 0.2, 1)'
                                }} />
                             </div>
                          </div>
                        </td>
                        <td>
                          <span style={{ fontWeight: 800, color: '#1e293b', fontSize: '1rem' }}>{(c.currentLoad ?? 0).toLocaleString(undefined, { minimumFractionDigits: 1 })}</span>
                          <span style={{ fontSize: '0.75rem', color: '#94a3b8', marginLeft: '0.4rem', fontWeight: 600 }}>/ {c.maxCapacity} м³</span>
                        </td>
                        <td>
                          <CollapsibleProductList products={c.products} />
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ fontWeight: 800, fontSize: '1rem', color: c.freeCapacity < 1 ? '#dc2626' : '#15803d' }}>
                            {(c.freeCapacity ?? 0).toLocaleString(undefined, { minimumFractionDigits: 1 })} <span style={{ fontSize: '0.75rem', fontWeight: 500 }}>м³</span>
                          </div>
                        </td>
                      </tr>
                     );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        <div style={{ borderTop: '1px solid #e2e8f0', background: '#fff' }}>
           <TableFooter page={cellPage} pageSize={cellPageSize} totalCount={inventory.length} onPageChange={setCellPage} />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '2.5rem', marginBottom: '4rem' }}>
        <div className="card" style={{ padding: 0, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
          <div style={{ padding: '1.5rem 2rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc' }}>
             <div>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#1e293b' }}>Карта інфраструктури</h3>
                <p style={{ margin: 0, fontSize: '0.75rem', color: '#64748b', marginTop: '0.15rem' }}>Управління логічними комірками зберігання.</p>
             </div>
             <button className="btn btn-primary btn-sm" onClick={() => setIsCellModalOpen(true)} style={{ fontWeight: 700 }}>
               <Plus size={14} /> Створити комірку
             </button>
          </div>
          <div className="table-container" style={{ border: 'none', borderRadius: 0 }}>
            <table className="table-premium">
              <thead>
                <tr>
                   <th>Ідентифікатор комірки</th>
                   <th>Проектна місткість</th>
                   <th style={{ textAlign:'right' }}>Дії</th>
                </tr>
              </thead>
              <tbody>
                  {warehouse.cells?.map((cell: any) => (
                  <tr key={cell.id}>
                    <td><span style={{ fontWeight: 700, color: '#1e293b' }}>{cell.name}</span></td>
                    <td style={{ color: '#2563eb', fontWeight: 800 }}>{cell.maxCapacity} <span style={{ fontSize: '0.75rem', fontWeight: 500, color: '#94a3b8' }}>м³</span></td>
                    <td style={{ textAlign:'right' }}>
                      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                        <button className="btn btn-ghost btn-sm" style={{ color: '#64748b' }} onClick={(e) => openEditCell(e, cell)}><Edit2 size={14} /></button>
                        <button className="btn btn-ghost btn-sm" style={{ color: '#dc2626' }} onClick={(e) => handleDeleteCell(e, cell.id)}><Trash2 size={14} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
                {warehouse.cells?.length === 0 && (
                   <tr>
                      <td colSpan={3} style={{ textAlign: 'center', padding: '4rem', color: '#94a3b8' }}>Інфраструктурних комірок не визначено.</td>
                   </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="card" style={{ padding: 0, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
          <div style={{ padding: '1.5rem 2rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8fafc' }}>
             <div>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#1e293b' }}>Перелік інвентарю</h3>
                <p style={{ margin: 0, fontSize: '0.75rem', color: '#64748b', marginTop: '0.15rem' }}>Синхронізоване відстеження партій у всіх комірках.</p>
             </div>
             <div style={{ position: 'relative' }}>
               <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
               <input 
                  className="input" 
                  placeholder="Пошук активів..." 
                  style={{ paddingLeft: '32px', height: '36px', fontSize: '0.8125rem', width: '220px', border: '1px solid #e2e8f0' }}
                  value={stockSearch}
                  onChange={e => setStockSearch(e.target.value)}
               />
             </div>
          </div>
          <div className="table-container" style={{ border: 'none', borderRadius: 0 }}>
            {isStockFetching && (!stockData || stockItems.length === 0) ? (
               <TableSkeleton rows={8} />
            ) : (
              <div className="table-scroll" style={{ minHeight: '400px' }}>
                {isStockFetching && (
                  <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2px', background: 'var(--accent)', opacity: 0.5, zIndex: 20 }}>
                    <div className="animate-pulse" style={{ height: '100%', background: 'var(--accent)' }}></div>
                  </div>
                )}
                <table className="table-premium">
                  <thead>
                    <tr>
                      <th>Специфікація</th>
                      <th>SKU</th>
                      <th style={{ textAlign: 'right' }}>Кількість</th>
                      <th style={{ textAlign: 'right' }}>Статус</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stockItems.map((item: any) => (
                      <tr key={`${item.productId}-${item.warehouseId}`}>
                        <td><span style={{ fontWeight: 800, color: '#1e293b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '200px', display: 'block' }}>{item.productName}</span></td>
                        <td><code style={{ fontSize: '0.8125rem', color: '#64748b', fontWeight: 700 }}>{item.sku}</code></td>
                        <td style={{ textAlign: 'right' }}>
                           <span style={{ fontWeight: 800, color: '#1e293b', fontSize: '1rem' }}>{(item.totalQty ?? 0).toLocaleString()}</span>
                           <span style={{ fontSize: '0.75rem', color: '#94a3b8', marginLeft: '0.4rem', fontWeight: 600 }}>{(item.unit || '').toUpperCase()}</span>
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          {item.isLowStock 
                            ? <span className="badge" style={{ background: '#fffbeb', color: '#d97706', border: '1px solid #fef3c7', fontSize: '0.6rem', fontWeight: 800, textTransform: 'uppercase' }}>Критично</span>
                            : <span className="badge" style={{ background: '#f0fdf4', color: '#15803d', border: '1px solid #dcfce7', fontSize: '0.6rem', fontWeight: 800, textTransform: 'uppercase' }}>Оптимально</span>}
                        </td>
                      </tr>
                    ))}
                    {stockItems.length === 0 && (
                       <tr>
                          <td colSpan={4} style={{ textAlign: 'center', padding: '4rem', color: '#94a3b8' }}>Записів про активи не знайдено.</td>
                       </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
            <div style={{ borderTop: '1px solid #e2e8f0', background: '#fff' }}>
               <TableFooter compact page={stockPage} pageSize={10} totalCount={stockCount} onPageChange={setStockPage} />
            </div>
          </div>
        </div>
      </div>

      {isCellModalOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(8px)', zIndex: 3000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="card" style={{ width: '100%', maxWidth: '450px', padding: '3rem', position: 'relative', background: '#fff', border: '1px solid #e2e8f0', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.15)' }}>
             <button onClick={() => { setIsCellModalOpen(false); setEditingCell(null); }} style={{ position: 'absolute', top: '1.5rem', right: '1.5rem', border: 'none', background: 'transparent', cursor: 'pointer', color: '#94a3b8' }}>
                <X size={24} />
             </button>
             <div style={{ marginBottom: '2.5rem' }}>
                <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0, color: '#1e293b', letterSpacing: '-0.025em' }}>{editingCell ? 'Редагування комірки' : 'Створення комірки'}</h2>
                <p style={{ color: '#64748b', fontSize: '0.875rem', marginTop: '0.4rem' }}>Налаштуйте параметри логічного простору та обмеження місткості.</p>
             </div>
             
             <form onSubmit={handleCellSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '2rem' }}>
                <div>
                   <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Ідентифікатор комірки</label>
                   <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} required value={cellForm.name} onChange={e => setCellForm(f => ({...f, name: e.target.value}))} placeholder="Логічна назва (напр. A-101)" />
                </div>
                <div>
                   <label className="form-label" style={{ color: '#64748b', fontWeight: 600 }}>Проектна місткість (м³)</label>
                   <input className="input" style={{ width: '100%', border: '1px solid #e2e8f0' }} type="number" step="0.1" min="0" required value={cellForm.maxCapacity} onChange={e => setCellForm(f => ({...f, maxCapacity: e.target.value}))} placeholder="Макс. навантаження" />
                </div>
                <div style={{ display: 'flex', gap: '1.25rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                   <button type="button" className="btn btn-ghost" style={{ border: '1px solid #e2e8f0' }} onClick={() => { setIsCellModalOpen(false); setEditingCell(null); }}>Скасувати</button>
                   <button className="btn btn-primary" type="submit" style={{ padding: '0 2rem', fontWeight: 700 }}>
                      {editingCell ? 'Зберегти зміни' : 'Додати комірку'}
                   </button>
                </div>
             </form>
          </div>
        </div>
      )}
    </div>
  );
}
