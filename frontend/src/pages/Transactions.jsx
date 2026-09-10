import { useEffect, useId, useState } from 'react';
import { useSearchParams } from 'react-router';
import { toast } from 'sonner';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Pencil,
  Plus,
  Receipt,
  SearchX,
  Trash2,
} from 'lucide-react';
import Amount, { toneForTransaction } from '@/components/Amount';
import StatusBadge from '@/components/StatusBadge';
import PageHeader from '@/components/layout/PageHeader';
import EmptyState from '@/components/state/EmptyState';
import ErrorState from '@/components/state/ErrorState';
import LoadingState from '@/components/state/LoadingState';
import TransactionModal from '@/components/transaction/TransactionModal';
import TransactionRow from '@/components/transaction/TransactionRow';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import useApiQuery from '@/hooks/useApiQuery';
import { request } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';

// O estado dos filtros mora na URL, não em useState.
//
// Assim existe uma fonte de verdade só: a query string é ao mesmo tempo o que a
// tela mostra e o que vai para a API. Recarregar a página e o botão voltar do
// navegador passam a funcionar de graça, e o link fica compartilhável. É a mesma
// disciplina de "estado derivado, não duplicado" que o projeto já aplica a
// `status` e `direction` no backend.
const FILTER_KEYS = ['type', 'accountId', 'categoryId', 'from', 'to'];

// O Select do Radix não aceita string vazia como valor de item (ela é o valor
// "sem seleção"), então "todos" precisa de um valor próprio, traduzido para
// ausência do parâmetro na URL.
const ALL = 'all';

const TYPE_OPTIONS = [
  // RN03: transferência é uma terceira coisa, não uma receita nem uma despesa.
  { value: 'INCOME', label: 'Receitas' },
  { value: 'EXPENSE', label: 'Despesas' },
  { value: 'TRANSFER', label: 'Transferências' },
];

/** Filtro de lista. `value` vazio significa "todos". */
function FilterSelect({ label, value, onChange, allLabel, options }) {
  const id = useId();

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select value={value || ALL} onValueChange={(next) => onChange(next === ALL ? null : next)}>
        <SelectTrigger id={id} className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={ALL}>{allLabel}</SelectItem>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}

function DateFilter({ label, value, onChange }) {
  const id = useId();

  return (
    <Field>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input
        id={id}
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value || null)}
      />
    </Field>
  );
}

/** Cabeçalho que ordena. A seta mostra a direção só da coluna ativa. */
function SortableHead({ column, label, sort, order, onSort, className }) {
  const active = sort === column;
  const Icon = active ? (order === 'asc' ? ArrowUp : ArrowDown) : ArrowUpDown;

  return (
    <TableHead className={className}>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="-mx-2.5"
        onClick={() => onSort(column)}
        aria-label={`Ordenar por ${label.toLowerCase()}`}
      >
        {label}
        <Icon aria-hidden="true" className={active ? undefined : 'opacity-50'} />
      </Button>
    </TableHead>
  );
}

/**
 * Botões de editar e excluir de uma movimentação.
 *
 * `buttonClassName` existe porque o alvo de toque no celular precisa ser maior
 * que o de uma tabela no desktop: 44px é o alvo recomendado para o dedo, e os
 * 32px do `icon-sm` só são confortáveis com ponteiro. O `cn` resolve o conflito
 * entre as duas classes de tamanho, então quem chama passa só `size-11`.
 */
function RowActions({ transaction, onEdit, onDelete, className, buttonClassName }) {
  return (
    <div className={cn('flex', className)}>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className={buttonClassName}
        onClick={() => onEdit(transaction)}
      >
        <Pencil aria-hidden="true" />
        <span className="sr-only">Editar movimentação</span>
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className={buttonClassName}
        onClick={() => onDelete(transaction)}
      >
        <Trash2 aria-hidden="true" />
        <span className="sr-only">Excluir movimentação</span>
      </Button>
    </div>
  );
}

/**
 * A mesma lista no celular, como cartões.
 *
 * Sete colunas não cabem numa tela de 375px: a tabela rolava na horizontal, e
 * ler uma movimentação exigia arrastar para os lados. O cartão mostra tudo de
 * uma vez, reaproveitando o TransactionRow que o dashboard já usa — a ordenação
 * fica só na tabela, porque no celular ela é feita pelos filtros acima.
 */
function TransactionCards({ transactions, onEdit, onDelete }) {
  return (
    <ul className="flex flex-col sm:hidden">
      {transactions.map((transaction) => (
        <TransactionRow
          key={transaction.id}
          transaction={transaction}
          showStatus
          actions={
            <RowActions
              transaction={transaction}
              onEdit={onEdit}
              onDelete={onDelete}
              className="-mr-2"
              buttonClassName="size-11"
            />
          }
        />
      ))}
    </ul>
  );
}

function TransactionsTable({ transactions, sort, order, onSort, onEdit, onDelete }) {
  return (
    // A tabela rola dentro do próprio contêiner: sem isso, uma linha larga faz
    // a página inteira rolar na horizontal. Abaixo de `sm` ela nem aparece —
    // quem entra no lugar é o TransactionCards.
    <div className="hidden overflow-x-auto sm:block">
      <Table>
        <TableHeader>
          <TableRow>
            <SortableHead column="date" label="Data" sort={sort} order={order} onSort={onSort} />
            <TableHead>Descrição</TableHead>
            <TableHead>Categoria</TableHead>
            <TableHead>Conta</TableHead>
            <TableHead>Situação</TableHead>
            <SortableHead
              column="amount"
              label="Valor"
              sort={sort}
              order={order}
              onSort={onSort}
              className="text-right"
            />
            <TableHead className="text-right">
              <span className="sr-only">Ações</span>
            </TableHead>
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
                  tone={toneForTransaction(transaction)}
                />
              </TableCell>
              <TableCell className="whitespace-nowrap">
                <RowActions
                  transaction={transaction}
                  onEdit={onEdit}
                  onDelete={onDelete}
                  className="justify-end"
                />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function Pagination({ meta, onGoToPage }) {
  if (!meta || meta.totalPages <= 1) return null;

  return (
    <div className="mt-4 flex items-center justify-between gap-4">
      <p className="text-xs tabular-nums text-muted-foreground">
        Página {meta.page} de {meta.totalPages} · {meta.total}{' '}
        {meta.total === 1 ? 'movimentação' : 'movimentações'}
      </p>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={meta.page <= 1}
          onClick={() => onGoToPage(meta.page - 1)}
        >
          Anterior
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={meta.page >= meta.totalPages}
          onClick={() => onGoToPage(meta.page + 1)}
        >
          Próxima
        </Button>
      </div>
    </div>
  );
}

/**
 * Confirmação de exclusão.
 *
 * AlertDialog, não Dialog: role="alertdialog", não fecha por clique fora e o
 * foco inicial vai para o Cancelar. Exclusão não tem desfazer.
 */
function DeleteDialog({ transaction, onCancel, onConfirm, submitting, error }) {
  const isTransfer = Boolean(transaction?.transferId);

  return (
    <AlertDialog open={Boolean(transaction)} onOpenChange={(open) => !open && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir movimentação?</AlertDialogTitle>
          <AlertDialogDescription>
            {/* RN08/RN10: quem clica está olhando só uma linha, mas a transferência
                é uma operação única — as duas pernas somem juntas. */}
            {isTransfer
              ? 'Esta linha faz parte de uma transferência. As duas movimentações ligadas a ela serão excluídas, nas duas contas, e os saldos voltam ao estado anterior.'
              : 'A movimentação deixa de contar no saldo da conta imediatamente. Esta ação não pode ser desfeita pela interface.'}
          </AlertDialogDescription>
        </AlertDialogHeader>

        {error && <ErrorState error={error} title="Não foi possível excluir" />}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={submitting}>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            onClick={(event) => {
              // Sem isto o Radix fecha o diálogo no clique, antes da requisição
              // terminar — e um erro do backend não teria onde aparecer.
              event.preventDefault();
              onConfirm();
            }}
            disabled={submitting}
          >
            {submitting ? 'Excluindo…' : 'Excluir'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function Transactions() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const queryString = searchParams.toString();
  // String, não função: é o que o useApiQuery compara para decidir se refaz a
  // requisição (ver o comentário no próprio hook).
  const transactions = useApiQuery(`/transactions${queryString ? `?${queryString}` : ''}`);
  const accounts = useApiQuery('/accounts');
  const categories = useApiQuery('/categories');

  const { data, meta, loading, error, refetch } = transactions;

  const sort = searchParams.get('sort') ?? 'date';
  const order = searchParams.get('order') ?? 'desc';
  const hasFilters = FILTER_KEYS.some((key) => searchParams.get(key));

  function updateParams(changes, { resetPage = true } = {}) {
    const next = new URLSearchParams(searchParams);

    for (const [key, value] of Object.entries(changes)) {
      if (value === null || value === '') {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }

    // Filtrar estando na página 7 deixaria a tela vazia sem explicação nenhuma.
    // `delete` em vez de `set('page', '1')` porque 1 já é o padrão do backend —
    // a URL fica limpa.
    if (resetPage) next.delete('page');

    setSearchParams(next);
  }

  function handleSort(column) {
    // Clicar de novo na coluna já ativa inverte; trocar de coluna começa em desc.
    const nextOrder = sort === column && order === 'desc' ? 'asc' : 'desc';
    updateParams({ sort: column, order: nextOrder });
  }

  // Excluir o último item de uma página deixaria "Página 5 de 4" na tela.
  useEffect(() => {
    if (meta && meta.totalPages > 0 && meta.page > meta.totalPages) {
      updateParams({ page: String(meta.totalPages) }, { resetPage: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta]);

  // Invalidação manual e explícita — consequência aceita de não usar TanStack
  // Query (decisão da Sprint 09). As contas entram porque o saldo de cada uma
  // muda com a movimentação criada, editada ou excluída.
  function handleSaved() {
    refetch();
    accounts.refetch();
  }

  function openCreate() {
    setEditing(null);
    setModalOpen(true);
  }

  function openEdit(transaction) {
    setEditing(transaction);
    setModalOpen(true);
  }

  function openDelete(transaction) {
    setDeleteError(null);
    setDeleting(transaction);
  }

  async function confirmDelete() {
    setDeleteSubmitting(true);
    setDeleteError(null);

    try {
      // RN08/RN10: uma perna de transferência nunca é excluída sozinha — o
      // recurso /transfers apaga as duas dentro de uma transação de banco.
      const path = deleting.transferId
        ? `/transfers/${deleting.transferId}`
        : `/transactions/${deleting.id}`;

      await request(path, { method: 'DELETE' });
      toast.success(deleting.transferId ? 'Transferência excluída.' : 'Movimentação excluída.');
      setDeleting(null);
      handleSaved();
    } catch (requestError) {
      setDeleteError(requestError);
    } finally {
      setDeleteSubmitting(false);
    }
  }

  const newTransactionButton = (
    <Button type="button" onClick={openCreate}>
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

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <FilterSelect
          label="Tipo"
          allLabel="Todos os tipos"
          value={searchParams.get('type') ?? ''}
          onChange={(value) => updateParams({ type: value })}
          options={TYPE_OPTIONS}
        />
        <FilterSelect
          label="Conta"
          allLabel="Todas as contas"
          value={searchParams.get('accountId') ?? ''}
          onChange={(value) => updateParams({ accountId: value })}
          options={(accounts.data ?? []).map((account) => ({
            value: account.id,
            label: account.bankName,
          }))}
        />
        <FilterSelect
          label="Categoria"
          allLabel="Todas as categorias"
          value={searchParams.get('categoryId') ?? ''}
          onChange={(value) => updateParams({ categoryId: value })}
          options={(categories.data ?? []).map((category) => ({
            value: category.id,
            label: category.name,
          }))}
        />
        <DateFilter
          label="De"
          value={searchParams.get('from') ?? ''}
          onChange={(value) => updateParams({ from: value })}
        />
        <DateFilter
          label="Até"
          value={searchParams.get('to') ?? ''}
          onChange={(value) => updateParams({ to: value })}
        />
      </div>

      {hasFilters && (
        <div className="mb-6">
          <Button type="button" variant="outline" size="sm" onClick={() => setSearchParams({})}>
            Limpar filtros
          </Button>
        </div>
      )}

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

      {/* Vazio por filtro e vazio de verdade pedem saídas diferentes: uma é
          "afrouxe a busca", a outra é "registre a primeira movimentação". */}
      {data && data.length === 0 && hasFilters && (
        <EmptyState
          icon={SearchX}
          title="Nenhuma movimentação encontrada"
          description="Nenhum resultado para os filtros aplicados. Tente ampliar o período ou limpar os filtros."
          action={
            <Button type="button" variant="outline" onClick={() => setSearchParams({})}>
              Limpar filtros
            </Button>
          }
        />
      )}

      {data && data.length === 0 && !hasFilters && (
        <EmptyState
          icon={Receipt}
          title="Nenhuma movimentação registrada"
          description="Registre uma receita, despesa ou transferência para vê-la aqui."
          action={newTransactionButton}
        />
      )}

      {data && data.length > 0 && (
        <>
          <TransactionsTable
            transactions={data}
            sort={sort}
            order={order}
            onSort={handleSort}
            onEdit={openEdit}
            onDelete={openDelete}
          />
          <TransactionCards transactions={data} onEdit={openEdit} onDelete={openDelete} />
          <Pagination
            meta={meta}
            onGoToPage={(page) => updateParams({ page: String(page) }, { resetPage: false })}
          />
        </>
      )}

      <TransactionModal
        open={modalOpen}
        onOpenChange={setModalOpen}
        accounts={accounts.data ?? []}
        categories={categories.data ?? []}
        transaction={editing}
        onSaved={handleSaved}
      />

      <DeleteDialog
        transaction={deleting}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
        submitting={deleteSubmitting}
        error={deleteError}
      />
    </>
  );
}

export default Transactions;
