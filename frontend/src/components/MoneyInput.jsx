import { Input } from '@/components/ui/input';
import { formatCurrency } from '@/lib/format';
import { MAX_DIGITS, centsToMoneyString, moneyStringToCents } from '@/lib/money';

// Campo de valor monetário "estilo banco": só dígitos, o número se forma da
// direita para a esquerda (1 → R$ 0,01 → 10 → R$ 0,10 → 100 → R$ 1,00).
//
// Controlado: `value` é a string no formato canônico da API ("1234.56") ou ''
// quando nada foi digitado; `onChange` recebe a string nova. Assim o estado do
// react-hook-form já guarda exatamente o que vai no payload, a edição recebe o
// valor da API sem conversão, e o schema continua espelhando o regex do backend.
//
// Não há useState aqui: a fonte de verdade é o `value` do formulário. Guardar
// uma cópia em estado local seria criar uma segunda verdade para dessincronizar.

function onlyDigits(text) {
  return text.replace(/\D/g, '');
}

function toDisplay(value) {
  if (!value) return '';

  // Passar pelos centavos normaliza o que vem da API ("1000", "100.5") para o
  // mesmo formato de 2 casas que o campo emite. O formatador é o mesmo da
  // exibição (lib/format.js), então o campo e a tabela mostram o valor igual.
  return formatCurrency(centsToMoneyString(moneyStringToCents(value)));
}

function MoneyInput({ value = '', onChange, ...props }) {
  const display = toDisplay(value);

  // A decisão é tomada a partir do texto novo do <input>, e não de qual tecla foi
  // apertada (onKeyDown). Teclados virtuais do Android costumam mandar
  // `key: "Unidentified"` (keyCode 229) no keydown, então um campo baseado em
  // tecla quebra justamente no celular. Comparar os dígitos de antes e de depois
  // funciona igual para teclado físico, virtual, colar e "selecionar tudo + digitar".
  function handleChange(event) {
    const rawDigits = onlyDigits(event.target.value);
    const significantDigits = rawDigits.replace(/^0+/, '');

    // Acima do limite do banco: não emitir nada. Como o componente é
    // controlado e o `value` não mudou, o React devolve o texto anterior ao campo.
    if (significantDigits.length > MAX_DIGITS) return;

    // Vazio vs. zero é decidido pela contagem de dígitos CRUA, antes de tirar os
    // zeros à esquerda: "0" digitado num campo vazio tem 1 dígito (é um zero de
    // verdade — saldo inicial R$ 0,00 é válido, RN01), enquanto um campo vazio
    // tem 0.
    if (rawDigits.length === 0) {
      onChange('');
      return;
    }

    const cents = Number(significantDigits || '0');

    // "R$ 0,00" tem 3 dígitos na tela. O Backspace deixa "R$ 0,0" (2 dígitos,
    // 0 centavos), e sem esta regra o campo voltaria para R$ 0,00 para sempre:
    // nunca chegaria ao vazio. Apagar até zerar significa esvaziar.
    if (rawDigits.length < onlyDigits(display).length && cents === 0) {
      onChange('');
      return;
    }

    onChange(centsToMoneyString(cents));
  }

  // O cursor fica sempre no fim: assim o Backspace remove sempre o último dígito,
  // como num app de banco. Uma seleção de verdade (início ≠ fim) é respeitada,
  // para "selecionar tudo e digitar por cima" continuar funcionando.
  function handleSelect(event) {
    const input = event.currentTarget;
    const end = input.value.length;

    if (input.selectionStart === input.selectionEnd && input.selectionEnd !== end) {
      input.setSelectionRange(end, end);
    }
  }

  return (
    <Input
      type="text"
      // "numeric", não "decimal": no celular abre o teclado só de dígitos, sem
      // vírgula — não há separador a digitar.
      inputMode="numeric"
      autoComplete="off"
      placeholder="R$ 0,00"
      {...props}
      value={display}
      onChange={handleChange}
      onSelect={handleSelect}
    />
  );
}

export default MoneyInput;
