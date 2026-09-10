import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';

/**
 * Valor monetário.
 *
 * `tabular-nums` é obrigatório aqui, não decorativo: sem largura fixa de dígito,
 * uma coluna de valores fica desalinhada na vírgula e deixa de ser comparável de
 * relance — que é a única razão de existir uma coluna de valores.
 *
 * RN02: saldo negativo é estado válido e deve ser exibido com clareza. A cor
 * reforça, mas nunca carrega a informação sozinha — o sinal "−" vem do próprio
 * formatador e continua legível para quem não distingue vermelho de verde.
 *
 * @param {string} value  valor como string (o backend serializa NUMERIC assim)
 * @param {'auto'|'income'|'expense'|'neutral'} tone  ver TONES abaixo
 */

// A regra de cor da Sprint 14, em um lugar só (ver o cabeçalho de index.css):
//
//   auto     saldo: neutro quando positivo (é o estado normal — colorir tudo
//            tiraria o destaque de quem precisa dele), vermelho quando negativo.
//   income   receita: verde.
//   expense  despesa: vermelho.
//   neutral  perna de transferência: SEM cor, só o sinal. RN03 diz que
//            transferência não é receita nem despesa; pintá-la de verde ou
//            vermelho contradiria a regra na própria tela.
const TONES = {
  income: 'text-positive',
  expense: 'text-destructive',
  neutral: undefined,
};

function Amount({ value, tone = 'auto', size = 'default', className }) {
  const isNegative = typeof value === 'string' && value.trim().startsWith('-');
  const toneClass = tone === 'auto' ? (isNegative ? 'text-destructive' : undefined) : TONES[tone];

  return (
    <span
      className={cn(
        'tabular-nums',
        size === 'lg' ? 'text-2xl font-semibold tracking-tight' : 'font-medium',
        toneClass,
        className,
      )}
    >
      {formatCurrency(value)}
    </span>
  );
}

/**
 * O tom de uma movimentação, a partir do que ela é.
 *
 * Mora aqui, junto da tabela de tons, porque a lista do dashboard e a tabela de
 * Movimentações precisam da mesma resposta — se cada uma decidisse por conta
 * própria, a mesma movimentação poderia sair verde numa tela e neutra na outra.
 *
 * RN06: `transferId` é o que separa transferência de receita/despesa (categoria
 * e transferência são mutuamente exclusivas), não `direction` — a perna que
 * entra numa transferência tem `direction: 'IN'` igual a um salário.
 */
function toneForTransaction({ transferId, direction }) {
  if (transferId) return 'neutral';
  return direction === 'OUT' ? 'expense' : 'income';
}

export default Amount;
export { toneForTransaction };
