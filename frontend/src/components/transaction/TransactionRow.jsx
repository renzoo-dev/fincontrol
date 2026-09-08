import Amount from '@/components/Amount';
import { formatDate } from '@/lib/format';

/**
 * Uma movimentação numa lista do dashboard.
 *
 * Não exibe a situação (Programada/Realizada): as duas listas do dashboard já
 * são filtradas por `status`, então o rótulo seria a mesma palavra em todas as
 * linhas do bloco — ruído, não informação. O selo continua na tabela de
 * Movimentações, onde a lista é mista.
 *
 * @param {object} transaction  item de GET /transactions
 */
function TransactionRow({ transaction }) {
  const { description, category, account, date, amount, direction } = transaction;

  // RN06: categoria e transferência são mutuamente exclusivas — uma perna de
  // transferência chega com `category: null`.
  const label = category?.name ?? 'Transferência';

  return (
    <li className="flex items-center justify-between gap-4 border-b py-3 last:border-b-0">
      <div className="min-w-0">
        <p className="truncate font-medium">{description || label}</p>
        <p className="truncate text-xs text-muted-foreground">
          {formatDate(date)} · {label} · {account.bankName}
        </p>
      </div>
      {/* RN07: `amount` é sempre positivo; quem dá o sinal é `direction`. */}
      <Amount className="shrink-0" value={direction === 'OUT' ? `-${amount}` : amount} />
    </li>
  );
}

export default TransactionRow;
