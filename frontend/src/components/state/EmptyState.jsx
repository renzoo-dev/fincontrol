import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';

/**
 * Tela sem dados.
 *
 * Vazio é convite a agir, não aviso de ausência: por isso `action` (normalmente o
 * botão que cria o primeiro registro) fica dentro do próprio bloco, e a descrição
 * diz o que fazer em vez de repetir que não há nada.
 *
 * @param {import('react').ElementType} icon  ícone do Lucide
 * @param {string} title                      o que ainda não existe
 * @param {string} description                o que fazer a respeito
 * @param {import('react').ReactNode} action  botão da ação primária
 */
function EmptyState({ icon: Icon, title, description, action, className }) {
  return (
    <Empty className={className}>
      <EmptyHeader>
        {Icon && (
          <EmptyMedia variant="icon">
            <Icon aria-hidden="true" />
          </EmptyMedia>
        )}
        <EmptyTitle>{title}</EmptyTitle>
        {description && <EmptyDescription>{description}</EmptyDescription>}
      </EmptyHeader>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  );
}

export default EmptyState;
