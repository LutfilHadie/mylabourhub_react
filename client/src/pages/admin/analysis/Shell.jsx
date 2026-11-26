import { usePageStyles, useDocumentTitle } from '../../../hooks/usePageStyles.js';
import AdminLayout from '../../../components/admin/AdminLayout.jsx';
import { ModuleTabs } from '../../../analysis/components/common.jsx';
import css from './DataAnalysis.css?inline';

/** Common frame for every Modul Analisis Data page (same admin sidebar/topbar). */
export default function Shell({ tab, title, heading, sub, actions, children }) {
  usePageStyles(css, 'DataAnalysis');
  useDocumentTitle(`${title} — Analisis Data — MyLabourHub Admin`);
  return (
    <AdminLayout title={`Analisis Data · ${title}`} active={`analisis-${tab}`} actions={actions} showRolePill>
      {(ctx) => (
        <>
          <div className="page-header">
            <div>
              <h1>{heading || title}</h1>
              {sub && <p>{sub}</p>}
            </div>
          </div>
          <ModuleTabs active={tab} />
          {typeof children === 'function' ? children(ctx) : children}
        </>
      )}
    </AdminLayout>
  );
}
