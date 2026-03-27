import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../../stores/authStore';
import api from '../../api/client';
import { Warehouse } from 'lucide-react';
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
        <div className="login-card-wrapper" style={{ maxWidth: '440px', padding: '3.5rem' }}>
          <div className="login-branding">
            <h1 className="login-main-title">WMS</h1>
            <p className="login-description-text">Автоматизована система управління мережею складів</p>
          </div>

          <form onSubmit={handleSubmit} className="login-action-form">
            <div className="input-field-group">
              <label className="field-label-text">Ім'я користувача</label>
              <input
                className="field-input-box"
                type="text"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="Логін"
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
                  <span>З'єднання...</span>
                </div>
              ) : (
                <span>Увійти в систему</span>
              )}
            </button>
          </form>

          <footer className="login-card-footer">
            <p className="footer-copyright">
             WMS v3.2.1-stable
            </p>
          </footer>
        </div>
      </div>
    </div>
  );
}
