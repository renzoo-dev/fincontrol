import { useId } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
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
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { request } from '@/lib/api';
import { todayISO } from '@/lib/format';
import { applyApiErrorToForm } from '@/lib/formErrors';
import { entrySchema, transferSchema } from '@/lib/transactionSchemas';

// As contas e categorias vêm por prop e precisam ser as REAIS (GET /accounts,
// GET /categories): o payload leva `accountId`/`categoryId` direto para a API,
// então um id inventado vira 404/400 na cara de quem só preencheu um formulário.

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

// useId em vez de id fixo: os três formulários usam estes mesmos campos, e um id
// repetido no documento quebra a associação <label for> — o clique no rótulo
// focaria o campo errado. Hoje o Radix desmonta a aba inativa e o problema não
// aparece, mas depender disso é frágil.
function AmountAndDateFields({ register, errors }) {
  const amountId = useId();
  const dateId = useId();

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field data-invalid={Boolean(errors.amount) || undefined}>
        <FieldLabel htmlFor={amountId}>Valor</FieldLabel>
        <Input
          id={amountId}
          inputMode="decimal"
          placeholder="0,00"
          aria-invalid={Boolean(errors.amount)}
          {...register('amount')}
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

const ENTRY_FIELDS = ['accountId', 'categoryId', 'amount', 'date', 'description'];
const TRANSFER_FIELDS = ['fromAccountId', 'toAccountId', 'amount', 'date', 'description'];

/**
 * Receita e despesa. A única diferença entre as duas é o tipo da categoria
 * oferecida — `direction` nunca é escolhido aqui, é derivado no backend a
 * partir de Category.type (RN05/RN07, decisão da Sprint 06).
 */
function EntryForm({ type, accounts, categories, onSuccess, onCancel }) {
  const categoryId = useId();
  const options = categories.filter((category) => category.type === type);

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(entrySchema),
    defaultValues: { accountId: '', categoryId: '', amount: '', date: todayISO(), description: '' },
  });

  async function onSubmit(values) {
    try {
      await request('/transactions', { method: 'POST', body: values });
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

        <Field data-invalid={Boolean(errors.categoryId) || undefined}>
          <FieldLabel htmlFor={categoryId}>Categoria</FieldLabel>
          <Controller
            control={control}
            name="categoryId"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger
                  id={categoryId}
                  aria-invalid={Boolean(errors.categoryId)}
                  className="w-full"
                >
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {options.map((category) => (
                    <SelectItem key={category.id} value={category.id}>
                      {category.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {errors.categoryId && <FieldError errors={[errors.categoryId]} />}
        </Field>

        <AmountAndDateFields register={register} errors={errors} />
        <DescriptionField register={register} errors={errors} />
        <FormError error={errors.root} />
      </FieldGroup>

      <DialogFooter className="mt-6">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        {/* disabled durante o envio: sem isso, dois cliques criam duas
            movimentações — e o segundo POST já não teria como ser desfeito. */}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Salvando…' : 'Salvar'}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Transferência entre contas próprias: sem categoria (RN06), duas contas (RN04). */
function TransferForm({ accounts, onSuccess, onCancel }) {
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(transferSchema),
    defaultValues: {
      fromAccountId: '',
      toAccountId: '',
      amount: '',
      date: todayISO(),
      description: '',
    },
  });

  async function onSubmit(values) {
    try {
      await request('/transfers', { method: 'POST', body: values });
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
        <AmountAndDateFields register={register} errors={errors} />
        <DescriptionField register={register} errors={errors} />
        <FormError error={errors.root} />
      </FieldGroup>

      <DialogFooter className="mt-6">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Transferindo…' : 'Transferir'}
        </Button>
      </DialogFooter>
    </form>
  );
}

const TABS = [
  { value: 'income', label: 'Receita' },
  { value: 'expense', label: 'Despesa' },
  { value: 'transfer', label: 'Transferência' },
];

/**
 * @param {Array} accounts             de GET /accounts — ids reais, nunca de exemplo
 * @param {Array} categories           de GET /categories
 * @param {() => void} onCreated       chamado após um POST bem-sucedido, para a
 *                                     tela revalidar o que mudou. A invalidação é
 *                                     manual por decisão da Sprint 09 (sem TanStack
 *                                     Query): quem exibe o dado é quem o recarrega.
 */
function TransactionModal({ open, onOpenChange, accounts = [], categories = [], onCreated }) {
  function handleSuccess() {
    onOpenChange(false);
    onCreated?.();
  }

  return (
    // O Dialog do Radix desmonta o conteúdo ao fechar, então os três formulários
    // voltam nos valores padrão na próxima abertura — não é preciso reset().
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Nova movimentação</DialogTitle>
          <DialogDescription>
            Receita e despesa entram numa conta. Transferência move dinheiro entre duas contas suas
            e não conta como receita nem despesa.
          </DialogDescription>
        </DialogHeader>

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
              categories={categories}
              onSuccess={handleSuccess}
              onCancel={() => onOpenChange(false)}
            />
          </TabsContent>

          <TabsContent value="expense" className="mt-4">
            <EntryForm
              type="EXPENSE"
              accounts={accounts}
              categories={categories}
              onSuccess={handleSuccess}
              onCancel={() => onOpenChange(false)}
            />
          </TabsContent>

          <TabsContent value="transfer" className="mt-4">
            <TransferForm
              accounts={accounts}
              onSuccess={handleSuccess}
              onCancel={() => onOpenChange(false)}
            />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}

export default TransactionModal;
