import { useEffect, useState } from 'react';

// Pagina corrente sincronizzata con la cronologia del browser.
// Il tasto "indietro" torna alla pagina precedente; quando non c'è più
// pagina precedente chiede conferma prima di chiudere l'app.
export function usePaginaStorica(iniziale) {
  const [page, setPage] = useState(iniziale);
  const [chiediEsci, setChiediEsci] = useState(false);

  useEffect(() => {
    window.history.replaceState({ page: iniziale, root: true }, '');
    window.history.pushState({ page: iniziale }, '');
    const onPop = (e) => {
      const s = e.state;
      if (!s || s.root) {
        setPage(iniziale);
        setChiediEsci(true); // siamo sulla voce "root": chiedi se uscire
      } else {
        setPage(s.page || iniziale);
      }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const vai = (p) => { setPage(p); window.history.pushState({ page: p }, ''); };
  const resta = () => { setChiediEsci(false); window.history.pushState({ page: iniziale }, ''); };
  const esci = () => { setChiediEsci(false); window.history.back(); };

  return { page, vai, chiediEsci, resta, esci };
}
