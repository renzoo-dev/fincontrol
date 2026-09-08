import { useState } from 'react';
import { Plus, Receipt } from 'lucide-react';
import Amount from '@/components/Amount';
import PageHeader from '@/components/layout/PageHeader';
import EmptyState from '@/components/state/EmptyState';
import ErrorState from '@/components/state/ErrorState';
import LoadingState from '@/components/state/LoadingState';
import TransactionModal from '@/components/transaction/TransactionModal';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import useApiQuery from '@/hooks/useApiQuery';
import { formatDate } from '@/lib/format';

// Filtros (período, tipo, categoria, conta), ordenação, paginação e
// edição/exclusão a partir da tabela são da Sprint 11. Esta tela consome a API
// desde já porque renderiza o mesmo modal do dashboard, que cria de verdade:
// alimentá-lo com contas/categorias de exemplo mandaria ids inexistentes para o
// backend e devolveria "Conta não encontrada" para quem só preencheu o formulário.

// RN09: "programada" vs "realizada" é derivado da data pelo backend e chega
// pronto no campo `status` — o frontend só exibe, nunca recalcula.
function StatusBadge({ status }) {
  const scheduled = status === 'SCHEDULED';

  return (
    <span
      className={
        scheduled
          ? 'rounded-full border px-2 py-0.5 text-xs text-muted-foreground'
          : 'rounded-full bg-muted px-2 py-0.5 text-xs'
      }
    >
      {scheduled ? 'Programada' : 'Realizada'}
    </span>
  );
}

function TransactionsTable({ transactions }) {
  return (
    // A tabela rola dentro do próprio contêiner: sem isso, uma linha larga faz
    // a página inteira rolar na horizontal no celular.
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Data</TableHead>
            <TableHead>Descrição</TableHead>
            <TableHead>Categoria</TableHead>
            <TableHead>Conta</TableHead>
            <TableHead>Situação</TableHead>
            <TableHead className="text-right">Valor</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {transactions.map((transaction) => (
            <TableRow key={transaction.id}>
              <TableCell className="whitespace-nowrap tabular-nums">
                {formatDate(transaction.date)}
              </TableCell>
              <TableCell>{transaction.description || '—'}</TableCell>
              {/* RN06: categoria e transferência são mutuamente exclusivas —
                  uma perna de transferência chega com `category: null`. */}
              <TableCell>{transaction.category?.name ?? 'Transferência'}</TableCell>
              <TableCell>{transaction.account.bankName}</TableCell>
              <TableCell>
                <StatusBadge status={transaction.status} />
              </TableCell>
              <TableCell className="text-right">
                {/* RN07: `amount` é sempre positivo; quem dá o sinal é `direction`. */}
                <Amount
                  value={
                    transaction.direction === 'OUT' ? `-${transaction.amount}` : transaction.amount
                  }
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function Transactions() {
  const [modalOpen, setModalOpen] = useState(false);

  const transactions = useApiQuery('/transactions');
  const accounts = useApiQuery('/accounts');
  const categories = useApiQuery('/categories');

  function handleCreated() {
    transactions.refetch();
    // As contas também: o saldo de cada uma mudou com a movimentação criada.
    accounts.refetch();
  }

  const { data, loading, error, refetch } = transactions;

  const newTransactionButton = (
    <Button type="button" onClick={() => setModalOpen(true)}>
      <Plus aria-hidden="true" />
      Nova movimentação
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Movimentações"
        description="Receitas, despesas e transferências entre suas contas."
        action={newTransactionButton}
      />

      {loading && !data && (
        <LoadingState variant="rows" count={5} label="Carregando movimentações" />
      )}

      {error && !data && (
        <ErrorState
          error={error}
          title="Não foi possível carregar as movimentações"
          onRetry={refetch}
        />
      )}

      {data && data.length === 0 && (
        <EmptyState
          icon={Receipt}
          title="Nenhuma movimentação registrada"
          description="Registre uma receita, despesa ou transferência para vê-la aqui."
          action={newTransactionButton}
        />
      )}

      {data && data.length > 0 && <TransactionsTable transactions={data} />}

      <TransactionModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        accounts={accounts.data ?? []}
        categories={categories.data ?? []}
        onCreated={handleCreated}
      />
    </>
  );
}

export default Transactions;
