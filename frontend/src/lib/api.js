const BASE_URL = import.meta.env.VITE_API_URL;

// O access token vive só em memória (nunca em localStorage/sessionStorage, que são
// legíveis por qualquer script da página). Fica aqui, e não no state do React, de
// propósito: ele é trocado a cada renovação e nada na tela depende do seu valor —
// quem é state do React é o `user`, no AuthContext.
let accessToken = null;

// Callback registrado pelo AuthContext para quando a sessão acaba de verdade
// (o refresh falhou). api.js não conhece React nem o router; só avisa.
let onSessionExpired = null;

function setAccessToken(token) {
  accessToken = token;
}

function setOnSessionExpired(callback) {
  onSessionExpired = callback;
}

// Erro que carrega o que o backend mandou em `{ success: false, error }`
// (ver backend/src/utils/response.js). `details` é o array de issues do Zod,
// usado pelos formulários para marcar o erro no campo certo.
class ApiError extends Error {
  constructor(status, message, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

// Devolve `{ data, meta }`, não só `data`.
//
// `meta` é o campo irmão que o backend usa para paginação
// (backend/src/utils/response.js). Enquanto esta função retornava `body.data`
// direto, qualquer campo ao lado de `data` era descartado em silêncio — a
// paginação chegaria na resposta HTTP e sumiria antes de virar tela. `meta` é
// `null` em toda resposta que não pagina, que é a maioria.
async function parseResponse(response) {
  // 204 e afins não têm corpo; o backend também pode devolver `data: null`.
  const text = await response.text();
  const body = text ? JSON.parse(text) : null;

  if (!response.ok || body?.success === false) {
    throw new ApiError(
      response.status,
      body?.error?.message ?? 'Não foi possível concluir a operação',
      body?.error?.details ?? null,
    );
  }

  return { data: body?.data ?? null, meta: body?.meta ?? null };
}

function buildRequest(path, options) {
  const headers = new Headers(options.headers);

  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  // Lido no momento do envio, nunca capturado antes: a repetição pós-refresh
  // precisa enxergar o token NOVO.
  if (accessToken) {
    headers.set('Authorization', `Bearer ${accessToken}`);
  }

  return fetch(`${BASE_URL}${path}`, {
    ...options,
    headers,
    // O cookie de refresh é httpOnly e restrito a path=/auth, então na prática só
    // acompanha as chamadas /auth/*. Precisa estar aqui em todas mesmo assim,
    // porque é o que autoriza o navegador a enviá-lo entre origens diferentes
    // (5173 -> 3000).
    credentials: 'include',
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

// --- Renovação com single-flight -------------------------------------------
//
// O backend faz rotação single-use do refresh token: `refresh()` revoga o token
// atual ANTES de emitir o novo (backend/src/services/auth.service.js). Ou seja,
// um mesmo refresh token só pode ser trocado uma vez — a segunda tentativa com
// ele recebe 401 e derruba a sessão.
//
// Se três requisições expirarem juntas e cada uma chamar /auth/refresh por conta
// própria, todas mandam o mesmo cookie: a primeira troca, as outras duas levam
// 401. Guardando a Promise do refresh em voo, o segundo e o terceiro interessados
// esperam o MESMO resultado em vez de disparar uma chamada nova — uma Promise já
// é, por construção, "um cálculo, vários interessados".
//
// Isso também cobre o <StrictMode>, que em desenvolvimento roda os efeitos duas
// vezes e faria o bootstrap do AuthContext chamar /auth/refresh duas vezes.
let refreshPromise = null;

async function doRefresh() {
  const response = await buildRequest('/auth/refresh', { method: 'POST' });
  const { data } = await parseResponse(response);
  setAccessToken(data.accessToken);
  return data.accessToken;
}

function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = doRefresh().finally(() => {
      // Sem isso a variável ficaria presa na Promise antiga e a expiração
      // seguinte reusaria um resultado velho — a sessão nunca mais renovaria.
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

/**
 * @param {string} path              caminho a partir da base, ex: '/accounts'
 * @param {object} [options]
 * @param {string} [options.method]
 * @param {unknown} [options.body]   serializado como JSON
 * @param {boolean} [options.skipAuthRefresh]  não tentar renovar no 401
 * @returns {Promise<{ data: unknown, meta: object|null }>}
 */
async function request(path, options = {}) {
  const { skipAuthRefresh = false, ...fetchOptions } = options;

  const response = await buildRequest(path, fetchOptions);

  // Só o 401 entra no caminho de renovação, e só uma vez: se a requisição
  // repetida também voltar 401, não é token expirado — é 401 legítimo. Sem essa
  // trava, laço infinito.
  if (response.status !== 401 || skipAuthRefresh) {
    return parseResponse(response);
  }

  try {
    await refreshSession();
  } catch (error) {
    setAccessToken(null);
    onSessionExpired?.();
    throw error;
  }

  const retried = await buildRequest(path, fetchOptions);
  return parseResponse(retried);
}

export { request, refreshSession, setAccessToken, setOnSessionExpired, ApiError };
