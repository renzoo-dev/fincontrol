import { createBrowserRouter } from 'react-router';
import ProtectedRoute from '@/auth/ProtectedRoute';
import AppShell from '@/components/layout/AppShell';
import LoadingState from '@/components/state/LoadingState';

// Modo biblioteca do react-router (createBrowserRouter), não o modo framework:
// o modo framework traz build e SSR próprios, que é justamente o que
// docs/04-arquitetura.md descartou ao rejeitar o Next.js.
//
// ---------------------------------------------------------------------------
// Code splitting por rota (Sprint 15)
//
// Cada `lazy` vira um `import()` dinâmico, que o Vite transforma num chunk
// separado. Antes as cinco páginas eram importadas estaticamente e o build saía
// num arquivo único de 656 kB: quem abria a tela de login baixava o dashboard,
// o histórico com filtros e os dois modais junto — código que talvez nunca
// execute naquela visita.
//
// Por que a propriedade `lazy` do router e não `React.lazy` + `<Suspense>`:
// o router resolve o módulo ANTES de trocar a tela, então a página atual
// continua visível durante o download. Com React.lazy o componente já entrou em
// cena e suspende, e é aí que aparece o pisca do fallback. Aqui o fallback
// existe só para o primeiro carregamento (HydrateFallback abaixo), quando não
// há tela anterior nenhuma para segurar.
//
// `ProtectedRoute`, `AppShell` e o `AuthContext` (montado acima do router, em
// main.jsx) ficam de fora do split de propósito: são o esqueleto que TODA rota
// autenticada renderiza, então adiá-los só adiaria a mesma espera.
// ---------------------------------------------------------------------------

/**
 * Adapta `export default` para o formato que o `lazy` do router espera.
 *
 * O router lê `Component` (junto de `loader`, `action`, `ErrorBoundary`) do
 * módulo resolvido; as páginas deste projeto exportam `default`. A tradução
 * mora aqui, num lugar só, em vez de renomear o export das cinco páginas —
 * elas continuam componentes React comuns, importáveis por qualquer outro
 * código sem saber que existe um router.
 */
const page = (load) => async () => ({ Component: (await load()).default });

const router = createBrowserRouter([
  { path: '/login', lazy: page(() => import('@/pages/Login')) },
  { path: '/cadastro', lazy: page(() => import('@/pages/Register')) },

  // Fluxo de e-mail (Sprint 16). Públicas de propósito: quem chega aqui vem de
  // um link de e-mail, sem sessão — confirmar o cadastro e redefinir a senha
  // são justamente as duas coisas que se faz DE FORA da conta.
  { path: '/verificar-email', lazy: page(() => import('@/pages/VerifyEmail')) },
  { path: '/esqueci-senha', lazy: page(() => import('@/pages/ForgotPassword')) },
  { path: '/redefinir-senha', lazy: page(() => import('@/pages/ResetPassword')) },
  {
    // Rota sem `path`: só agrupa. Tudo aninhado aqui passa pelo ProtectedRoute
    // antes de renderizar, então a proteção é declarada uma vez só — não há como
    // esquecer de proteger uma tela nova.
    element: <ProtectedRoute />,
    // Só o primeiro carregamento da aplicação chega aqui: é o instante entre a
    // página existir e o chunk da rota ter baixado, quando ainda não há tela
    // anterior para deixar no lugar. Sem isto, o branco.
    HydrateFallback: () => <LoadingState variant="rows" count={4} label="Carregando" />,
    children: [
      {
        element: <AppShell />,
        children: [
          { path: '/', lazy: page(() => import('@/pages/Dashboard')) },
          { path: '/contas', lazy: page(() => import('@/pages/Accounts')) },
          { path: '/movimentacoes', lazy: page(() => import('@/pages/Transactions')) },
        ],
      },
    ],
  },
]);

export default router;
