const env = require('../config/env');

// Rotas que não geram linha de log.
//
// `/health` é chamada em laço por monitoramento de uptime (Sprint 16). Uma
// linha por checagem seria ruído permanente em produção, e o ruído é o que faz
// alguém parar de ler os logs — que é o oposto do motivo de eles existirem.
//
// Nota sobre o rate limiting: `/health` também não tem limitador, mas por outro
// mecanismo. Lá os limitadores são montados por router e `health.routes.js`
// simplesmente nunca montou nenhum; não existe limitador global em `app.js`.
// Aqui o middleware É global, então a exclusão precisa ser escrita.
const SILENT_PATHS = new Set(['/health']);

function requestLogger(req, res, next) {
  // A suíte da Sprint 13 faz uma requisição HTTP real por teste: sem isto, 27
  // testes imprimem 27+ linhas de log no meio do relatório do runner.
  if (env.NODE_ENV === 'test') {
    return next();
  }

  const start = process.hrtime.bigint();
  // Capturados já no início: Express reescreve req.url ao entrar em
  // sub-routers e só o restaura se o handler chamar next(); como o health
  // check responde direto, ler req.path dentro do listener de 'finish'
  // pegaria o valor já mutado (ex.: "/" em vez de "/health").
  const { method, originalUrl } = req;

  // `req.path` ignora a query string; `originalUrl` não serviria para comparar.
  if (SILENT_PATHS.has(req.path)) {
    return next();
  }

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;

    // Uma linha JSON por requisição (Sprint 16). Fecha o gatilho registrado nas
    // Sprints 03 e 15: o formato só seria decidido quando existisse destino
    // real de agregação, e agora existe — o log explorer do Render, que recebe
    // este stdout. Uma linha JSON é indexável por qualquer coletor; texto livre
    // exigiria parser próprio em qualquer destino.
    //
    // Os nomes de campo seguem o padrão que utils/securityLog.js já
    // estabeleceu: `type` como discriminador da linha e `timestamp` em ISO.
    // Um padrão só, não duas convenções JSON convivendo no mesmo stdout.
    //
    // `url` é o originalUrl completo (com query string), como já era no
    // formato de texto. docs/06-seguranca.md depende de nenhuma rota aceitar
    // token ou segredo por query string — isso continua valendo.
    console.log(
      JSON.stringify({
        type: 'request',
        timestamp: new Date().toISOString(),
        method,
        url: originalUrl,
        status: res.statusCode,
        durationMs: Number(durationMs.toFixed(1)),
      }),
    );
  });

  next();
}

module.exports = requestLogger;
