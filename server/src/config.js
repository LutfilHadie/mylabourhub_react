// Shared configuration that used to be copy-pasted at the top of every admin/*.php file.

export const CATEGORIES = {
  'penerbitan-dosm':      { label: 'Penerbitan DOSM',      icon: 'ti-book',        color: '#185FA5', bg: '#E6F1FB' },
  'infografik':           { label: 'Infografik',           icon: 'ti-chart-bar',   color: '#0F6E56', bg: '#E1F5EE' },
  'newsletter':           { label: 'Newsletter',           icon: 'ti-news',        color: '#BA7517', bg: '#FAEEDA' },
  'nota-teknikal':        { label: 'Nota Teknikal',        icon: 'ti-file-text',   color: '#534AB7', bg: '#EEEDFE' },
  'piawaian-klasifikasi': { label: 'Piawaian Klasifikasi', icon: 'ti-layout-list', color: '#993556', bg: '#FBEAF0' },
  'kertas-kajian':        { label: 'Kertas Kajian',        icon: 'ti-microscope',  color: '#5F5E5A', bg: '#F1EFE8' },
};

export const MEDIA_CATEGORIES = {
  liputan_media:   { label: 'Liputan Media',   icon: 'ti-news',         color: '#A32D2D', bg: '#FCEBEB' },
  kenyataan_media: { label: 'Kenyataan Media', icon: 'ti-speakerphone', color: '#3B6D11', bg: '#EAF3DE' },
};

// Column capability flags (admin_penerbitan.php)
export const HAS_HITS = ['penerbitan-dosm', 'infografik'];
export const HAS_THUMB = ['penerbitan-dosm', 'newsletter'];
export const HAS_THUMB_DUAL = ['infografik', 'nota-teknikal'];
export const HAS_THEME = ['penerbitan-dosm', 'infografik', 'nota-teknikal', 'kertas-kajian'];
export const HAS_QUARTER = ['penerbitan-dosm'];
export const HAS_MONTH = ['penerbitan-dosm'];
export const HAS_SERIES = ['newsletter'];

// Theme that a non-superadmin account may add / edit / delete
export const MANAGED_THEME = 'Penawaran Buruh';

export const FREQ_OPTIONS = ['Tahunan', 'Suku Tahunan', 'Bulanan', 'Siri Masa'];
export const PUB_STATUSES = ['draft', 'publish', 'scheduled', 'archived'];
export const CONTENT_STATUSES = ['draf', 'aktif', 'tidak_aktif'];

// Public categories served by GET /api/data?category=… (replaces penerbitan/get_data.php)
export const PUBLIC_DATA_TABLES = Object.keys(CATEGORIES);

export const isSuperadmin = (user) => user?.role === 'superadmin';
