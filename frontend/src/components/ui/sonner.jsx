import { Toaster as Sonner } from 'sonner';
import { useTheme } from '@/lib/theme';

/**
 * Área de avisos de sucesso.
 *
 * Escrito à mão, não pelo `shadcn add`: o CLI já travou num prompt pedindo para
 * sobrescrever `button.tsx` — arquivo que nem existe neste projeto, que é
 * JavaScript (ver docs/05-decisoes-tecnicas.md, Sprint 11).
 *
 * `theme` recebe o tema JÁ RESOLVIDO ('light' | 'dark'), não a escolha crua: o
 * sonner tem a própria noção de 'system' e consultaria o sistema por conta
 * própria, o que discordaria da nossa quando a pessoa escolheu explicitamente
 * um tema. Uma fonte de verdade só — a mesma disciplina que o backend aplica a
 * `status` e `direction`.
 *
 * As cores vêm dos tokens do tema, então o toast acompanha claro/escuro sem
 * nenhuma regra extra.
 */
function Toaster(props) {
  const { resolvedTheme } = useTheme();

  return (
    <Sonner
      theme={resolvedTheme}
      position="bottom-right"
      // O sonner já anuncia os avisos numa região `aria-live="polite"`, que é o
      // certo aqui: confirmação de sucesso é informação passageira e não deve
      // cortar o que o leitor de tela estiver lendo.
      style={{
        '--normal-bg': 'var(--popover)',
        '--normal-text': 'var(--popover-foreground)',
        '--normal-border': 'var(--border)',
      }}
      toastOptions={{
        classNames: {
          toast: 'text-sm',
          description: 'text-muted-foreground',
        },
      }}
      {...props}
    />
  );
}

export { Toaster };
