'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import { User as FirebaseUser, getIdTokenResult, getAuth, getIdToken } from 'firebase/auth';
import { onAuthStateChanged as firebaseOnAuthStateChanged } from '@/lib/firebase/services';

interface AppUser extends FirebaseUser {
  isAdmin: boolean;
}

interface AuthContextType {
  user: AppUser | null;
  loading: boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  isAdmin: false
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthContextType>({
    user: null,
    loading: true,
    isAdmin: false
  });

  useEffect(() => {
    const unsubscribe = firebaseOnAuthStateChanged(async (firebaseUser) => {
      if (firebaseUser) {
        let isAdmin = false;
        const isSpecialAdmin = firebaseUser.email === 'sumitachar89@gmail.com';
        
        if (!isSpecialAdmin) {
          try {
            const idTokenResult = await withRetry(() => getIdTokenResult(firebaseUser), 3);
            isAdmin = !!idTokenResult.claims.admin;
          } catch (error) {
            console.error('Auth error:', error);
            try {
              const token = await firebaseUser.getIdToken();
              isAdmin = token ? parseAdminFromToken(token) : false;
            } catch {
              isAdmin = false;
            }
          }
        } else {
          isAdmin = true;
        }

        const user: AppUser = {
          ...firebaseUser,
          isAdmin
        };

        setState({
          user,
          loading: false,
          isAdmin
        });
      } else {
        setState({
          user: null,
          loading: false,
          isAdmin: false
        });
      }
    });

    return () => unsubscribe();
  }, []);

  return (
    <AuthContext.Provider value={state}>
      {children}
    </AuthContext.Provider>
  );
}

async function withRetry<T>(fn: () => Promise<T>, retries: number): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    if (retries <= 0) throw error;
    await new Promise(resolve => setTimeout(resolve, 1000));
    return withRetry(fn, retries - 1);
  }
}

function parseAdminFromToken(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split('.')[1]));
    return !!payload.claims?.admin;
  } catch {
    return false;
  }
}

export const useAuth = () => useContext(AuthContext);

export const verifySession = async (token?: string): Promise<boolean> => {
  if (!token) return false;
  
  try {
    const auth = getAuth();
    const currentUser = auth.currentUser;
    
    if (!currentUser) return false;
    
    const currentToken = await getIdToken(currentUser);
    return currentToken === token;
  } catch (error: unknown) {
    console.error('Session verification failed:', error instanceof Error ? error.message : 'Unknown error');
    return false;
  }
};

export const onAuthStateChanged = (callback: (user: FirebaseUser | null) => void) => {
  const auth = getAuth();
  return auth.onAuthStateChanged(callback);
};