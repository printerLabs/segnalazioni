import { useEffect, useState } from 'react';

// Pagina corrente sincronizzata con la cronologia del browser.
// Il tasto "indietro" torna alla pagina precedente; quando non c'è più
// pagina precedente mostra un popup di conferma prima di chiudere l'app.
// Nota: si tiene una voce "sentinella" SOPRA la voce di lancio della PWA,
// perché raggiungere la voce di lancio fa chiudere l'app da Chrome prima
// che il popup possa comparire.
export function usePaginaStorica(iniziale) {
  const [page, setPage] = useState(iniziale);
  const [chiediEsci, setChiediEsci] = useState(false);

  useEffect(() => {
    window.history.replaceState({ launch: true }, '');       // voce di lancio
    window.history.pushState({ page: iniziale, root: true }, ''); // sentinella
    window.history.pushState({ page: iniziale }, '');          // pagina corrente
    const onPop = (e) => {
      const s = e.state;
      if (s && s.root) { setPage(iniziale); setChiediEsci(true); }
      else if (!s || s.launch) { window.history.back(); }      // conferma uscita → chiude
      else { setPage(s.page || iniziale); }
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const vai = (p) => { setPage(p); window.history.pushState({ page: p }, ''); };
  const resta = () => { setChiediEsci(false); window.history.pushState({ page: iniziale }, ''); };
  const esci = () => { setChiediEsci(false); window.history.back(); };

  return { page, vai, chiediEsci, resta, esci };
}
