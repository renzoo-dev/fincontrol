import { Landmark } from 'lucide-react';
import { BANK_ICONS, GLYPH_BOX } from '@/lib/bankIcons';
import { cn } from '@/lib/utils';

// Proporções herdadas da composição original da biblioteca: o fundo é um quadrado
// de canto arredondado em 15% do lado, e o glifo ocupa os 70% centrais.
const BOX = 100;
const PADDING = BOX * 0.15;
const GLYPH_SIZE = BOX - PADDING * 2;
const SCALE = GLYPH_SIZE / GLYPH_BOX;

/**
 * Ícone do banco de uma conta.
 *
 * `slug` é o `bankImg` que o backend deriva de `bankName` (backend/src/constants/banks.js),
 * nunca um valor livre do usuário — e mesmo assim um slug desconhecido cai no ícone
 * genérico em vez de quebrar. Os caminhos são renderizados como JSX de verdade, não
 * injetados como markup, então não há `dangerouslySetInnerHTML` em lugar nenhum.
 *
 * O tamanho vem do `className` (ex: `size-10`), não de uma prop em pixels: assim o
 * ícone acompanha a tipografia e o layout em vez de fixar um tamanho.
 *
 * @param {string} slug   valor de `Account.bankImg`
 * @param {string} label  nome do banco; quando ausente, o ícone é decorativo
 */
function BankIcon({ slug, label, className }) {
  const bank = BANK_ICONS[slug];

  // O "Outro" da lista de bancos não tem ícone de marca (é a opção coringa), e um
  // slug desconhecido cai aqui também. Usa os tokens do tema para acompanhar
  // claro/escuro, em vez de uma cor fixa.
  if (!bank) {
    return (
      <span
        className={cn(
          'inline-flex shrink-0 items-center justify-center rounded-[15%] bg-muted text-muted-foreground',
          className,
        )}
        role={label ? 'img' : undefined}
        aria-label={label || undefined}
        aria-hidden={label ? undefined : true}
      >
        <Landmark className="size-[60%]" strokeWidth={1.75} />
      </span>
    );
  }

  return (
    <svg
      viewBox={`0 0 ${BOX} ${BOX}`}
      className={cn('shrink-0', className)}
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
    >
      <rect width={BOX} height={BOX} rx={PADDING} fill={bank.fundo} />
      <g transform={`translate(${PADDING}, ${PADDING}) scale(${SCALE})`} fill={bank.cor}>
        {bank.paths.map((path, index) => (
          <path key={index} d={path.d} fillRule={path.fillRule} clipRule={path.clipRule} />
        ))}
      </g>
    </svg>
  );
}

export default BankIcon;
