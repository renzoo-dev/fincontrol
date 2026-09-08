import { useCallback, useEffect, useState } from 'react';
import { request } from '@/lib/api';

/**
 * Busca um recurso da API e devolve o estado da requisição.
 *
 * A Sprint 09 decidiu `fetch` + hooks próprios, sem TanStack Query, para o
 * caminho requisição→estado→tela ficar visível por inteiro. A consequência
 * aceita é que **não há cache nem invalidação automática**: quem cria ou altera
 * um dado chama `refetch()` explicitamente.
 *
 * Recebe uma **string**, não uma função. Uma função literal seria recriada a
 * cada render e, como dependência do efeito, dispararia uma requisição nova a
 * cada render — laço infinito. Uma string é comparada por valor e só muda
 * quando o caminho realmente muda.
 *
 * `loading` significa "há requisição em voo", inclusive num refetch. Para não
 * substituir a tela inteira por skeleton a cada revalidação, os dados
 * anteriores são mantidos e a tela decide com `loading && !data` quando mostrar
 * o esqueleto.
 *
 * `meta` acompanha `data` e é o que o backend manda ao lado dele quando a
 * resposta é paginada (`{ page, limit, total, totalPages }`). É `null` em toda
 * consulta que não pagina.
 *
 * @param {string} path  caminho a partir da base, ex: '/accounts'
 * @returns {{ data: unknown, meta: object|null, loading: boolean, error: Error|null, refetch: () => void }}
 */
function useApiQuery(path) {
  const [data, setData] = useState(null);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // Contador só para forçar o efeito a rodar de novo com o mesmo `path`.
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    // Sem esta flag, a resposta de uma requisição antiga que chega atrasada
    // sobrescreve o resultado de uma mais nova. É o mesmo cuidado que o
    // bootstrap do AuthContext já toma — e o que evita que o <StrictMode>,
    // que roda o efeito duas vezes em desenvolvimento, apareça como piscada.
    let active = true;

    setLoading(true);

    request(path)
      .then((result) => {
        if (!active) return;
        setData(result.data);
        setMeta(result.meta);
        setError(null);
      })
      .catch((requestError) => {
        if (!active) return;
        setError(requestError);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [path, reloadCount]);

  const refetch = useCallback(() => setReloadCount((count) => count + 1), []);

  return { data, meta, loading, error, refetch };
}

export default useApiQuery;
