// Stub de envio de e-mail. Nenhum provedor foi decidido ainda (ver
// docs/05-decisoes-tecnicas.md) — o "envio" só loga no console, para permitir
// testar os fluxos de verificação de e-mail e recuperação de senha em
// desenvolvimento. Substituir por um provedor real é bloqueador para a
// Sprint 16 (Deploy).
const env = require('../config/env');

async function sendEmail({ to, subject, body }) {
  if (env.isProduction) {
    throw new Error(
      'mailer.sendEmail: nenhum provedor de e-mail real configurado (ver docs/05-decisoes-tecnicas.md)',
    );
  }

  console.log(`[mailer stub] Para: ${to} | Assunto: ${subject}\n${body}`);
}

module.exports = { sendEmail };
