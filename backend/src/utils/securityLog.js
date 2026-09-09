const crypto = require('crypto');
const env = require('../config/env');

// Log de eventos de segurança (docs/06-seguranca.md, seção "Auditoria").
//
// Uma linha JSON por evento, no console. JSON e não texto livre porque um
// coletor futuro (a decisão de observabilidade ainda está pendente) consegue
// indexar campos sem parser próprio, e porque nenhum valor com espaço quebra a
// linha em colunas erradas.
//
// REGRA, e o motivo deste arquivo existir: nunca registrar senha, token, corpo
// de requisição ou e-mail em texto puro. Os campos permitidos são exatamente os
// da assinatura de logSecurityEvent — qualquer outro dado precisa passar por
// uma decisão consciente aqui, não ser acrescentado no ponto de chamada.

const EVENTS = Object.freeze({
  LOGIN_SUCCESS: 'AUTH_LOGIN_SUCCESS',
  LOGIN_FAILURE: 'AUTH_LOGIN_FAILURE',
  REGISTER: 'AUTH_REGISTER',
  EMAIL_VERIFIED: 'AUTH_EMAIL_VERIFIED',
  PASSWORD_RESET_REQUESTED: 'AUTH_PASSWORD_RESET_REQUESTED',
  PASSWORD_RESET: 'AUTH_PASSWORD_RESET',
  REFRESH_REJECTED: 'AUTH_REFRESH_REJECTED',
  RATE_LIMIT_EXCEEDED: 'RATE_LIMIT_EXCEEDED',
});

// Chave derivada de JWT_ACCESS_SECRET com um rótulo próprio, em vez de usar o
// segredo direto: separação de domínio. O segredo de assinatura de token não
// sai do seu propósito, e nenhuma variável de ambiente nova precisa existir.
const FINGERPRINT_KEY = crypto
  .createHmac('sha256', env.JWT_ACCESS_SECRET)
  .update('fincontrol:log-fingerprint:v1')
  .digest();

/**
 * Impressão digital estável de um e-mail, para correlacionar tentativas contra
 * o MESMO alvo sem gravar o e-mail.
 *
 * O caso que motiva isto é AUTH_LOGIN_FAILURE com e-mail que não corresponde a
 * nenhum usuário: não existe userId para agrupar, então sem uma identificação
 * do alvo o log não distingue "300 tentativas contra 300 contas diferentes"
 * (varredura de credenciais vazadas) de "300 tentativas contra 1 conta" (força
 * bruta dirigida) — que pedem respostas diferentes.
 *
 * É HMAC, não SHA-256 puro: o espaço de e-mails é pequeno e enumerável, então
 * um hash sem chave seria revertido por dicionário em segundos por quem
 * obtivesse os logs — o que devolveria ao log exatamente o dado que se queria
 * manter fora dele.
 *
 * Truncado em 16 hex (64 bits): não colide na prática dentro de um log, e é
 * curto o bastante para a linha continuar legível.
 *
 * Limitação: a impressão digital muda se JWT_ACCESS_SECRET for rotacionado —
 * a correlação vale dentro de uma mesma geração de segredo, não para sempre.
 */
function fingerprintEmail(email) {
  if (!email || typeof email !== 'string') {
    return null;
  }

  return crypto
    .createHmac('sha256', FINGERPRINT_KEY)
    .update(email.trim().toLowerCase())
    .digest('hex')
    .slice(0, 16);
}

function logSecurityEvent(event, { userId = null, ip = null, emailFingerprint = null, reason = null } = {}) {
  console.log(
    JSON.stringify({
      type: 'security',
      event,
      timestamp: new Date().toISOString(),
      userId,
      ip,
      emailFingerprint,
      reason,
    }),
  );
}

module.exports = { EVENTS, logSecurityEvent, fingerprintEmail };
