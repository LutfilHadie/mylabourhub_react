import { useLayoutEffect } from 'react';

/**
 * Each PHP page shipped its own <style> block, and several pages style the
 * same selectors (body, header, .card …) differently. To keep every page
 * looking exactly as before, a page's CSS is injected while the page is
 * mounted and removed when you navigate away.
 *
 *   import css from './Home.css?inline';
 *   usePageStyles(css);
 */
export function usePageStyles(css, id) {
  useLayoutEffect(() => {
    if (!css) return undefined;
    const el = document.createElement('style');
    el.setAttribute('data-page-style', id || 'page');
    el.textContent = css;
    document.head.appendChild(el);
    return () => el.remove();
  }, [css, id]);
}

/** Set document.title like the PHP <title> tags did. */
export function useDocumentTitle(title) {
  useLayoutEffect(() => {
    if (title) document.title = title;
  }, [title]);
}
