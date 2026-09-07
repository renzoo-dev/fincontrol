// TEMPORÁRIO — Sprint 09, Etapa 4.
//
// A Sprint 09 entrega a estrutura visual das telas; o consumo de dados da API é
// Sprint 10. Este arquivo é o único ponto de dados falsos do frontend, para que a
// remoção seja um `rm` só. Ao ligar as telas na API, apague-o e o `npm run build`
// aponta cada lugar que ainda dependia dele.

/**
 * Estado que as telas renderizam enquanto não há busca de dados.
 * Troque para 'loading' ou 'error' para inspecionar os outros dois estados —
 * é assim que os três estados exigidos pela sprint são verificáveis sem API.
 */
const VIEW_STATE = 'empty'; // 'empty' | 'loading' | 'error'

// Formato idêntico ao de GET /accounts (backend/src/services/account.service.js#sanitizeAccount):
// `currentBalance` é string, porque o backend serializa NUMERIC(14,2) assim.
const PLACEHOLDER_ACCOUNTS = [
  {
    id: '0199a1b2-c3d4-7000-8000-000000000001',
    bankName: 'Nubank',
    bankImg: 'nubank',
    initialBalance: '1000.00',
    currentBalance: '2480.35',
  },
  {
    id: '0199a1b2-c3d4-7000-8000-000000000002',
    bankName: 'Itaú',
    bankImg: 'itau',
    initialBalance: '500.00',
    currentBalance: '-120.90',
  },
  {
    id: '0199a1b2-c3d4-7000-8000-000000000003',
    bankName: 'Outro',
    bankImg: 'outro',
    initialBalance: '0.00',
    currentBalance: '0.00',
  },
];

// Formato idêntico ao de GET /categories (backend/src/services/category.service.js).
const PLACEHOLDER_CATEGORIES = [
  { id: '0199a1b2-c3d4-7000-9000-000000000001', name: 'Salário', type: 'INCOME' },
  { id: '0199a1b2-c3d4-7000-9000-000000000002', name: 'Rendimentos', type: 'INCOME' },
  { id: '0199a1b2-c3d4-7000-9000-000000000011', name: 'Alimentação', type: 'EXPENSE' },
  { id: '0199a1b2-c3d4-7000-9000-000000000012', name: 'Moradia', type: 'EXPENSE' },
  { id: '0199a1b2-c3d4-7000-9000-000000000013', name: 'Transporte', type: 'EXPENSE' },
];

export { VIEW_STATE, PLACEHOLDER_ACCOUNTS, PLACEHOLDER_CATEGORIES };
