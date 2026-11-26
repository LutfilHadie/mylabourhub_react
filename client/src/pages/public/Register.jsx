import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLang } from '../../i18n/LanguageContext.jsx';
import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import { api, formToObject } from '../../api/client.js';
import SimpleHeader from '../../components/SimpleHeader.jsx';
import SiteFooter from '../../components/SiteFooter.jsx';
import css from './Register.css?inline';

// Converted from register.php
const FIELDS = [
  { name: 'fullname', type: 'text', bm: 'Nama Penuh', en: 'Full Name', phBm: 'Masukkan nama penuh', phEn: 'Enter full name' },
  { name: 'email', type: 'email', bm: 'Emel', en: 'Email', phBm: 'Contoh: ali@gmail.com', phEn: 'Example: ali@gmail.com' },
  { name: 'phone', type: 'tel', bm: 'No. Telefon', en: 'Phone Number', phBm: '0123456789', phEn: '0123456789' },
  { name: 'agency', type: 'text', id: 'agency', bm: 'Agensi / Jabatan', en: 'Agency / Department', phBm: 'Contoh: Jabatan Perangkaan Malaysia', phEn: 'Example: Department of Statistics Malaysia' },
  { name: 'password', type: 'password', id: 'pw1', bm: 'Kata Laluan', en: 'Password', phBm: 'Minimum 6 aksara', phEn: 'Minimum 6 characters' },
  { name: 'confirmpassword', type: 'password', id: 'pw2', bm: 'Sahkan Kata Laluan', en: 'Confirm Password', phBm: 'Ulang kata laluan', phEn: 'Repeat password' },
];

export default function Register() {
  const { t } = useLang();
  const navigate = useNavigate();
  usePageStyles(css, 'Register');
  useDocumentTitle('Daftar Akaun - MyLabourHub');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const onSubmit = async (e) => {
    e.preventDefault();
    const body = formToObject(e.currentTarget);
    if (body.password !== body.confirmpassword) {
      setError(t('Pengesahan kata laluan tidak sepadan.', 'Password confirmation does not match.'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      await api.post('/auth/register', body);
      window.alert(t('Pendaftaran Berjaya!', 'Registration Successful!'));
      navigate('/log-masuk');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <SimpleHeader />
      <main className="register-container">
        <div className="register-card">
          <h2 className="lang-txt">{t('Daftar Akaun Baru', 'Register New Account')}</h2>
          <p className="lang-txt">{t('Lengkapkan maklumat di bawah untuk mendaftar', 'Complete the information below to register')}</p>
          {error && (
            <div style={{ background: '#fdecea', color: '#b91c1c', padding: '10px 12px', borderRadius: '6px', marginBottom: '15px', fontSize: '13px' }}>{error}</div>
          )}
          <form onSubmit={onSubmit}>
            {FIELDS.map((f) => (
              <div className="form-group" key={f.name}>
                <label className="lang-txt">{t(f.bm, f.en)}</label>
                <input
                  type={f.type}
                  name={f.name}
                  id={f.id}
                  className="lang-input"
                  placeholder={t(f.phBm, f.phEn)}
                  minLength={f.type === 'password' ? 6 : undefined}
                  required
                />
              </div>
            ))}
            <button type="submit" name="register" className="register-submit lang-txt" disabled={busy}>{t('Daftar Sekarang', 'Register Now')}</button>
          </form>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
