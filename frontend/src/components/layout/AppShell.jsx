import { useEffect, useState } from 'react';
import { LayoutDashboard, LogOut, Menu, Monitor, Moon, Receipt, Sun, Wallet } from 'lucide-react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/auth/AuthContext';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Toaster } from '@/components/ui/sonner';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

// Itens nomeados pelo que contêm, não por rótulos guarda-chuva: "Visão geral" diz
// mais do que "Início" sobre o que a pessoa vai encontrar ali.
const NAV = [
  { to: '/', label: 'Visão geral', icon: LayoutDashboard, end: true },
  { to: '/contas', label: 'Contas', icon: Wallet },
  { to: '/movimentacoes', label: 'Movimentações', icon: Receipt },
];

function NavItems({ onNavigate }) {
  return (
    <nav className="flex flex-col gap-1">
      {NAV.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors',
              'hover:bg-accent hover:text-accent-foreground',
              // O foco precisa ser visível para quem navega por teclado.
              'focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
              isActive ? 'bg-accent font-medium text-accent-foreground' : 'text-muted-foreground',
            )
          }
        >
          <Icon className="size-4 shrink-0" aria-hidden="true" />
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

// Alternador de tema: um botão que cicla, em vez de um menu.
//
// São três estados e o ciclo cabe num clique só — um DropdownMenu exigiria
// instalar um componente novo para escolher entre três opções que já cabem
// aqui. O rótulo acessível diz para onde o próximo clique leva, senão quem usa
// leitor de tela não teria como saber o que o botão faz.
const THEME_CYCLE = [
  { value: 'light', label: 'claro', icon: Sun },
  { value: 'dark', label: 'escuro', icon: Moon },
  { value: 'system', label: 'do sistema', icon: Monitor },
];

function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const index = Math.max(
    0,
    THEME_CYCLE.findIndex((option) => option.value === theme),
  );
  const currentOption = THEME_CYCLE[index];
  const nextOption = THEME_CYCLE[(index + 1) % THEME_CYCLE.length];
  const Icon = currentOption.icon;

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={() => setTheme(nextOption.value)}
      aria-label={`Tema ${currentOption.label}. Alternar para o tema ${nextOption.label}.`}
      title={`Tema ${currentOption.label}`}
    >
      <Icon />
    </Button>
  );
}

function UserFooter({ user, onLogout }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{user?.name}</p>
        <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
      </div>
      <div className="flex shrink-0 items-center">
        <ThemeToggle />
        <Button type="button" variant="ghost" size="icon" onClick={onLogout} aria-label="Sair">
          <LogOut />
        </Button>
      </div>
    </div>
  );
}

function AppShell() {
  const { user, logout } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const location = useLocation();

  // Fecha o menu móvel a cada navegação: sem isso o painel fica aberto por cima
  // da tela nova, e a pessoa precisa fechá-lo à mão para ver o que pediu.
  useEffect(() => {
    setMobileNavOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-dvh md:flex">
      {/* Atalho para o conteúdo: invisível até receber foco.
          Sem ele, quem navega por teclado atravessa a navegação inteira de novo
          a cada troca de página antes de chegar ao que veio ver. */}
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-background focus:px-3 focus:py-2 focus:text-sm focus:ring-3 focus:ring-ring/50 focus:outline-none"
      >
        Pular para o conteúdo
      </a>

      {/* Barra lateral fixa a partir de md. Abaixo disso ela não existe: o mesmo
          conteúdo é servido pelo Sheet, para não haver duas listas de navegação
          divergindo com o tempo. */}
      <aside className="hidden w-60 shrink-0 flex-col gap-4 border-r p-4 md:sticky md:top-0 md:flex md:h-dvh">
        <p className="px-3 text-base font-semibold tracking-tight">FinControl</p>
        <NavItems />
        <div className="mt-auto flex flex-col gap-3">
          <Separator />
          <UserFooter user={user} onLogout={logout} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b px-4 py-3 md:hidden">
          <Sheet open={mobileNavOpen} onOpenChange={setMobileNavOpen}>
            <SheetTrigger asChild>
              <Button type="button" variant="ghost" size="icon" aria-label="Abrir navegação">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="flex w-64 flex-col gap-4 p-4">
              <SheetHeader className="p-0">
                <SheetTitle className="px-3 text-base">FinControl</SheetTitle>
                <SheetDescription className="sr-only">Navegação principal</SheetDescription>
              </SheetHeader>
              <NavItems onNavigate={() => setMobileNavOpen(false)} />
              <div className="mt-auto flex flex-col gap-3">
                <Separator />
                <UserFooter user={user} onLogout={logout} />
              </div>
            </SheetContent>
          </Sheet>

          <p className="text-base font-semibold tracking-tight">FinControl</p>
        </header>

        <main
          id="conteudo"
          tabIndex={-1}
          className="min-w-0 flex-1 px-4 py-6 outline-none md:px-8 md:py-8"
        >
          <div className="mx-auto w-full max-w-5xl">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Montado uma vez aqui, e não em cada tela: um Toaster por página
          significaria avisos duplicados durante a transição de rota. */}
      <Toaster />
    </div>
  );
}

export default AppShell;
