import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { request, refreshSession, setAccessToken, setOnSessionExpired } from '@/lib/api';

const AuthContext = createContext(null);

// 'loading' existe para o ProtectedRoute não piscar a tela de login enquanto o
// bootstrap (que é assíncrono) ainda não decidiu se há sessão.
const STATUS = { loading: 'loading', authenticated: 'authenticated', anonymous: 'anonymous' };

function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [status, setStatus] = useState(STATUS.loading);

  const clearSession = useCallback(() => {
    setAccessToken(null);
    setUser(null);
    setStatus(STATUS.anonymous);
  }, []);

  // api.js não conhece React nem o router; quando o refresh falha de vez, ele
  // avisa por aqui e o estado da aplicação é limpo num lugar só.
  useEffect(() => {
    setOnSessionExpired(clearSession);
    return () => setOnSessionExpired(null);
  }, [clearSession]);

  useEffect(() => {
    let active = true;

    async function bootstrap() {
      try {
        // Passa pelo single-flight de api.js de propósito: o <StrictMode> roda
        // este efeito duas vezes em desenvolvimento, e sem a coalescência a
        // segunda chamada usaria um refresh token já revogado (rotação
        // single-use do backend) e derrubaria a sessão a cada reload.
        await refreshSession();
        const { data: me } = await request('/auth/me');

        if (!active) return;
        setUser(me);
        setStatus(STATUS.authenticated);
      } catch {
        // Sem cookie, cookie expirado ou revogado: é o caso normal de quem
        // ainda não fez login. Não é erro a ser exibido.
        if (!active) return;
        setAccessToken(null);
        setUser(null);
        setStatus(STATUS.anonymous);
      }
    }

    bootstrap();

    return () => {
      active = false;
    };
  }, []);

  // skipAuthRefresh: um 401 aqui é "credenciais inválidas", não token expirado.
  // Sem isso, o cliente tentaria renovar, o refresh falharia (usuário anônimo) e
  // o formulário exibiria "Sessão inválida ou expirada" no lugar da mensagem certa.
  const login = useCallback(async (credentials) => {
    const { data } = await request('/auth/login', {
      method: 'POST',
      body: credentials,
      skipAuthRefresh: true,
    });

    setAccessToken(data.accessToken);
    setUser(data.user);
    setStatus(STATUS.authenticated);
    return data.user;
  }, []);

  // O backend não emite sessão no cadastro (POST /auth/register devolve só o
  // usuário criado), então aqui também não se loga automaticamente.
  const register = useCallback(async (payload) => {
    const { data } = await request('/auth/register', {
      method: 'POST',
      body: payload,
      skipAuthRefresh: true,
    });

    return data;
  }, []);

  const logout = useCallback(async () => {
    try {
      await request('/auth/logout', { method: 'POST', skipAuthRefresh: true });
    } finally {
      // Mesmo que a chamada falhe (rede fora), a sessão local tem que sumir.
      clearSession();
    }
  }, [clearSession]);

  const value = useMemo(
    () => ({
      user,
      status,
      isAuthenticated: status === STATUS.authenticated,
      login,
      register,
      logout,
    }),
    [user, status, login, register, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth precisa ser usado dentro de <AuthProvider>');
  }

  return context;
}

export { AuthProvider, useAuth, STATUS };
