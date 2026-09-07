import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth, STATUS } from '@/auth/AuthContext';

function ProtectedRoute() {
  const { status } = useAuth();
  const location = useLocation();

  if (status === STATUS.loading) {
    // O bootstrap da sessão é assíncrono; o que importa aqui é não redirecionar
    // para o login antes de ele decidir. Nada de spinner: a espera é curta (uma
    // chamada) e um indicador que pisca por 200ms incomoda mais do que informa.
    return (
      <div role="status" aria-live="polite" className="flex min-h-dvh items-center justify-center">
        <span className="sr-only">Carregando</span>
      </div>
    );
  }

  if (status === STATUS.anonymous) {
    // `replace` para o login não entrar no histórico (o "voltar" do navegador
    // levaria de volta a uma rota que vai redirecionar de novo).
    // `state.from` guarda onde a pessoa queria chegar; o Login usa esse valor
    // para devolvê-la ao destino em vez de jogá-la sempre no dashboard.
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <Outlet />;
}

export default ProtectedRoute;
