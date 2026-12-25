import { useEffect, useState } from 'react';

// Pagina corrente sincronizzata con la cronologia del browser,
// così il tasto "indietro" di sistema torna alla pagina precedente.
export function usePaginaStorica(iniziale) {
  const [page, setPage] = useState(iniziale);
  useEffect(() => {
    window.history.replaceState({ page: iniziale }, '');
    const onPop = (e) => setPage(e.state?.page || iniziale);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const vai = (p) => { setPage(p); window.history.pushState({ page: p }, ''); };
  return [page, vai];
}
