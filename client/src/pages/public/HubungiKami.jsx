import { useState } from 'react';
import { useLang } from '../../i18n/LanguageContext.jsx';
import { api, formToObject } from '../../api/client.js';
import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import SiteHeader from '../../components/SiteHeader.jsx';
import SiteFooter from '../../components/SiteFooter.jsx';
import css from './HubungiKami.css?inline';

// Converted from hubungi_kami.php
export default function HubungiKami() {
  const { t } = useLang();
  usePageStyles(css, 'HubungiKami');
  useDocumentTitle('Hubungi Kami - MyLabourHub');
  const [sending, setSending] = useState(false);

  // was submit_feedback.php (the attachment field was never saved by PHP either)
  const onSubmit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const body = formToObject(form);
    delete body.attachment;
    setSending(true);
    try {
      await api.post('/feedback', body);
      window.alert(t('Maklum balas anda telah berjaya dihantar. Terima kasih!', 'Your feedback has been submitted successfully. Thank you!'));
      form.reset();
    } catch (err) {
      window.alert('Ralat: ' + err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <SiteHeader />
      <div className="main-container">
        <div className="top-grid">
          <div className="card">
            <h2>
              <span className="lang-txt">{t("Alamat", "Address")}</span>
            </h2>
            <p>
              <strong>
                <span className="lang-txt">{t("Jabatan Perangkaan Malaysia", "Department of Statistics Malaysia")}</span>
              </strong>
              <br />
              Blok C6 & C7, Kompleks C
              <br />
              <span className="lang-txt">{t("Pusat Pentadbiran Kerajaan Persekutuan", "Federal Government Administrative Centre")}</span>
              <br />
              62514 Presint 1, Putrajaya.
            </p>
            <br />
            <p>
              📞 +603 8885 7000
              <br />
              📠 +603 8888 9248
            </p>
          </div>
          <div className="card">
            <h2>
              <span className="lang-txt">{t("Lokasi", "Location")}</span>
            </h2>
            <div className="map-box">
              <iframe src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3984.610000000000!2d101.6841!3d2.9431!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x31cdb7ea2877a5e9%3A0x6d9f75d311910609!2sDepartment%20of%20Statistics%20Malaysia!5e0!3m2!1sen!2smy!4v1700000000000" width="100%" height="100%" style={{ "border": "0" }} allowFullScreen loading="lazy"></iframe>
            </div>
          </div>
          <div className="card">
            <h2>
              <span className="lang-txt">{t("Hubungi Kami", "Contact Us")}</span>
            </h2>
            <p>
              <span className="lang-txt">{t("Sila emel atau isi borang di bawah untuk sebarang pertanyaan, maklum balas atau maklumat berkaitan data.", "Please email or fill out the form below for any inquiries, feedback, or data-related information.")}</span>
            </p>
            <br />
            <p>
              <strong>
                <span className="lang-txt">{t("Pertanyaan Umum:", "General Inquiries:")}</span>
              </strong>
              <br />
              mylabourhub@dosm.gov.my
            </p>
            <br />
            <p>
              <strong>
                <span className="lang-txt">{t("Permintaan Data:", "Data Requests:")}</span>
              </strong>
              <br />
              data.mbls@dosm.gov.my
            </p>
          </div>
        </div>
        <div className="form-card" id="borang">
          <h2 style={{ "color": "#0b3557", "marginBottom": "10px", "borderBottom": "2px solid #ffcc00", "display": "inline-block" }}>
            <span className="lang-txt">{t("Borang Maklum Balas", "Feedback Form")}</span>
          </h2>
          <p style={{ "fontSize": "13px", "color": "#666", "marginBottom": "25px" }}>
            <span className="lang-txt">{t("Sila lengkapkan maklumat di bawah:", "Please complete the information below:")}</span>
          </p>
          <form onSubmit={onSubmit}>
            <div className="form-grid">
              <div className="full-width">
                <label className="lang-txt">{t("Pilih Kategori", "Select Category")}</label>
                {' '}
                <select name="category" required>
                  <option value="" className="lang-txt">{t("-- Sila Pilih --", "-- Please Select --")}</option>
                  <option value="Pertanyaan">Pertanyaan</option>
                  <option value="Maklum Balas">Maklum Balas</option>
                  <option value="Aduan">Aduan</option>
                  <option value="Lain-Lain">Lain-Lain</option>
                </select>
              </div>
              <div>
                <label className="lang-txt">{t("Nama Penuh", "Full Name")}</label>
                {' '}
                <input placeholder={t("Nama anda", "Your name")} type="text" name="fullname" className="lang-input" required />
              </div>
              <div>
                <label className="lang-txt">{t("Nombor Telefon", "Phone Number")}</label>
                {' '}
                <input placeholder={t("Contoh: 0123456789", "Example: 0123456789")} type="tel" name="phone" className="lang-input" required />
              </div>
              <div>
                <label className="lang-txt">{t("Alamat Emel", "Email Address")}</label>
                {' '}
                <input placeholder={t("nama@emel.com", "name@email.com")} type="email" name="email" className="lang-input" required />
              </div>
              <div>
                <label className="lang-txt">{t("Organisasi", "Organization")}</label>
                {' '}
                <input placeholder={t("Nama Organisasi", "Organization Name")} type="text" name="organization" className="lang-input" />
              </div>
              <div className="full-width">
                <label className="lang-txt">{t("Bidang Pekerjaan", "Field of Occupation")}</label>
                {' '}
                <input placeholder={t("Contoh: Sektor Awam / Penyelidik", "Example: Public Sector / Researcher")} type="text" name="occupation" className="lang-input" />
              </div>
              <div className="full-width">
                <label className="lang-txt">{t("Subjek", "Subject")}</label>
                {' '}
                <input placeholder={t("Perkara", "Subject matter")} type="text" name="subject" className="lang-input" required />
              </div>
              <div className="full-width">
                <label className="lang-txt">{t("Keterangan Isu atau Pertanyaan", "Description of Issue or Inquiry")}</label>
                {' '}
                <textarea placeholder={t("Taip di sini...", "Type here...")} name="message" rows="5" className="lang-input" required />
              </div>
              <div>
                <label className="lang-txt">{t("URL Berkaitan", "Related URL")}</label>
                {' '}
                <input placeholder={t("http://...", "http://...")} type="url" name="related_url" className="lang-input" />
              </div>
              <div>
                <label className="lang-txt">{t("Lampiran", "Attachment")}</label>
                {' '}
                <input type="file" name="attachment" style={{ "border": "none", "padding": "0" }} />
              </div>
            </div>
            <button type="submit" className="btn-submit" disabled={sending}>
              <span className="lang-txt">{sending ? t("MENGHANTAR...", "SENDING...") : t("HANTAR MAKLUM BALAS", "SUBMIT FEEDBACK")}</span>
            </button>
          </form>
        </div>
      </div>
      <SiteFooter />
    </>
  );
}
