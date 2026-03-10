import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { useLogout, useUpdateProfile, useChangePassword } from '../../hooks/queries';
import toast from 'react-hot-toast';
import { 
  BarChart3, Warehouse, Folders, Package, Users, 
  FileText, ClipboardCheck, Database, TrendingUp, 
  Settings, History, LogOut, X, Shield, Lock, AlertCircle,
  ShieldCheck, LayoutGrid, Zap, User, UserCheck, KeyRound
} from 'lucide-react';
import './Layout.css';

const navItems = [
  { to: '/',              label: 'Головна',       icon: LayoutGrid,     roles: ['admin', 'manager', 'accountant', 'storekeeper'] },
  { to: '/warehouses',    label: 'Склади',        icon: Warehouse,      roles: ['admin', 'manager', 'accountant', 'storekeeper'] },
  { to: '/categories',    label: 'Категорії',     icon: Folders,        roles: ['admin', 'manager', 'accountant', 'storekeeper'] },
  { to: '/products',      label: 'Товари',        icon: Package,        roles: ['admin', 'manager', 'accountant', 'storekeeper'] },
  { to: '/counterparties',label: 'Контрагенти',   icon: Users,          roles: ['admin', 'manager', 'accountant'] },
  { to: '/documents',     label: 'Документи',     icon: FileText,       roles: ['admin', 'manager', 'accountant', 'storekeeper'] },
  { to: '/inventories',   label: 'Інвентаризація', icon: ClipboardCheck, roles: ['admin', 'manager', 'storekeeper'] },
  { to: '/stock',         label: 'Запаси',        icon: Database,       roles: ['admin', 'manager', 'accountant', 'storekeeper'] },
  { to: '/reports',       label: 'Звіти',         icon: TrendingUp,     roles: ['admin', 'manager', 'accountant', 'storekeeper'] },
  { to: '/admin',         label: 'Налаштування',  icon: Settings,       roles: ['admin'] },
  { to: '/admin/logs',    label: 'Логи системи',  icon: History,        roles: ['admin'] },
];

function PasswordChangeSection() {
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const changePassword = useChangePassword();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.newPassword !== form.confirmPassword) {
      toast.error('Identity protocol mismatch: Passwords do not align.');
      return;
    }
    try {
      await changePassword.mutateAsync({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      toast.success('Access protocol updated successfully.');
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setIsOpen(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Помилка протоколу безпеки.');
    }
  };

  if (!isOpen) {
    return (
      <div style={{ borderTop: '1px solid var(--border)', paddingTop: '1.5rem', marginTop: '1.5rem' }}>
        <button 
          type="button" 
          className="btn btn-ghost" 
          style={{ width: '100%', justifyContent: 'center', gap: '0.75rem', height: '44px', fontWeight: 800 }}
          onClick={() => setIsOpen(true)}
        >
          <KeyRound size={16} /> 
          ЗМІНИТИ ПАРОЛЬ
        </button>
      </div>
    );
  }

  return (
    <div style={{ borderTop: '1px solid var(--border)', paddingTop: '1.5rem', marginTop: '1.5rem' }}>
      <h3 style={{ fontSize: '0.9rem', fontWeight: 900, marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.75rem', textTransform: 'uppercase', letterSpacing: '1px' }}>
        <Shield size={18} className="text-accent" /> Зміна пароля
      </h3>
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div>
          <label className="form-label">Поточний пароль</label>
          <input className="input" type="password" required value={form.currentPassword} onChange={e => setForm(f => ({...f, currentPassword: e.target.value}))} />
        </div>
        <div>
          <label className="form-label">Новий пароль</label>
          <input className="input" type="password" required value={form.currentPassword} onChange={e => setForm(f => ({...f, currentPassword: e.target.value}))} />
        </div>
        <div>
          <label className="form-label">Підтвердити пароль</label>
          <input className="input" type="password" required value={form.confirmPassword} onChange={e => setForm(f => ({...f, confirmPassword: e.target.value}))} />
        </div>
        <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
          <button type="button" className="btn btn-ghost" onClick={() => setIsOpen(false)}>Скасувати</button>
          <button className="btn btn-primary" type="submit" disabled={changePassword.isPending}>
            {changePassword.isPending ? <div className="spinner-sm"></div> : 'Оновити доступ'}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function Layout() {
  const user      = useAuthStore(s => s.user);
  const clearUser = useAuthStore(s => s.clearUser);
  const logout    = useLogout();
  const navigate  = useNavigate();
  const updateProfile = useUpdateProfile();
  const setUser = useAuthStore(s => s.setUser);

  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({ 
    fullName: user?.fullName || '', 
    email: user?.email || '',
    phone: user?.phone || ''
  });

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateProfile.mutateAsync(profileForm);
      if (user) {
        setUser({ ...user, ...profileForm });
      }
      setIsProfileModalOpen(false);
      toast.success('Personnel record synchronized.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Identity synchronization failure.');
    }
  };

  const handleLogout = async () => {
    await logout.mutateAsync();
    clearUser();
    navigate('/login');
  };

  const userRole = user?.role || '';
  const visibleNavItems = navItems.filter(item => item.roles.includes(userRole));

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="sidebar-logo">
           <div className="sidebar-logo-icon">
              <ShieldCheck size={24} strokeWidth={2.5} />
           </div>
           <span>СИСТЕМА СКЛАДУ</span>
        </div>
        <nav className="sidebar-nav">
          {visibleNavItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/' || item.to === '/admin'}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              {({ isActive }) => (
                <>
                  <item.icon size={20} strokeWidth={isActive ? 2.5 : 2} />
                  <span>{item.label}</span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="user-info" onClick={() => setIsProfileModalOpen(true)} style={{ cursor: 'pointer' }}>
            <div className="user-avatar">
               <UserCheck size={22} className="text-accent" />
            </div>
             <div className="user-details">
               <span className="user-name">{user?.fullName || 'КОРИСТУВАЧ'}</span>
               <span className="user-role">
                  {user?.role === 'admin' ? 'Адміністратор' : 
                   user?.role === 'manager' ? 'Менеджер' : 
                   user?.role === 'accountant' ? 'Бухгалтер' : 
                   user?.role === 'storekeeper' ? 'Комірник' : 'ГіСТЬ'}
               </span>
            </div>
          </div>
          <button className="logout-btn" onClick={handleLogout}>
            <LogOut size={18} /> ВИЙТИ З СИСТЕМИ
          </button>
        </div>
      </aside>
      <main className="main-content">
        <Outlet />
      </main>

      {/* Profile Modal */}
      {isProfileModalOpen && (
        <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(15, 23, 42, 0.4)', backdropFilter: 'blur(12px)', zIndex: 3000, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="card glass-dark" style={{ width: '100%', maxWidth: '520px', margin: '1rem', position: 'relative', padding: '3.5rem', border: 'none', boxShadow: 'var(--shadow-lg)' }}>
            <button onClick={() => setIsProfileModalOpen(false)} style={{ position: 'absolute', top: '1.5rem', right: '1.5rem', background: 'var(--bg-muted)', borderRadius: '50%', width: '36px', height: '36px', display: 'flex', alignItems: 'center', justifyContent: 'center', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
              <X size={20} />
            </button>
            
            <div style={{ marginBottom: '2.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '0.75rem' }}>
                 <User size={24} className="text-accent" />
                 <h2 style={{ fontSize: '1.5rem', fontWeight: 900, margin: 0 }}>Профіль користувача</h2>
              </div>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)', fontWeight: 500 }}>Керування вашими персональними даними в системі.</p>
            </div>

            <form onSubmit={handleProfileSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
               <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                <div>
                  <label className="form-label" style={{ fontWeight: 800, fontSize: '0.7rem' }}>ЛОГІН</label>
                  <input className="input" disabled value={user?.username || ''} style={{ opacity: 0.6, cursor: 'not-allowed' }} />
                </div>
                <div>
                  <label className="form-label" style={{ fontWeight: 800, fontSize: '0.7rem' }}>РОЛЬ</label>
                  <input className="input" disabled value={(user?.role || '').toUpperCase()} style={{ opacity: 0.6, cursor: 'not-allowed' }} />
                </div>
              </div>
              
               <div>
                <label className="form-label" style={{ fontWeight: 800, fontSize: '0.7rem' }}>ПОВНЕ ІМ'Я</label>
                <div style={{ position: 'relative' }}>
                   <User size={16} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                   <input className="input" style={{ paddingLeft: '40px' }} required value={profileForm.fullName} onChange={e => setProfileForm(f => ({...f, fullName: e.target.value}))} />
                </div>
              </div>
              
               <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
                <div>
                  <label className="form-label" style={{ fontWeight: 800, fontSize: '0.7rem' }}>ЕЛЕКТРОННА ПОШТА</label>
                  <input className="input" type="email" required value={profileForm.email} onChange={e => setProfileForm(f => ({...f, email: e.target.value}))} />
                </div>
                <div>
                  <label className="form-label" style={{ fontWeight: 800, fontSize: '0.7rem' }}>НОМЕР ТЕЛЕФОНУ</label>
                  <input className="input" type="tel" value={profileForm.phone} onChange={e => setProfileForm(f => ({...f, phone: e.target.value}))} />
                </div>
              </div>
              
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
                <button type="button" className="btn btn-ghost" onClick={() => setIsProfileModalOpen(false)}>Скасувати</button>
                <button className="btn btn-primary" type="submit" disabled={updateProfile.isPending}>
                  {updateProfile.isPending ? <div className="spinner-sm"></div> : 'Зберегти зміни'}
                </button>
              </div>
            </form>

            <PasswordChangeSection />
          </div>
        </div>
      )}
    </div>
  );
}
