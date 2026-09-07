import { Plus, Wallet } from 'lucide-react';
import Amount from '@/components/Amount';
import BankIcon from '@/components/BankIcon';
import PageHeader from '@/components/layout/PageHeader';
import EmptyState from '@/components/state/EmptyState';
import ErrorState from '@/components/state/ErrorState';
import LoadingState from '@/components/state/LoadingState';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { VIEW_STATE } from '@/lib/placeholder';

// Sprint 09 entrega a estrutura; a Sprint 10 troca VIEW_STATE por GET /accounts
// e alimenta `accounts` com a resposta. Ver src/lib/placeholder.js.

function AccountCard({ account }) {
  return (
    <Card size="sm" className="flex flex-row items-center gap-4 p-4">
      <BankIcon slug={account.bankImg} className="size-10" />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{account.bankName}</p>
        <p className="text-xs text-muted-foreground">Saldo atual</p>
      </div>
      {/* RN02: saldo é sempre calculado pelo backend, nunca editável aqui. */}
      <Amount value={account.currentBalance} />
    </Card>
  );
}

function Accounts({ accounts = [] }) {
  const newAccountButton = (
    <Button type="button">
      <Plus aria-hidden="true" />
      Nova conta
    </Button>
  );

  return (
    <>
      <PageHeader
        title="Contas"
        description="Cada conta tem um saldo inicial; o saldo atual vem das movimentações."
        action={newAccountButton}
      />

      {VIEW_STATE === 'loading' && (
        <LoadingState variant="accounts" count={3} label="Carregando contas" />
      )}

      {VIEW_STATE === 'error' && (
        <ErrorState error={null} title="Não foi possível carregar suas contas" />
      )}

      {VIEW_STATE === 'empty' && accounts.length === 0 && (
        <EmptyState
          icon={Wallet}
          title="Nenhuma conta cadastrada"
          description="Cadastre sua primeira conta para começar a registrar movimentações."
          action={newAccountButton}
        />
      )}

      {VIEW_STATE === 'empty' && accounts.length > 0 && (
        <div className="flex flex-col gap-3">
          {accounts.map((account) => (
            <AccountCard key={account.id} account={account} />
          ))}
        </div>
      )}
    </>
  );
}

export default Accounts;
