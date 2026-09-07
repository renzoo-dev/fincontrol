import { useState } from 'react';
import { CalendarClock, Plus, Receipt } from 'lucide-react';
import Amount from '@/components/Amount';
import PageHeader from '@/components/layout/PageHeader';
import EmptyState from '@/components/state/EmptyState';
import ErrorState from '@/components/state/ErrorState';
import LoadingState from '@/components/state/LoadingState';
import TransactionModal from '@/components/transaction/TransactionModal';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { PLACEHOLDER_ACCOUNTS, PLACEHOLDER_CATEGORIES, VIEW_STATE } from '@/lib/placeholder';

// Sprint 09 entrega a estrutura; a Sprint 10 substitui VIEW_STATE e os zeros por
// dados de GET /accounts e GET /transactions. Ver src/lib/placeholder.js.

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

function ListSection({ title, icon, emptyTitle, emptyDescription }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-sm font-medium">{title}</h2>
      {VIEW_STATE === 'loading' && <LoadingState variant="rows" count={3} label={title} />}
      {VIEW_STATE === 'error' && (
        <ErrorState error={null} title={`Não foi possível carregar ${title.toLowerCase()}`} />
      )}
      {VIEW_STATE === 'empty' && (
        <EmptyState icon={icon} title={emptyTitle} description={emptyDescription} />
      )}
    </section>
  );
}

function Dashboard() {
  const [modalOpen, setModalOpen] = useState(false);
  const loading = VIEW_STATE === 'loading';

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

      <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard label="Saldo total" value="0.00" loading={loading} />
        <SummaryCard label="Receitas do período" value="0.00" loading={loading} />
        <SummaryCard label="Despesas do período" value="0.00" loading={loading} />
        <SummaryCard label="Resultado do período" value="0.00" loading={loading} />
      </div>

      <div className="flex flex-col gap-8">
        <ListSection
          title="Últimas movimentações"
          icon={Receipt}
          emptyTitle="Nenhuma movimentação ainda"
          emptyDescription="Registre uma receita ou despesa para acompanhar seu saldo aqui."
        />
        <ListSection
          title="Próximas movimentações programadas"
          icon={CalendarClock}
          emptyTitle="Nada programado"
          emptyDescription="Movimentações com data futura aparecem aqui até a data chegar."
        />
      </div>

      <TransactionModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        accounts={PLACEHOLDER_ACCOUNTS}
        categories={PLACEHOLDER_CATEGORIES}
      />
    </>
  );
}

export default Dashboard;
