import { useEffect, useRef, useState } from 'react';
import { useLang } from '../../i18n/LanguageContext.jsx';
import { usePageStyles, useDocumentTitle } from '../../hooks/usePageStyles.js';
import SiteHeader from '../../components/SiteHeader.jsx';
import SiteFooter from '../../components/SiteFooter.jsx';
import css from './About.css?inline';

// Converted from about_us.php
const MENU = [
  ['pengenalan', 'Pengenalan', 'Introduction'],
  ['objektif', 'Objektif', 'Objectives'],
  ['fungsi', 'Fungsi Utama', 'Main Functions'],
  ['komponen', 'Komponen Utama', 'Main Components'],
  ['manfaat', 'Manfaat MyLabourHub', 'Benefits of MyLabourHub'],
  ['agensi', 'Agensi Berkaitan', 'Related Agencies'],
];

export default function About() {
  const { t } = useLang();
  usePageStyles(css, 'About');
  useDocumentTitle('Mengenai Kami - MyLabourHub');

  const [active, setActive] = useState('pengenalan');
  const [menuOpen, setMenuOpen] = useState(false);
  const [visible, setVisible] = useState(() => new Set());
  const [agencyCount, setAgencyCount] = useState(null);
  const gridRef = useRef(null);

  // 0. Count the agencies in the grid
  useEffect(() => {
    if (gridRef.current) setAgencyCount(gridRef.current.querySelectorAll('.agency-item').length);
  }, []);

  // 1. Smooth scroll (mobile: first tap opens the menu)
  const onMenuClick = (id) => {
    const isMobile = window.innerWidth <= 768;
    if (isMobile && !menuOpen) {
      setMenuOpen(true);
      return;
    }
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    if (isMobile) setMenuOpen(false);
  };

  // 2. Scrollspy + 3. reveal-on-scroll
  useEffect(() => {
    const sections = MENU.map(([id]) => document.getElementById(id)).filter(Boolean);
    const spy = new IntersectionObserver((entries) => {
      entries.forEach((e) => { if (e.isIntersecting) setActive(e.target.id); });
    }, { root: null, rootMargin: '-25% 0px -55% 0px', threshold: 0 });
    const reveal = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          setVisible((prev) => new Set(prev).add(e.target.id));
          reveal.unobserve(e.target);
        }
      });
    }, { root: null, rootMargin: '0px 0px -10% 0px', threshold: 0.05 });
    sections.forEach((s) => { spy.observe(s); reveal.observe(s); });
    return () => { spy.disconnect(); reveal.disconnect(); };
  }, []);

  return (
    <>
      <SiteHeader />
      <main>
        <div className="mengenai-banner">
          <h1>
            <span className="breadcrumb-separator">&gt;</span>
            {' '}
            <span className="lang-txt">{t("MENGENAI KAMI", "ABOUT US")}</span>
          </h1>
        </div>
        <div className="mengenai-section">
          <div className="content-wrapper">
            <div className={'side-menu' + (menuOpen ? ' open' : '')}>
              <div className="side-menu">
                {MENU.map(([id, bm, en]) => (
                  <button
                    key={id}
                    type="button"
                    className={'menu-btn lang-txt' + (active === id ? ' active' : '')}
                    data-target={id}
                    onClick={() => onMenuClick(id)}
                  >
                    {t(bm, en)}
                  </button>
                ))}
              </div>
            </div>
            <div className="main-content">
              <div id="pengenalan" className={"tab-content style-accent-left" + (visible.has("pengenalan") ? " is-visible" : "")}>
                <h2 className="lang-txt">{t("Pengenalan", "Introduction")}</h2>
                <div className="section-rule"></div>
                <p className="lang-txt">{t("Pembangunan Sistem Hab Data Pasaran Buruh Malaysia (MyLabourHub) merupakan satu inisiatif di bawah Rancangan Malaysia Kedua Belas (RMKe-12) iaitu menjajarkan semula pasaran buruh untuk pertumbuhan inklusif dan mampan. Bagi mendepani isu struktural pasaran buruh, Kerajaan menyasarkan dua perkara dalam tempoh RMKe-12 iaitu penjajaran semula pasaran buruh dan membangunkan bakat masa hadapan.", "The development of the Malaysia Labour Market Data Hub System (MyLabourHub) is an initiative under the Twelfth Malaysia Plan (12MP) to realign the labour market for inclusive and sustainable growth. To address structural labour market issues, the Government aims for two goals during the 12MP period: realigning the labour market and developing future talent.")}</p>
                <p className="lang-txt">{t("Sasaran pertumbuhan dalam RMKe-12 memerlukan pembangunan bakat berkemahiran tinggi untuk memenuhi keperluan ekonomi yang berkembang. Walau bagaimanapun, masih terdapat isu yang berlarutan di dalam pasaran buruh dan sektor pendidikan seperti peratusan pampasan pekerja (CE) kepada KDNK yang rendah, ketidakcekapan pasaran buruh, akses yang terhad kepada pendidikan yang berkualiti dan kelemahan tadbir urus institusi pendidikan. Oleh itu, RMKe-12 memberi tumpuan kepada pembangunan bakat masa hadapan dengan menjajarkan semula pasaran buruh, pendidikan dan latihan. Antara inisiatif utama yang dilaksana bagi penjajaran semula pasaran buruh termasuk menggalakkan CE yang lebih saksama, meningkatkan penyertaan tenaga buruh dan memperkukuh sistem yang menyokong pasaran buruh. Selain itu, sistem pendidikan dan latihan akan ditambah baik dengan meningkatkan kualiti pendidikan serta memanfaatkan teknologi baru muncul.", "Growth targets in the 12MP require the development of high-skilled talent to meet evolving economic needs. However, persistent issues remain in the labour market and education sectors, such as the low percentage of compensation of employees (CE) to GDP, labour market inefficiencies, limited access to quality education, and weak governance in educational institutions. Therefore, the 12MP focuses on future talent development by realigning the labour market, education, and training. Key initiatives include promoting more equitable CE, increasing labour force participation, and strengthening systems that support the labour market. Additionally, education and training systems will be improved by enhancing educational quality and leveraging emerging technologies.")}</p>
                <p className="lang-txt">{t("Justeru, pembangunan modal insan merupakan faktor kritikal bagi menjana dan mengekalkan pertumbuhan ekonomi negara. Ketersediaan tenaga kerja berkemahiran tinggi adalah penting untuk menyokong peralihan semua sektor ekonomi ke arah aktiviti berintensifkan pengetahuan, teknologi dan inovasi. Kearah merealisasikan aspirasi negara ini, bagi mempertingkatkan operasi pasaran buruh serta memaksimumkan kecekapan dan keberkesanan, penyediaan dan penambahbaikan maklumat pasaran buruh yang komprehensif amat diperlukan bagi membuat keputusan (informed decision) (Strategi A2: Memperkukuh Sistem yang Menyokong Pasaran Buruh).", "Thus, human capital development is a critical factor in generating and sustaining national economic growth. The availability of a high-skilled workforce is essential to support the transition of all economic sectors towards knowledge-intensive, technology-driven, and innovative activities. To realize this national aspiration and enhance labour market operations while maximizing efficiency and effectiveness, the provision and improvement of comprehensive labour market information are essential for informed decision-making (Strategy A2: Strengthening Systems Supporting the Labour Market).")}</p>
                <p className="lang-txt">{t("Sejajar dengan itu, Jabatan Perangkaan Malaysia (DOSM) mengambil inisiatif membangunkan MyLabourHub iaitu platform komprehensif yang mengintegrasikan institusi, data, dan teknologi untuk menyediakan maklumat pasaran buruh yang relevan, tepat, dan boleh diakses serta menjadi faktor penyumbang dalam pemerkasaan penyampaian perkhidmatan Kerajaan berpaksikan rakyat yang terangkum, bersepadu dan selamat. Sistem ini bertujuan menyokong penggubal dasar dan pemegang taruh dalam memahami trend pasaran buruh, merangka polisi berimpak tinggi, dan merancang program yang responsif terhadap perubahan dinamik ekonomi.", "In line with this, the Department of Statistics Malaysia (DOSM) has taken the initiative to develop MyLabourHub, a comprehensive platform that integrates institutions, data, and technology to provide relevant, accurate, and accessible labour market information. It also serves as a contributing factor in empowering citizen-centric, inclusive, integrated, and secure Government service delivery. This system aims to support policymakers and stakeholders in understanding labour market trends, formulating high-impact policies, and planning programs responsive to dynamic economic changes.")}</p>
                <p className="lang-txt">{t("MyLabourHub menyediakan mekanisme untuk:", "MyLabourHub provides mechanisms to:")}</p>
                <ol className="custom-list">
                  <li className="lang-txt">{t("Membolehkan segenap lapisan pengguna meneroka sumber statistik pasaran buruh;", "Enable all levels of users to explore labour market statistical sources;")}</li>
                  <li className="lang-txt">{t("Menghubungkan maklumat permintaan dan penawaran buruh melalui pendekatan tradisional dengan data hampir masa nyata;", "Connect labour demand and supply information through traditional approaches with near real-time data;")}</li>
                  <li className="lang-txt">{t("Menyokong pembangunan kemahiran dan perancangan tenaga kerja berdasarkan statistik mengikut sektor dan peringkat geografi yang lebih granular dan berfrekuensi tinggi; dan", "Support skills development and workforce planning based on statistics by sector and geographical levels that are more granular and high-frequency; and")}</li>
                  <li className="lang-txt">{t("Mengurangkan jurang maklumat pasaran buruh dengan menyediakan data yang berstructured, telus, dan inklusif.", "Reduce labour market information gaps by providing structured, transparent, and inclusive data.")}</li>
                </ol>
              </div>
              <div id="objektif" className={"tab-content style-accent-top" + (visible.has("objektif") ? " is-visible" : "")}>
                <h2 className="lang-txt">{t("Objektif", "Objectives")}</h2>
                <div className="section-rule"></div>
                <div className="info-grid">
                  <div className="info-card">
                    <div className="info-card-bar"></div>
                    <p className="lang-txt">{t("Platform pengumpulan dan pengharmonian data yang diperoleh dari sumber tradisional dan baharu muncul untuk analitik berpusat.", "A platform for the collection and harmonization of data obtained from traditional and emerging sources for centralized analytics.")}</p>
                  </div>
                  <div className="info-card">
                    <div className="info-card-bar"></div>
                    <p className="lang-txt">{t("Sistem amaran jurang antara penawaran dan permintaan buruh.", "A warning system for the gap between labour supply and demand.")}</p>
                  </div>
                  <div className="info-card">
                    <div className="info-card-bar"></div>
                    <p className="lang-txt">{t("Memberi maklumat peluang pekerjaan kepada pencari kerja dan maklumat ketersediaan tenaga kerja kepada syarikat perniagaan.", "Providing information on job opportunities to job seekers and information on labour availability to business companies.")}</p>
                  </div>
                  <div className="info-card">
                    <div className="info-card-bar"></div>
                    <p className="lang-txt">{t("Memberi maklumat keperluan latihan kepada institusi penganjur latihan.", "Providing information on training needs to training institutions.")}</p>
                  </div>
                  <div className="info-card">
                    <div className="info-card-bar"></div>
                    <p className="lang-txt">{t("Platform bagi membantu penggubal dasar untuk membuat keputusan berdasarkan maklumat terkini pasaran buruh.", "A platform to assist policymakers in making decisions based on the latest labour market information.")}</p>
                  </div>
                </div>
              </div>
              <div id="fungsi" className={"tab-content style-accent-left" + (visible.has("fungsi") ? " is-visible" : "")}>
                <h2 className="lang-txt">{t("Fungsi Utama", "Main Functions")}</h2>
                <div className="section-rule"></div>
                <div className="info-grid cols-3">
                  <div className="info-card">
                    <div className="info-card-bar"></div>
                    <h3 className="lang-txt">{t("Analisis Pasaran Buruh", "Labour Market Analysis")}</h3>
                    <p className="lang-txt">{t("Memberikan pandangan menyeluruh tentang trend pekerjaan, gaji, dan keperluan pekerjaan mengikut kemahiran.", "Providing comprehensive insights into employment trends, wages, and job requirements by skills.")}</p>
                  </div>
                  <div className="info-card">
                    <div className="info-card-bar"></div>
                    <h3 className="lang-txt">{t("Pemantauan dan Pelaporan Dasar", "Policy Monitoring and Reporting")}</h3>
                    <p className="lang-txt">{t("Menilai keberkesanan dasar buruh semasa dan menyediakan asas untuk formulasi dasar baharu.", "Assessing the effectiveness of current labour policies and providing a basis for new policy formulation.")}</p>
                  </div>
                  <div className="info-card">
                    <div className="info-card-bar"></div>
                    <h3 className="lang-txt">{t("Penyelarasan Maklumat dan Rangkaian Institusi", "Information Coordination and Institutional Networking")}</h3>
                    <p className="lang-txt">{t("Menghubungkan pelbagai pemegang taruh termasuk agensi kerajaan, majikan, dan individu untuk pertukaran maklumat yang berkesan.", "Connecting various stakeholders including government agencies, employers, and individuals for effective information exchange.")}</p>
                  </div>
                </div>
              </div>
              <div id="komponen" className={"tab-content style-accent-top accent-blue" + (visible.has("komponen") ? " is-visible" : "")}>
                <h2 className="lang-txt">{t("Komponen Utama", "Main Components")}</h2>
                <div className="section-rule"></div>
                <div className="info-grid">
                  <div className="info-card">
                    <div className="info-card-bar"></div>
                    <h3 className="lang-txt">{t("Pengumpulan dan Penyusunan Data", "Data Collection and Compilation")}</h3>
                    <p className="lang-txt">{t("Meliputi data daripada bancian, tinjauan, dan rekod pentadbiran.", "Covers data from censuses, surveys, and administrative records.")}</p>
                  </div>
                  <div className="info-card">
                    <div className="info-card-bar"></div>
                    <h3 className="lang-txt">{t("Repositori Maklumat", "Information Repository")}</h3>
                    <p className="lang-txt">{t("Platform yang menyimpan data dan indikator berkaitan pasaran buruh.", "A platform that stores data and indicators related to the labour market.")}</p>
                  </div>
                  <div className="info-card">
                    <div className="info-card-bar"></div>
                    <h3 className="lang-txt">{t("Keupayaan Analitik dan Alat Analisis", "Analytical Capabilities and Analysis Tools")}</h3>
                    <p className="lang-txt">{t("Menggunakan model unjuran berasaskan teknologi machine learning untuk analisis mendalam.", "Uses projection models based on machine learning technology for in-depth analysis.")}</p>
                  </div>
                  <div className="info-card">
                    <div className="info-card-bar"></div>
                    <h3 className="lang-txt">{t("Rangkaian Institusi", "Institutional Networking")}</h3>
                    <p className="lang-txt">{t("Memastikan kerjasama dan integrasi antara pelbagai institusi berkaitan tenaga kerja.", "Ensuring cooperation and integration between various institutions related to the workforce.")}</p>
                  </div>
                </div>
              </div>
              <div id="manfaat" className={"tab-content style-accent-left" + (visible.has("manfaat") ? " is-visible" : "")}>
                <h2 className="lang-txt">{t("Manfaat MyLabourHub", "Benefits of MyLabourHub")}</h2>
                <div className="section-rule"></div>
                <div className="check-grid">
                  <div className="check-item">
                    <span className="check-mark">&#10003;</span>
                    {' '}
                    <span className="lang-txt">{t("Menambah baik kecekapan pasaran buruh dengan meningkatkan aliran maklumat antara majikan, pencari kerja, dan institusi latihan.", "Improving labour market efficiency by enhancing the flow of information between employers, job seekers, and training institutions.")}</span>
                  </div>
                  <div className="check-item">
                    <span className="check-mark">&#10003;</span>
                    {' '}
                    <span className="lang-txt">{t("Mengurangkan kos pencarian pekerjaan dengan menyediakan data yang mudah diakses.", "Reducing job search costs by providing easily accessible data.")}</span>
                  </div>
                  <div className="check-item">
                    <span className="check-mark">&#10003;</span>
                    {' '}
                    <span className="lang-txt">{t("Mentransformasi laluan pendidikan untuk memenuhi permintaan industri.", "Transforming educational pathways to meet industry demands.")}</span>
                  </div>
                  <div className="check-item">
                    <span className="check-mark">&#10003;</span>
                    {' '}
                    <span className="lang-txt">{t("Memacu pembangunan tenaga kerja berkemahiran tinggi melalui panduan strategik.", "Driving the development of a highly skilled workforce through strategic guidance.")}</span>
                  </div>
                  <div className="check-item">
                    <span className="check-mark">&#10003;</span>
                    {' '}
                    <span className="lang-txt">{t("Memperkukuh pembelajaran sepanjang hayat untuk meningkatkan kemahiran.", "Strengthening lifelong learning to enhance skills.")}</span>
                  </div>
                  <div className="check-item">
                    <span className="check-mark">&#10003;</span>
                    {' '}
                    <span className="lang-txt">{t("Menambahbaik kualiti pendidikan untuk meningkatkan outcome pelajar dan kecemerlangan institusi.", "Improving education quality to enhance student outcomes and institutional excellence.")}</span>
                  </div>
                  <div className="check-item">
                    <span className="check-mark">&#10003;</span>
                    {' '}
                    <span className="lang-txt">{t("Menyediakan maklumat untuk penggubal dasar buruh yang inklusif dan mampan, selaras dengan aspirasi Rancangan Malaysia Kedua Belas (RMKe-12).", "Providing information for inclusive and sustainable labour policymaking, in line with the aspirations of the Twelfth Malaysia Plan (12MP).")}</span>
                  </div>
                </div>
                <p className="lang-txt" style={{ "marginTop": "20px" }}>{t("Dengan MyLabourHub, Malaysia bergerak ke arah transformasi pasaran buruh yang lebih cekap, responsif, dan berdaya saing, sejajar dengan keperluan ekonomi global.", "With MyLabourHub, Malaysia is moving towards a more efficient, responsive, and competitive labour market transformation, in line with global economic requirements.")}</p>
              </div>
              <div id="agensi" className={"tab-content style-accent-top" + (visible.has("agensi") ? " is-visible" : "")}>
                <div className="section-heading-row">
                  <h2 className="lang-txt">{t("Agensi Berkaitan", "Related Agencies")}</h2>
                  <span className="agency-count-badge">
                    <span className="agency-count-number" id="agencyCount">{agencyCount ?? 39}</span>
                    {' '}
                    <span className="lang-txt">{t("Agensi", "Agencies")}</span>
                  </span>
                </div>
                <div className="section-rule"></div>
                <p className="lang-txt">{t("Sila klik pada logo agensi untuk terus ke portal rasmi:", "Please click on the agency logo to proceed to the official portal:")}</p>
                <div className="agency-grid" id="agencyGrid" ref={gridRef}>
                  <a href="https://www.mof.gov.my/ms/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/mof.png" alt="MOF" />
                    </div>
                    <span className="lang-txt">{t("Kementerian Kewangan", "Ministry of Finance")}</span>
                  </a>
                  {' '}
                  <a href="https://www.rurallink.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/kkdw.png" alt="KKDW" />
                    </div>
                    <span className="lang-txt">{t("Kementerian Kemajuan Desa dan Wilayah", "Ministry of Rural and Regional Development")}</span>
                  </a>
                  {' '}
                  <a href="https://www.mod.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/mindef.png" alt="MINDEF" />
                    </div>
                    <span className="lang-txt">{t("Kementerian Pertahanan Malaysia", "Ministry of Defence Malaysia")}</span>
                  </a>
                  {' '}
                  <a href="https://www.moha.gov.my/index.php/ms/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/kdn.png" alt="KDN" />
                    </div>
                    <span className="lang-txt">{t("Kementerian Dalam Negeri", "Ministry of Home Affairs")}</span>
                  </a>
                  {' '}
                  <a href="https://ekonomi.gov.my/ms" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/kementerian ekonomi.png" alt="KEMENTERIAN EKONOMI" />
                    </div>
                    <span className="lang-txt">{t("Kementerian Ekonomi", "Ministry of Economy")}</span>
                  </a>
                  {' '}
                  <a href="https://www.kpkm.gov.my/en/home" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/mafs.png" alt="MAFS" />
                    </div>
                    <span className="lang-txt">{t("Kementerian Pertanian dan Keterjaminan Makanan", "Ministry of Agriculture and Food Security")}</span>
                  </a>
                  {' '}
                  <a href="https://www.kkr.gov.my/en" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/kkr.png" alt="KKR" />
                    </div>
                    <span className="lang-txt">{t("Kementerian Kerja Raya", "Ministry of Works")}</span>
                  </a>
                  {' '}
                  <a href="https://www.moe.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/kpm.png" alt="KPM" />
                    </div>
                    <span className="lang-txt">{t("Kementerian Pendidikan Malaysia", "Ministry of Education")}</span>
                  </a>
                  {' '}
                  <a href="https://www.mohe.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/kpt.png" alt="KPT" />
                    </div>
                    <span className="lang-txt">{t("Kementerian Pendidikan Tinggi", "Ministry of Higher Education")}</span>
                  </a>
                  {' '}
                  <a href="https://www.mohr.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/ksm.png" alt="KSM" />
                    </div>
                    <span className="lang-txt">{t("Kementerian Sumber Manusia", "Ministry of Human Resources")}</span>
                  </a>
                  {' '}
                  <a href="https://www.kuskop.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/kuskop.png" alt="KUSKOP" />
                    </div>
                    <span className="lang-txt">{t("Kementerian Pembangunan Usahawan dan Koperasi", "Ministry of Entrepreneur and Cooperatives Development")}</span>
                  </a>
                  {' '}
                  <a href="https://www.kbs.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/kbs.png" alt="KBS" />
                    </div>
                    <span className="lang-txt">{t("Kementerian Belia dan Sukan", "Ministry of Youth and Sports")}</span>
                  </a>
                  {' '}
                  <a href="https://www.jpa.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/jpa.png" alt="JPA" />
                    </div>
                    <span className="lang-txt">{t("Jabatan Perkhidmatan Awam", "Public Service Department")}</span>
                  </a>
                  {' '}
                  <a href="https://www.spa.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/spa.png" alt="SPA" />
                    </div>
                    <span className="lang-txt">{t("Suruhanjaya Perkhidmatan Awam", "Public Services Commission of Malaysia")}</span>
                  </a>
                  {' '}
                  <a href="https://www.spp.gov.my/en/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/spp.png" alt="SPP" />
                    </div>
                    <span className="lang-txt">{t("Suruhanjaya Perkhidmatan Pendidikan", "Education Service Commission")}</span>
                  </a>
                  {' '}
                  <a href="https://www.rmp.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/pdrm.png" alt="PDRM" />
                    </div>
                    <span className="lang-txt">{t("Polis Diraja Malaysia", "Royal Malaysia Police")}</span>
                  </a>
                  {' '}
                  <a href="https://www.imi.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/jim.png" alt="JIM" />
                    </div>
                    <span className="lang-txt">{t("Jabatan Imigresen Malaysia", "Immigration Department of Malaysia")}</span>
                  </a>
                  {' '}
                  <a href="https://www.anm.gov.my/utama" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/janm.png" alt="JANM" />
                    </div>
                    <span className="lang-txt">{t("Jabatan Akauntan Negara Malaysia", "Accountant General's Department of Malaysia")}</span>
                  </a>
                  {' '}
                  <a href="https://www.jdn.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/jdn.png" alt="JDN" />
                    </div>
                    <span className="lang-txt">{t("Jabatan Digital Negara", "National Digital Department")}</span>
                  </a>
                  {' '}
                  <a href="http://jtksm.mohr.gov.my/ms" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/jtksm.png" alt="JTKSM" />
                    </div>
                    <span className="lang-txt">{t("Jabatan Tenaga Kerja Semenanjung Malaysia", "Department of Labour Peninsular Malaysia")}</span>
                  </a>
                  {' '}
                  <a href="https://www.jtksabah.gov.my/index.php/ms/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/jtk sabah.png" alt="JTKSABAH" />
                    </div>
                    <span className="lang-txt">{t("Jabatan Tenaga Kerja Sabah", "Sabah Labour Department")}</span>
                  </a>
                  {' '}
                  <a href="https://www.jtkswk.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/jtk sarawak.png" alt="JTKSARAWAK" />
                    </div>
                    <span className="lang-txt">{t("Jabatan Tenaga Kerja Sarawak", "Sarawak Labour Department")}</span>
                  </a>
                  {' '}
                  <a href="https://dosh.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/jkkp.png" alt="JKKP" />
                    </div>
                    <span className="lang-txt">{t("Jabatan Keselamatan dan Kesihatan Pekerjaan", "Department of Occupational Safety and Health")}</span>
                  </a>
                  {' '}
                  <a href="https://jpp.mohr.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/jpp.png" alt="JPP" />
                    </div>
                    <span className="lang-txt">{t("Jabatan Perhubungan Perusahaan Malaysia", "Industrial Relations Department Malaysia")}</span>
                  </a>
                  {' '}
                  <a href="https://www.dsd.gov.my/ms/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/jpk.png" alt="JPK" />
                    </div>
                    <span className="lang-txt">{t("Jabatan Pembangunan Kemahiran", "Department of Skills Development")}</span>
                  </a>
                  {' '}
                  <a href="https://www.jtm.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/jtm.png" alt="JTM" />
                    </div>
                    <span className="lang-txt">{t("Jabatan Tenaga Manusia", "Manpower Department")}</span>
                  </a>
                  {' '}
                  <a href="https://www.mp.gov.my/index.php?lang=en" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/mpm.png" alt="MPM" />
                    </div>
                    <span className="lang-txt">{t("Mahkamah Perusahaan Malaysia", "Industrial Court of Malaysia")}</span>
                  </a>
                  {' '}
                  <a href="https://www.bnm.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/bnm.png" alt="BNM" />
                    </div>
                    <span className="lang-txt">{t("Bank Negara Malaysia", "Central Bank of Malaysia")}</span>
                  </a>
                  {' '}
                  <a href="https://www.hasil.gov.my/en/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/lhdnm.png" alt="LHDNM" />
                    </div>
                    <span className="lang-txt">{t("Lembaga Hasil Dalam Negeri Malaysia", "Inland Revenue Board of Malaysia")}</span>
                  </a>
                  {' '}
                  <a href="https://www.kwsp.gov.my/ms/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/kwsp.png" alt="KWSP" />
                    </div>
                    <span className="lang-txt">{t("Kumpulan Wang Simpanan Pekerja", "Employees Provident Fund")}</span>
                  </a>
                  {' '}
                  <a href="https://www.perkeso.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/perkeso.png" alt="PERKESO" />
                    </div>
                    <span className="lang-txt">{t("Pertubuhan Keselamatan Sosial", "Social Security Organisation")}</span>
                  </a>
                  {' '}
                  <a href="https://www.mara.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/mara.png" alt="MARA" />
                    </div>
                    <span className="lang-txt">{t("Majlis Amanah Rakyat", "People's Trust Council")}</span>
                  </a>
                  {' '}
                  <a href="https://www.cidb.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/cidb.png" alt="CIDB" />
                    </div>
                    <span className="lang-txt">{t("Lembaga Pembangunan Industri Pembinaan Malaysia", "Construction Industry Development Board Malaysia")}</span>
                  </a>
                  {' '}
                  <a href="https://smecorp.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/smecorp.png" alt="SMECORP" />
                    </div>
                    <span className="lang-txt">{t("Perbadanan Perusahaan Kecil dan Sederhana Malaysia", "SME Corporation Malaysia")}</span>
                  </a>
                  {' '}
                  <a href="https://mdec.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/mdec.png" alt="MDEC" />
                    </div>
                    <span className="lang-txt">{t("Perbadanan Ekonomi Digital Malaysia", "Malaysia Digital Economy Corporation")}</span>
                  </a>
                  {' '}
                  <a href="https://www.mpc.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/mpc.png" alt="MPC" />
                    </div>
                    <span className="lang-txt">{t("Malaysia Productivity Corporation", "Malaysia Productivity Corporation")}</span>
                  </a>
                  {' '}
                  <a href="https://hrdcorp.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/hrdcorp.png" alt="PSMB" />
                    </div>
                    <span className="lang-txt">{t("Pembangunan Sumber Manusia Berhad", "Human Resources Development Corporation")}</span>
                  </a>
                  {' '}
                  <a href="https://www.ptpk.gov.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/ptpk.png" alt="PTPK" />
                    </div>
                    <span className="lang-txt">{t("Perbadanan Tabung Pembangunan Kemahiran", "Skills Development Fund Corporation")}</span>
                  </a>
                  {' '}
                  <a href="https://talentcorp.com.my/" target="_blank" className="agency-item">
                    <div className="agency-logo-circle">
                      <img src="/logos/talentcorp.png" alt="TALENTCORP" />
                    </div>
                    <span className="lang-txt">{t("Talent Corporation Malaysia Berhad", "Talent Corporation Malaysia Berhad")}</span>
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
