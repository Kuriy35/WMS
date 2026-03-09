import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserPlus, Lock, User, Mail, Phone, ArrowRight, ShieldAlert, Warehouse, Fingerprint } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/client';
import './LoginPage.css';

export default function RegisterPage() {
  const [form, setForm] = useState({
    username: '',
    password: '',
    fullName: '',
    email: '',
    phone: ''
  });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await api.post('/auth/register', form);
      toast.success('Обліковий запис успішно створено.');
      navigate('/login');
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? err?.response?.data ?? 'Реєстрація не вдалася.';
      setError(typeof msg === 'string' ? msg : 'Реєстрація не вдалася.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card-wrapper" style={{ maxWidth: '480px' }}>
        <div className="login-branding">
          <div className="login-logo-box">
             <Warehouse size={32} />
          </div>
          <h1 className="login-main-title">Створити обліковий запис</h1>
          <p className="login-description-text">Зареєструйтеся для доступу до складської системи</p>
        </div>

        <form onSubmit={handleSubmit} className="login-action-form">
           <div className="input-field-group">
            <label className="field-label-text">Повне ім'я</label>
            <div className="field-input-container">
              <User size={18} className="field-icon" />
              <input
                className="field-input-box"
                type="text"
                value={form.fullName}
                onChange={e => setForm({ ...form, fullName: e.target.value })}
                placeholder="Введіть ваше повне ім'я"
                required
              />
            </div>
          </div>

          <div className="input-field-group">
            <label className="field-label-text">Ім'я користувача</label>
            <div className="field-input-container">
              <Fingerprint size={18} className="field-icon" />
              <input
                className="field-input-box"
                type="text"
                value={form.username}
                onChange={e => setForm({ ...form, username: e.target.value })}
                placeholder="Виберіть ім'я користувача"
                required
              />
            </div>
          </div>

          <div className="input-field-group">
            <label className="field-label-text">Електронна пошта</label>
            <div className="field-input-container">
              <Mail size={18} className="field-icon" />
              <input
                className="field-input-box"
                type="email"
                value={form.email}
                onChange={e => setForm({ ...form, email: e.target.value })}
                placeholder="vasha@poshta.com"
                required
              />
            </div>
          </div>

          <div className="input-field-group">
            <label className="field-label-text">Номер телефону</label>
            <div className="field-input-container">
              <Phone size={18} className="field-icon" />
              <input
                className="field-input-box"
                type="tel"
                value={form.phone}
                onChange={e => setForm({ ...form, phone: e.target.value })}
                placeholder="+380 ..."
              />
            </div>
          </div>

          <div className="input-field-group">
            <label className="field-label-text">Пароль</label>
            <div className="field-input-container">
              <Lock size={18} className="field-icon" />
              <input
                className="field-input-box"
                type="password"
                value={form.password}
                onChange={e => setForm({ ...form, password: e.target.value })}
                placeholder="••••••••"
                required
              />
            </div>
          </div>

          {error && (
            <div className="login-status-error">
              <ShieldAlert size={18} /> 
              <span>{error}</span>
            </div>
          )}

          <button
            className="login-action-button"
            type="submit"
            disabled={loading}
          >
            {loading ? (
              <div className="flex-center-gap">
                <span className="spinner-sm"></span>
                <span>Створення облікового запису...</span>
              </div>
            ) : (
              <div className="flex-center-gap">
                <span>Зареєструватися</span>
                <ArrowRight size={18} />
              </div>
            )}
          </button>
        </form>

        <div className="login-card-footer">
          <p>Вже маєте обліковий запис? 
            <button onClick={() => navigate('/login')} className="register-redirect-link">
              Увійти
            </button>
          </p>
        </div>
        
        <div className="login-system-version">
          &copy; 2026 Warehouse Systems
        </div>
      </div>
    </div>
  );
}
