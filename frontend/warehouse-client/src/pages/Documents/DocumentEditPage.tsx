import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCreateDocument, useWarehouses, useCounterparties, useBatches, useWarehouse, useProducts } from '../../hooks/queries';
import type { CreateDocumentRequest } from '../../types';
import toast from 'react-hot-toast';
import Select from 'react-select';
import { 
  ArrowLeft, ArrowRight, Trash, Plus, 
  FileText, List, AlertCircle, CheckCircle2, 
  Inbox, ArrowLeftRight, XCircle, 
  Briefcase, Boxes, Info, Calculator, Zap,
  Terminal, Binary, Scan, Fingerprint, MapPin,
  Cpu, Box, ChevronRight, Radio, Laptop,
  Signal, ShieldAlert, Edit, Check, Pencil,
  Eye, ShieldQuestion, Calendar, Package, UserCheck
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
}

export default function DocumentEditPage() {
  const [step, setStep] = useState<Step>(1);
  const [type, setType] = useState<string>('inbound');
  const [warehouseSrcId, setWarehouseSrcId] = useState<string>('');
  const [warehouseDstId, setWarehouseDstId] = useState<string>('');
  const [counterpartyId, setCounterpartyId] = useState<string>('');
  const [writeOffReason, setWriteOffReason] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const writeOffReasons = useMemo(() => [
    { value: 'EXP', label: 'Прострочення' },
    { value: 'DMG', label: 'Пошкодження' },
    { value: 'INV', label: 'Інвентаризація' },
    { value: 'DEF', label: 'Брак' }
  ], []);

  const navigate = useNavigate();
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
    label: `№${b.id} - ${b.productName} [Залишок: ${b.quantity}]`,
    available: b.quantity,
    price: b.purchasePrice,
    cellId: b.cellId,
    cellName: b.cellName
  })), [batches]);

  const productOptions = useMemo(() => products.map((p: any) => ({ value: String(p.id), label: `${p.name} (${p.sku})` })), [products]);
  
  const srcCellOptions = useMemo(() => srcWarehouse?.cells?.map((c: any) => ({ value: String(c.id), label: c.name })) || [], [srcWarehouse]);
  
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
      label: `${b.cellName} (Залишок: ${b.quantity} ${mapUnit(b.unit)})`,
      available: b.quantity
    }));
  };

  const dstCellOptions = useMemo(() => dstWarehouse?.cells?.map((c: any) => ({ value: String(c.id), label: c.name })) || [], [dstWarehouse]);

  const [details, setDetails] = useState<LineItemState[]>([
    { batchId: 0, productId: 0, cellSrcId: null, cellDstId: null, quantity: 0, pricePerUnit: 0, manufactureDate: '', expiryDate: '' },
  ]);

  const handleDetailChange = (index: number, field: keyof LineItemState, value: any) => {
    setDetails((rows) =>
      rows.map((row, i) => {
        if (i !== index) return row;
        
        let update = { ...row, [field]: value };

        if (field === 'batchId' && !isInbound) {
          const opt = batchOptions.find(o => o.value === String(value));
          if (opt) {
            update.availableQty = opt.available;
            update.pricePerUnit = opt.price;
            update.cellSrcId    = opt.cellId;
          }
        }

        if (field === 'quantity') {
          update.quantity = Number(value || 0);
        }

        if (field === 'cellSrcId' && !isInbound) {
           const rowProduct = update.batchId || update.productId;
           if (rowProduct) {
              const opts = getFilteredSrcCellOptions(update.batchId, update.productId);
              const selectedOpt = opts.find(o => o.value === String(value));
              if (selectedOpt) {
                 update.availableQty = selectedOpt.available;
              }
           }
        }

        if (['batchId', 'productId', 'pricePerUnit'].includes(field)) {
          (update as any)[field] = Number(value || 0);
        } else if (['cellSrcId', 'cellDstId'].includes(field)) {
          (update as any)[field] = value === '' || value === null ? null : Number(value);
        }

        return update;
      })
    );
  };

  const addRow = () => {
    setDetails((rows) => [
      ...rows,
      { batchId: 0, productId: 0, cellSrcId: null, cellDstId: null, quantity: 0, pricePerUnit: 0, manufactureDate: '', expiryDate: '' },
    ]);
  };

  const removeRow = (index: number) => {
    setDetails((rows) => (rows.length > 1 ? rows.filter((_, i) => i !== index) : rows));
  };

  const handleSubmit = async () => {
    setError(null);
    
    if (!isInbound && !warehouseSrcId) {
      toast.error('Потрібно вибрати склад відправлення.');
      return;
    }
    if (isTransfer && !warehouseDstId) {
      toast.error('Потрібно вибрати склад отримання.');
      return;
    }

    let finalNotes = notes || null;
    if (isWriteOff) {
      if (!writeOffReason) {
        toast.error('Потрібна причина для списання.');
        return;
      }
      const reasonLabel = writeOffReasons.find(r => r.value === writeOffReason)?.label;
      finalNotes = `${writeOffReason}: ${reasonLabel}${notes ? ' - ' + notes : ''}`;
    }

    if (isTransfer && warehouseSrcId === warehouseDstId) {
      for (let i = 0; i < details.length; i++) {
        if (details[i].cellSrcId === details[i].cellDstId) {
          toast.error(`Запис #${i + 1}: Склад відправлення та отримання мають бути різними.`);
          return;
        }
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

    try {
      await createDoc.mutateAsync(payload);
      
      const hasShortage = !isInbound && details.some(d => d.quantity > (d.availableQty || 0));
      if (hasShortage) {
        toast('Документ збережено як чернетку. Для завершення потрібно поповнити запаси.', {
          id: 'stock-warn',
          icon: '⚠️',
          style: {
            borderRadius: '10px',
            background: '#fffbeb',
            color: '#854d0e',
            border: '1px solid #fef08a',
            fontWeight: 600
          },
          duration: 5000
        });
      } else {
        toast.success('Документ створено.');
      }
      navigate('/documents');
    } catch (err: any) {
      const apiError = err?.response?.data?.error ?? err?.response?.data?.message ?? 'Не вдалося створити документ.';
      toast.error(typeof apiError === 'string' ? apiError : 'Не вдалося створити документ.');
      setError(typeof apiError === 'string' ? apiError : 'Не вдалося створити документ.');
    }
  };

  const grandTotal = details.reduce((sum, d) => sum + (d.quantity || 0) * (d.pricePerUnit || 0), 0);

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
    })
  };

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
                ? 'Оформіть рух товарів між комірками в межах одного складу.' 
                : 'Заповніть інформацію для створення нового складського документа.'}
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="card" style={{ borderLeft: '4px solid #ef4444', backgroundColor: '#fef2f2', display: 'flex', alignItems: 'center', gap: '1.25rem', padding: '1.5rem', marginBottom: '2.5rem', border: '1px solid #fee2e2' }}>
          <ShieldAlert size={24} style={{ color: '#ef4444' }} />
          <p style={{ margin: 0, color: '#b91c1c', fontWeight: 700, fontSize: '0.9375rem' }}>ПОМИЛКА: {error}</p>
        </div>
      )}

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
                <select className="input" value={type} onChange={(e) => setType(e.target.value)} style={{ width: '100%', height: '36px', fontSize: '0.875rem', border: '1px solid #e2e8f0', borderRadius: '8px', background: '#fff' }}>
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
                  Створити специфікацію товару <ArrowRight size={16} style={{ marginLeft: '0.5rem' }} />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div>
              <div className="table-scroll" style={{ marginBottom: '3rem', border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden' }}>
                <table className="table-premium">
                  <thead style={{ background: '#f8fafc' }}>
                    <tr>
                      <th style={{ width: isInbound ? '30%' : '35%' }}>ТОВАР</th>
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
                    {details.map((d, i) => (
                      <tr key={i}>
                        <td>
                          {isInbound ? (
                            <Select
                              styles={customSelectStyles}
                              options={productOptions}
                              value={productOptions.find(o => o.value === String(d.productId)) || null}
                              onChange={(opt: any) => handleDetailChange(i, 'productId', opt ? opt.value : '')}
                              placeholder="Пошук товару..."
                            />
                          ) : (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                              <Select
                                styles={customSelectStyles}
                                options={batchOptions}
                                value={batchOptions.find(o => o.value === String(d.batchId)) || null}
                                onChange={(opt: any) => handleDetailChange(i, 'batchId', opt ? opt.value : '')}
                                placeholder="Пошук партії..."
                              />
                              {d.availableQty !== undefined && (
                                <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 600, paddingLeft: '0.5rem' }}>
                                  Доступно: <strong style={{ color: '#10b981' }}>{d.availableQty} од.</strong>
                                </span>
                              )}
                            </div>
                          )}
                        </td>

                        {isInbound && (
                          <td>
                            <input className="input" type="date" value={d.expiryDate} onChange={(e) => handleDetailChange(i, 'expiryDate', e.target.value)} style={{ width: '100%', border: '1px solid #e2e8f0', height: '36px', fontSize: '0.875rem' }} />
                          </td>
                        )}

                        {!isInbound && (
                          <td>
                            <Select
                              styles={customSelectStyles}
                              options={getFilteredSrcCellOptions(d.batchId, d.productId)}
                              value={getFilteredSrcCellOptions(d.batchId, d.productId).find(o => o.value === String(d.cellSrcId)) || null}
                              onChange={(opt: any) => handleDetailChange(i, 'cellSrcId', opt ? opt.value : '')}
                              placeholder="Комірка"
                            />
                          </td>
                        )}
                        
                        {(isInbound || isTransfer) && (
                          <td>
                            <Select
                              styles={customSelectStyles}
                              options={dstCellOptions}
                              value={dstCellOptions.find(o => o.value === String(d.cellDstId)) || null}
                              onChange={(opt: any) => handleDetailChange(i, 'cellDstId', opt ? opt.value : '')}
                              placeholder="Комірка"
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
                                borderColor: (!isInbound && d.availableQty !== undefined && d.quantity > d.availableQty) ? '#ef4444' : '#e2e8f0', 
                                height: '36px', 
                                fontSize: '0.875rem',
                                color: (!isInbound && d.availableQty !== undefined && d.quantity > d.availableQty) ? '#ef4444' : '#1e293b',
                                background: (!isInbound && d.availableQty !== undefined && d.quantity > d.availableQty) ? '#fef2f2' : '#fff'
                              }}
                            />
                            {!isInbound && d.availableQty !== undefined && d.quantity > d.availableQty && (
                              <div style={{ 
                                display: 'flex', 
                                alignItems: 'center', 
                                gap: '0.25rem', 
                                color: '#ef4444', 
                                fontSize: '0.65rem', 
                                fontWeight: 800, 
                                marginTop: '0.25rem',
                                textTransform: 'uppercase'
                              }}>
                                <AlertCircle size={10} /> Нестача: {(d.quantity - d.availableQty).toLocaleString()}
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
                          <button type="button" className="btn btn-ghost" onClick={() => removeRow(i)} style={{ color: '#ef4444', border: '1px solid #fee2e2', padding: '0.25rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                             <Trash size={16} strokeWidth={2.5} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                    <button type="button" className="btn btn-ghost" onClick={addRow} style={{ border: '1px dashed #cbd5e1', padding: '0.5rem 1.5rem', background: '#f8fafc', fontSize: '0.875rem' }}>
                      <Plus size={16} style={{ marginRight: '0.5rem' }} /> Додати товар
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep(1)} style={{ color: '#64748b', fontSize: '0.875rem', padding: '0.5rem 1.5rem' }}>
                      <ArrowLeft size={16} style={{ marginRight: '0.5rem' }} /> Повернутися до основної інформації
                    </button>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '300px' }}>
                  <div className="card" style={{ textAlign: 'right', padding: '1.5rem', background: '#1e293b', color: '#fff', border: 'none', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)' }}>
                     <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginBottom: '0.5rem', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em' }}>{isWriteOff ? 'ЗАГАЛЬНА СУМА ЗБИТКІВ' : 'ЗАГАЛЬНА ВАРТІСТЬ'}</div>
                     <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#10b981' }}>
                        {grandTotal.toLocaleString('uk-UA', { minimumFractionDigits: 2 })} ₴
                     </div>
                  </div>
                  
                  <button 
                    type="button" 
                    className="btn btn-primary" 
                    style={{ height: '48px', fontSize: '1rem', fontWeight: 700, background: '#1e293b', color: '#fff', border: 'none', borderRadius: '8px' }} 
                    onClick={handleSubmit} 
                    disabled={createDoc.isPending}
                  >
                    {createDoc.isPending ? <div className="spinner-sm"></div> : 'ЗБЕРЕГТИ ДОКУМЕНТ'}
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
