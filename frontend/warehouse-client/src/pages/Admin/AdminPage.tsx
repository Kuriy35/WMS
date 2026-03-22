import { useState, useEffect, useRef } from 'react';
import { useUsers, useRoles, useCreateUser, useDeleteUser, useUpdateUser } from '../../hooks/queries';
import { useAuthStore } from '../../stores/authStore';
import { useDebounce } from '../../hooks/useDebounce';
import toast from 'react-hot-toast';
import { 
  X, Plus, Search, 
  Trash2, 
  Database, User, Mail, 
  Phone,
  Trash, UserCheck,
  Lock, RefreshCw, ArrowLeft, Terminal,
  Pencil
} from 'lucide-react';
import api from '../../api/client';
import TableFooter from '../../components/TableFooter';
import TableSkeleton from '../../components/TableSkeleton';
import { format } from 'date-fns';
import { extractError } from '../../utils/formatters';

interface InitStatus {
  currentStage: string;
  completedStages: string[];
  technicalLogs: string[];
  isRunning: boolean;
}

export default function AdminPage() {
  const { user: currentUser } = useAuthStore();
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10); // Standardized density: 10
  const [filterRole, setFilterRole] = useState('');
  
  const { data, isFetching, error } = useUsers(page, pageSize, filterRole || undefined, debouncedSearch || undefined);
  const { data: rawRoles } = useRoles();

  const userItems = data?.items || [];
  const totalCount = data?.totalCount || 0;
  const roleItems = Array.isArray(rawRoles) ? rawRoles : (rawRoles || []);

  const createUser = useCreateUser();
  const deleteUser = useDeleteUser();
  const updateUser = useUpdateUser();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<any>(null);

  const [form, setForm] = useState({ 
    username: '', password: '', fullName: '', email: '', roleId: '', phone: '' 
  });

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, filterRole]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.roleId) return toast.error('Будь ласка, оберіть роль.');
    try {
      if (editingUser) {
        await updateUser.mutateAsync({ 
          id: editingUser.id, 
          data: { 
            fullName: form.fullName, 
            email: form.email, 
            roleId: Number(form.roleId),
            phone: form.phone 
          } 
        });
        toast.success('Профіль користувача успішно оновлено.');
      } else {
        await createUser.mutateAsync({ ...form, roleId: Number(form.roleId) });
        toast.success('Обліковий запис успішно створено.');
      }
      setIsModalOpen(false);
      setEditingUser(null);
      setForm({ username: '', password: '', fullName: '', email: '', roleId: '', phone: '' });
    } catch (err: any) {
      toast.error(extractError(err, 'Не вдалося зберегти користувача.'));
    }
  };

  const openEdit = (user: any) => {
    setEditingUser(user);
    const role = roleItems.find((r: any) => r.name.toLowerCase() === user.role.toLowerCase());
    setForm({ 
      username: user.username,
      password: '',
      fullName: user.fullName, 
      email: user.email, 
      roleId: role ? String(role.id) : '',
      phone: user.phone || ''
    });
    setIsModalOpen(true);
  };

  const [initLoading, setInitLoading] = useState(false);
  const [initStatus, setInitStatus] = useState<InitStatus | null>(null);
  const terminalContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let interval: any;
    if (initLoading) {
      interval = setInterval(async () => {
        try {
          const res = await api.get('/admin/init-status');
          setInitStatus(res.data);
          if (!res.data.isRunning) {
            setInitLoading(false);
            clearInterval(interval);
          }
        } catch (_e) {}
      }, 800);
    }
    return () => clearInterval(interval);
  }, [initLoading]);

  const handleInitialize = async (source: string | null) => {
    const msg = source === 'clear' 
      ? 'Ви впевнені, що хочете ОЧИСТИТИ БД? Це видалить всі документи та товари, але збереже користувачів.'
      : 'CRITICAL WARNING: This will purge the entire database and reset environmental parameters. This action is irreversible. Proceed with initialization?';
    if (!confirm(msg)) return;
    setInitLoading(true);
    setInitStatus(null);
    try {
      if (source === 'clear') {
        await api.post('/admin/clear-db');
      } else {
        const loadParams = source ? `?source=${source}` : '';
        await api.post(`/admin/load-initial-data${loadParams}`);
        await api.post('/admin/generate-demo-data');
      }
      toast.success(source === 'clear' ? 'Базу даних очищено.' : 'Запущено процес скидання системи.');
    } catch (err: any) {
      toast.error(extractError(err, 'Помилка операції.'));
      setInitLoading(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Ви впевнені, що хочете припинити сесію та доступ цього користувача?')) return;
    try {
      await deleteUser.mutateAsync(id);
      toast.success('Доступ припинено.');
    } catch (err: any) {
      toast.error(extractError(err, 'Не вдалося видалити обліковий запис.'));
    }
  };

  useEffect(() => {
    if (terminalContainerRef.current) {
      terminalContainerRef.current.scrollTop = terminalContainerRef.current.scrollHeight;
    }
  }, [initStatus?.technicalLogs?.length]);

  if (error) {
    return (
      <div className="card access-denied-page">
        <div className="access-denied-icon">
          <Lock size={32} />
        </div>
        <h2 style={{ fontSize: '1.5rem', fontWeight: 700, marginBottom: '1rem', color: '#1e293b' }}>Потрібен операційний дозвіл</h2>
        <p style={{ color: '#64748b', fontSize: '1rem', lineHeight: 1.6 }}>Вашого поточного рівня авторизації недостатньо для доступу до панелі адміністративного керування.</p>
        <button className="btn btn-ghost" style={{ marginTop: '2rem', color: '#64748b' }} onClick={() => window.history.back()}>
           <ArrowLeft size={18} /> Повернутися до безпечної зони
        </button>
      </div>
    );
  }

  return (
    <div className="admin-page">
      <div className="page-header" style={{ marginBottom: '2.5rem' }}>
        <div>
          <h1 className="page-title">Керування користувачами</h1>
          <p style={{ color: '#64748b', fontSize: '1rem', marginTop: '0.5rem' }}>
            Керування доступом для <strong>{totalCount} працівників</strong>.
          </p>
        </div>
        
        <div className="admin-header-row">
          <div style={{ position: 'relative' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
            <input 
              className="filter-input" 
              placeholder="Пошук у реєстрі користувачів..." 
              style={{ paddingLeft: '40px', width: '280px' }}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select 
            className="filter-input" 
            style={{ width: '200px' }} 
            value={filterRole} 
            onChange={e => setFilterRole(e.target.value)}
          >
             <option value="">Усі ролі</option>
             {roleItems.map((r: any) => {
               const ukName = r.name?.toLowerCase() === 'administrator' || r.name?.toLowerCase() === 'admin' ? 'Адміністратор' :
                              r.name?.toLowerCase() === 'accountant' ? 'Бухгалтер' :
                              r.name?.toLowerCase() === 'warehouse worker' || r.name?.toLowerCase() === 'worker' || r.name?.toLowerCase() === 'storekeeper' ? 'Комірник' : r.name;
               return <option key={r.id} value={r.name}>{ukName}</option>;
             })}
          </select>
           <button className="btn btn-primary" onClick={() => { setEditingUser(null); setForm({ username: '', password: '', fullName: '', email: '', roleId: '', phone: '' }); setIsModalOpen(true); }}>
            <Plus size={18} /> Додати користувача
          </button>
        </div>
      </div>

      <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
        {isFetching && (!data || userItems.length === 0) ? (
          <TableSkeleton rows={10} />
        ) : userItems.length > 0 ? (
          <>
            <div className="table-scroll">
              {isFetching && (
                <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '2px', background: 'var(--accent)', opacity: 0.5, zIndex: 20 }}>
                  <div className="animate-pulse" style={{ height: '100%', background: 'var(--accent)' }}></div>
                </div>
              )}
              <table className="table-premium">
                <thead>
                   <tr>
                    <th>Користувач</th>
                    <th>Пошта</th>
                    <th>Роль</th>
                    <th style={{ textAlign: 'right' }}>Управління</th>
                  </tr>
                </thead>
                <tbody>
                  {userItems.map((u: any) => (
                    <tr key={u.id}>
                      <td>
                        <div className="user-meta">
                          <div className="user-avatar-box">
                            <User size={20} />
                          </div>
                          <div>
                            <div className="user-meta-name">{u.fullName}</div>
                            <div className="user-meta-login">@{u.username}</div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="user-contact">
                          <div className="user-contact-row">
                            <Mail size={14} className="user-contact-icon" /> {u.email}
                          </div>
                          {u.phone && (
                            <div className="user-contact-phone">
                              <Phone size={14} className="user-contact-icon" /> {u.phone}
                            </div>
                          )}
                        </div>
                      </td>
                       <td>
                        <span className="badge" style={{ 
                          background: u.role?.toLowerCase() === 'admin' ? '#f1f5f9' : '#f0fdf4',
                          color: u.role?.toLowerCase() === 'admin' ? '#475569' : '#15803d',
                          border: u.role?.toLowerCase() === 'admin' ? '1px solid #e2e8f0' : '1px solid #dcfce7',
                          fontWeight: 600
                        }}>
                           {u.role?.toLowerCase() === 'administrator' || u.role?.toLowerCase() === 'admin' ? 'Адміністратор' : 
                            u.role?.toLowerCase() === 'accountant' ? 'Бухгалтер' : 
                            u.role?.toLowerCase() === 'warehouse worker' || u.role?.toLowerCase() === 'worker' || u.role?.toLowerCase() === 'storekeeper' ? 'Комірник' : u.role}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="table-actions-cell">
                          <button className="btn btn-ghost" onClick={() => openEdit(u)} title="Редагувати" style={{ color: '#64748b' }}>
                            <Pencil size={18} />
                          </button>
                          <button 
                            className="btn btn-ghost" 
                            onClick={() => handleDelete(u.id)} 
                            disabled={deleteUser.isPending || u.isSystem || u.id === currentUser?.id}
                            title="Видалити"
                            style={{ color: '#ef4444' }}
                          >
                            <Trash size={18} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <TableFooter page={page} pageSize={pageSize} totalCount={totalCount} onPageChange={setPage} onPageSizeChange={setPageSize} />
          </>
        ) : (
          <div className="empty-state-container" style={{ padding: '6rem 2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
            <UserCheck size={48} style={{ color: '#94a3b8', opacity: 0.2, marginBottom: '1.5rem' }} />
            <div className="empty-state-message" style={{ color: '#94a3b8' }}>У поточному реєстрі не ідентифіковано жодної авторизованої сутності.</div>
            <button className="btn btn-primary" onClick={() => { setEditingUser(null); setForm({ username: '', password: '', fullName: '', email: '', roleId: '', phone: '' }); setIsModalOpen(true); }} style={{ marginTop: '2rem' }}>
              Додати першого оператора
            </button>
          </div>
        )}
      </div>

      {currentUser?.role?.toLowerCase() === 'admin' && (
        <section style={{ marginTop: '4rem' }}>
          <div className="card" style={{ padding: '3rem' }}>
            <div className="db-section-header">
              <div>
                <div className="db-section-title-row">
                  <Database size={24} style={{ color: '#64748b' }} />
                  <h2 style={{ fontSize: '1.5rem', fontWeight: 700, margin: 0, color: '#1e293b' }}>Керування базою даних</h2>
                </div>
                <p style={{ color: '#64748b', fontSize: '1rem' }}>Оновлення структури та очищення бази даних.</p>
              </div>
              <div className="db-section-actions">
                <button className="btn btn-ghost" style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', color: '#64748b' }} onClick={() => handleInitialize('fallback')} disabled={initLoading}>
                  <RefreshCw size={18} className={initLoading ? 'spin' : ''} style={{ marginRight: '0.5rem' }} /> Запуск з тестовими даними
                </button>
                <button className="btn btn-ghost" style={{ backgroundColor: '#fff', border: '1px solid #e2e8f0', color: '#ef4444' }} onClick={() => handleInitialize('clear')} disabled={initLoading}>
                  <Trash2 size={18} style={{ marginRight: '0.5rem' }} /> Очистити БД
                </button>
                <button className="btn btn-primary" onClick={() => handleInitialize(null)} disabled={initLoading}>
                  <Database size={18} style={{ marginRight: '0.5rem' }} /> Ініціалізація бази даних з API
                </button>
              </div>
            </div>
            
            {(initLoading || initStatus) && (
              <div className="terminal-panel">
                <div className="terminal-header">
                  <Terminal size={18} style={{ color: '#10b981' }} />
                  <span className="terminal-label">Логи системи</span>
                </div>
                <div className="terminal-body" ref={terminalContainerRef}>
                  {initStatus?.technicalLogs.map((log, i) => (
                    <div key={i} style={{ marginBottom: '4px', opacity: i === initStatus.technicalLogs.length - 1 ? 1 : 0.7 }}>
                      <span className="terminal-log-ts">{format(new Date(), 'HH:mm:ss')} -</span>
                      <span style={{ color: log.toLowerCase().includes('error') ? '#ef4444' : 'inherit' }}>{log}</span>
                    </div>
                  ))}
                  {initLoading && <div className="spinner-sm" style={{ marginTop: '1rem', borderTopColor: '#3b82f6' }}></div>}
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {isModalOpen && (
        <div className="modal-overlay">
          <div className="card" style={{ width: '100%', maxWidth: '550px', padding: '3rem', position: 'relative' }}>
            <button className="modal-close-btn" onClick={() => setIsModalOpen(false)}>
              <X size={24} />
            </button>
            <div style={{ marginBottom: '2.5rem' }}>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 700, margin: 0, color: '#1e293b' }}>{editingUser ? 'Редагувати користувача' : 'Додати користувача'}</h2>
              <p style={{ color: '#64748b', fontSize: '0.875rem', marginTop: '0.5rem' }}>Налаштуйте індивідуальні дозволи та облікові дані робочого простору.</p>
            </div>
            
            <form onSubmit={handleSubmit} className="modal-form-grid">
              <div style={{ gridColumn: editingUser ? 'span 2' : 'auto' }}>
                <label className="form-label">Логін</label>
                <input className="input" style={{ width: '100%' }} required value={form.username} disabled={!!editingUser} onChange={e => setForm(f => ({...f, username: e.target.value}))} placeholder="j.doe" />
              </div>
              {!editingUser && (
                <div>
                  <label className="form-label">Пароль</label>
                  <input className="input" style={{ width: '100%' }} type="password" required value={form.password} onChange={e => setForm(f => ({...f, password: e.target.value}))} placeholder="••••••••" />
                </div>
              )}
              <div style={{ gridColumn: 'span 2' }}>
                <label className="form-label">Повне ім'я</label>
                <input className="input" style={{ width: '100%' }} required value={form.fullName} onChange={e => setForm(f => ({...f, fullName: e.target.value}))} placeholder="Jonathan Doe" />
              </div>
              <div style={{ gridColumn: 'span 2' }}>
                <label className="form-label">Електронна пошта</label>
                <input className="input" style={{ width: '100%' }} type="email" required value={form.email} onChange={e => setForm(f => ({...f, email: e.target.value}))} placeholder="j.doe@logistics.net" />
              </div>
              <div>
                <label className="form-label">Телефон</label>
                <input className="input" style={{ width: '100%' }} value={form.phone} onChange={e => setForm(f => ({...f, phone: e.target.value}))} placeholder="+1 (555) 000-0000" />
              </div>
              <div>
                <label className="form-label">Роль</label>
                <select className="input" style={{ width: '100%' }} required value={form.roleId} onChange={e => setForm(f => ({...f, roleId: e.target.value}))}>
                  <option value="">Оберіть роль</option>
                  {roleItems.map((r: any) => {
                    const ukName = r.name?.toLowerCase() === 'administrator' ? 'Адміністратор' :
                                   r.name?.toLowerCase() === 'accountant' ? 'Бухгалтер' :
                                   r.name?.toLowerCase() === 'warehouse worker' || r.name?.toLowerCase() === 'worker' || r.name?.toLowerCase() === 'storekeeper' ? 'Комірник' : r.name;
                    return <option key={r.id} value={r.id}>{ukName}</option>;
                  })}
                </select>
              </div>
              
              <div className="modal-form-actions">
                <button type="button" className="btn btn-ghost" onClick={() => setIsModalOpen(false)}>Скасувати</button>
                <button className="btn btn-primary" type="submit" disabled={createUser.isPending || updateUser.isPending}>
                  {editingUser ? 'Зберегти' : 'Створити'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
