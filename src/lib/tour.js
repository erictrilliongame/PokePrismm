const tourKey = 'pokeprismm.tour.v1';
export function needsTour() {
  try { return localStorage.getItem(tourKey) !== 'seen'; }
  catch { return true; }
}
export function rememberTour() {
  try { localStorage.setItem(tourKey, 'seen'); }
  catch { /* Private browsing can disable local storage. */ }
}

