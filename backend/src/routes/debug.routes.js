const { Router } = require('express');

// ⚠️ ROTA TEMPORÁRIA — Sprint 16. REMOVER depois de fechar o TRUST_PROXY_HOPS.
// Foi adicionada em commit isolado justamente para sair por `git revert`, e não
// à mão. Se você está lendo isto em produção, ela já passou do prazo.
//
// Existe para CONTAR os saltos de proxy do Render, que a documentação deles não
// crava. A sonda pelo limitador descrita em docs/05 diz se o valor está errado;
// não diz qual é o certo. Esta rota diz.
//
// Sem controller e sem o envelope { success, data } do resto da API de
// propósito: é um arquivo descartável, e o JSON cru é o que se lê no terminal.
// Sem limitador, como `/health` — não toca o banco.

const router = Router();

router.get('/', (req, res) => {
  // A conta que o Express faz, para conferir à mão em vez de confiar no `ip`:
  //
  //   addrs  = [socketRemoteAddress, ...xForwardedFor.reverso()]
  //   req.ip = addrs[trustProxyHops]
  //
  // Então, se o cliente não mandar X-Forwarded-For nenhum, o valor correto de
  // TRUST_PROXY_HOPS é exatamente o número de IPs da cadeia.
  //
  // CUIDADO ao medir: o Render ACRESCENTA ao X-Forwarded-For que o cliente
  // enviar, em vez de substituir. Medir com `curl -H "X-Forwarded-For: ..."`
  // infla a cadeia em uma entrada e leva a contar um salto a mais — que é o
  // erro do lado inseguro (cliente forja o IP e escapa do limitador).
  res.json({
    // Cru, sem processar: o Node junta headers repetidos com ", ".
    xForwardedFor: req.headers['x-forwarded-for'] ?? null,
    socketRemoteAddress: req.socket.remoteAddress,
    // O que o Express calcula com o TRUST_PROXY_HOPS do deploy atual.
    ip: req.ip,
    ips: req.ips,
    trustProxyHops: req.app.get('trust proxy'),
  });
});

module.exports = router;
