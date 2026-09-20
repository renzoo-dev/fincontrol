const env = require('../config/env');

// Envio de e-mail (verificação de cadastro e recuperação de senha).
//
// Provedor: Resend, escolhido na Sprint 16 (ver docs/05-decisoes-tecnicas.md).
// A integração é um POST HTTP com `fetch` nativo — NENHUMA dependência nova.
// O SDK oficial (`resend`) só embrulharia esta mesma chamada, e
// docs/04-arquitetura.md pede para não adicionar biblioteca sem problema real.
//
// Fora de produção continua sendo o stub de console da Sprint 04: o teste
// manual não gasta cota, não exige rede e não precisa de chave de API. O
// `env.js` só exige RESEND_API_KEY/MAIL_FROM quando NODE_ENV=production.

const RESEND_ENDPOINT = 'https://api.resend.com/emails';

// Um provedor que para de responder não pode segurar a requisição HTTP do
// usuário até o timeout padrão do sistema. 10s é folgado para uma API que
// normalmente responde em centenas de milissegundos.
const TIMEOUT_MS = 10_000;

/**
 * Erro de entrega. A mensagem carrega APENAS o status HTTP e o código de erro
 * do Resend (ex: "validation_error", "rate_limit_exceeded").
 *
 * Nunca o destinatário nem o corpo: `to` é e-mail em texto puro e `body`
 * contém o token de verificação/recuperação cru. Quem trata este erro acaba
 * logando a mensagem, e docs/06-seguranca.md proíbe as duas coisas em log.
 * O campo `message` devolvido pelo Resend também fica de fora justamente
 * porque costuma ecoar o valor recusado.
 */
class EmailDeliveryError extends Error {
  constructor(status, code) {
    super(`Falha ao enviar e-mail (status ${status}${code ? `, ${code}` : ''})`);
    this.name = 'EmailDeliveryError';
    this.status = status;
    this.code = code;
  }
}

async function sendEmail({ to, subject, body }) {
  if (!env.isProduction) {
    console.log(`[mailer stub] Para: ${to} | Assunto: ${subject}\n${body}`);
    return;
  }

  let response;

  try {
    response = await fetch(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text: body }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    // Rede indisponível ou timeout: não há status HTTP. `error.name` é
    // 'TimeoutError' ou 'TypeError' — nenhum dos dois carrega dado do usuário.
    throw new EmailDeliveryError(0, error.name);
  }

  if (!response.ok) {
    // O corpo de erro do Resend é JSON com { name, message, statusCode }.
    // Só `name` é aproveitado; ver o comentário de EmailDeliveryError.
    const corpo = await response.json().catch(() => null);
    throw new EmailDeliveryError(response.status, corpo?.name);
  }
}

module.exports = { sendEmail, EmailDeliveryError };
