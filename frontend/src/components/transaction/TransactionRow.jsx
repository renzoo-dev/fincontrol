import Amount, { toneForTransaction } from '@/components/Amount';
import StatusBadge from '@/components/StatusBadge';
import { formatDate } from '@/lib/format';

/**
 * Uma movimentação numa lista.
 *
 * É o formato usado tanto pelas listas do dashboard quanto pela versão da tela
 * de Movimentações no celular, onde a tabela de sete colunas não cabe. Um
 * componente só para os dois: se cada tela montasse a própria linha, a mesma
 * movimentação poderia aparecer com rótulos diferentes conforme o tamanho da
 * janela.
 *
 * @param {object} transaction   item de GET /transactions
 * @param {boolean} [showStatus] exibe o selo Programada/Realizada. As listas do
 *                               dashboard já são filtradas por `status`, então
 *                               lá o selo seria a mesma palavra em todas as
 *                               linhas — ruído, não informação. Na tela de
 *                               Movimentações a lista é mista e ele importa.
 * @param {import('react').ReactNode} [actions]  botões de editar/excluir
 */
function TransactionRow({ transaction, showStatus = false, actions }) {
  const { description, category, account, date, amount, direction } = transaction;

  // RN06: categoria e transferência são mutuamente exclusivas — uma perna de
  // transferência chega com `category: null`.
  const label = category?.name ?? 'Transferência';

  return (
    <li className="flex flex-col gap-2 border-b py-3 last:border-b-0">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="truncate font-medium">{description || label}</p>
          <p className="truncate text-xs text-muted-foreground">
            {formatDate(date)} · {label} · {account.bankName}
          </p>
        </div>
        {/* RN07: `amount` é sempre positivo; quem dá o sinal é `direction`. */}
        <Amount
          className="shrink-0"
          value={direction === 'OUT' ? `-${amount}` : amount}
          tone={toneForTransaction(transaction)}
        />
      </div>

      {(showStatus || actions) && (
        <div className="flex items-center justify-between gap-2">
          {showStatus ? <StatusBadge status={transaction.status} /> : <span />}
          {actions}
        </div>
      )}
    </li>
  );
}

export default TransactionRow;
