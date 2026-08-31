function requestLogger(req, res, next) {
  const start = process.hrtime.bigint();
  // Capturados já no início: Express reescreve req.url ao entrar em
  // sub-routers e só o restaura se o handler chamar next(); como o health
  // check responde direto, ler req.path dentro do listener de 'finish'
  // pegaria o valor já mutado (ex.: "/" em vez de "/health").
  const { method, originalUrl } = req;

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - start) / 1e6;
    console.log(
      `[${new Date().toISOString()}] ${method} ${originalUrl} ${res.statusCode} - ${durationMs.toFixed(1)}ms`,
    );
  });

  next();
}

module.exports = requestLogger;
