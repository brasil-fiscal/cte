import type { PrestacaoProps } from '@cte/domain/entities';
import { dec2, tag, tagGroup } from '@cte/infra/xml/xml';

export function buildVPrest(p: PrestacaoProps): string {
  const componentes = (p.componentes ?? [])
    .map((c) => tagGroup('Comp', tag('xNome', c.nome) + tag('vComp', dec2(c.valor))))
    .join('');
  return tagGroup(
    'vPrest',
    tag('vTPrest', dec2(p.valorTotal)) + tag('vRec', dec2(p.valorReceber)) + componentes
  );
}
