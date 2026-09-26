import type {
  EmitenteProps,
  EnderecoProps,
  ParticipanteProps,
  TomadorProps
} from '@cte/domain/entities';
import { documento, tag, tagGroup } from '@cte/infra/xml/xml';

type GrupoParticipante = 'rem' | 'exped' | 'receb' | 'dest';

const TAG_ENDERECO: Record<GrupoParticipante, string> = {
  rem: 'enderReme',
  exped: 'enderExped',
  receb: 'enderReceb',
  dest: 'enderDest'
};

const CODIGO_TOMA3 = {
  remetente: '0',
  expedidor: '1',
  recebedor: '2',
  destinatario: '3'
} as const;

/** TEndereco: xLgr, nro, xCpl, xBairro, cMun, xMun, CEP, UF, cPais, xPais. */
export function buildEndereco(grupo: string, e: EnderecoProps): string {
  return tagGroup(
    grupo,
    tag('xLgr', e.logradouro) +
      tag('nro', e.numero) +
      tag('xCpl', e.complemento) +
      tag('xBairro', e.bairro) +
      tag('cMun', e.codigoMunicipio) +
      tag('xMun', e.municipio) +
      tag('CEP', e.cep) +
      tag('UF', e.uf) +
      tag('cPais', e.codigoPais) +
      tag('xPais', e.pais)
  );
}

export function buildEmit(e: EmitenteProps): string {
  const end = e.endereco;
  const enderEmit = tagGroup(
    'enderEmit',
    tag('xLgr', end.logradouro) +
      tag('nro', end.numero) +
      tag('xCpl', end.complemento) +
      tag('xBairro', end.bairro) +
      tag('cMun', end.codigoMunicipio) +
      tag('xMun', end.municipio) +
      tag('CEP', end.cep) +
      tag('UF', end.uf) +
      tag('fone', e.telefone)
  );
  return tagGroup(
    'emit',
    documento(e) +
      tag('IE', e.inscricaoEstadual) +
      tag('IEST', e.inscricaoEstadualST) +
      tag('xNome', e.razaoSocial) +
      tag('xFant', e.nomeFantasia) +
      enderEmit +
      tag('CRT', String(e.crt))
  );
}

/** rem tem xFant; exped, receb e dest nao. */
export function buildParticipante(grupo: GrupoParticipante, p: ParticipanteProps): string {
  return tagGroup(
    grupo,
    documento(p) +
      tag('IE', p.inscricaoEstadual) +
      tag('xNome', p.nome) +
      (grupo === 'rem' ? tag('xFant', p.nomeFantasia) : '') +
      tag('fone', p.telefone) +
      buildEndereco(TAG_ENDERECO[grupo], p.endereco) +
      tag('email', p.email)
  );
}

export function buildToma(t: TomadorProps): string {
  if (t.tipo !== 'outros') {
    return tagGroup('toma3', tag('toma', CODIGO_TOMA3[t.tipo]));
  }
  return tagGroup(
    'toma4',
    tag('toma', '4') +
      documento(t) +
      tag('IE', t.inscricaoEstadual) +
      tag('xNome', t.nome) +
      tag('xFant', t.nomeFantasia) +
      tag('fone', t.telefone) +
      buildEndereco('enderToma', t.endereco) +
      tag('email', t.email)
  );
}
