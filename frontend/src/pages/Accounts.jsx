import { useState } from 'react';
import { Plus, Wallet } from 'lucide-react';
import AccountModal from '@/components/account/AccountModal';
import Amount from '@/components/Amount';
import BankIcon from '@/components/BankIcon';
import PageHeader from '@/components/layout/PageHeader';
import EmptyState from '@/components/state/EmptyState';
import ErrorState from '@/components/state/ErrorState';
import LoadingState from '@/components/state/LoadingState';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import useApiQuery from '@/hooks/useApiQuery';

// Criar conta pela interface entrou na Sprint 14: sem ela, quem acabou de se
// cadastrar não tinha caminho nenhum para sair do zero. Editar e inativar conta
// continuam fora — registrados como V1.1 em docs/07-plano-de-sprints.md.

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

function Accounts() {
  const [modalOpen, setModalOpen] = useState(false);
  const { data: accounts, loading, error, refetch } = useApiQuery('/accounts');

  const newAccountButton = (
    <Button type="button" onClick={() => setModalOpen(true)}>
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

      {loading && !accounts && (
        <LoadingState variant="accounts" count={3} label="Carregando contas" />
      )}

      {error && !accounts && (
        <ErrorState error={error} title="Não foi possível carregar suas contas" onRetry={refetch} />
      )}

      {accounts && accounts.length === 0 && (
        <EmptyState
          icon={Wallet}
          title="Nenhuma conta cadastrada"
          description="Cadastre sua primeira conta para começar a registrar movimentações."
          action={newAccountButton}
        />
      )}

      {accounts && accounts.length > 0 && (
        <div className="flex flex-col gap-3">
          {accounts.map((account) => (
            <AccountCard key={account.id} account={account} />
          ))}
        </div>
      )}

      {/* Invalidação manual e explícita — consequência aceita de não usar
          TanStack Query (decisão da Sprint 09): quem exibe o dado o recarrega. */}
      <AccountModal open={modalOpen} onOpenChange={setModalOpen} onSaved={refetch} />
    </>
  );
}

export default Accounts;
