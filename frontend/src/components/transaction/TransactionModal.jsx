import { useId } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import MoneyInput from '@/components/MoneyInput';
import ErrorState from '@/components/state/ErrorState';
import LoadingState from '@/components/state/LoadingState';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import useApiQuery from '@/hooks/useApiQuery';
import { request } from '@/lib/api';
import { todayISO } from '@/lib/format';
import { applyApiErrorToForm } from '@/lib/formErrors';
import { entrySchema, transferSchema } from '@/lib/transactionSchemas';

// As contas e categorias vêm por prop e precisam ser as REAIS (GET /accounts,
// GET /categories): o payload leva `accountId`/`categoryId` direto para a API,
// então um id inventado vira 404/400 na cara de quem só preencheu um formulário.
//
// O mesmo modal cria e edita. Sem `transaction`, é criação (três abas). Com
// `transaction`, é edição da linha do histórico — e aí o destino do PATCH
// depende do tipo da linha: uma perna de transferência NUNCA pode ir para
// /transactions/:id, senão a outra perna fica inconsistente (RN08/RN10).

/** Erro que não pertence a um campo (rede fora, 500, regra que o cliente não checa). */
function FormError({ error }) {
  if (!error) return null;

  // role="alert" faz o leitor de tela anunciar assim que a mensagem aparece.
  return (
    <p role="alert" className="text-sm text-destructive">
      {error.message}
    </p>
  );
}

// Uma descrição esvaziada precisa ir como `null`, não `undefined`: o Prisma
// ignora `undefined` num update, e a descrição antiga continuaria salva — o
// campo pareceria limpo na tela e voltaria no próximo carregamento.
function toPatchBody(values) {
  return { ...values, description: values.description ?? null };
}

/** Campo de seleção de conta, com o mesmo tratamento de erro dos demais. */
function AccountSelect({ control, name, label, accounts, error }) {
  const id = useId();

  return (
    <Field data-invalid={Boolean(error) || undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Controller
        control={control}
        name={name}
        render={({ field }) => (
          // O Select do Radix não é um <input>, então não funciona com register():
          // o Controller é a ponte entre o estado do react-hook-form e um
          // componente controlado que expõe value/onValueChange.
          <Select value={field.value} onValueChange={field.onChange}>
            <SelectTrigger id={id} aria-invalid={Boolean(error)} className="w-full">
              <SelectValue placeholder="Selecione" />
            </SelectTrigger>
            <SelectContent>
              {accounts.map((account) => (
                <SelectItem key={account.id} value={account.id}>
                  {account.bankName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
      {error && <FieldError errors={[error]} />}
    </Field>
  );
}

const CATEGORY_GROUPS = [
  { type: 'INCOME', label: 'Receitas' },
  { type: 'EXPENSE', label: 'Despesas' },
];

/**
 * Seleção de categoria.
 *
 * Na criação, `type` vem da aba escolhida e a lista é filtrada — a aba já disse
 * se é receita ou despesa.
 *
 * Na edição, `type` é `undefined` e as duas listas aparecem agrupadas, de
 * propósito: trocar uma despesa para uma categoria de receita é uma edição
 * válida e prevista (RN05/RN10), e o backend recalcula `direction` a partir da
 * categoria nova (Sprint 06). Filtrar pelo tipo atual tornaria essa correção
 * impossível pela interface — quem errou o tipo teria que excluir e recriar.
 */
function CategoryField({ control, categories, type, error }) {
  const id = useId();
  const groups = type
    ? [{ type, label: null, options: categories.filter((category) => category.type === type) }]
    : CATEGORY_GROUPS.map((group) => ({
        ...group,
        options: categories.filter((category) => category.type === group.type),
      })).filter((group) => group.options.length > 0);

  return (
    <Field data-invalid={Boolean(error) || undefined}>
      <FieldLabel htmlFor={id}>Categoria</FieldLabel>
      <Controller
        control={control}
        name="categoryId"
        render={({ field }) => (
          <Select value={field.value} onValueChange={field.onChange}>
            <SelectTrigger id={id} aria-invalid={Boolean(error)} className="w-full">
              <SelectValue placeholder="Selecione" />
            </SelectTrigger>
            <SelectContent>
              {groups.map((group) => (
                <SelectGroup key={group.type}>
                  {group.label && <SelectLabel>{group.label}</SelectLabel>}
                  {group.options.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectGroup>
              ))}
            </SelectContent>
          </Select>
        )}
      />
      {error && <FieldError errors={[error]} />}
    </Field>
  );
}

// useId em vez de id fixo: os três formulários usam estes mesmos campos, e um id
// repetido no documento quebra a associação <label for> — o clique no rótulo
// focaria o campo errado. Hoje o Radix desmonta a aba inativa e o problema não
// aparece, mas depender disso é frágil.
function AmountAndDateFields({ register, control, errors }) {
  const amountId = useId();
  const dateId = useId();

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field data-invalid={Boolean(errors.amount) || undefined}>
        <FieldLabel htmlFor={amountId}>Valor</FieldLabel>
        {/* Controller, e não register(): o MoneyInput mostra "R$ 1.234,56" mas o
            formulário guarda "1234.56". register() leria o texto exibido direto
            do DOM; o Controller conversa pelo value/onChange do componente. */}
        <Controller
          control={control}
          name="amount"
          render={({ field }) => (
            <MoneyInput id={amountId} aria-invalid={Boolean(errors.amount)} {...field} />
          )}
        />
        {errors.amount && <FieldError errors={[errors.amount]} />}
      </Field>

      <Field data-invalid={Boolean(errors.date) || undefined}>
        <FieldLabel htmlFor={dateId}>Data</FieldLabel>
        {/* type="date" produz exatamente "YYYY-MM-DD", que é o formato que a
            coluna DATE do backend aceita — sem date picker e sem conversão. */}
        <Input id={dateId} type="date" aria-invalid={Boolean(errors.date)} {...register('date')} />
        {errors.date && <FieldError errors={[errors.date]} />}
      </Field>
    </div>
  );
}

function DescriptionField({ register, errors }) {
  const descriptionId = useId();

  return (
    <Field data-invalid={Boolean(errors.description) || undefined}>
      <FieldLabel htmlFor={descriptionId}>Descrição (opcional)</FieldLabel>
      <Input
        id={descriptionId}
        maxLength={255}
        aria-invalid={Boolean(errors.description)}
        {...register('description')}
      />
      {errors.description && <FieldError errors={[errors.description]} />}
    </Field>
  );
}

/** Botões do rodapé, iguais nos três formulários. */
function FormActions({ onCancel, isSubmitting, submitLabel, submittingLabel }) {
  return (
    <DialogFooter className="mt-6">
      <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
        Cancelar
      </Button>
      {/* disabled durante o envio: sem isso, dois cliques criam duas
          movimentações — e o segundo POST já não teria como ser desfeito. */}
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? submittingLabel : submitLabel}
      </Button>
    </DialogFooter>
  );
}

const ENTRY_FIELDS = ['accountId', 'categoryId', 'amount', 'date', 'description'];
const TRANSFER_FIELDS = ['fromAccountId', 'toAccountId', 'amount', 'date', 'description'];

/**
 * Receita e despesa. Na criação, a única diferença entre as duas é o tipo da
 * categoria oferecida — `direction` nunca é escolhido aqui, é derivado no
 * backend a partir de Category.type (RN05/RN07, decisão da Sprint 06).
 *
 * @param {'INCOME'|'EXPENSE'} [type]  aba escolhida (só na criação)
 * @param {object} [transaction]       linha do histórico sendo editada
 */
function EntryForm({ type, accounts, categories, transaction, onSuccess, onCancel }) {
  const isEditing = Boolean(transaction);

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(entrySchema),
    // `amount` chega da API como "1000" (o Prisma.Decimal corta zeros à direita):
    // o MoneyInput o exibe como R$ 1.000,00 e, se não for tocado, ele segue
    // assim no PATCH — formato que o regex aceita. `date` já vem "YYYY-MM-DD".
    defaultValues: isEditing
      ? {
          accountId: transaction.accountId,
          categoryId: transaction.categoryId,
          amount: transaction.amount,
          date: transaction.date,
          description: transaction.description ?? '',
        }
      : { accountId: '', categoryId: '', amount: '', date: todayISO(), description: '' },
  });

  async function onSubmit(values) {
    try {
      if (isEditing) {
        await request(`/transactions/${transaction.id}`, {
          method: 'PATCH',
          body: toPatchBody(values),
        });
      } else {
        await request('/transactions', { method: 'POST', body: values });
      }

      // O aviso sai daqui, e não do componente que fecha o modal, porque é aqui
      // que se sabe o que de fato aconteceu. Só o sucesso vira toast: erro
      // continua no campo do formulário, onde fica visível até ser resolvido.
      toast.success(isEditing ? 'Movimentação atualizada.' : 'Movimentação criada.');
      onSuccess();
    } catch (error) {
      applyApiErrorToForm(error, setError, ENTRY_FIELDS);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <AccountSelect
          control={control}
          name="accountId"
          label="Conta"
          accounts={accounts}
          error={errors.accountId}
        />

        <CategoryField
          control={control}
          categories={categories}
          type={type}
          error={errors.categoryId}
        />

        <AmountAndDateFields register={register} control={control} errors={errors} />
        <DescriptionField register={register} errors={errors} />
        <FormError error={errors.root} />
      </FieldGroup>

      <FormActions
        onCancel={onCancel}
        isSubmitting={isSubmitting}
        submitLabel="Salvar"
        submittingLabel="Salvando…"
      />
    </form>
  );
}

/**
 * Transferência entre contas próprias: sem categoria (RN06), duas contas (RN04).
 *
 * @param {object} [transfer]  { transferId, fromAccountId, toAccountId, ... } na edição
 */
function TransferForm({ accounts, transfer, onSuccess, onCancel }) {
  const isEditing = Boolean(transfer);

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(transferSchema),
    defaultValues: isEditing
      ? {
          fromAccountId: transfer.fromAccountId,
          toAccountId: transfer.toAccountId,
          amount: transfer.amount,
          date: transfer.date,
          description: transfer.description ?? '',
        }
      : {
          fromAccountId: '',
          toAccountId: '',
          amount: '',
          date: todayISO(),
          description: '',
        },
  });

  async function onSubmit(values) {
    try {
      if (isEditing) {
        // RN08/RN10: o PATCH é no recurso /transfers, nunca numa perna isolada —
        // é o service que reescreve as duas juntas, dentro de uma transação.
        await request(`/transfers/${transfer.transferId}`, {
          method: 'PATCH',
          body: toPatchBody(values),
        });
      } else {
        await request('/transfers', { method: 'POST', body: values });
      }

      toast.success(isEditing ? 'Transferência atualizada.' : 'Transferência criada.');
      onSuccess();
    } catch (error) {
      applyApiErrorToForm(error, setError, TRANSFER_FIELDS);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <AccountSelect
          control={control}
          name="fromAccountId"
          label="De"
          accounts={accounts}
          error={errors.fromAccountId}
        />
        <AccountSelect
          control={control}
          name="toAccountId"
          label="Para"
          accounts={accounts}
          error={errors.toAccountId}
        />
        <AmountAndDateFields register={register} control={control} errors={errors} />
        <DescriptionField register={register} errors={errors} />
        <FormError error={errors.root} />
      </FieldGroup>

      <FormActions
        onCancel={onCancel}
        isSubmitting={isSubmitting}
        submitLabel={isEditing ? 'Salvar' : 'Transferir'}
        submittingLabel={isEditing ? 'Salvando…' : 'Transferindo…'}
      />
    </form>
  );
}

/**
 * Carrega as duas pernas antes de montar o formulário de edição.
 *
 * A linha clicada no histórico conhece só a própria perna: uma perna OUT sabe a
 * conta de origem, mas não a de destino. A perna irmã pode estar em qualquer
 * outra página da listagem, então cruzar na lista já carregada não é confiável —
 * GET /transfers/:transferId devolve as duas de uma vez.
 *
 * O formulário só monta depois dos dados chegarem, porque `defaultValues` do
 * react-hook-form é lido uma única vez, na montagem.
 */
function TransferEditLoader({ transferId, accounts, onSuccess, onCancel }) {
  const { data: legs, loading, error, refetch } = useApiQuery(`/transfers/${transferId}`);

  if (loading && !legs) {
    return <LoadingState variant="rows" count={3} label="Carregando transferência" />;
  }

  if (error && !legs) {
    return (
      <ErrorState
        error={error}
        title="Não foi possível carregar a transferência"
        onRetry={refetch}
      />
    );
  }

  const outLeg = legs?.find((leg) => leg.direction === 'OUT');
  const inLeg = legs?.find((leg) => leg.direction === 'IN');

  if (!outLeg || !inLeg) {
    return <ErrorState title="Transferência incompleta" error={null} />;
  }

  return (
    <TransferForm
      accounts={accounts}
      transfer={{
        transferId,
        fromAccountId: outLeg.accountId,
        toAccountId: inLeg.accountId,
        amount: outLeg.amount,
        date: outLeg.date,
        description: outLeg.description,
      }}
      onSuccess={onSuccess}
      onCancel={onCancel}
    />
  );
}

/**
 * Carrega as categorias quando o chamador não as tem.
 *
 * Mesmo padrão do `BankLoader` do AccountModal: como o Dialog do Radix desmonta
 * o conteúdo enquanto está fechado, `GET /categories` só sai quando alguém
 * realmente abre o modal — não a cada carregamento da tela.
 *
 * Por que aqui é condicional e no `BankLoader` não: nenhuma tela acima do
 * AccountModal já tem a lista de bancos carregada para outro fim, então lá
 * "buscar ao abrir" é sempre a resposta certa. Categorias têm dois donos
 * possíveis — a tela de Movimentações já as exibe no filtro — e buscá-las de
 * novo por dentro do modal seria criar uma duplicação, não remover uma.
 */
function CategoriesLoader({ children }) {
  const { data, loading, error, refetch } = useApiQuery('/categories');

  if (loading && !data) {
    return <LoadingState variant="rows" count={2} label="Carregando categorias" />;
  }

  if (error && !data) {
    return (
      <ErrorState error={error} title="Não foi possível carregar as categorias" onRetry={refetch} />
    );
  }

  return children(data ?? []);
}

const TABS = [
  { value: 'income', label: 'Receita' },
  { value: 'expense', label: 'Despesa' },
  { value: 'transfer', label: 'Transferência' },
];

/**
 * @param {Array} accounts             de GET /accounts — ids reais, nunca de exemplo
 * @param {Array} [categories]         de GET /categories. **Opcional** (Sprint 15):
 *                                     quem já tem a lista carregada para outro fim
 *                                     passa a sua (a tela de Movimentações a usa no
 *                                     filtro); quem não tem — o Dashboard — omite a
 *                                     prop e o modal busca sozinho, só ao abrir.
 *                                     Omitir é diferente de passar `[]`: a lista
 *                                     vazia é uma resposta, a ausência é um pedido.
 * @param {object} [transaction]       quando presente, o modal edita essa linha
 * @param {() => void} onSaved         chamado após POST/PATCH bem-sucedido, para a
 *                                     tela revalidar o que mudou. A invalidação é
 *                                     manual por decisão da Sprint 09 (sem TanStack
 *                                     Query): quem exibe o dado é quem o recarrega.
 */
function TransactionModal({
  open,
  onOpenChange,
  accounts = [],
  categories,
  transaction = null,
  onSaved,
}) {
  const isEditing = Boolean(transaction);
  // RN06: categoria e transferência são mutuamente exclusivas, então `transferId`
  // é o que diz para onde o PATCH vai.
  const isTransfer = isEditing && Boolean(transaction.transferId);

  function handleSuccess() {
    onOpenChange(false);
    onSaved?.();
  }

  function handleCancel() {
    onOpenChange(false);
  }

  // Editar uma transferência não exibe categoria nenhuma (RN06: perna de
  // transferência não tem categoria), então nem o chamador precisa passá-las
  // nem faz sentido buscá-las — seria uma requisição para alimentar um campo
  // que não vai à tela.
  const needsCategories = !isTransfer;

  // A prop ausente é o pedido de busca; `[]` é uma resposta legítima (um
  // sistema sem categorias ativas) e não dispara requisição nenhuma.
  function renderBody(body) {
    if (categories || !needsCategories) {
      return body(categories ?? []);
    }

    return <CategoriesLoader>{body}</CategoriesLoader>;
  }

  return (
    // O Dialog do Radix desmonta o conteúdo ao fechar, então os formulários
    // voltam nos valores padrão na próxima abertura — não é preciso reset().
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEditing ? 'Editar movimentação' : 'Nova movimentação'}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? isTransfer
                ? 'Editar uma transferência altera as duas movimentações ligadas a ela, nas duas contas.'
                : 'Trocar a categoria também troca o tipo da movimentação — o saldo é recalculado.'
              : 'Receita e despesa entram numa conta. Transferência move dinheiro entre duas contas suas e não conta como receita nem despesa.'}
          </DialogDescription>
        </DialogHeader>

        {/* Na edição não há abas: uma receita não vira transferência (mudariam as
            regras do próprio registro — RN06). Trocar entre receita e despesa
            continua possível, pela categoria. */}
        {renderBody((resolvedCategories) =>
          isEditing ? (
            // `key` garante formulário novo ao editar outra linha sem fechar o modal.
            isTransfer ? (
              <TransferEditLoader
                key={transaction.id}
                transferId={transaction.transferId}
                accounts={accounts}
                onSuccess={handleSuccess}
                onCancel={handleCancel}
              />
            ) : (
              <EntryForm
                key={transaction.id}
                accounts={accounts}
                categories={resolvedCategories}
                transaction={transaction}
                onSuccess={handleSuccess}
                onCancel={handleCancel}
              />
            )
          ) : (
            <Tabs defaultValue="income">
              <TabsList className="w-full">
                {TABS.map((tab) => (
                  <TabsTrigger key={tab.value} value={tab.value} className="flex-1">
                    {tab.label}
                  </TabsTrigger>
                ))}
              </TabsList>

              {/* Cada aba tem seu próprio useForm: os schemas são diferentes (receita
                  e despesa exigem categoria, transferência exige duas contas), e
                  formulários separados evitam um schema condicional que teria de
                  adivinhar qual metade validar. */}
              <TabsContent value="income" className="mt-4">
                <EntryForm
                  type="INCOME"
                  accounts={accounts}
                  categories={resolvedCategories}
                  onSuccess={handleSuccess}
                  onCancel={handleCancel}
                />
              </TabsContent>

              <TabsContent value="expense" className="mt-4">
                <EntryForm
                  type="EXPENSE"
                  accounts={accounts}
                  categories={resolvedCategories}
                  onSuccess={handleSuccess}
                  onCancel={handleCancel}
                />
              </TabsContent>

              <TabsContent value="transfer" className="mt-4">
                <TransferForm
                  accounts={accounts}
                  onSuccess={handleSuccess}
                  onCancel={handleCancel}
                />
              </TabsContent>
            </Tabs>
          ),
        )}
      </DialogContent>
    </Dialog>
  );
}

export default TransactionModal;
