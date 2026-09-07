import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

// Skeletons com a forma do conteúdo que está chegando, em vez de um spinner
// genérico: a tela não "pula" quando os dados entram, porque o espaço já estava
// reservado no tamanho certo. Cada variante corresponde a uma tela da Etapa 4.
const VARIANTS = {
  // Cards de saldo do dashboard.
  cards: (count) => (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="rounded-lg border p-4">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="mt-3 h-7 w-32" />
        </div>
      ))}
    </div>
  ),
  // Lista de contas: ícone do banco + nome + saldo.
  accounts: (count) => (
    <div className="flex flex-col gap-3">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex items-center gap-3 rounded-lg border p-4">
          <Skeleton className="size-10 shrink-0 rounded-[15%]" />
          <div className="flex-1">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="mt-2 h-3 w-20" />
          </div>
          <Skeleton className="h-5 w-24" />
        </div>
      ))}
    </div>
  ),
  // Linhas do extrato: descrição + data à esquerda, valor à direita.
  rows: (count) => (
    <div className="flex flex-col">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex items-center justify-between gap-4 border-b py-3">
          <div className="flex-1">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="mt-2 h-3 w-24" />
          </div>
          <Skeleton className="h-4 w-20" />
        </div>
      ))}
    </div>
  ),
};

/**
 * @param {'cards'|'accounts'|'rows'} variant  forma do conteúdo que está carregando
 * @param {number} count                       quantos itens simular
 * @param {string} label                       o que está carregando (só para leitores de tela)
 */
function LoadingState({ variant = 'rows', count = 3, label = 'Carregando', className }) {
  return (
    // aria-busy + status: o leitor de tela anuncia o carregamento uma vez, sem
    // tentar ler as dezenas de caixas vazias que existem só como forma visual.
    <div role="status" aria-busy="true" aria-live="polite" className={cn(className)}>
      <span className="sr-only">{label}</span>
      <div aria-hidden="true">{VARIANTS[variant](count)}</div>
    </div>
  );
}

export default LoadingState;
