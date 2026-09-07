import { TriangleAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/lib/api';

// Falha de rede não tem mensagem útil para quem está usando o app ("Failed to fetch"),
// então só mensagens que vieram do backend são exibidas; o resto vira um texto que
// diz o que aconteceu e o que fazer.
const FALLBACK = 'Não foi possível carregar os dados. Verifique sua conexão e tente de novo.';

function messageFor(error) {
  if (error instanceof ApiError && error.message) return error.message;
  return FALLBACK;
}

/**
 * Falha ao carregar ou salvar.
 *
 * Erro explica o que aconteceu e oferece a saída; não pede desculpas nem culpa
 * quem está usando.
 *
 * @param {Error} error         erro capturado (ApiError tem a mensagem do backend)
 * @param {string} title        o que falhou, em termos da tela
 * @param {() => void} onRetry  quando ausente, o botão não aparece
 */
function ErrorState({ error, title = 'Não foi possível carregar', onRetry, className }) {
  return (
    <Alert variant="destructive" className={className}>
      <TriangleAlert aria-hidden="true" />
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>
        <p>{messageFor(error)}</p>
        {onRetry && (
          <Button type="button" variant="outline" size="sm" onClick={onRetry}>
            Tentar de novo
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}

export default ErrorState;
