import { z } from 'zod';

// Espelham backend/src/schemas/auth.schema.js. A validação do cliente serve
// para dar resposta imediata; a que vale continua sendo a do backend
// (docs/06-seguranca.md). Mesmo major de zod dos dois lados, então a sintaxe
// não diverge.
//
// Os schemas de login e cadastro seguem declarados dentro das próprias páginas,
// onde já estavam. Estes três nasceram aqui porque `password` de redefinição
// repete a regra de `confirmPassword`, e o arquivo evita a terceira cópia.

const forgotPasswordSchema = z.object({
  email: z.email('E-mail inválido'),
});

const resetPasswordSchema = z
  .object({
    password: z.string().min(8, 'Senha deve ter no mínimo 8 caracteres'),
    confirmPassword: z.string().min(1, 'Confirme a nova senha'),
  })
  // `confirmPassword` não existe no backend: é só conferência de digitação, e
  // não é enviada. Existe porque quem erra a nova senha sem perceber fica
  // trancado fora da conta — e o caminho de volta é justamente este fluxo.
  .refine((values) => values.password === values.confirmPassword, {
    message: 'As senhas não conferem',
    path: ['confirmPassword'],
  });

export { forgotPasswordSchema, resetPasswordSchema };
