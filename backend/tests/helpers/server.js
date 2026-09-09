// Sobe a aplicação de verdade para os testes de integração.
//
// Importa `src/app.js`, não `src/index.js`: o index escuta numa porta fixa e
// instala handlers de SIGINT/SIGTERM, coisas que só fazem sentido para o
// processo do servidor. Aqui a porta é 0 — o sistema operacional escolhe uma
// livre, então duas suítes nunca brigam por porta e não existe "porta 3000
// ocupada" atrapalhando o teste.
//
// O cliente HTTP é o `fetch` nativo do Node, sem supertest: nenhuma dependência
// nova para uma requisição que a plataforma já sabe fazer.
const { once } = require('node:events');
const app = require('../../src/app');

let server = null;
let baseUrl = null;

async function startServer() {
  server = app.listen(0);
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
}

async function stopServer() {
  if (!server) return;

  server.close();
  // `close()` para de aceitar conexões novas, mas ESPERA as abertas terminarem —
  // e o fetch do Node mantém keep-alive. Sem derrubá-las explicitamente, o
  // processo de teste ficaria pendurado no fim do arquivo.
  server.closeAllConnections();
  await once(server, 'close');
  server = null;
  baseUrl = null;
}

// Devolve status e corpo já desserializado — é o que os testes conferem. O
// corpo vem no formato { success, data } / { success, error } padronizado em
// utils/response.js, e é conferido como qualquer cliente real o receberia.
async function api(method, path, { token, body } = {}) {
  if (!baseUrl) {
    throw new Error('api(): servidor não iniciado — falta chamar startServer() no before()');
  }

  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  // 204 e afins não têm corpo; o resto desta API sempre devolve JSON.
  const text = await response.text();

  return { status: response.status, body: text ? JSON.parse(text) : null };
}

module.exports = { startServer, stopServer, api };
