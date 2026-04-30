import { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCreateDocument, useWarehouses, useCounterparties, useBatches, useWarehouse, useProducts } from '../../hooks/queries';
import { useAuthStore } from '../../stores/authStore';
import type { CreateDocumentRequest } from '../../types';
import toast from 'react-hot-toast';
import Select from 'react-select';
import { 
  ArrowLeft
} from 'lucide-react';
import { mapUnit } from '../../utils/formatters';

type Step = 1 | 2;

interface LineItemState {
  batchId: number;
  productId: number;
  cellSrcId: number | null;
  cellDstId: number | null;
  quantity: number;
  pricePerUnit: number;
  manufactureDate: string;
  expiryDate: string;
  productName?: string; 
  availableQty?: number; 
  physicalQty?: number;
  reservedQty?: number;
  unitVolume?: number;
  freeCapacity?: number;
  unit?: string;
}

export default function DocumentEditPage() {
  const [step, setStep] = useState<Step>(1);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [type, setType] = useState<string>('inbound');
  const [warehouseSrcId, setWarehouseSrcId] = useState<string>('');
  const [warehouseDstId, setWarehouseDstId] = useState<string>('');
  const [counterpartyId, setCounterpartyId] = useState<string>('');
  const [writeOffReason, setWriteOffReason] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const writeOffReasons = useMemo(() => [
    { value: 'EXP', label: 'Прострочення' },
    { value: 'DMG', label: 'Пошкодження' },
    { value: 'INV', label: 'Інвентаризація' },
    { value: 'DEF', label: 'Брак' }
  ], []);

  const navigate = useNavigate();
  const user = useAuthStore(s => s.user);

  useEffect(() => {
    if (user?.role === 'storekeeper') {
      navigate('/documents');
      toast.error('Доступ обмежено: Комірники не можуть створювати/редагувати документи');
    }
  }, [user, navigate]);

  const createDoc = useCreateDocument();

  const { data: rawWarehouses } = useWarehouses(1, 100);
  const { data: rawCounterparties } = useCounterparties(1, 100);
  const { data: rawProducts } = useProducts(1, 1000);

  const warehouses = useMemo(() => {
    if (!rawWarehouses) return [];
    return Array.isArray(rawWarehouses) ? rawWarehouses : (rawWarehouses?.items || []);
  }, [rawWarehouses]);

  const counterparties = useMemo(() => {
    if (!rawCounterparties) return [];
    return Array.isArray(rawCounterparties) ? rawCounterparties : (rawCounterparties?.items || []);
  }, [rawCounterparties]);

  const products = useMemo(() => {
    if (!rawProducts) return [];
    return Array.isArray(rawProducts) ? rawProducts : (rawProducts?.items || []);
  }, [rawProducts]);

  const isInbound = type === 'inbound';
  const isOutbound = type === 'outbound';
  const isTransfer = type === 'transfer';
  const isWriteOff = type === 'write_off';

  useEffect(() => {
    if (isTransfer && !warehouseDstId && warehouseSrcId) {
      setWarehouseDstId(warehouseSrcId);
    }
  }, [isTransfer, warehouseSrcId, warehouseDstId]);

  const { data: srcWarehouse } = useWarehouse(Number(warehouseSrcId) || 0);
  const { data: dstWarehouse } = useWarehouse(Number(warehouseDstId) || 0);
  const { data: rawBatches } = useBatches(undefined, Number(warehouseSrcId) || undefined);
  const batches = useMemo(() => {
    if (!rawBatches) return [];
    if (Array.isArray(rawBatches)) return rawBatches;
    if (Array.isArray(rawBatches.items)) return rawBatches.items;
    return [];
  }, [rawBatches]);

  const warehouseOptions = useMemo(() => warehouses.map((w: any) => ({ value: String(w.id), label: `${w.name} (${w.city})` })), [warehouses]);
  const counterpartyOptions = useMemo(() => counterparties.map((c: any) => ({ value: String(c.id), label: c.name })), [counterparties]);
  
  const batchOptions = useMemo(() => batches.map((b: any) => ({ 
    value: String(b.id), 
    label: `№${b.id} - ${b.productName} [Доступно: ${b.availableQuantity} ${mapUnit(b.unit)}]`,
    available: b.availableQuantity,
    physical: b.quantity,
    reserved: b.reservedQuantity,
    price: b.purchasePrice,
    cellId: b.cellId,
    productId: b.productId,
    unit: mapUnit(b.unit)
  })), [batches]);

  const productOptions = useMemo(() => products.map((p: any) => ({ value: String(p.id), label: `${p.name} (${p.sku})`, unitVolume: p.unitVolume })), [products]);
  
  const srcCellOptions = useMemo(() => srcWarehouse?.cells?.map((c: any) => ({ value: String(c.id), label: c.name })) || [], [srcWarehouse]);
  const dstCellOptions = useMemo(() => dstWarehouse?.cells?.map((c: any) => ({ value: String(c.id), label: c.name, freeCapacity: c.freeCapacity })) || [], [dstWarehouse]);
  
  // Custom cell options for each row that include stock context and filtering
  const getFilteredSrcCellOptions = (batchId: number, currentProductId: number) => {
    if (!batchId && !currentProductId) return srcCellOptions;
    
    // Find all cells in this warehouse that have this product/batch
    const relevantBatches = batches.filter(b => 
      (batchId && b.id === batchId) || (!batchId && b.productId === currentProductId)
    );
    
    if (relevantBatches.length === 0) return [];
    
    return relevantBatches.map(b => ({
      value: String(b.cellId),
      label: `${b.cellName} (Доступно: ${b.availableQuantity} ${mapUnit(b.unit)})`,
      available: b.availableQuantity
    }));
  };


  const [details, setDetails] = useState<LineItemState[]>([
    { batchId: 0, productId: 0, cellSrcId: null, cellDstId: null, quantity: 0, pricePerUnit: 0, manufactureDate: '', expiryDate: '' },
  ]);

  const getAdjustedAvailableQty = (index: number, batchId: number, cellSrcId: number | null, originalMax: number) => {
    if (!batchId || isInbound) return originalMax;
    const otherRowsQty = details.reduce((sum, row, i) => {
      if (i !== index && row.batchId === batchId && row.cellSrcId === cellSrcId) {
        return sum + (row.quantity || 0);
      }
      return sum;
    }, 0);
    return Math.max(0, originalMax - otherRowsQty);
  };

  const handleDetailChange = (index: number, field: keyof LineItemState, value: any) => {
    const row = details[index];
    let update = { ...row, [field]: value };

    if (field === 'batchId' && !isInbound) {
      const opt = batchOptions.find(o => o.value === String(value));
      if (opt) {
        update.availableQty = opt.available;
        update.physicalQty = opt.physical;
        update.reservedQty = opt.reserved;
        update.pricePerUnit = opt.price;
        update.cellSrcId = opt.cellId;
        update.unit = opt.unit;
      }
    }

    if (field === 'quantity') {
      const qty = Number(value || 0);
      update.quantity = qty;
      
      const adjMax = getAdjustedAvailableQty(index, update.batchId, update.cellSrcId, update.availableQty || 0);
      if ((isWriteOff || isTransfer || isOutbound) && update.availableQty !== undefined && qty > adjMax) {
        toast.error(`Недостатньо доступного товару (Залишок з урахуванням інших рядків: ${adjMax})`, { id: `qty-check-${index}` });
      }
    }

    if (field === 'cellSrcId' && !isInbound) {
      const opts = getFilteredSrcCellOptions(update.batchId, update.productId);
      const selectedOpt = opts.find(o => o.value === String(value));
      if (selectedOpt) {
        update.availableQty = selectedOpt.available;
      }
    }

    if (field === 'productId' && isInbound) {
      const opt = productOptions.find(o => o.value === String(value));
      if (opt) update.unitVolume = opt.unitVolume;
    }

    if (field === 'cellDstId' && isInbound) {
      const opt = dstCellOptions.find(o => o.value === String(value));
      if (opt) update.freeCapacity = opt.freeCapacity;
    }

    if (['batchId', 'productId', 'pricePerUnit', 'quantity'].includes(field)) {
      (update as any)[field] = Number(value || 0);
    } else if (['cellSrcId', 'cellDstId'].includes(field)) {
      (update as any)[field] = value === '' || value === null ? null : Number(value);
    }

    setDetails(prev => prev.map((r, i) => i === index ? update : r));
  };

  const addRow = () => {
    setDetails((rows) => [
      ...rows,
      { batchId: 0, productId: 0, cellSrcId: null, cellDstId: null, quantity: 0, pricePerUnit: 0, manufactureDate: '', expiryDate: '' },
    ]);
  };

  useEffect(() => {
    if (scrollRef.current && details.length > 1) {
      scrollRef.current.scrollTo({
        top: scrollRef.current.scrollHeight,
        behavior: 'smooth'
      });
    }
  }, [details.length]);

  const removeRow = (index: number) => {
    setDetails((rows) => (rows.length > 1 ? rows.filter((_, i) => i !== index) : rows));
  };

  const handleSubmit = async () => {
    
    if (!isInbound && !warehouseSrcId) {
      toast.error('Потрібно вибрати склад відправлення', { id: 'header-val' });
      return;
    }
    if (isTransfer && !warehouseDstId) {
      toast.error('Потрібно вибрати склад отримання', { id: 'header-val' });
      return;
    }

    let finalNotes = notes || null;
    if (isWriteOff) {
      if (!writeOffReason) {
        toast.error('Потрібна причина для списання', { id: 'header-val' });
        return;
      }
      const reasonLabel = writeOffReasons.find(r => r.value === writeOffReason)?.label;
      finalNotes = `${writeOffReason}: ${reasonLabel}${notes ? ' - ' + notes : ''}`;
    }

    if (isTransfer && warehouseSrcId === warehouseDstId) {
      for (let i = 0; i < details.length; i++) {
        if (details[i].cellSrcId === details[i].cellDstId) {
          toast.error(`Запис #${i + 1}: Склад відправлення та отримання мають бути різними`, { id: `row-val-${i}` });
          return;
        }
      }
    }

    // Line Validation
    for (let i = 0; i < details.length; i++) {
      const d = details[i];
      if (isInbound && !d.productId) {
        toast.error(`Запис #${i + 1}: Виберіть товар`, { id: `row-val-${i}` });
        return;
      }
      if (!isInbound && !d.batchId) {
        toast.error(`Запис #${i + 1}: Виберіть партію товару`, { id: `row-val-${i}` });
        return;
      }
      if (d.quantity <= 0) {
        toast.error(`Запис #${i + 1}: Кількість повинна бути більшою за 0`, { id: `row-val-${i}` });
        return;
      }
      if (isInbound && d.cellDstId && d.unitVolume && d.freeCapacity && (d.quantity * d.unitVolume > d.freeCapacity)) {
        toast.error(`Прихід: недостатньо вільного місця в комірці #${d.cellDstId} (потрібно: ${(d.quantity * d.unitVolume).toFixed(2)}, доступно: ${d.freeCapacity.toFixed(2)})`, { id: `row-val-${i}` });
        return;
      }
    }

    const payload: CreateDocumentRequest = {
      type,
      warehouseSrcId: warehouseSrcId ? Number(warehouseSrcId) : null,
      warehouseDstId: isWriteOff ? null : (warehouseDstId ? Number(warehouseDstId) : null),
      counterpartyId: isWriteOff ? null : (counterpartyId ? Number(counterpartyId) : null),
      notes: finalNotes,
      details: [],
    };


    if (isInbound) {
      payload.inboundDetails = details.map(d => ({
        productId: d.productId || 0,
        purchasePrice: d.pricePerUnit,
        manufactureDate: d.manufactureDate || null,
        expiryDate: d.expiryDate || null,
        cellDstId: d.cellDstId || 0,
        quantity: d.quantity
      }));
    } else {
      payload.details = details.map(d => ({
        batchId: d.batchId || 0,
        cellSrcId: d.cellSrcId,
        cellDstId: d.cellDstId,
        quantity: d.quantity,
        pricePerUnit: d.pricePerUnit
      }));
    }

    const hasShortage = !isInbound && details.some((d, idx) => {
      const adjMax = getAdjustedAvailableQty(idx, d.batchId, d.cellSrcId, d.availableQty || 0);
      return d.quantity > adjMax;
    });

    // Strict validation for stock
    if (!isInbound && hasShortage) {
       toast.error(`Перевищено загальну кількість доступного товару в одному або кількох рядках`, { id: 'stock-val' });
       return;
    }

    try {
      await createDoc.mutateAsync(payload);
      
        toast.success('Документ створено', { id: 'save-status' });
      navigate('/documents');
    } catch (err: any) {
      const apiError = err?.response?.data?.error ?? err?.response?.data?.message ?? 'Не вдалося створити документ';
      toast.error(typeof apiError === 'string' ? apiError : 'Не вдалося створити документ', { id: 'save-status' });
    }
  };

  const grandTotal = details.reduce((sum, d) => sum + (d.quantity || 0) * (d.pricePerUnit || 0), 0);
  const totalQty = details.reduce((sum, d) => sum + (d.quantity || 0), 0);

  const customSelectStyles = {
    control: (base: any, state: any) => ({ 
      ...base, 
      minHeight: '36px', 
      borderRadius: '8px', 
      backgroundColor: '#f8fafc', // bg-slate-50
      borderColor: state.isFocused ? '#1e293b' : '#e2e8f0', // border-slate-200
      boxShadow: 'none',
      '&:hover': { borderColor: '#1e293b' }
    }),
    singleValue: (base: any) => ({ ...base, color: '#1e293b', fontSize: '0.875rem', fontWeight: 600 }),
    placeholder: (base: any) => ({ ...base, fontSize: '0.875rem', color: '#94a3b8' }),
    option: (base: any, state: any) => ({
      ...base,
      backgroundColor: state.isFocused ? '#f1f5f9' : 'transparent',
      color: state.isSelected ? '#1e293b' : '#475569',
      fontWeight: state.isSelected ? 600 : 400,
      cursor: 'pointer',
      fontSize: '0.875rem',
      padding: '0.5rem 0.75rem'
    }),
    menuPortal: (base: any) => ({ ...base, zIndex: 9999 })
  };

  const isSubmitDisabled = createDoc.isPending || (isInbound && details.some(d => d.cellDstId && d.unitVolume && d.freeCapacity && (d.quantity * d.unitVolume > d.freeCapacity)));

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', color: '#1e293b' }}>
      <div className="page-header" style={{ marginBottom: '2.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '2rem' }}>
          <button className="btn btn-ghost" onClick={() => navigate('/documents')} style={{ border: '1px solid #e2e8f0', display: 'flex', gap: '0.5rem', alignItems: 'center', padding: '0.5rem 1rem', borderRadius: '8px' }}>
            <ArrowLeft size={18} style={{ color: '#64748b' }} />
            <span style={{ fontWeight: 600, color: '#64748b' }}>Повернутися до списку</span>
          </button>
          <div>
            <h1 className="page-title" style={{ color: '#1e293b' }}>
               {isTransfer && warehouseSrcId && warehouseSrcId === warehouseDstId ? 'Внутрішнє переміщення (комірки)' : 'Створити новий документ'}
            </h1>
            <p style={{ color: '#64748b', fontSize: '1rem', marginTop: '0.5rem' }}>
              {isTransfer && warehouseSrcId && warehouseSrcId === warehouseDstId 
                ? 'Оформіть рух товарів між комірками в межах одного складу' 
                : 'Заповніть інформацію для створення нового складського документа'}
            </p>
          </div>
        </div>
      </div>



      <div className="card" style={{ padding: 0, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
        <div className="tab-group" style={{ marginBottom: 0, padding: '0.5rem', borderBottom: '1px solid #e2e8f0', background: '#f8fafc', display: 'flex', gap: '0.5rem' }}>
          <button className={`tab ${step === 1 ? 'active' : ''}`} type="button" onClick={() => setStep(1)} style={{ flex: 1, padding: '0.75rem', borderRadius: '8px', background: step === 1 ? '#fff' : 'transparent', boxShadow: step === 1 ? '0 1px 3px rgba(0,0,0,0.1)' : 'none', border: step === 1 ? '1px solid #e2e8f0' : '1px solid transparent' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', justifyContent: 'center' }}>
               <span style={{ width: '22px', height: '22px', borderRadius: '50%', background: step === 1 ? '#1e293b' : '#e2e8f0', color: step === 1 ? '#fff' : '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 800 }}>1</span>
               <span style={{ fontWeight: 700, fontSize: '0.875rem' }}>ОСНОВНА ІНФОРМАЦІЯ</span>
            </div>
          </button>
          <button className={`tab ${step === 2 ? 'active' : ''}`} type="button" onClick={() => (warehouseSrcId || warehouseDstId) && setStep(2)} style={{ flex: 1, padding: '0.75rem', borderRadius: '8px', background: step === 2 ? '#fff' : 'transparent', boxShadow: step === 2 ? '0 1px 3px rgba(0,0,0,0.1)' : 'none', border: step === 2 ? '1px solid #e2e8f0' : '1px solid transparent' }}>
             <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', justifyContent: 'center' }}>
               <span style={{ width: '22px', height: '22px', borderRadius: '50%', background: step === 2 ? '#1e293b' : '#e2e8f0', color: step === 2 ? '#fff' : '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 800 }}>2</span>
               <span style={{ fontWeight: 700, fontSize: '0.875rem' }}>СПИСОК ТОВАРІВ</span>
            </div>
          </button>
        </div>

        <div style={{ padding: '2rem', minHeight: '500px' }}>
          {step === 1 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '1.5rem', background: '#f8fafc', padding: '1.5rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <div>
                <label className="form-label" style={{ color: '#475569', fontWeight: 600, fontSize: '0.875rem', marginBottom: '0.5rem' }}>Тип документа</label>
                <select className="input" value={type} onChange={(e) => setType(e.target.value)} style={{ width: '100%', minHeight: '38px', height: 'auto', padding: '0.25rem 0.5rem', fontSize: '0.875rem', border: '1px solid #e2e8f0', borderRadius: '8px', background: '#fff' }}>
                  <option value="inbound">Прибуття товару</option>
                  <option value="outbound">Відвантаження товару</option>
                  <option value="transfer">Переміщення між складами</option>
                  <option value="write_off">Списання товару</option>
                </select>
              </div>

              {!isInbound && (
                <div>
                  <label className="form-label" style={{ color: '#475569', fontWeight: 600, fontSize: '0.875rem', marginBottom: '0.5rem' }}>Відправник</label>
                  <Select
                    styles={customSelectStyles}
                    options={warehouseOptions}
                    value={warehouseOptions.find(o => o.value === warehouseSrcId) || null}
                    onChange={(opt: any) => setWarehouseSrcId(opt ? opt.value : '')}
                    placeholder="Виберіть склад..."
                    isClearable
                    menuPortalTarget={document.body}
                  />
                </div>
              )}

              {(isInbound || isTransfer) && (
                <div>
                  <label className="form-label" style={{ color: '#475569', fontWeight: 600, fontSize: '0.875rem', marginBottom: '0.5rem' }}>Отримувач</label>
                  <Select
                    styles={customSelectStyles}
                    options={warehouseOptions}
                    value={warehouseOptions.find(o => o.value === warehouseDstId) || null}
                    onChange={(opt: any) => setWarehouseDstId(opt ? opt.value : '')}
                    placeholder="Виберіть склад..."
                    isClearable
                    menuPortalTarget={document.body}
                  />
                </div>
              )}

              {(isInbound || isOutbound) && (
                <div>
                  <label className="form-label" style={{ color: '#475569', fontWeight: 600, fontSize: '0.875rem', marginBottom: '0.5rem' }}>{isInbound ? "Постачальник" : "Клієнт"}</label>
                  <Select
                    styles={customSelectStyles}
                    options={counterpartyOptions}
                    value={counterpartyOptions.find(o => o.value === counterpartyId) || null}
                    onChange={(opt: any) => setCounterpartyId(opt ? opt.value : '')}
                    placeholder={isInbound ? "Виберіть постачальника" : "Виберіть клієнта"}
                    isClearable
                    menuPortalTarget={document.body}
                  />
                </div>
              )}

              {isWriteOff && (
                <div>
                  <label className="form-label" style={{ color: '#475569', fontWeight: 600, fontSize: '0.875rem', marginBottom: '0.5rem' }}>Причина списання</label>
                  <Select
                    styles={customSelectStyles}
                    options={writeOffReasons}
                    value={writeOffReasons.find(o => o.value === writeOffReason) || null}
                    onChange={(opt: any) => setWriteOffReason(opt ? opt.value : '')}
                    placeholder="Виберіть причину..."
                    isClearable
                    menuPortalTarget={document.body}
                  />
                </div>
              )}

              <div style={{ gridColumn: 'span 2' }}>
                <label className="form-label" style={{ color: '#475569', fontWeight: 600, fontSize: '0.875rem', marginBottom: '0.5rem' }}>Примітки</label>
                <textarea 
                  className="input" 
                  rows={2} 
                  value={notes} 
                  onChange={(e) => setNotes(e.target.value)} 
                  placeholder={isWriteOff ? "Причина списання..." : "Коротка примітка..."}
                  style={{ width: '100%', padding: '0.75rem', fontSize: '0.875rem', border: '1px solid #e2e8f0', borderRadius: '8px', background: '#fff' }}
                />
              </div>

              <div style={{ gridColumn: 'span 2', display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
                <button type="button" className="btn btn-primary" onClick={() => setStep(2)} style={{ padding: '0 1.5rem', height: '36px', fontSize: '0.875rem', fontWeight: 600, background: '#1e293b', color: '#fff', border: 'none', borderRadius: '6px' }}>
                  Додати деталі документа
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <div className="table-scroll" ref={scrollRef} style={{ marginBottom: '3rem', border: '1px solid #e2e8f0', borderRadius: '12px', overflowY: 'auto', maxHeight: '420px', minHeight: 'auto', position: 'relative' }}>
                <table className="table-premium">
                  <thead style={{ background: '#f8fafc' }}>
                    <tr>
                      <th style={{ width: isInbound ? '30%' : '35%' }}>ТОВАРИ</th>
                      {isInbound && <th style={{ width: '15%' }}>Термін придатності</th>}
                      {!isInbound && <th style={{ width: '17%' }}>КОМІРКА</th>}
                      {(isInbound || isTransfer) && <th style={{ width: '17%' }}>КОМІРКА</th>}
                      <th style={{ textAlign: 'right', width: '5%' }}>Кількість</th>
                      <th style={{ textAlign: 'right', width: '5%' }}>{isWriteOff ? 'Собівартість' : 'Ціна'}</th>
                      <th style={{ textAlign: 'right', width: '15%' }}>{isWriteOff ? 'Сума збитків' : 'Сума'}</th>
                      <th style={{ width: '40px' }}></th>
                    </tr>
                  </thead>
                  <tbody>
                    {details.map((d, i) => {
                      const reqVol = d.quantity * (d.unitVolume || 0);
                      const isOverfilled = isInbound && d.cellDstId && d.unitVolume && d.freeCapacity && (reqVol > d.freeCapacity);
                      const shortage = isOverfilled ? (reqVol - d.freeCapacity!) : 0;
                      
                      return (
                        <tr key={i}>
                          <td>
                            {isInbound ? (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                                <div style={{ fontSize: '0.75rem', display: 'flex', gap: '1rem', marginBottom: '0.2rem' }}>
                                  <span style={{ color: '#0f172a', fontWeight: 800 }}>Доступно: {d.availableQty ?? 0} {mapUnit(d.unit)}</span>
                                  <span style={{ color: '#64748b', fontWeight: 600 }}>Резерв: {d.reservedQty ?? 0} {mapUnit(d.unit)}</span>
                                  <span style={{ color: '#94a3b8' }}>Фіз: {d.physicalQty ?? 0} {mapUnit(d.unit)}</span>
                                </div>
                                <Select
                                  styles={customSelectStyles}
                                  options={productOptions}
                                  value={productOptions.find(o => o.value === String(d.productId)) || null}
                                  onChange={(opt: any) => handleDetailChange(i, 'productId', opt ? opt.value : '')}
                                  placeholder="Пошук товару..."
                                  menuPortalTarget={document.body}
                                />
                              </div>
                            ) : (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                <Select
                                  styles={customSelectStyles}
                                  options={batchOptions}
                                  value={batchOptions.find(o => o.value === String(d.batchId)) || null}
                                  onChange={(opt: any) => handleDetailChange(i, 'batchId', opt ? opt.value : '')}
                                  placeholder="Виберіть партію..."
                                  menuPortalTarget={document.body}
                                />
                                {d.availableQty !== undefined && (
                                  <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600, paddingLeft: '0.5rem' }}>
                                    Доступно: <strong style={{ color: '#10b981' }}>{getAdjustedAvailableQty(i, d.batchId, d.cellSrcId, d.availableQty)}</strong> | Фізично: {d.physicalQty}
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          {isInbound && (
                            <td>
                              <input 
                                type="date" 
                                className="input" 
                                value={d.expiryDate} 
                                onChange={(e) => handleDetailChange(i, 'expiryDate', e.target.value)}
                                style={{ height: '36px', fontSize: '0.8125rem', border: '1px solid #e2e8f0', borderRadius: '6px' }}
                              />
                            </td>
                          )}
                          {!isInbound && (
                            <td>
                              <Select
                                styles={customSelectStyles}
                                options={getFilteredSrcCellOptions(d.batchId, d.productId)}
                                value={getFilteredSrcCellOptions(d.batchId, d.productId).find(o => o.value === String(d.cellSrcId)) || null}
                                onChange={(opt: any) => handleDetailChange(i, 'cellSrcId', opt ? opt.value : '')}
                                placeholder="Комірка..."
                                menuPortalTarget={document.body}
                              />
                            </td>
                          )}
                          {(isInbound || isTransfer) && (
                            <td>
                              <Select
                                styles={{
                                  ...customSelectStyles,
                                  control: (base: any) => ({
                                    ...base,
                                    borderColor: isOverfilled ? '#ef4444' : base.borderColor,
                                    '&:hover': {
                                      borderColor: isOverfilled ? '#ef4444' : base.borderColor
                                    }
                                  })
                                }}
                                options={dstCellOptions}
                                value={dstCellOptions.find(o => o.value === String(d.cellDstId)) || null}
                                onChange={(opt: any) => handleDetailChange(i, 'cellDstId', opt ? opt.value : '')}
                                placeholder="Комірка..."
                                menuPortalTarget={document.body}
                              />
                            </td>
                          )}

                          <td style={{ textAlign: 'right' }}>
                            <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                              <input 
                                className="input" 
                                type="number" 
                                value={d.quantity} 
                                onChange={(e) => handleDetailChange(i, 'quantity', e.target.value)} 
                                style={{ 
                                  textAlign: 'right', 
                                  fontWeight: 700, 
                                  border: '1px solid', 
                                  borderColor: isOverfilled || (!isInbound && d.availableQty !== undefined && d.quantity > d.availableQty) ? '#ef4444' : '#e2e8f0', 
                                  height: '36px', 
                                  width: '80px',
                                  fontSize: '0.875rem',
                                  color: isOverfilled || (!isInbound && d.availableQty !== undefined && d.quantity > d.availableQty) ? '#ef4444' : '#1e293b',
                                  background: isOverfilled || (!isInbound && d.availableQty !== undefined && d.quantity > d.availableQty) ? '#fef2f2' : '#fff',
                                  borderRadius: '6px'
                                }}
                              />
                              {isOverfilled && (
                                <div style={{ 
                                  position: 'absolute',
                                  top: '100%',
                                  right: 0,
                                  background: '#f97316',
                                  color: '#fff',
                                  fontSize: '0.6rem',
                                  fontWeight: 900,
                                  padding: '1px 4px',
                                  borderRadius: '4px',
                                  marginTop: '2px',
                                  whiteSpace: 'nowrap',
                                  zIndex: 10,
                                  boxShadow: '0 2px 4px rgba(249, 115, 22, 0.3)',
                                  textTransform: 'uppercase'
                                }}>
                                  Нестача місця: {shortage.toFixed(1)} м³
                                </div>
                              )}
                              {!isInbound && d.availableQty !== undefined && d.quantity > getAdjustedAvailableQty(i, d.batchId, d.cellSrcId, d.availableQty) && (
                                <div style={{ 
                                  position: 'absolute',
                                  top: '100%',
                                  right: 0,
                                  background: '#ef4444',
                                  color: '#fff',
                                  fontSize: '0.6rem',
                                  fontWeight: 900,
                                  padding: '1px 4px',
                                  borderRadius: '4px',
                                  marginTop: '2px',
                                  whiteSpace: 'nowrap',
                                  zIndex: 10,
                                  boxShadow: '0 2px 4px rgba(239, 68, 68, 0.3)',
                                  textTransform: 'uppercase'
                                }}>
                                  Недостатньо доступного товару
                                </div>
                              )}
                            </div>
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <input 
                              className="input" 
                              type="number" 
                              value={d.pricePerUnit} 
                              onChange={(e) => handleDetailChange(i, 'pricePerUnit', e.target.value)} 
                              style={{ textAlign: 'right', fontWeight: 600, color: '#10b981', border: '1px solid #e2e8f0', height: '36px', fontSize: '0.875rem' }}
                              readOnly={!isInbound}
                            />
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: '#1e293b', fontSize: '0.875rem' }}>
                             {((d.quantity || 0) * (d.pricePerUnit || 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })} ₴
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <button type="button" className="btn btn-ghost" onClick={() => removeRow(i)} style={{ color: '#ef4444', border: '1px solid #fee2e2', padding: '0.25rem 0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.75rem', fontWeight: 700 }}>
                               Видалити
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <button type="button" className="btn btn-ghost" onClick={addRow} style={{ border: '1px dashed #cbd5e1', padding: '0.5rem 1.5rem', background: '#f8fafc', fontSize: '0.875rem' }}>
                      Додати товар
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep(1)} style={{ color: '#64748b', fontSize: '0.875rem', padding: '0.5rem 1.5rem' }}>
                      Повернутися до основної інформації
                    </button>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '300px' }}>
                  <div className="card" style={{ textAlign: 'right', padding: '1.5rem', background: '#1e293b', color: '#fff', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
                     <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginBottom: '0.5rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{isWriteOff ? 'ЗАГАЛЬНА СУМА ЗБИТКІВ' : 'ЗАГАЛЬНА ВАРТІСТЬ'}</div>
                     <div style={{ fontSize: '0.875rem', color: '#e2e8f0', marginBottom: '0.25rem', fontWeight: 600 }}>{totalQty.toLocaleString()} шт.</div>
                     <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#10b981' }}>
                        {grandTotal.toLocaleString('uk-UA', { minimumFractionDigits: 2 })} ₴
                     </div>
                  </div>
                  
                  <button 
                    type="button" 
                    className="btn btn-primary" 
                    style={{ height: '48px', fontSize: '1rem', fontWeight: 700, background: '#1e293b', color: '#fff', border: 'none', borderRadius: '8px' }} 
                    onClick={handleSubmit} 
                    disabled={isSubmitDisabled}
                  >
                    {createDoc.isPending ? 'Збереження...' : 'Створити документ'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
