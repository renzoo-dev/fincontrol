# Coleção Bruno

Requisições para testar a API à mão, pelo aplicativo desktop do [Bruno](https://www.usebruno.com/).

## Configurar o ambiente

Só `environments/Example.bru` é versionado, com valores fictícios. Os demais
arquivos de `environments/` são ignorados pelo git.

1. A partir de `backend/bruno/`, crie o seu ambiente local:

   ```bash
   cp environments/Example.bru environments/Local.bru
   ```

2. Abra a coleção no Bruno, selecione o ambiente **Local** e abra a configuração dele.
3. Marque `testEmail`, `testPassword` e `testNewPassword` como **Secret**, preencha
   com os dados da sua conta de teste e salve. As senhas precisam ter no mínimo 8
   caracteres.

Para apontar para outro servidor, repita os passos com outro nome de arquivo (ex:
`Production.bru`) e troque o `baseUrl`.

## Por que marcar como Secret

O Bruno guarda o valor de uma variável secreta no armazenamento criptografado local
do aplicativo. No arquivo `.bru` fica só o nome dela, em `vars:secret`. O
`.gitignore` é a segunda barreira: cobre as variáveis comuns, como
`verifyEmailToken` e `resetPasswordToken`, cujo valor **é** gravado no arquivo.

No `Example.bru` as credenciais são variáveis comuns porque uma variável secreta não
consegue levar um valor de exemplo no arquivo.
