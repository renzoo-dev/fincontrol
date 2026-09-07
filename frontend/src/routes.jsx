import { createBrowserRouter } from 'react-router';
import ProtectedRoute from '@/auth/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import Dashboard from '@/pages/Dashboard';
import Accounts from '@/pages/Accounts';
import Transactions from '@/pages/Transactions';

// Modo biblioteca do react-router (createBrowserRouter), não o modo framework:
// o modo framework traz build e SSR próprios, que é justamente o que
// docs/04-arquitetura.md descartou ao rejeitar o Next.js.
const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
  { path: '/cadastro', element: <Register /> },
  {
    // Rota sem `path`: só agrupa. Tudo aninhado aqui passa pelo ProtectedRoute
    // antes de renderizar, então a proteção é declarada uma vez só — não há como
    // esquecer de proteger uma tela nova.
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: '/', element: <Dashboard /> },
          { path: '/contas', element: <Accounts /> },
          { path: '/movimentacoes', element: <Transactions /> },
        ],
      },
    ],
  },
]);

export default router;
