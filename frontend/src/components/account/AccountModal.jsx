import { useId } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { toast } from 'sonner';
import BankIcon from '@/components/BankIcon';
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
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import useApiQuery from '@/hooks/useApiQuery';
import { request } from '@/lib/api';
import { createAccountSchema } from '@/lib/accountSchemas';
import { applyApiErrorToForm } from '@/lib/formErrors';

// Só criação. Editar e inativar conta pela interface ficaram registrados como
// V1.1 em docs/07-plano-de-sprints.md — não estão nos Objetivos do MVP nem no
// roteiro de revisão final da Sprint 18.

const FIELDS = ['bankName', 'initialBalance'];

function AccountForm({ banks, onSuccess, onCancel }) {
  const bankId = useId();
  const balanceId = useId();

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(createAccountSchema),
    defaultValues: { bankName: '', initialBalance: '' },
  });

  async function onSubmit(values) {
    try {
      await request('/accounts', { method: 'POST', body: values });
      toast.success('Conta criada.');
      onSuccess();
    } catch (error) {
      applyApiErrorToForm(error, setError, FIELDS);
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FieldGroup>
        <Field data-invalid={Boolean(errors.bankName) || undefined}>
          <FieldLabel htmlFor={bankId}>Banco</FieldLabel>
          <Controller
            control={control}
            name="bankName"
            render={({ field }) => (
              // O Select do Radix não é um <input>: não aceita `ref` nem emite
              // evento nativo, então `register()` não funciona nele — o
              // Controller é a ponte com o estado do formulário.
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger
                  id={bankId}
                  aria-invalid={Boolean(errors.bankName)}
                  className="w-full"
                >
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {banks.map((bank) => (
                    <SelectItem key={bank.name} value={bank.name}>
                      {/* Um invólucro explícito em vez de deixar ícone e texto
                          soltos: o conteúdo do item é reaproveitado pelo Radix
                          dentro do gatilho, e um layout determinado aqui vale
                          para os dois lugares.

                          O ícone não é enfeite — confirma qual marca foi
                          escolhida antes de a conta existir. */}
                      <span className="flex items-center gap-2">
                        <BankIcon slug={bank.img} className="size-5" />
                        {bank.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
          {errors.bankName && <FieldError errors={[errors.bankName]} />}
        </Field>

        <Field data-invalid={Boolean(errors.initialBalance) || undefined}>
          <FieldLabel htmlFor={balanceId}>Saldo inicial</FieldLabel>
          {/* Controller pelo mesmo motivo do campo de valor do TransactionModal:
              o texto exibido ("R$ 0,00") não é o valor do formulário ("0.00"). */}
          <Controller
            control={control}
            name="initialBalance"
            render={({ field }) => (
              <MoneyInput id={balanceId} aria-invalid={Boolean(errors.initialBalance)} {...field} />
            )}
          />
          {/* RN01/RN02: o saldo inicial é o ponto de partida e não volta a ser
              editável; o saldo atual passa a ser sempre calculado a partir das
              movimentações. Dizer isso agora evita a pergunta depois. */}
          <FieldDescription>
            Quanto essa conta tem hoje. Depois, o saldo passa a ser calculado pelas movimentações e
            não é mais editado à mão.
          </FieldDescription>
          {errors.initialBalance && <FieldError errors={[errors.initialBalance]} />}
        </Field>

        {/* Erro que não pertence a um campo (rede fora, 500). role="alert" faz o
            leitor de tela anunciar assim que a mensagem aparece. */}
        {errors.root && (
          <p role="alert" className="text-sm text-destructive">
            {errors.root.message}
          </p>
        )}
      </FieldGroup>

      <DialogFooter className="mt-6">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isSubmitting}>
          Cancelar
        </Button>
        {/* disabled durante o envio: sem isso, dois cliques criam duas contas. */}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Criando…' : 'Criar conta'}
        </Button>
      </DialogFooter>
    </form>
  );
}

/**
 * Carrega a lista de bancos aceitos antes de montar o formulário.
 *
 * A consulta mora aqui dentro, e não na tela de Contas, porque o Dialog do
 * Radix desmonta o conteúdo enquanto está fechado — assim `GET /banks` só sai
 * quando alguém realmente abre o modal, em vez de a cada carregamento da tela.
 */
function BankLoader({ onSuccess, onCancel }) {
  const { data: banks, loading, error, refetch } = useApiQuery('/banks');

  if (loading && !banks) {
    return <LoadingState variant="rows" count={2} label="Carregando bancos" />;
  }

  if (error && !banks) {
    return (
      <ErrorState error={error} title="Não foi possível carregar os bancos" onRetry={refetch} />
    );
  }

  return <AccountForm banks={banks ?? []} onSuccess={onSuccess} onCancel={onCancel} />;
}

/**
 * @param {() => void} onSaved  chamado após a criação, para a tela recarregar a
 *                              lista. A invalidação é manual por decisão da
 *                              Sprint 09 (sem TanStack Query).
 */
function AccountModal({ open, onOpenChange, onSaved }) {
  function handleSuccess() {
    onOpenChange(false);
    onSaved?.();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nova conta</DialogTitle>
          <DialogDescription>
            Cadastre uma conta para registrar movimentações nela. O ícone do banco é definido
            automaticamente.
          </DialogDescription>
        </DialogHeader>

        <BankLoader onSuccess={handleSuccess} onCancel={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

export default AccountModal;
