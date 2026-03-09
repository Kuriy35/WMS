import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import api from '../../api/client';
import { Lock, User, ShieldAlert, ArrowRight, Warehouse, Mail, Phone, Fingerprint } from 'lucide-react';
import './LoginPage.css';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError]       = useState('');
  const [loading, setLoading]   = useState(false);

  const setUser  = useAuthStore(s => s.setUser);
  const navigate = useNavigate();


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await api.post('/auth/login', { username, password });
      const meRes = await api.get('/auth/me');
      setUser(meRes.data);
      navigate('/');
    } catch (err: any) {
      const msg = err?.response?.data?.message ?? err?.response?.data ?? 'Невірні облікові дані. Протокол відхилено.';
      setError(typeof msg === 'string' ? msg : 'Невірні облікові дані. Протокол відхилено.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card-wrapper">
        <div className="login-branding">
          <div className="login-logo-box">
            <Warehouse size={32} />
          </div>
          <h1 className="login-main-title">Доступ до системи WMS</h1>
          <p className="login-description-text">Введіть свої облікові дані для доступу до панелі логістики</p>
        </div>

        <form onSubmit={handleSubmit} className="login-action-form">
          <div className="input-field-group">
            <label className="field-label-text">Ім'я користувача / ID-токен</label>
            <div className="field-input-container">
              <User size={18} className="field-icon" />
              <input
                className="field-input-box"
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="Введіть свій системний ID"
                autoComplete="username"
                required
              />
            </div>
          </div>
          
          <div className="input-field-group">
            <label className="field-label-text">Пароль доступу</label>
            <div className="field-input-container">
              <Lock size={18} className="field-icon" />
              <input
                className="field-input-box"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••••••"
                autoComplete="current-password"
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
                <div className="auth-spinner"></div>
                <span>Перевірка...</span>
              </div>
            ) : (
              <div className="flex-center-gap">
                <span>Увійти до системи</span>
                <ArrowRight size={18} />
              </div>
            )}
          </button>
        </form>

        <div className="login-card-footer">
          <p>Немає облікового запису? 
            <button onClick={() => navigate('/register')} className="register-redirect-link">
              Запитати доступ
            </button>
          </p>
        </div>
        
        <div className="login-system-version">
          &copy; 2026 Warehouse Systems v3.0.1
        </div>
      </div>
    </div>
  );
}
