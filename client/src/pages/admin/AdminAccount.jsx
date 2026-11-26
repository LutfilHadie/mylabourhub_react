import { useEffect, useState } from 'react';
import { api, formToObject } from '../../api/client.js';
import { useAuth } from '../../auth/AuthContext.jsx';
import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import AdminLayout from '../../components/admin/AdminLayout.jsx';
import { Alert, dmy } from '../../components/admin/ui.jsx';
import css from './AdminTags.css?inline';

/*
 * Every admin page linked to admin_account.php, but that file was not in the
 * upload. This is a small replacement: edit your own profile and password.
 */
export default function AdminAccount() {
  usePageStyles(css, 'AdminAccount');
  useDocumentTitle('Tetapan Akaun — MyLabourHub Admin');
  const { setUser } = useAuth();
  const [account, setAccount] = useState(null);
  const [msg, setMsg] = useState(null);

  useEffect(() => { api.get('/admin/account').then((d) => setAccount(d.account)).catch((e) => setMsg({ type: 'err', text: e.message })); }, []);

  const saveProfile = (refresh) => async (e) => {
    e.preventDefault();
    try {
      const res = await api.put('/admin/account', formToObject(e.currentTarget));
      setMsg({ type: 'ok', text: res.message });
      setUser(res.user);
      refresh();
    } catch (err) { setMsg({ type: 'err', text: err.message }); }
  };
  const savePassword = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const body = formToObject(form);
    if (body.new_password !== body.confirm_password) { setMsg({ type: 'err', text: 'Pengesahan kata laluan tidak sepadan.' }); return; }
    try {
      const res = await api.post('/admin/account/password', body);
      setMsg({ type: 'ok', text: res.message });
      form.reset();
    } catch (err) { setMsg({ type: 'err', text: err.message }); }
  };

  return (
    <AdminLayout title="Tetapan Akaun" active="akaun">
      {({ refresh, isSuper }) => (
        <>
          <div className="page-header">
            <div>
              <h1>Tetapan Akaun</h1>
              <p>Kemaskini maklumat profil dan kata laluan anda.</p>
            </div>
          </div>
          <Alert msg={msg} />
          {account && (
            <>
              <div className="panel">
                <div className="ph"><h2><i className="ti ti-user-circle"></i> Profil</h2>
                  <span className={'badge ' + (isSuper ? 'b-blue' : 'b-amber')}>{isSuper ? 'Superadmin' : 'Admin'}</span>
                </div>
                <div className="pb">
                  <form onSubmit={saveProfile(refresh)}>
                    <div className="form-row">
                      <div className="form-group"><label>Nama Penuh *</label><input type="text" name="fullname" defaultValue={account.fullname} required /></div>
                      <div className="form-group"><label>E-mel</label><input type="email" value={account.email} readOnly style={{ background: '#f8f8f8', color: 'var(--muted)' }} /></div>
                    </div>
                    <div className="form-row">
                      <div className="form-group"><label>No. Telefon</label><input type="text" name="phone" defaultValue={account.phone || ''} /></div>
                      <div className="form-group"><label>Agensi / Bahagian</label><input type="text" name="agency" defaultValue={account.agency || ''} /></div>
                    </div>
                    <p style={{ fontSize: '12px', color: 'var(--muted)', margin: '6px 0 14px' }}>Didaftarkan pada {dmy(account.created_at)}</p>
                    <button type="submit" className="btn btn-primary"><i className="ti ti-check"></i> Simpan Profil</button>
                  </form>
                </div>
              </div>

              <div className="panel">
                <div className="ph"><h2><i className="ti ti-key"></i> Tukar Kata Laluan</h2></div>
                <div className="pb">
                  <form onSubmit={savePassword}>
                    <div className="form-row">
                      <div className="form-group"><label>Kata Laluan Semasa *</label><input type="password" name="current_password" required /></div>
                      <div className="form-group" />
                    </div>
                    <div className="form-row">
                      <div className="form-group"><label>Kata Laluan Baharu *</label><input type="password" name="new_password" minLength={6} required /></div>
                      <div className="form-group"><label>Sahkan Kata Laluan Baharu *</label><input type="password" name="confirm_password" minLength={6} required /></div>
                    </div>
                    <button type="submit" className="btn btn-primary"><i className="ti ti-check"></i> Tukar Kata Laluan</button>
                  </form>
                </div>
              </div>
            </>
          )}
        </>
      )}
    </AdminLayout>
  );
}
