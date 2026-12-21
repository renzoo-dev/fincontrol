# 06 — Segurança

## Identificadores

IDs expostos pela API não devem ser sequências previsíveis (1, 2, 3...). Usar identificadores aleatórios/fortes (tipo exato a definir na modelagem física).

**Isso não é uma solução de autorização.** Mesmo com ID imprevisível, o backend sempre valida se o recurso pertence ao usuário autenticado.

## Autorização

Toda operação protegida deve validar, nesta ordem:

1. Quem é o usuário autenticado.
2. Qual recurso está sendo solicitado.
3. Se esse recurso pertence a esse usuário.

Nunca confiar apenas no ID fornecido pela requisição.

## Autenticação

O sistema deve ter: cadastro, login, logout, verificação de e-mail, recuperação de senha, autorização, e senha **sempre** armazenada com hash seguro (nunca texto puro).

Definido na Sprint 04 e revisado na Sprint 12 (ver `05-decisoes-tecnicas.md`): JWT de acesso (15 min, em memória no cliente — nunca `localStorage`) + refresh token opaco de alta entropia, guardado apenas como hash SHA-256, com rotação single-use e revogação em logout e reset de senha. Transporte do refresh em cookie `httpOnly`, restrito a `path=/auth`.

`sameSite` é **`lax` nos dois ambientes** desde a Sprint 16; só `secure` varia (não há https em localhost). Isso revisa a Sprint 12, que usava `none` em produção porque a premissa era frontend e API em domínios diferentes (`*.vercel.app` e `*.up.railway.app`). Com o domínio próprio, `fincontrol.rossosoftware.com` (frontend) e `fincontrol-api.rossosoftware.com` (API) compartilham o mesmo domínio registrável (mesmo eTLD+1) e são **mesmo site**, então `lax` envia o cookie normalmente.

**O trade-off de CSRF registrado na Sprint 12 está fechado:** `lax` devolve a proteção implícita do `POST /auth/refresh`, e o cookie deixa de ser cookie de terceiros — que Safari (ITP) e Brave bloqueiam por padrão, o que faria a sessão morrer no reload sem erro visível.

**Atenção ao mudar de domínio:** o valor depende de frontend e API compartilharem o eTLD+1. Se um dos dois sair do `rossosoftware.com`, `lax` para de enviar o cookie e a sessão morre no reload, silenciosamente. Não é configurável por variável de ambiente de propósito.

**Isso não dispensa CORS.** *Same-site* compara o domínio registrável e decide se o navegador **anexa** o cookie; *same-origin* compara esquema + host + porta e decide se o navegador **entrega a resposta** ao JS. `fincontrol.` e `fincontrol-api.` são o mesmo site e origens diferentes: `cors({ credentials: true })` e `credentials: 'include'` continuam necessários.

**Limitação conhecida:** o access token continua válido até 15 min após logout ou reset de senha — inerente ao JWT stateless. O refresh é revogado na hora.

## Rate limiting

Necessário para impedir abuso, especialmente em: login, cadastro, recuperação de senha e endpoints sensíveis.

**Não deve ser simplesmente "uma requisição por IP".** A estratégia deve considerar IP, usuário, endpoint e janela de tempo, conforme o caso.

**Implementado na Sprint 12** (`backend/src/middlewares/rateLimit.js`, com `express-rate-limit` e store em memória). Oito limitadores independentes, cada um com janela e chave próprias:

| Limitador | Rotas | Janela | Limite | Chave |
|---|---|---|---|---|
| `loginLimiter` | `POST /auth/login` | 15 min | 5 | IP + impressão digital do e-mail |
| `registerLimiter` | `POST /auth/register` | 1 h | 5 | IP |
| `passwordResetLimiter` | `POST /auth/forgot-password` | 1 h | 3 | IP + impressão digital do e-mail |
| `tokenLimiter` | `POST /auth/verify-email`, `/auth/reset-password` | 1 h | 10 | IP |
| `refreshLimiter` | `POST /auth/refresh` | 15 min | 30 | IP |
| `logoutLimiter` | `POST /auth/logout` | 15 min | 20 | IP |
| `writeLimiter` | escritas de `/accounts`, `/transactions`, `/transfers` | 15 min | 100 | usuário autenticado |
| `apiLimiter` | todo o resto autenticado | 15 min | 300 | usuário autenticado |

`/health` fica de fora de propósito: monitor de uptime bate nele de forma repetida e legítima.

**Regras que precisam ser respeitadas ao mexer nisso:**

- Os limitadores por usuário (`writeLimiter`, `apiLimiter`) têm que vir **depois** do `authenticate` na cadeia. Invertidos, `req.user` não existe e a chave cai silenciosamente para o IP — que é justamente o que esta seção proíbe.
- Os limitadores de `/auth` vêm **antes** do `validate`. Se o `validate` viesse primeiro, bastaria mandar corpo inválido para nunca tocar o contador.
- `trust proxy` é um **número de saltos** (`TRUST_PROXY_HOPS`), nunca `true`. Sem ele, todos atrás do proxy compartilham um IP e o limitador vira global; com `true`, o cliente forja `X-Forwarded-For` e escapa. Nenhum dos dois erros gera erro visível.
- Em desenvolvimento os limites são **multiplicados** (`RATE_LIMIT_MULTIPLIER`, 20x), nunca desabilitados — para que defeitos do próprio middleware não estreiem em produção.

**Limitação conhecida:** o store em memória zera a cada restart e não é compartilhado entre réplicas. Aceito para o MVP (uma instância); trocar por Redis é substituir a opção `store`.

**O que "restart" significa em produção (Sprint 16):** cada deploy, e os *restarts* não programados que o plano free do Render admite acontecer a qualquer momento. Haveria um terceiro — o *spin-down* após 15 min sem tráfego —, mas o monitor de uptime de 5 min mantém o serviço acordado e ele não ocorre. Isso importa porque `registerLimiter`, `passwordResetLimiter` e `tokenLimiter` têm janela de **1 hora**: com o serviço dormindo a cada 15 min de silêncio, a janela efetiva desses três cairia para ~15 min sem nada no código indicar isso. Se o monitor for desligado ou espaçado, esta limitação volta.

## HTTPS

Em produção, toda comunicação deve usar HTTPS. Vercel e Render emitem e renovam os
certificados automaticamente, inclusive para os domínios próprios
(`fincontrol.rossosoftware.com` e `fincontrol-api.rossosoftware.com`). `Strict-Transport-Security` é enviado
apenas em produção (ver "Headers de segurança").

## Validação

Dados enviados pelo cliente nunca são confiáveis. Validação deve existir sempre no backend, independentemente de qualquer validação já feita no frontend.

## Auditoria

O sistema registra eventos de segurança relevantes: login realizado, login falho, criação de conta, verificação de e-mail, recuperação de senha, e outras operações sensíveis.

**Implementado na Sprint 12** (`backend/src/utils/securityLog.js`): uma linha JSON por evento, no console. **Destino definido na Sprint 16:** o log explorer do Render, que recebe o stdout do serviço. O formato escolhido na Sprint 12 se pagou sem precisar de coletor próprio — uma linha JSON é indexável por qualquer destino, e é por isso que a decisão não ficou presa à plataforma. **A retenção e o que dá para filtrar precisam ser conferidos no painel**, não presumidos.

Eventos: `AUTH_LOGIN_SUCCESS`, `AUTH_LOGIN_FAILURE`, `AUTH_REGISTER`, `AUTH_EMAIL_VERIFIED`, `AUTH_PASSWORD_RESET_REQUESTED`, `AUTH_PASSWORD_RESET`, `AUTH_REFRESH_REJECTED`, `RATE_LIMIT_EXCEEDED`.

**Campos permitidos:** `event`, `timestamp`, `userId`, `ip`, `emailFingerprint`, `reason`. **Nunca** senha, token, corpo de requisição ou e-mail em texto puro. A assinatura de `logSecurityEvent` é o ponto de controle: acrescentar campo exige decidir ali, não no ponto de chamada.

**Impressão digital do e-mail.** Uma falha de login contra e-mail inexistente não tem `userId` para agrupar. Sem identificar o alvo, o log não distingue varredura de credenciais vazadas (muitas contas, poucas tentativas cada) de força bruta dirigida (uma conta, muitas tentativas) — que pedem respostas diferentes. O e-mail entra como HMAC-SHA256 truncado, com chave derivada de `JWT_ACCESS_SECRET`. **HMAC e não hash puro**: o espaço de e-mails é enumerável, e um SHA-256 sem chave seria revertido por dicionário por quem obtivesse os logs.

## Logs

Regras que valem para todo log do sistema, não só os de auditoria:

- **Nenhum log carrega senha, token, segredo ou corpo de requisição.**
- **Stack trace só em 5xx.** Um 4xx é comportamento normal de API (senha errada, validação, recurso de outro usuário) e vira uma linha `[aviso]` — antes, um "e-mail inválido" imprimia dezenas de linhas e afogava no ruído o 500 que de fato importa.
- **Nenhuma rota deve aceitar token ou segredo por query string.** `requestLogger` registra `originalUrl` completa; hoje nenhum token trafega por ali, e isso precisa continuar verdadeiro.
- **A exceção do stub de e-mail foi fechada na Sprint 16.** `backend/src/utils/mailer.js` passou a enviar de verdade (Resend) quando `NODE_ENV=production`, e o e-mail leva um **link** para o frontend em vez do token cru. O stub de console continua fora de produção, onde imprimir o token é o próprio mecanismo de teste. Falha de entrega vira log com `event: EMAIL_DELIVERY_FAILED`, carregando apenas `userId`, `status` e `code` — nunca destinatário nem corpo (ver `EmailDeliveryError` em `mailer.js`).
- **O token continua fora da query string da API.** As telas `/verificar-email` e `/redefinir-senha` leem o token da URL do **frontend** e o enviam no **corpo** do POST. A regra acima — da qual `requestLogger` depende, por registrar `originalUrl` inteira — segue valendo.
- **Formato: uma linha JSON por requisição** (Sprint 16), com os mesmos nomes de campo que `securityLog.js` estabeleceu (`type` como discriminador, `timestamp` em ISO). Um padrão só no stdout.
- **Consultas SQL não são logadas por padrão.** `PRISMA_LOG_QUERIES=1` liga o log de query do Prisma para análise de performance; o SQL impresso carrega os valores dos parâmetros (inclusive o hash de senha num INSERT de usuário), então `src/config/env.js` **recusa o boot** se a variável vier ligada em produção.
- **`/health` não gera linha de log.** É chamada em laço por monitoramento de uptime; uma linha por checagem afogaria o resto no ruído. A exclusão é explícita em `requestLogger.js` — o middleware é global, diferente dos limitadores de rate limiting, que são montados por router e nunca alcançaram `/health`.
- **Erros do Prisma não são repassados ao cliente.** A mensagem contém SQL e nome de coluna; `errorHandler` mapeia os códigos conhecidos (P2002, P2003, P2023, P2025) para mensagens próprias.

## Headers de segurança

Definidos em `backend/src/middlewares/securityHeaders.js`, mais `app.disable('x-powered-by')`: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Cross-Origin-Resource-Policy: same-origin`, e `Strict-Transport-Security` apenas em produção (em desenvolvimento gravaria HSTS para `localhost`, afetando outros projetos na mesma porta).

Escritos à mão em vez de via `helmet`: a API responde exclusivamente JSON e nunca renderiza HTML, então a maior parte do que o helmet configura não tem superfície para agir aqui.

## Variáveis de ambiente

Validadas no boot por `backend/src/config/env.js` (Zod); o processo morre com a lista do que falta, antes de aceitar qualquer requisição. É a única fonte de configuração — nada mais no backend lê `process.env`.

Isso não é formalidade: `FRONTEND_URL` ausente faria `cors({ origin: undefined })` cair no default permissivo do pacote, e com `credentials: true` qualquer site poderia chamar a API com o cookie de refresh do usuário. `JWT_ACCESS_SECRET` tem mínimo de 32 caracteres, e o placeholder do `.env.example` é recusado quando `NODE_ENV=production`.
