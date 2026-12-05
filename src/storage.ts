const BEST_KEY = 'card-swiper.best';

export function loadBest(): number {
  try {
    const n = Number(localStorage.getItem(BEST_KEY));
    return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

export function saveBest(best: number): void {
  try {
    if (best > 0) localStorage.setItem(BEST_KEY, String(best));
  } catch {
    // Private mode or storage disabled: the best score lives only for this visit.
  }
}
