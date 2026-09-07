import { useEffect, useState } from 'react';
import { LayoutDashboard, LogOut, Menu, Receipt, Wallet } from 'lucide-react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/auth/AuthContext';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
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

function UserFooter({ user, onLogout }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="truncate text-sm font-medium">{user?.name}</p>
        <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
      </div>
      <Button type="button" variant="ghost" size="icon" onClick={onLogout} aria-label="Sair">
        <LogOut />
      </Button>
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

        <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">
          <div className="mx-auto w-full max-w-5xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}

export default AppShell;
