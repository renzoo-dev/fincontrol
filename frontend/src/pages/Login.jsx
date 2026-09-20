import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation, useNavigate } from 'react-router';
import { z } from 'zod';
import { useAuth } from '@/auth/AuthContext';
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

// Espelha backend/src/schemas/auth.schema.js. A validação do cliente serve para
// dar resposta imediata; a que vale continua sendo a do backend (docs/06-seguranca.md).
const loginSchema = z.object({
  email: z.email('E-mail inválido'),
  password: z.string().min(1, 'Senha é obrigatória'),
});

const FIELDS = ['email', 'password'];

function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } });

  async function onSubmit(values) {
    try {
      await login(values);
      // Volta para onde a pessoa tentou ir antes de ser mandada ao login.
      navigate(location.state?.from?.pathname ?? '/', { replace: true });
    } catch (error) {
      applyApiErrorToForm(error, setError, FIELDS);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">Entrar</CardTitle>
          <CardDescription>Acesse seu controle financeiro.</CardDescription>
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

              <Field data-invalid={Boolean(errors.password) || undefined}>
                <FieldLabel htmlFor="password">Senha</FieldLabel>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  aria-invalid={Boolean(errors.password)}
                  {...register('password')}
                />
                {errors.password && <FieldError errors={[errors.password]} />}
              </Field>

              {/* Erro que não pertence a um campo (credenciais inválidas, rede fora).
                  role="alert" faz o leitor de tela anunciar assim que ele aparece. */}
              {errors.root && (
                <p role="alert" className="text-sm text-destructive">
                  {errors.root.message}
                </p>
              )}

              <Button type="submit" disabled={isSubmitting}>
                {isSubmitting ? 'Entrando…' : 'Entrar'}
              </Button>
            </FieldGroup>
          </form>
        </CardContent>

        <CardFooter className="flex-col items-start gap-2">
          <p className="text-sm text-muted-foreground">
            Ainda não tem conta?{' '}
            <Link to="/cadastro" className="underline underline-offset-4 hover:text-foreground">
              Criar conta
            </Link>
          </p>
          <p className="text-sm text-muted-foreground">
            <Link
              to="/esqueci-senha"
              className="underline underline-offset-4 hover:text-foreground"
            >
              Esqueci minha senha
            </Link>
          </p>
        </CardFooter>
      </Card>
    </main>
  );
}

export default Login;
