import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';

/**
 * `<?php include 'get_visitor_count.php'; ?>` — every page view adds one to
 * the counter and shows the total padded to 6 digits.
 */
export default function VisitorCount({ increment = true }) {
  const [value, setValue] = useState('');
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return; // guard against React StrictMode double effects
    done.current = true;
    api.get('/visitors/count', increment ? undefined : { increment: 0 })
      .then((d) => setValue(d.formatted))
      .catch(() => setValue('—'));
  }, [increment]);

  return <>{value}</>;
}
