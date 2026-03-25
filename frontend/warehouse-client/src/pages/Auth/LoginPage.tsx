import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import api from '../../api/client';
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
      const msg = err?.response?.data?.message ?? err?.response?.data ?? 'Невірні дані доступу';
      setError(typeof msg === 'string' ? msg : 'Невірні дані доступу');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-main-content">
        <div className="login-card-wrapper" style={{ maxWidth: '480px', padding: '3.5rem' }}>
          <div className="login-branding">
            <h1 className="login-main-title">Вхід в систему</h1>
            <p className="login-description-text">Автоматизована система управління складськими запасами</p>
          </div>

          <form onSubmit={handleSubmit} className="login-action-form">
            <div className="input-field-group">
              <label className="field-label-text">Логін</label>
              <input
                className="field-input-box"
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="Введіть ваш логін"
                autoComplete="username"
                required
              />
            </div>
            
            <div className="input-field-group">
              <label className="field-label-text">Пароль</label>
              <input
                className="field-input-box"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                required
              />
            </div>

            {error && (
              <div className="login-status-error">
                <span>{error}</span>
              </div>
            )}

            <button className="login-action-button" type="submit" disabled={loading}>
              {loading ? (
                <div className="flex-center-gap">
                  <div className="auth-spinner"></div>
                  <span>АВТОРИЗАЦІЯ</span>
                </div>
              ) : (
                <div className="flex-center-gap">
                  <span>УВІЙТИ</span>
                </div>
              )}
            </button>
          </form>

          <footer className="login-card-footer">
            <p style={{ color: '#94a3b8', fontSize: '0.75rem', marginTop: '1rem' }}>
              В разі виникнення проблем з доступом, будь ласка, зверніться до вашого системного адміністратора
            </p>
            <div className="login-system-version" style={{ marginTop: '2rem', borderTop: '1px solid #f1f5f9', paddingTop: '1.5rem', opacity: 0.6 }}>
              Ver v3.2.1-stable
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
