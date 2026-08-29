# 06 — Segurança

## Identificadores

IDs expostos pela API não devem ser sequências previsíveis (1, 2, 3...). Usar identificadores aleatórios/fortes (tipo exato a definir na modelagem física).

**Isso não é uma solução de autorização.** Mesmo com ID imprevisível, o backend sempre valida se o recurso pertence ao usuário autenticado.

## Autorização

Toda operação protegida deve validar, nesta ordem:

1. Quem é o usuário autenticado.
2. Qual recurso está sendo solicitado.
3. Se esse recurso pertence a esse usuário.

Nunca confiar apenas no ID fornecido pela requisição.

## Autenticação

O sistema deve ter: cadastro, login, logout, verificação de e-mail, recuperação de senha, autorização, e senha **sempre** armazenada com hash seguro (nunca texto puro).

Ainda a definir na fase técnica (ver `05-decisoes-tecnicas.md`): sessão vs JWT, access/refresh token, expiração, rotação, forma de armazenamento no cliente, fluxo detalhado de verificação de e-mail e recuperação de senha. **Não inventar essas decisões sem discutir.**

## Rate limiting

Necessário para impedir abuso, especialmente em: login, cadastro, recuperação de senha e endpoints sensíveis.

**Não deve ser simplesmente "uma requisição por IP".** A estratégia deve considerar IP, usuário, endpoint e janela de tempo, conforme o caso. Implementação específica a decidir na sprint de segurança/hardening.

## HTTPS

Em produção, toda comunicação deve usar HTTPS.

## Validação

Dados enviados pelo cliente nunca são confiáveis. Validação deve existir sempre no backend, independentemente de qualquer validação já feita no frontend.

## Auditoria

O sistema pode registrar eventos de segurança relevantes: login realizado, login falho, criação de conta, verificação de e-mail, recuperação de senha, e outras operações sensíveis. Detalhe de implementação a decidir na sprint de segurança.
