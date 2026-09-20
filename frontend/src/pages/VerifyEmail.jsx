import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { request, ApiError } from '@/lib/api';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

// Destino do link enviado por e-mail no cadastro (backend/src/services/auth.service.js).
// Não é formulário: o token vem na query string e a confirmação dispara sozinha.

function VerifyEmail() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [status, setStatus] = useState(token ? 'loading' : 'missing');
  const [message, setMessage] = useState('');

  // O <StrictMode> roda os efeitos duas vezes em desenvolvimento. Sem esta
  // trava, a segunda execução manda o MESMO token de novo — e como o backend
  // consome o token na primeira, a segunda responde "token inválido ou
  // expirado" e a tela mostra erro num fluxo que na verdade deu certo.
  const jaEnviado = useRef(false);

  useEffect(() => {
    if (!token || jaEnviado.current) return;

    jaEnviado.current = true;

    // Tira o token da barra de endereço assim que ele é lido. Ele continua
    // valendo até ser consumido, e uma URL com token sobrevive no histórico do
    // navegador e em quem olhar a tela por cima do ombro. `replace` não recarrega
    // a página nem acrescenta entrada no histórico.
    window.history.replaceState(null, '', window.location.pathname);

    request('/auth/verify-email', {
      method: 'POST',
      body: { token },
      // Um 401/400 aqui é "token inválido", nunca sessão expirada — não há
      // sessão nenhuma nesta tela.
      skipAuthRefresh: true,
    })
      .then(() => setStatus('success'))
      .catch((error) => {
        setStatus('error');
        setMessage(
          error instanceof ApiError
            ? error.message
            : 'Não foi possível conectar ao servidor. Tente novamente.',
        );
      });
  }, [token]);

  const conteudo = {
    loading: {
      title: 'Confirmando seu e-mail…',
      description: 'Só um instante.',
    },
    success: {
      title: 'E-mail confirmado',
      description: 'Sua conta está ativa. Agora é só entrar.',
    },
    error: {
      title: 'Não foi possível confirmar',
      description: message,
    },
    missing: {
      title: 'Link incompleto',
      description:
        'Este endereço não traz o código de confirmação. Abra o link direto do e-mail que você recebeu.',
    },
  }[status];

  return (
    <main className="flex min-h-dvh items-center justify-center px-4 py-10">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">{conteudo.title}</CardTitle>
          <CardDescription>{conteudo.description}</CardDescription>
        </CardHeader>

        {/* role="status" faz o leitor de tela anunciar a mudança quando a
            confirmação termina, já que nada recebe foco aqui. */}
        <CardContent>
          <p role="status" className="sr-only">
            {conteudo.title}
          </p>

          {status === 'success' && (
            <Button asChild className="w-full">
              <Link to="/login">Entrar</Link>
            </Button>
          )}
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

export default VerifyEmail;
