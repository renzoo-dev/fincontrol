import { useState } from 'react';
import { CalendarClock, Plus, Receipt, Wallet } from 'lucide-react';
import { Link } from 'react-router';
import Amount from '@/components/Amount';
import BankIcon from '@/components/BankIcon';
import PageHeader from '@/components/layout/PageHeader';
import EmptyState from '@/components/state/EmptyState';
import ErrorState from '@/components/state/ErrorState';
import LoadingState from '@/components/state/LoadingState';
import TransactionModal from '@/components/transaction/TransactionModal';
import TransactionRow from '@/components/transaction/TransactionRow';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import useApiQuery from '@/hooks/useApiQuery';
import { formatMonthLabel } from '@/lib/format';

// Quantas linhas cada lista mostra. Desde a Sprint 11 o corte é feito pela API
// (`&limit=`), não no cliente: a listagem passou a ser paginada, então pedir só
// o que cabe na tela evita trazer o extrato inteiro para descartar quase tudo.
// Um número só, usado na consulta — não há como a query e a exibição divergirem.
const PREVIEW_SIZE = 5;

function SummaryCard({ label, value, loading }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-normal text-muted-foreground">{label}</CardTitle>
      </CardHeader>
      <CardContent>
        {loading ? <Skeleton className="h-8 w-32" /> : <Amount value={value} size="lg" />}
      </CardContent>
    </Card>
  );
}

/**
 * Um bloco de lista do dashboard, com os três estados.
 *
 * `loading && !data`: num refetch (depois de criar uma movimentação) os dados
 * anteriores continuam na tela em vez de piscarem para skeleton.
 */
function TransactionList({ title, query, icon, emptyTitle, emptyDescription }) {
  const { data, loading, error, refetch } = query;
  const items = data ?? [];

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-base font-semibold tracking-tight">{title}</h2>

      {loading && !data && <LoadingState variant="rows" count={3} label={title} />}

      {error && !data && (
        <ErrorState
          error={error}
          title={`Não foi possível carregar ${title.toLowerCase()}`}
          onRetry={refetch}
        />
      )}

      {data && items.length === 0 && (
        <EmptyState icon={icon} title={emptyTitle} description={emptyDescription} />
      )}

      {items.length > 0 && (
        <ul>
          {items.map((transaction) => (
            <TransactionRow key={transaction.id} transaction={transaction} />
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * Saldo por conta. Desde a Sprint 15 os dados vêm de dentro do `/dashboard/summary`,
 * não de um `/accounts` próprio.
 *
 * **A seção não renderiza erro.** Antes eram duas consultas independentes, e cada
 * bloco falhava por conta própria. Agora as duas metades da tela dependem da
 * mesma requisição: exibir o erro aqui também mostraria a mesma falha duas vezes,
 * em duas caixas, com dois botões "tentar de novo" que fazem a mesma coisa. Quem
 * comunica a falha do summary é o `ErrorState` do topo, uma vez só.
 */
function AccountBalances({ query }) {
  const { data: summary, loading, error } = query;
  const data = summary?.accounts;

  // Sem dado e com erro, o topo já está explicando o que houve — esta seção some
  // em vez de repetir a mensagem ou fingir que ainda está carregando.
  if (error && !data) {
    return null;
  }

  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-base font-semibold tracking-tight">Saldo por conta</h2>

      {loading && !data && <LoadingState variant="accounts" count={2} label="Saldo por conta" />}

      {/* Estado vazio é convite a agir: sem a saída abaixo, a única instrução
          era "cadastre uma conta", sem dizer onde. */}
      {data && data.length === 0 && (
        <EmptyState
          icon={Wallet}
          title="Nenhuma conta cadastrada"
          description="Cadastre uma conta para começar a registrar movimentações."
          action={
            <Button asChild variant="outline">
              <Link to="/contas">Cadastrar conta</Link>
            </Button>
          }
        />
      )}

      {data && data.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((account) => (
            <Card key={account.id} size="sm" className="flex flex-row items-center gap-4 p-4">
              <BankIcon slug={account.bankImg} className="size-10" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{account.bankName}</p>
                <p className="text-xs text-muted-foreground">Saldo atual</p>
              </div>
              {/* RN02: saldo é sempre calculado pelo backend, nunca editável aqui. */}
              <Amount value={account.currentBalance} />
            </Card>
          ))}
        </div>
      )}
    </section>
  );
}

function Dashboard() {
  const [modalOpen, setModalOpen] = useState(false);

  // Três requisições, não cinco (Sprint 15).
  //
  // `/accounts` saiu: `/dashboard/summary` já devolve as contas com o saldo de
  // cada uma — ele precisava calculá-las de qualquer forma para somar o
  // `totalBalance`, e antes as descartava. Pedi-las de novo era repetir duas
  // consultas SQL que o servidor acabara de fazer.
  //
  // `/categories` saiu: só alimentava o modal, que o Radix mantém desmontado
  // enquanto fechado. Agora o próprio modal as busca ao abrir (a prop
  // `categories` é omitida abaixo). Quem nunca abre o modal nunca paga por elas.
  const summary = useApiQuery('/dashboard/summary');
  const completed = useApiQuery(`/transactions?status=COMPLETED&limit=${PREVIEW_SIZE}`);
  const scheduled = useApiQuery(`/transactions?status=SCHEDULED&limit=${PREVIEW_SIZE}`);

  // Invalidação manual e explícita — consequência aceita de não usar TanStack
  // Query (decisão da Sprint 09). Recarregar o summary agora traz os saldos por
  // conta junto, então não há uma segunda chamada a invalidar.
  function handleSaved() {
    summary.refetch();
    completed.refetch();
    scheduled.refetch();
  }

  const totals = summary.data;
  const totalsLoading = summary.loading && !totals;
  const monthLabel = totals ? formatMonthLabel(totals.period.from) : null;

  return (
    <>
      <PageHeader
        title="Visão geral"
        description="Seus saldos e movimentações mais recentes."
        action={
          <Button type="button" onClick={() => setModalOpen(true)}>
            <Plus aria-hidden="true" />
            Nova movimentação
          </Button>
        }
      />

      {summary.error && !totals && (
        <ErrorState
          className="mb-8"
          error={summary.error}
          title="Não foi possível carregar seus saldos"
          onRetry={summary.refetch}
        />
      )}

      <div className="mb-2 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard label="Saldo total" value={totals?.totalBalance} loading={totalsLoading} />
        <SummaryCard label="Receitas do período" value={totals?.income} loading={totalsLoading} />
        {/* Despesa é magnitude, não saldo: vai positiva, sem sinal. Quem carrega
            o sinal (e a cor de alerta do componente Amount) é o resultado. */}
        <SummaryCard label="Despesas do período" value={totals?.expense} loading={totalsLoading} />
        <SummaryCard label="Resultado do período" value={totals?.result} loading={totalsLoading} />
      </div>

      {/* O período não é escolhido pelo usuário (mês corrente, decisão da Sprint
          10), então dizer qual é ele evita que os números pareçam arbitrários. */}
      {monthLabel && (
        <p className="mb-6 text-xs text-muted-foreground">
          Período: {monthLabel} — considera apenas movimentações já realizadas. Transferências entre
          suas contas não entram como receita nem despesa.
        </p>
      )}

      <div className="flex flex-col gap-6">
        <AccountBalances query={summary} />

        <TransactionList
          title="Últimas movimentações"
          query={completed}
          icon={Receipt}
          emptyTitle="Nenhuma movimentação ainda"
          emptyDescription="Registre uma receita ou despesa para acompanhar seu saldo aqui."
        />

        <TransactionList
          title="Próximas movimentações programadas"
          query={scheduled}
          icon={CalendarClock}
          emptyTitle="Nada programado"
          emptyDescription="Movimentações com data futura aparecem aqui até a data chegar."
        />
      </div>

      {/* `categories` é omitida de propósito: o dashboard não usa a lista em
          mais nenhum lugar, então o modal a busca sozinho ao abrir. Ver a prop
          opcional em TransactionModal. */}
      <TransactionModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        accounts={totals?.accounts ?? []}
        onSaved={handleSaved}
      />
    </>
  );
}

export default Dashboard;
