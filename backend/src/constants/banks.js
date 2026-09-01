// Slugs alinhados ao parâmetro `nome` de svgBanco() da lib @edusites/bancos-brasil
// (frontend, Sprint 09) — ver docs/05-decisoes-tecnicas.md.
const BANKS = {
  Nubank: 'nubank',
  Itaú: 'itau',
  'Banco do Brasil': 'bancodobrasil',
  Bradesco: 'bradesco',
  Santander: 'santander',
  'Caixa Econômica Federal': 'caixa',
  Inter: 'inter',
  'C6 Bank': 'c6',
  PicPay: 'picpay',
  Outro: 'outro', // fora da lib — ícone genérico tratado no frontend
};

const BANK_NAMES = Object.keys(BANKS);

function getBankIcon(bankName) {
  return BANKS[bankName];
}

module.exports = { BANKS, BANK_NAMES, getBankIcon };
