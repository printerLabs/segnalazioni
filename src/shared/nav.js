import { useEffect, useState } from 'react';

// Pagina corrente sincronizzata con la cronologia del browser:
// il tasto "indietro" torna alla pagina precedente; se non ce n'è,
// resta sulla pagina iniziale senza chiudere l'app.
export function usePaginaStorica(iniziale) {
  const [page, setPage] = useState(iniziale);
  useEffect(() => {
    window.history.replaceState({ page: iniziale, root: true }, '');
    window.history.pushState({ page: iniziale }, '');
    const onPop = (e) => {
      const s = e.state;
      if (!s || s.root) {
        setPage(iniziale);
        window.history.pushState({ page: iniziale }, '');
      } else {
        setPage(s.page || iniziale);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  const vai = (p) => { setPage(p); window.history.pushState({ page: p }, ''); };
  return [page, vai];
}
