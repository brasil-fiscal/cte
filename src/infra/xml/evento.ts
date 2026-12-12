import type { DocumentoProps } from '@cte/domain/entities';
import { documento, tag } from '@cte/infra/xml/xml';
import { CTE_NAMESPACE, VERSAO_CTE } from '@cte/shared/namespace';

/** 110111 cancelamento, 110110 CC-e, 610110/610111 prestacao em desacordo e seu cancelamento. */
export type TpEvento = '110111' | '110110' | '610110' | '610111';

export type EventoParams = {
  readonly chave: string;
  readonly tpAmb: '1' | '2';
  readonly autor: DocumentoProps;
  readonly tpEvento: TpEvento;
  readonly nSeqEvento: number;
  readonly dhEvento: string;
  /** XML do detalhe (evCancCTe, evCCeCTe, evPrestDesacordo...), sem namespace. */
  readonly detalhe: string;
};

export type CorrecaoProps = {
  /** grupoAlterado, ex.: 'ide', 'compl', 'infQ'. */
  readonly grupo: string;
  /** campoAlterado, ex.: 'natOp', 'xObs'. */
  readonly campo: string;
  /** valorAlterado */
  readonly valor: string;
  /** nroItemAlterado: ocorrencia do grupo, quando ele se repete. */
  readonly numeroItem?: number;
};

/** Texto literal exigido pelo XSD do evCCeCTe (versao sem acentos). */
export const X_COND_USO_CCE =
  'A Carta de Correcao e disciplinada pelo Art. 58-B do CONVENIO/SINIEF 06/89: ' +
  'Fica permitida a utilizacao de carta de correcao, para regularizacao de erro ' +
  'ocorrido na emissao de documentos fiscais relativos a prestacao de servico de ' +
  'transporte, desde que o erro nao esteja relacionado com: I - as variaveis que ' +
  'determinam o valor do imposto tais como: base de calculo, aliquota, diferenca de ' +
  'preco, quantidade, valor da prestacao;II - a correcao de dados cadastrais que ' +
  'implique mudanca do emitente, tomador, remetente ou do destinatario;III - a data ' +
  'de emissao ou de saida.';

/** Id = "ID" + tpEvento + chave + nSeqEvento (3 digitos). cOrgao = UF da chave. */
export function buildEventoCTe(p: EventoParams): string {
  const seq = String(p.nSeqEvento).padStart(3, '0');
  return (
    `<eventoCTe xmlns="${CTE_NAMESPACE}" versao="${VERSAO_CTE}">` +
    `<infEvento Id="ID${p.tpEvento}${p.chave}${seq}">` +
    tag('cOrgao', p.chave.slice(0, 2)) +
    tag('tpAmb', p.tpAmb) +
    documento(p.autor) +
    tag('chCTe', p.chave) +
    tag('dhEvento', p.dhEvento) +
    tag('tpEvento', p.tpEvento) +
    tag('nSeqEvento', seq) +
    `<detEvento versaoEvento="${VERSAO_CTE}">${p.detalhe}</detEvento>` +
    '</infEvento></eventoCTe>'
  );
}

export function buildEvCancCTe(nProt: string, xJust: string): string {
  return (
    '<evCancCTe>' +
    tag('descEvento', 'Cancelamento') +
    tag('nProt', nProt) +
    tag('xJust', xJust) +
    '</evCancCTe>'
  );
}

export function buildEvCCeCTe(correcoes: CorrecaoProps[]): string {
  const infCorrecao = correcoes
    .map(
      (c) =>
        '<infCorrecao>' +
        tag('grupoAlterado', c.grupo) +
        tag('campoAlterado', c.campo) +
        tag('valorAlterado', c.valor) +
        tag('nroItemAlterado', c.numeroItem === undefined ? undefined : String(c.numeroItem)) +
        '</infCorrecao>'
    )
    .join('');
  return (
    '<evCCeCTe>' +
    tag('descEvento', 'Carta de Correcao') +
    infCorrecao +
    tag('xCondUso', X_COND_USO_CCE) +
    '</evCCeCTe>'
  );
}

/** Evento 610110: o tomador declara que o servico foi prestado em desacordo. */
export function buildEvPrestDesacordo(xObs: string): string {
  return (
    '<evPrestDesacordo>' +
    tag('descEvento', 'Prestacao do Servico em Desacordo') +
    tag('indDesacordoOper', '1') +
    tag('xObs', xObs) +
    '</evPrestDesacordo>'
  );
}

/** Evento 610111: cancela o desacordo registrado com o protocolo informado. */
export function buildEvCancPrestDesacordo(nProtEvPrestDes: string): string {
  return (
    '<evCancPrestDesacordo>' +
    tag('descEvento', 'Cancelamento Prestacao do Servico em Desacordo') +
    tag('nProtEvPrestDes', nProtEvPrestDes) +
    '</evCancPrestDesacordo>'
  );
}
