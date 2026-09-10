const { BANKS } = require('../constants/banks');
const { sendSuccess } = require('../utils/response');

// A lista de bancos aceitos é uma constante de código (decisão da Sprint 05:
// sem entidade `Bank`, sem tabela). Este controller apenas a expõe para o
// formulário de nova conta poder oferecer exatamente os valores que
// `account.schema.js` aceita — duplicar a lista no frontend faria um banco
// novo no backend nunca aparecer na tela.
//
// Sem service — e isto é uma EXCEÇÃO PONTUAL, não um padrão novo.
//
// Não há acesso a dado nem regra de negócio para colocar num service: a resposta
// é uma constante do próprio código. Uma camada vazia aqui seria simetria, não
// necessidade (docs/04-arquitetura.md).
//
// O critério para repetir isso é estreito: rota ESTÁTICA (o dado é constante de
// código) e SOMENTE LEITURA. Qualquer rota que toque o Prisma ou tenha regra de
// negócio continua obrigada ao caminho routes → controller → service — inclusive
// esta, se um dia a lista de bancos virar dado no banco.
const BANK_LIST = Object.entries(BANKS).map(([name, img]) => ({ name, img }));

async function list(req, res) {
  sendSuccess(res, BANK_LIST);
}

module.exports = { list };
