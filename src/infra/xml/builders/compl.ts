import type { ObservacaoCampoProps, ObservacoesProps } from '@cte/domain/entities';
import { escapeAtributo, tag, tagGroup } from '@cte/infra/xml/xml';

function observacoes(grupo: 'ObsCont' | 'ObsFisco', itens?: ObservacaoCampoProps[]): string {
  return (itens ?? [])
    .map((o) => tagGroup(grupo, tag('xTexto', o.texto), `xCampo="${escapeAtributo(o.campo)}"`))
    .join('');
}

export function buildCompl(o: ObservacoesProps | undefined): string {
  if (!o) return '';
  return tagGroup(
    'compl',
    tag('xObs', o.observacao) +
      observacoes('ObsCont', o.contribuinte) +
      observacoes('ObsFisco', o.fisco)
  );
}
