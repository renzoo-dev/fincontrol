const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const env = require('./config/env');
const requestLogger = require('./middlewares/requestLogger');
const securityHeaders = require('./middlewares/securityHeaders');
const notFoundHandler = require('./middlewares/notFoundHandler');
const errorHandler = require('./middlewares/errorHandler');
const routes = require('./routes');

const app = express();

// Um NÚMERO de saltos, nunca `true`. Com `true`, o Express aceita o
// X-Forwarded-For inteiro como veio, e qualquer cliente pode forjar o próprio
// IP — o que anularia todos os limitadores por IP de middlewares/rateLimit.js.
// 0 em desenvolvimento (sem proxy); 1 atrás do proxy do Render. O Render não
// documenta o número de saltos, então o 1 é o ponto de partida seguro (errar
// para baixo agrupa usuários; errar para cima deixa forjar o IP) e precisa ser
// confirmado empiricamente — os dois testes estão em docs/05, Sprint 16.
app.set('trust proxy', env.TRUST_PROXY_HOPS);

// Não anunciar a tecnologia do servidor: não é uma defesa, mas é informação
// gratuita para quem procura alvos por versão conhecida.
app.disable('x-powered-by');

app.use(requestLogger);
app.use(securityHeaders);

// `origin` é uma origem única e obrigatória (validada em config/env.js). Isso
// importa mais do que parece: com `credentials: true`, um `origin` indefinido
// faria o pacote cair no default permissivo e liberar a API, com cookie de
// refresh, para qualquer site.
app.use(
  cors({
    origin: env.FRONTEND_URL,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  }),
);

// Limite explícito em vez do default implícito da lib: nenhum payload legítimo
// desta API chega perto disso, e deixar o teto declarado evita que uma
// atualização do body-parser mude o comportamento sem ninguém notar.
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.use(routes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
