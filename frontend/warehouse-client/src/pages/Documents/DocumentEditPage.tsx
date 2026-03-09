import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCreateDocument, useWarehouses, useCounterparties, useBatches, useWarehouse, useProducts } from '../../hooks/queries';
import type { CreateDocumentRequest } from '../../types';
import toast from 'react-hot-toast';
import Select from 'react-select';
import { 
  ArrowLeft, ArrowRight, Trash2, Plus, 
  FileText, List, AlertCircle, CheckCircle2, 
  Inbox, ArrowLeftRight, XCircle, 
  Briefcase, Boxes, Info, Calculator, Zap,
  Terminal, Binary, Scan, Fingerprint, MapPin,
  Cpu, Box, ChevronRight, Radio, Laptop,
  Signal, ShieldAlert, Edit, Trash, Check,
  Eye, ShieldQuestion, Calendar, Package, UserCheck
} from 'lucide-react';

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
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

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
  
  const batches = useMemo(() => rawBatches || [], [rawBatches]);

  const warehouseOptions = useMemo(() => warehouses.map((w: any) => ({ value: String(w.id), label: `${w.name} (${w.city})` })), [warehouses]);
  const counterpartyOptions = useMemo(() => counterparties.map((c: any) => ({ value: String(c.id), label: c.name })), [counterparties]);
  
  const batchOptions = useMemo(() => batches.map((b: any) => ({ 
    value: String(b.id), 
    label: `#{b.id} - ${b.productName} [Залишок: ${b.quantity}]`,
    available: b.quantity,
    price: b.purchasePrice,
    cellId: b.cellId,
    cellName: b.cellName
  })), [batches]);

  const productOptions = useMemo(() => products.map((p: any) => ({ value: String(p.id), label: `${p.name} (${p.sku})` })), [products]);
  
  const srcCellOptions = useMemo(() => srcWarehouse?.cells?.map((c: any) => ({ value: String(c.id), label: c.name })) || [], [srcWarehouse]);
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

        if (['batchId', 'productId', 'quantity', 'pricePerUnit'].includes(field)) {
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
      toast.error('Потрібно вибрати логістичне походження.');
      return;
    }
    if (isTransfer && !warehouseDstId) {
      toast.error('Потрібно вибрати логістичний приймач.');
      return;
    }
    if (isWriteOff && !notes.trim()) {
      toast.error('Потрібне операційне обґрунтування для списання.');
      return;
    }

    if (isTransfer && warehouseSrcId === warehouseDstId) {
      for (let i = 0; i < details.length; i++) {
        if (details[i].cellSrcId === details[i].cellDstId) {
          toast.error(`Порушення обмеження (Запис #${i + 1}): Внутрішньовузлове переміщення вимагає вибору різних секторів.`);
          return;
        }
      }
    }

    const payload: CreateDocumentRequest = {
      type,
      warehouseSrcId: warehouseSrcId ? Number(warehouseSrcId) : null,
      warehouseDstId: warehouseDstId ? Number(warehouseDstId) : null,
      counterpartyId: counterpartyId ? Number(counterpartyId) : null,
      notes: notes || null,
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
      toast.success('Протокол ініційовано.');
      navigate('/documents');
    } catch (err: any) {
      const apiError = err?.response?.data?.error ?? err?.response?.data?.message ?? 'Не вдалося ініціювати протокол.';
      toast.error(typeof apiError === 'string' ? apiError : 'Не вдалося ініціювати протокол.');
      setError(typeof apiError === 'string' ? apiError : 'Не вдалося ініціювати протокол.');
    }
  };

  const grandTotal = details.reduce((sum, d) => sum + (d.quantity || 0) * (d.pricePerUnit || 0), 0);

  const customSelectStyles = {
    control: (base: any, state: any) => ({ 
      ...base, 
      minHeight: '48px', 
      borderRadius: '10px', 
      backgroundColor: '#fff', 
      borderColor: state.isFocused ? '#1e293b' : '#e2e8f0',
      boxShadow: 'none',
      '&:hover': { borderColor: '#1e293b' }
    }),
    singleValue: (base: any) => ({ ...base, color: '#1e293b', fontSize: '0.9375rem', fontWeight: 600 }),
    placeholder: (base: any) => ({ ...base, fontSize: '0.9375rem', color: '#94a3b8' }),
    option: (base: any, state: any) => ({
      ...base,
      backgroundColor: state.isFocused ? '#f8fafc' : 'transparent',
      color: state.isSelected ? '#1e293b' : '#64748b',
      fontWeight: state.isSelected ? 700 : 400,
      cursor: 'pointer',
      fontSize: '0.9375rem'
    })
  };

  return (
    <div style={{ maxWidth: '1400px', margin: '0 auto', color: '#1e293b' }}>
      <div className="page-header" style={{ marginBottom: '2.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '2rem' }}>
          <button className="btn btn-ghost" onClick={() => navigate('/documents')} style={{ width: '48px', height: '48px', padding: 0, border: '1px solid #e2e8f0', borderRadius: '12px' }}>
            <ArrowLeft size={22} style={{ color: '#64748b' }} />
          </button>
          <div>
            <h1 className="page-title" style={{ color: '#1e293b' }}>Ініціювати логістичний протокол</h1>
            <p style={{ color: '#64748b', fontSize: '1rem', marginTop: '0.5rem' }}>
              Розпочато нову послідовність стратегічних операцій із запасами.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div className="card" style={{ borderLeft: '4px solid #ef4444', backgroundColor: '#fef2f2', display: 'flex', alignItems: 'center', gap: '1.25rem', padding: '1.5rem', marginBottom: '2.5rem', border: '1px solid #fee2e2' }}>
          <ShieldAlert size={24} style={{ color: '#ef4444' }} />
          <p style={{ margin: 0, color: '#b91c1c', fontWeight: 700, fontSize: '0.9375rem' }}>ПОМИЛКА ПРОТОКОЛУ: {error}</p>
        </div>
      )}

      <div className="card" style={{ padding: 0, border: '1px solid #e2e8f0', overflow: 'hidden' }}>
        <div className="tab-group" style={{ marginBottom: 0, padding: '0.75rem', borderBottom: '1px solid #e2e8f0', background: '#f8fafc' }}>
          <button className={`tab ${step === 1 ? 'active' : ''}`} type="button" onClick={() => setStep(1)} style={{ flex: 1, padding: '1.25rem', borderRadius: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', justifyContent: 'center' }}>
               <span style={{ width: '28px', height: '28px', borderRadius: '50%', background: step === 1 ? '#1e293b' : '#e2e8f0', color: step === 1 ? '#fff' : '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8125rem', fontWeight: 800 }}>1</span>
               <span style={{ fontWeight: 800, fontSize: '0.9375rem' }}>ОГЛЯД ПРОТОКОЛУ</span>
            </div>
          </button>
          <button className={`tab ${step === 2 ? 'active' : ''}`} type="button" onClick={() => (warehouseSrcId || warehouseDstId) && setStep(2)} style={{ flex: 1, padding: '1.25rem', borderRadius: '10px' }}>
             <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', justifyContent: 'center' }}>
               <span style={{ width: '28px', height: '28px', borderRadius: '50%', background: step === 2 ? '#1e293b' : '#e2e8f0', color: step === 2 ? '#fff' : '#64748b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8125rem', fontWeight: 800 }}>2</span>
               <span style={{ fontWeight: 800, fontSize: '0.9375rem' }}>РОЗПОДІЛ МАНІФЕСТУ</span>
            </div>
          </button>
        </div>

        <div style={{ padding: '3.5rem' }}>
          {step === 1 && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '3rem' }}>
              <div>
                <label className="form-label" style={{ color: '#64748b', fontWeight: 800, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>Клас транзакції</label>
                <select className="input" value={type} onChange={(e) => setType(e.target.value)} style={{ width: '100%', height: '52px', border: '1px solid #e2e8f0' }}>
                  <option value="inbound">Протокол вхідного постачання</option>
                  <option value="outbound">Маніфест вихідної відправки</option>
                  <option value="transfer">Міжвузлове переміщення</option>
                  <option value="write_off">Системне списання / Виведення з експлуатації</option>
                </select>
              </div>

              {!isInbound && (
                <div>
                  <label className="form-label" style={{ color: '#64748b', fontWeight: 800, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>Логістичне походження</label>
                  <Select
                    styles={customSelectStyles}
                    options={warehouseOptions}
                    value={warehouseOptions.find(o => o.value === warehouseSrcId) || null}
                    onChange={(opt: any) => setWarehouseSrcId(opt ? opt.value : '')}
                    placeholder="Визначте вузол відправлення..."
                    isClearable
                  />
                </div>
              )}

              {(isInbound || isTransfer) && (
                <div>
                  <label className="form-label" style={{ color: '#64748b', fontWeight: 800, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>Логістичний приймач</label>
                  <Select
                    styles={customSelectStyles}
                    options={warehouseOptions}
                    value={warehouseOptions.find(o => o.value === warehouseDstId) || null}
                    onChange={(opt: any) => setWarehouseDstId(opt ? opt.value : '')}
                    placeholder="Визначте вузол призначення..."
                    isClearable
                  />
                </div>
              )}

              {(isInbound || isOutbound) && (
                <div>
                  <label className="form-label" style={{ color: '#64748b', fontWeight: 800, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>{isInbound ? "Стратегічний постачальник" : "Стратегічний клієнт"}</label>
                  <Select
                    styles={customSelectStyles}
                    options={counterpartyOptions}
                    value={counterpartyOptions.find(o => o.value === counterpartyId) || null}
                    onChange={(opt: any) => setCounterpartyId(opt ? opt.value : '')}
                    placeholder={isInbound ? "Визначте джерело постачання" : "Визначте місце виконання"}
                    isClearable
                  />
                </div>
              )}

              <div style={{ gridColumn: 'span 2' }}>
                <label className="form-label" style={{ color: '#64748b', fontWeight: 800, fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.75rem' }}>Зауваження операційної розвідки</label>
                <textarea 
                  className="input" 
                  rows={4} 
                  value={notes} 
                  onChange={(e) => setNotes(e.target.value)} 
                  placeholder={isWriteOff ? "ОБОВ'ЯЗКОВО: Детальне обґрунтування послідовності списання..." : "Додаткові інструкції до протоколу..."}
                  style={{ width: '100%', padding: '1.25rem', border: '1px solid #e2e8f0' }}
                />
              </div>

              <div style={{ gridColumn: 'span 2', display: 'flex', justifyContent: 'flex-end', marginTop: '2rem' }}>
                <button type="button" className="btn btn-primary" onClick={() => setStep(2)} style={{ padding: '0 3.5rem', height: '56px', fontSize: '1rem', fontWeight: 800 }}>
                  Ініціалізувати розподіл маніфесту <ArrowRight size={20} style={{ marginLeft: '0.75rem' }} />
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
                      <th style={{ width: isInbound ? '30%' : '35%' }}>Ідентифікація активу / партії</th>
                      {isInbound && <th style={{ width: '15%' }}>Дата закінчення терміну</th>}
                      {!isInbound && <th style={{ width: '12%' }}>Сектор походження</th>}
                      {(isInbound || isTransfer) && <th style={{ width: '12%' }}>Цільовий сектор</th>}
                      <th style={{ textAlign: 'right', width: '10%' }}>Об'єм</th>
                      <th style={{ textAlign: 'right', width: '12%' }}>Вартість</th>
                      <th style={{ textAlign: 'right', width: '15%' }}>Загальна сума</th>
                      <th style={{ width: '60px' }}></th>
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
                                  Насиченість вузла: <strong style={{ color: '#10b981' }}>{d.availableQty} од.</strong>
                                </span>
                              )}
                            </div>
                          )}
                        </td>

                        {isInbound && (
                          <td>
                            <input className="input" type="date" value={d.expiryDate} onChange={(e) => handleDetailChange(i, 'expiryDate', e.target.value)} style={{ width: '100%', border: '1px solid #e2e8f0', height: '48px' }} />
                          </td>
                        )}

                        {!isInbound && (
                          <td>
                            <Select
                              styles={customSelectStyles}
                              options={srcCellOptions}
                              value={srcCellOptions.find(o => o.value === String(d.cellSrcId)) || null}
                              onChange={(opt: any) => handleDetailChange(i, 'cellSrcId', opt ? opt.value : '')}
                              placeholder="Сектор"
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
                              placeholder="Сектор"
                            />
                          </td>
                        )}

                        <td style={{ textAlign: 'right' }}>
                          <input 
                            className="input" 
                            type="number" 
                            value={d.quantity} 
                            onChange={(e) => handleDetailChange(i, 'quantity', e.target.value)} 
                            style={{ textAlign: 'right', fontWeight: 800, border: '1px solid #e2e8f0', height: '48px' }}
                          />
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <input 
                            className="input" 
                            type="number" 
                            value={d.pricePerUnit} 
                            onChange={(e) => handleDetailChange(i, 'pricePerUnit', e.target.value)} 
                            style={{ textAlign: 'right', fontWeight: 700, color: '#10b981', border: '1px solid #e2e8f0', height: '48px' }}
                            readOnly={!isInbound}
                          />
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 800, color: '#1e293b', fontSize: '1.0625rem' }}>
                           ${((d.quantity || 0) * (d.pricePerUnit || 0)).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button type="button" className="btn btn-ghost" onClick={() => removeRow(i)} style={{ color: '#ef4444', border: '1px solid #fee2e2' }}>
                             <Trash2 size={18} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                    <button type="button" className="btn btn-ghost" onClick={addRow} style={{ border: '1px dashed #cbd5e1', padding: '0.75rem 2rem', background: '#f8fafc' }}>
                      <Plus size={20} style={{ marginRight: '0.75rem' }} /> Додати запис до маніфесту
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep(1)} style={{ color: '#64748b' }}>
                      <ArrowLeft size={18} style={{ marginRight: '0.5rem' }} /> Повернутися до огляду протоколу
                    </button>
                </div>
                
                <div style={{ display: 'flex', flexDirection: 'column', gap: '2.5rem', width: '400px' }}>
                  <div className="card" style={{ textAlign: 'right', padding: '2rem', background: '#1e293b', color: '#fff', border: 'none', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}>
                     <div style={{ fontSize: '0.8125rem', color: '#94a3b8', marginBottom: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em' }}>СУКУПНА ВАРТІСТЬ</div>
                     <div style={{ fontSize: '2.5rem', fontWeight: 900, color: '#10b981' }}>
                        ${grandTotal.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                     </div>
                  </div>
                  
                  <button 
                    type="button" 
                    className="btn btn-primary" 
                    style={{ height: '64px', fontSize: '1.25rem', fontWeight: 900, letterSpacing: '0.025em' }} 
                    onClick={handleSubmit} 
                    disabled={createDoc.isPending}
                  >
                    {createDoc.isPending ? <div className="spinner-sm"></div> : 'РОЗПОЧАТИ ВИКОНАННЯ ПРОТОКОЛУ'}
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
