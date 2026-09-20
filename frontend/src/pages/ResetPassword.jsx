import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useSearchParams } from 'react-router';
import { request } from '@/lib/api';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { applyApiErrorToForm } from '@/lib/formErrors';
import { resetPasswordSchema } from '@/lib/authSchemas';

// `confirmPassword` só existe no cliente; o backend recebe apenas token e password.
const FIELDS = ['password'];

function ResetPassword() {
  const [searchParams] = useSearchParams();
  const [concluido, setConcluido] = useState(false);

  // Lido uma vez e guardado: o efeito abaixo limpa a query string logo em
  // seguida, e o formulário ainda precisa do valor na hora do submit.
  const tokenRef = useRef(searchParams.get('token'));
  const [temToken] = useState(Boolean(tokenRef.current));

  useEffect(() => {
    if (!tokenRef.current) return;

    // Mesmo motivo de VerifyEmail.jsx: o token de recuperação continua válido
    // até ser usado, e uma URL com token fica no histórico do navegador.
    window.history.replaceState(null, '', window.location.pathname);
  }, []);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  async function onSubmit(values) {
    try {
      await request('/auth/reset-password', {
        method: 'POST',
        body: { token: tokenRef.current, password: values.password },
        skipAuthRefresh: true,
      });

      setConcluido(true);
    } catch (error) {
      applyApiErrorToForm(error, setError, FIELDS);
    }
  }

  // Confirmação na própria tela, e não um toast: o <Toaster> do sonner é
  // montado dentro do AppShell (components/layout/AppShell.jsx), que só envolve
  // as rotas autenticadas. Esta é pública — um toast disparado daqui não teria
  // onde aparecer.
  //
  // O backend revoga TODOS os refresh tokens do usuário ao redefinir a senha
  // (auth.service.js#resetPassword), então não há sessão para aproveitar: o
  // caminho é entrar de novo com a senha nova.
  if (concluido) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-4 py-10">
        <Card className="w-full max-w-sm">
          <CardHeader>
            <CardTitle className="text-xl">Senha redefinida</CardTitle>
            <CardDescription>
              Sua senha foi alterada e as sessões abertas em outros dispositivos foram encerradas.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <Button asChild className="w-full">
              <Link to="/login">Entrar</Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  if (!temToken) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-4 py-10">
        <Card className="w-full max-w-sm">
          <CardHeader>
            <CardTitle className="text-xl">Link incompleto</CardTitle>
            <CardDescription>
              Este endereço não traz o código de recuperação. Abra o link direto do e-mail que você
              recebeu, ou peça um novo.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <Button asChild className="w-full">
              <Link to="/esqueci-senha">Pedir novo link</Link>
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">Nova senha</CardTitle>
          <CardDescription>Escolha uma senha de no mínimo 8 caracteres.</CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <FieldGroup>
              <Field data-invalid={Boolean(errors.password) || undefined}>
                <FieldLabel htmlFor="password">Nova senha</FieldLabel>
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  aria-invalid={Boolean(errors.password)}
                  {...register('password')}
                />
                {errors.password && <FieldError errors={[errors.password]} />}
              </Field>

              <Field data-invalid={Boolean(errors.confirmPassword) || undefined}>
                <FieldLabel htmlFor="confirmPassword">Confirmar nova senha</FieldLabel>
                <Input
                  id="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  aria-invalid={Boolean(errors.confirmPassword)}
                  {...register('confirmPassword')}
                />
                {errors.confirmPassword && <FieldError errors={[errors.confirmPassword]} />}
              </Field>

              {errors.root && (
                <p role="alert" className="text-sm text-destructive">
                  {errors.root.message}
                </p>
              )}

              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Salvando…' : 'Salvar nova senha'}
              </Button>
            </FieldGroup>
          </form>
        </CardContent>

        <CardFooter>
          <p className="text-sm text-muted-foreground">
            <Link to="/login" className="underline underline-offset-4 hover:text-foreground">
              Voltar para o login
            </Link>
          </p>
        </CardFooter>
      </Card>
    </main>
  );
}

export default ResetPassword;
