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
 */
function Amount({ value, size = 'default', className }) {
  const isNegative = typeof value === 'string' && value.trim().startsWith('-');

  return (
    <span
      className={cn(
        'tabular-nums',
        size === 'lg' ? 'text-2xl font-semibold tracking-tight' : 'font-medium',
        isNegative && 'text-destructive',
        className,
      )}
    >
      {formatCurrency(value)}
    </span>
  );
}

export default Amount;
