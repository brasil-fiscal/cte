import { createHash } from 'node:crypto';
import type { DocumentoProps, ResponsavelTecnicoProps } from '@cte/domain/entities';
import { documento, tag, tagGroup } from '@cte/infra/xml/xml';

export function buildAutXML(lista: DocumentoProps[] | undefined): string {
  return (lista ?? []).map((a) => tagGroup('autXML', documento(a))).join('');
}

/** hashCSRT = base64(SHA-1(CSRT + chave de acesso)), igual ao nfe. */
export function buildInfRespTec(r: ResponsavelTecnicoProps | undefined, chave: string): string {
  if (!r) return '';
  const csrt =
    r.idCSRT && r.csrt
      ? tag('idCSRT', r.idCSRT) +
        tag('hashCSRT', createHash('sha1').update(r.csrt + chave, 'utf8').digest('base64'))
      : '';
  return tagGroup(
    'infRespTec',
    tag('CNPJ', r.cnpj) +
      tag('xContato', r.contato) +
      tag('email', r.email) +
      tag('fone', r.telefone) +
      csrt
  );
}
