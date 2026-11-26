import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useLang } from '../../i18n/LanguageContext.jsx';
import { useAuth } from '../../auth/AuthContext.jsx';
import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import SimpleHeader from '../../components/SimpleHeader.jsx';
import SiteFooter from '../../components/SiteFooter.jsx';
import css from './Login.css?inline';

// Converted from login.php
export default function Login() {
  const { t } = useLang();
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  usePageStyles(css, 'Login');
  useDocumentTitle('Log Masuk - MyLabourHub');

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password.trim()) {
      setError('Sila masukkan emel dan kata laluan!');
      return;
    }
    setBusy(true);
    try {
      await login(email.trim(), password.trim());
      navigate(location.state?.from || '/admin', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <SimpleHeader />
      <main className="login-container">
        <div className="login-card">
          <h2 className="lang-txt">{t('Selamat Datang', 'Welcome')}</h2>
          <p className="lang-txt">{t('Sila log masuk ke akaun MyLabourHub anda', 'Please login to your MyLabourHub account')}</p>

          {error && (
            <div className="error-message" style={{ background: '#fdecea', color: '#b91c1c', padding: '10px 12px', borderRadius: '6px', marginBottom: '15px', fontSize: '13px' }}>
              {error}
            </div>
          )}

          <form id="loginForm" onSubmit={onSubmit}>
            <div className="form-group">
              <label className="lang-txt">{t('ID Pengguna / Emel', 'User ID / Email')}</label>
              <input
                type="text"
                name="email"
                id="username"
                className="lang-input"
                placeholder={t('Masukkan ID anda', 'Enter your ID')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="lang-txt">{t('Kata Laluan', 'Password')}</label>
              <input
                type="password"
                name="password"
                id="password"
                className="lang-input"
                placeholder={t('Masukkan kata laluan', 'Enter your password')}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" name="login" className="login-submit lang-txt" disabled={busy}>{t('Log Masuk', 'Login')}</button>
            <a href="#" className="forgot-pw lang-txt" onClick={(e) => e.preventDefault()}>{t('Lupa kata laluan?', 'Forgot password?')}</a>
            <div className="register-section">
              <p>
                <span className="lang-txt">{t('Belum mempunyai akaun?', "Don't have an account?")}</span>{' '}
                <Link to="/daftar" className="lang-txt">{t('Daftar Sekarang', 'Register Now')}</Link>
              </p>
            </div>
          </form>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
