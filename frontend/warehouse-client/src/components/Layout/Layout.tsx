import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import { useLogout, useUpdateProfile, useChangePassword } from '../../hooks/queries';
import toast from 'react-hot-toast';
import './Layout.css';

const navItems = [
  { to: '/',              label: 'Головна',       roles: ['admin', 'manager', 'accountant', 'storekeeper'] },
  { to: '/warehouses',    label: 'Склади',        roles: ['admin', 'manager', 'accountant', 'storekeeper'] },
  { to: '/categories',    label: 'Категорії',     roles: ['admin', 'manager', 'accountant', 'storekeeper'] },
  { to: '/products',      label: 'Товари',        roles: ['admin', 'manager', 'accountant', 'storekeeper'] },
  { to: '/counterparties',label: 'Контрагенти',   roles: ['admin', 'manager', 'accountant'] },
  { to: '/documents',     label: 'Документи',     roles: ['admin', 'manager', 'accountant', 'storekeeper'] },
  { to: '/inventories',   label: 'Інвентаризація', roles: ['admin', 'manager', 'accountant', 'storekeeper'] },
  { to: '/stock',         label: 'Запаси',        roles: ['admin', 'manager', 'accountant', 'storekeeper'] },
  { to: '/reports',       label: 'Звіти',         roles: ['admin', 'manager', 'accountant'] },
  { to: '/admin',         label: 'Налаштування',  roles: ['admin'] },
  { to: '/admin/logs',    label: 'Логи',          roles: ['admin'] },
];

function PasswordChangeSection() {
  const [isOpen, setIsOpen] = useState(false);
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const changePassword = useChangePassword();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.newPassword !== form.confirmPassword) {
      toast.error('Паролі не збігаються');
      return;
    }
    try {
      await changePassword.mutateAsync({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      toast.success('Пароль успішно оновлено');
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setIsOpen(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'Помилка оновлення пароля');
    }
  };

  if (!isOpen) {
    return (
      <div style={{ borderTop: '1px solid var(--border-strong)', paddingTop: '1.5rem', marginTop: '1.5rem' }}>
        <button 
          type="button" 
          className="btn btn-ghost" 
          style={{ width: '100%', height: '40px' }}
          onClick={() => setIsOpen(true)}
        >
          ЗМІНИТИ ПАРОЛЬ
        </button>
      </div>
    );
  }

  return (
    <div style={{ padding: '1.5rem', background: 'var(--bg-muted)', border: '1px solid var(--border)', marginTop: '1.5rem' }}>
      <h3 style={{ fontSize: '0.85rem', fontWeight: 800, marginBottom: '1.25rem', textTransform: 'uppercase' }}>
        Заміна пароля
      </h3>
      <form onSubmit={handleSubmit} style={{ display: 'grid', gridTemplateColumns: '1fr', gap: '1rem' }}>
        <div>
          <label className="form-label">Поточний пароль</label>
          <input className="input" style={{ width: '100%' }} type="password" required value={form.currentPassword} onChange={e => setForm(f => ({...f, currentPassword: e.target.value}))} />
        </div>
        <div>
          <label className="form-label">Новий пароль</label>
          <input className="input" style={{ width: '100%' }} type="password" required value={form.newPassword} onChange={e => setForm(f => ({...f, newPassword: e.target.value}))} />
        </div>
        <div>
          <label className="form-label">Підтвердження</label>
          <input className="input" style={{ width: '100%' }} type="password" required value={form.confirmPassword} onChange={e => setForm(f => ({...f, confirmPassword: e.target.value}))} />
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
          <button type="button" className="btn btn-ghost" onClick={() => setIsOpen(false)}>Скасувати</button>
          <button className="btn btn-primary" type="submit" disabled={changePassword.isPending}>
            {changePassword.isPending ? 'Оновлення...' : 'Оновити'}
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
      toast.success('Профіль успішно оновлено');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Помилка оновлення профілю');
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
      {/* Top Navigation */}
      <header className="top-navbar">
        <div className="top-brand">
           <span className="brand-title">WMS</span>
        </div>
        <nav className="top-nav-links">
          {visibleNavItems.map(item => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/' || item.to === '/admin'}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>
        <div className="top-user-area">
          <div className="user-info" onClick={() => setIsProfileModalOpen(true)}>
             <div className="user-details">
               <span className="user-name">{user?.fullName || 'АНОНІМ'}</span>
               <span className="user-role">
                  {user?.role === 'admin' ? 'АДМІНІСТРАТОР' : 
                   user?.role === 'manager' ? 'МЕНЕДЖЕР' : 
                   user?.role === 'accountant' ? 'БУХГАЛТЕР' : 
                   user?.role === 'storekeeper' ? 'КОМІРНИК' : 'ГІСТЬ'}
               </span>
            </div>
          </div>
          <button className="logout-btn" onClick={handleLogout}>
            ВИХІД
          </button>
        </div>
      </header>

      <main className="main-wrapper">
        <div className="main-content">
          <Outlet />
        </div>
      </main>

      {/* Profile Modal */}
      {isProfileModalOpen && (
        <div className="modal-overlay">
          <div className="card" style={{ width: '100%', maxWidth: '500px', position: 'relative', padding: '2rem' }}>
            <button className="modal-close-btn" onClick={() => setIsProfileModalOpen(false)}>
              ✕
            </button>
            
            <div style={{ marginBottom: '2rem', borderBottom: '2px solid #000', paddingBottom: '1rem' }}>
              <h2 style={{ fontSize: '1.5rem', fontWeight: 800, margin: '0 0 0.5rem 0', textTransform: 'uppercase' }}>Профіль</h2>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Особисті дані користувача</p>
            </div>

            <form onSubmit={handleProfileSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
                <div style={{ display: 'flex', gap: '1rem' }}>
                  <div style={{ flex: 1 }}>
                    <label className="form-label">ІДЕНТИФІКАТОР</label>
                    <div className="input" style={{ backgroundColor: 'var(--bg-muted)' }}>
                      <span style={{ fontWeight: 700 }}>@{user?.username}</span>
                    </div>
                  </div>
                  <div style={{ flex: 1 }}>
                    <label className="form-label">РІВЕНЬ ДОСТУПУ</label>
                    <div className="input" style={{ backgroundColor: 'var(--bg-muted)' }}>
                       <span style={{ fontWeight: 700 }}>{user?.role?.toUpperCase()}</span>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="form-label">ПОВНЕ ІМ'Я</label>
                  <input className="input" style={{ width: '100%' }} required value={profileForm.fullName} onChange={e => setProfileForm(f => ({...f, fullName: e.target.value}))} />
                </div>
                <div>
                  <label className="form-label">ЕЛЕКТРОННА ПОШТА</label>
                  <input className="input" style={{ width: '100%' }} type="email" required value={profileForm.email} onChange={e => setProfileForm(f => ({...f, email: e.target.value}))} />
                </div>
                <div>
                  <label className="form-label">КОНТАКТНИЙ НОМЕР</label>
                  <input className="input" style={{ width: '100%' }} type="tel" value={profileForm.phone} onChange={e => setProfileForm(f => ({...f, phone: e.target.value}))} />
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end', marginTop: '1rem' }}>
                  <button type="button" className="btn btn-ghost" onClick={() => setIsProfileModalOpen(false)}>СКАСУВАТИ</button>
                  <button className="btn btn-primary" type="submit" disabled={updateProfile.isPending}>
                    {updateProfile.isPending ? 'ЗБЕРЕЖЕННЯ...' : 'ЗБЕРЕГТИ'}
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
