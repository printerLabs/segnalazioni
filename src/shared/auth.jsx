import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from './firebase.js';

const Ctx = createContext(null);
const EMPTY = { loading: false, user: null, role: null, profile: null, authTime: 0 };

export function AuthProvider({ children }) {
  const [state, setState] = useState({ ...EMPTY, loading: true });

  useEffect(() => {
    let unsubDoc;
    const unsub = onAuthStateChanged(auth, async (user) => {
      unsubDoc?.();
      if (!user) return setState(EMPTY);
      // Il ruolo sta nei custom claims; chi si registra da solo non ne ha: e' un utente.
      const token = await user.getIdTokenResult();
      const role = token.claims.role || 'utente';
      const authTime = Date.parse(token.authTime) || 0;
      unsubDoc = onSnapshot(
        doc(db, 'users', user.uid),
        (s) => setState({ loading: false, user, role, profile: s.data() || null, authTime }),
        () => setState({ loading: false, user, role, profile: null, authTime })
      );
    });
    return () => {
      unsub();
      unsubDoc?.();
    };
  }, []);

  return <Ctx.Provider value={state}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
