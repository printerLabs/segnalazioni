import { useEffect, useState } from 'react';
import { onSnapshot } from 'firebase/firestore';

// Sottoscrive una query Firestore. `make` restituisce la query oppure null (nessuna lettura).
export function useQuery(make, deps) {
  const [state, setState] = useState({ docs: [], loading: true, error: null });
  useEffect(() => {
    const q = make();
    if (!q) {
      setState({ docs: [], loading: false, error: null });
      return undefined;
    }
    setState((s) => ({ ...s, loading: true }));
    return onSnapshot(
      q,
      (snap) => setState({ docs: snap.docs.map((d) => ({ id: d.id, ...d.data() })), loading: false, error: null }),
      (error) => setState({ docs: [], loading: false, error })
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}
