import { useEffect, useRef } from 'react';
import { Chart, registerables } from 'chart.js';

Chart.register(...registerables);

/** Chart.js wrapper — replaces the `new Chart(ctx, {...})` calls in admin_dashboard.php. */
export default function ChartCanvas({ config, id, chartRef }) {
  const canvas = useRef(null);
  useEffect(() => {
    if (!canvas.current) return undefined;
    const chart = new Chart(canvas.current.getContext('2d'), config);
    if (chartRef) chartRef.current = chart;
    return () => chart.destroy();
    // config objects are rebuilt each render; recreate only when the data changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(config.data)]);
  return <canvas id={id} ref={canvas}></canvas>;
}
