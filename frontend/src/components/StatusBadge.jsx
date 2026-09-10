// RN09: "programada" vs "realizada" é derivado da data pelo backend e chega
// pronto no campo `status` — o frontend só exibe, nunca recalcula.
//
// Programada tem contorno e cor de apoio; realizada é preenchida. A diferença é
// de peso visual, não de matiz: o selo diz respeito ao tempo, não a dinheiro, e
// usar verde/vermelho aqui competiria com o valor da linha, que é quem carrega
// a cor semântica (ver a regra de cor no cabeçalho de index.css).
function StatusBadge({ status }) {
  const scheduled = status === 'SCHEDULED';

  return (
    <span
      className={
        scheduled
          ? 'inline-block rounded-full border px-2 py-0.5 text-xs whitespace-nowrap text-muted-foreground'
          : 'inline-block rounded-full bg-muted px-2 py-0.5 text-xs whitespace-nowrap'
      }
    >
      {scheduled ? 'Programada' : 'Realizada'}
    </span>
  );
}

export default StatusBadge;
