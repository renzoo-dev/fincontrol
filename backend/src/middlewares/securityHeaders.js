const env = require('../config/env');

// Headers de segurança escritos explicitamente, em vez de via `helmet`.
//
// Por quê: esta API responde exclusivamente JSON e nunca renderiza HTML, então
// a maior parte do que o helmet configura (CSP, COEP, Origin-Agent-Cluster,
// controle de DNS prefetch) não tem superfície para agir aqui. Os cinco abaixo
// são os que de fato mudam o comportamento do navegador diante de uma resposta
// desta API, e cada um fica ao lado do motivo pelo qual está aqui.
// Ver docs/05-decisoes-tecnicas.md (Sprint 12).

function securityHeaders(req, res, next) {
  // Impede o navegador de "adivinhar" um tipo diferente do Content-Type
  // declarado. Sem isto, uma resposta JSON contendo texto vindo do usuário
  // (ex: a descrição de uma movimentação) poderia ser interpretada como HTML
  // se aberta diretamente numa aba, e executar script.
  res.setHeader('X-Content-Type-Options', 'nosniff');

  // Os paths desta API carregam identificadores de recursos
  // (ex: /transactions/<uuid>). Nenhum deles deve vazar como Referer para
  // terceiros.
  res.setHeader('Referrer-Policy', 'no-referrer');

  // A API não tem nada que faça sentido renderizar dentro de um frame; negar
  // fecha clickjacking sem exigir uma política CSP completa só por causa de
  // frame-ancestors.
  res.setHeader('X-Frame-Options', 'DENY');

  // Impede que outra origem embuta as respostas como recurso (<img>, <script>),
  // que é um caminho de vazamento que o CORS sozinho não fecha.
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');

  // Só em produção: em desenvolvimento a API roda em http://localhost, e um
  // HSTS gravado pelo navegador passaria a forçar https em localhost — inclusive
  // para outros projetos servidos na mesma porta, o que é péssimo de descobrir.
  if (env.isProduction) {
    res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  }

  next();
}

module.exports = securityHeaders;
