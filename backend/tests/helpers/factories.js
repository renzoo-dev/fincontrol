// Montagem de cenário para os testes.
//
// Divisão adotada em toda a suíte: o CENÁRIO é montado direto no Prisma (rápido
// e determinístico) e a AÇÃO sob teste é sempre uma requisição HTTP. Criar as
// contas pela API também funcionaria, mas cada teste passaria a depender de
// rotas que não são o objeto daquele teste — quando `POST /accounts` quebrasse,
// a suíte inteira ficaria vermelha e não diria onde está o defeito.
const { prisma } = require('./db');
const { signAccessToken } = require('../../src/services/auth.service');
const { getToday, toDateString } = require('../../src/utils/date');
const { getBankIcon } = require('../../src/constants/banks');

// Hash bcrypt fixo (de 'senha-de-teste-123'). Nenhum teste desta sprint faz
// login, então gerar um hash novo a cada usuário só gastaria as ~100ms que o
// bcrypt custa de propósito.
const PASSWORD_HASH = '$2b$10$dMVzM8a1rJH7306Q5df5L.7gKdEo1VXIoCRiUf9fSFTLV5eSS6/PK';

let userCounter = 0;

async function createUser({ name = 'Usuário de Teste' } = {}) {
  userCounter += 1;

  return prisma.user.create({
    data: {
      name,
      // O banco é truncado antes de cada teste, mas o contador garante e-mails
      // distintos mesmo entre dois usuários do MESMO teste (o cenário de
      // isolamento, RN12, precisa de dois).
      email: `teste-${userCounter}-${Date.now()}@fincontrol.test`,
      emailVerified: true,
      passwordHash: PASSWORD_HASH,
    },
  });
}

// Reutiliza a MESMA função que o login usa em produção, em vez de reimplementar
// o `jwt.sign` aqui. Com duas fontes de verdade, uma mudança no payload ou na
// expiração do token deixaria a suíte verde justamente quando ela deveria
// falhar.
//
// Por que não autenticar via POST /auth/login: em NODE_ENV=test o
// RATE_LIMIT_MULTIPLIER é 1 (docs/05-decisoes-tecnicas.md), e o loginLimiter
// aceita 5 tentativas por 15 minutos — a suíte começaria a falhar com 429 assim
// que crescesse.
function tokenFor(user) {
  return signAccessToken(user.id);
}

async function createAccount(user, { initialBalance = '0', bankName = 'Nubank' } = {}) {
  return prisma.account.create({
    data: {
      userId: user.id,
      bankName,
      bankImg: getBankIcon(bankName),
      initialBalance,
    },
  });
}

// Usuário + token + conta: o começo de quase todo teste desta suíte.
async function createUserWithAccount(options = {}) {
  const user = await createUser();
  const account = await createAccount(user, options);

  return { user, token: tokenFor(user), account };
}

// "YYYY-MM-DD" a N dias de hoje — negativo para o passado, positivo para o
// futuro. Deriva de utils/date.js#getToday, a MESMA função que o backend usa
// para decidir se uma transação já é realizada (RN09): se o teste calculasse
// "hoje" por conta própria, passariam a existir duas noções de hoje no projeto,
// e o teste poderia concordar consigo mesmo enquanto discorda do sistema.
function dateOffset(days) {
  const date = getToday();
  date.setUTCDate(date.getUTCDate() + days);

  return toDateString(date);
}

const today = () => dateOffset(0);
const tomorrow = () => dateOffset(1);

module.exports = {
  createUser,
  tokenFor,
  createAccount,
  createUserWithAccount,
  dateOffset,
  today,
  tomorrow,
};
