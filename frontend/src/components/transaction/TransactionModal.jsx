import { useId, useState } from 'react';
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
import { todayISO } from '@/lib/format';
import { entrySchema, transferSchema } from '@/lib/transactionSchemas';

// =============================================================================
// ESCOPO DA SPRINT 09: este modal VALIDA e MONTA o payload, mas NÃO chama a API.
// O envio (POST /transactions e POST /transfers) é da Sprint 10. Enquanto isso o
// payload montado é exibido no próprio modal, para conferência — é o que torna
// esta etapa verificável. Ao ligar na API, substitua `onBuilt` por uma mutação
// de verdade e remova o bloco de pré-visualização no fim do arquivo.
// =============================================================================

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

/**
 * Receita e despesa. A única diferença entre as duas é o tipo da categoria
 * oferecida — `direction` nunca é escolhido aqui, é derivado no backend a
 * partir de Category.type (RN05/RN07, decisão da Sprint 06).
 */
function EntryForm({ type, accounts, categories, onBuilt, onCancel }) {
  const categoryId = useId();
  const options = categories.filter((category) => category.type === type);

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(entrySchema),
    defaultValues: { accountId: '', categoryId: '', amount: '', date: todayISO(), description: '' },
  });

  function onSubmit(values) {
    onBuilt({ endpoint: 'POST /transactions', body: values });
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
      </FieldGroup>

      <DialogFooter className="mt-6">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit">Salvar</Button>
      </DialogFooter>
    </form>
  );
}

/** Transferência entre contas próprias: sem categoria (RN06), duas contas (RN04). */
function TransferForm({ accounts, onBuilt, onCancel }) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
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

  function onSubmit(values) {
    onBuilt({ endpoint: 'POST /transfers', body: values });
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
      </FieldGroup>

      <DialogFooter className="mt-6">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit">Transferir</Button>
      </DialogFooter>
    </form>
  );
}

const TABS = [
  { value: 'income', label: 'Receita' },
  { value: 'expense', label: 'Despesa' },
  { value: 'transfer', label: 'Transferência' },
];

function TransactionModal({ open, onOpenChange, accounts = [], categories = [] }) {
  const [built, setBuilt] = useState(null);

  function handleOpenChange(next) {
    if (!next) setBuilt(null);
    onOpenChange(next);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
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
              onBuilt={setBuilt}
              onCancel={() => handleOpenChange(false)}
            />
          </TabsContent>

          <TabsContent value="expense" className="mt-4">
            <EntryForm
              type="EXPENSE"
              accounts={accounts}
              categories={categories}
              onBuilt={setBuilt}
              onCancel={() => handleOpenChange(false)}
            />
          </TabsContent>

          <TabsContent value="transfer" className="mt-4">
            <TransferForm
              accounts={accounts}
              onBuilt={setBuilt}
              onCancel={() => handleOpenChange(false)}
            />
          </TabsContent>
        </Tabs>

        {/* PRÉ-VISUALIZAÇÃO — remover na Sprint 10, junto com o estado `built`.
            Existe só para provar que a validação e a montagem do payload estão
            corretas enquanto nada é enviado. */}
        {built && (
          <div className="rounded-md border border-dashed p-3">
            <p className="text-xs text-muted-foreground">
              Payload montado (não enviado — envio é da Sprint 10):{' '}
              <span className="font-mono">{built.endpoint}</span>
            </p>
            <pre className="mt-2 overflow-x-auto text-xs">
              {JSON.stringify(built.body, null, 2)}
            </pre>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default TransactionModal;
