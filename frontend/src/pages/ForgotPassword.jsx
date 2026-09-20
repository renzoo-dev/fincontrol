import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router';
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
import { forgotPasswordSchema } from '@/lib/authSchemas';

const FIELDS = ['email'];

function ForgotPassword() {
  const [enviado, setEnviado] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(forgotPasswordSchema), defaultValues: { email: '' } });

  async function onSubmit(values) {
    try {
      await request('/auth/forgot-password', {
        method: 'POST',
        body: values,
        skipAuthRefresh: true,
      });
      setEnviado(true);
    } catch (error) {
      applyApiErrorToForm(error, setError, FIELDS);
    }
  }

  // A confirmação é deliberadamente vaga e IGUAL para e-mail cadastrado ou não.
  // O backend responde o mesmo nos dois casos, de propósito, para não revelar
  // quem tem conta (backend/src/services/auth.service.js#forgotPassword); uma
  // mensagem do tipo "enviamos para seu e-mail" versus "e-mail não encontrado"
  // desfaria isso na camada de apresentação.
  if (enviado) {
    return (
      <main className="flex min-h-dvh items-center justify-center px-4 py-10">
        <Card className="w-full max-w-sm">
          <CardHeader>
            <CardTitle className="text-xl">Verifique seu e-mail</CardTitle>
            <CardDescription>
              Se existir uma conta com esse endereço, enviamos um link para redefinir a senha. O
              link expira em 1 hora.
            </CardDescription>
          </CardHeader>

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

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">Esqueci minha senha</CardTitle>
          <CardDescription>
            Informe o e-mail da sua conta e enviaremos um link para criar uma nova senha.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <FieldGroup>
              <Field data-invalid={Boolean(errors.email) || undefined}>
                <FieldLabel htmlFor="email">E-mail</FieldLabel>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  aria-invalid={Boolean(errors.email)}
                  {...register('email')}
                />
                {errors.email && <FieldError errors={[errors.email]} />}
              </Field>

              {errors.root && (
                <p role="alert" className="text-sm text-destructive">
                  {errors.root.message}
                </p>
              )}

              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Enviando…' : 'Enviar link'}
              </Button>
            </FieldGroup>
          </form>
        </CardContent>

        <CardFooter>
          <p className="text-sm text-muted-foreground">
            Lembrou a senha?{' '}
            <Link to="/login" className="underline underline-offset-4 hover:text-foreground">
              Entrar
            </Link>
          </p>
        </CardFooter>
      </Card>
    </main>
  );
}

export default ForgotPassword;
