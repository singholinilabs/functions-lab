/* 4.13 studio chrome: keeps the sticky header out of the way.
   - The header's real height is written to the CSS variable --hdrH, so the sticky left column and in-page jumps sit just below it.
   - On wide screens the header folds to one slim row once the page is scrolled (title strip and the off control chips hide),
     and opens again near the top. Two thresholds stop it flickering at the edge. Phones keep their own layout (header not sticky). */

/** Pure rule for folding the header. Folds past `down` px, opens again above `up` px, keeps its state in between. */
export function compactState(y: number, wasCompact: boolean, down = 140, up = 60): boolean {
  if (!Number.isFinite(y)) return wasCompact;
  if (y > down) return true;
  if (y < up) return false;
  return wasCompact;
}

export interface Chrome { compact(): boolean; height(): number; stop(): void }

export function startChrome(header: HTMLElement | null = document.querySelector('header')): Chrome | null {
  if (!header) return null;
  const root = document.documentElement;
  const wide = window.matchMedia('(min-width: 701px)');
  let folded = false, queued = false, h = 0;
  const writeHeight = () => { h = Math.round(header.getBoundingClientRect().height); root.style.setProperty('--hdrH', h + 'px'); };
  const apply = () => {
    queued = false;
    const next = wide.matches && compactState(window.scrollY, folded);
    if (next !== folded) { folded = next; header.classList.toggle('compact', folded); }
  };
  const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(apply); } };
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(writeHeight) : null;
  if (ro) ro.observe(header, { box: 'border-box' }); else writeHeight();
  writeHeight();
  window.addEventListener('scroll', onScroll, { passive: true });
  wide.addEventListener('change', onScroll);
  apply();
  return {
    compact: () => folded,
    height: () => h,
    stop: () => { window.removeEventListener('scroll', onScroll); wide.removeEventListener('change', onScroll); if (ro) ro.disconnect(); header.classList.remove('compact'); },
  };
}
