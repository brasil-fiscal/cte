import { CTeError } from '@cte/shared/errors/CTeError';
import { buildEventoId } from '@cte/shared/helpers/evento-id';

const CTE_NAMESPACE = 'http://www.portalfiscal.inf.br/cte';

/**
 * SOAPAction confirmada por WSDL real (`?wsdl` contra o host de homologacao
 * do SVRS, autenticado com certificado A1). Faltava o sufixo "V4" no
 * namespace do servico em relacao a inferencia anterior.
 */
export const EVENTO_SOAP_ACTION = `${CTE_NAMESPACE}/wsdl/CTeRecepcaoEventoV4/cteRecepcaoEvento`;

export const TP_EVENTO_DESACORDO = '610110';
export const TP_EVENTO_CANCEL_DESACORDO = '610111';

/**
 * Documento de identificacao do tomador do servico. Exatamente um dos dois
 * campos deve estar preenchido — a SEFAZ aceita CPF como tomador de CT-e
 * desde que pessoas fisicas nao-contribuintes tambem podem ser tomadoras do
 * servico e registrar o evento de Desacordo, nao apenas CNPJ.
 */
export type DocumentoTomador = {
  readonly cnpj?: string;
  readonly cpf?: string;
};

function tagDocumentoTomador(documento: DocumentoTomador): string {
  if (documento.cnpj) return `<CNPJ>${documento.cnpj}</CNPJ>`;
  if (documento.cpf) return `<CPF>${documento.cpf}</CPF>`;
  throw new CTeError('Documento do tomador (CNPJ ou CPF) nao informado ao montar o evento');
}

/**
 * Monta XML do evento "Prestacao do Servico em Desacordo" (tpEvento 610110)
 * — SEM envelope SOAP. Precisa ser assinado antes de envolver no SOAP.
 *
 * Raiz e' <eventoCTe> (nao <evento>, diferente do padrao generico de NFe).
 */
export function buildDesacordoXml(
  chCTe: string,
  documentoTomador: DocumentoTomador,
  cOrgao: string,
  tpAmb: '1' | '2',
  dhEvento: string,
  xJust: string,
  nSeqEvento: number = 1
): string {
  const id = buildEventoId(TP_EVENTO_DESACORDO, chCTe, nSeqEvento);

  return [
    `<eventoCTe versao="4.00" xmlns="${CTE_NAMESPACE}">`,
    `<infEvento Id="${id}">`,
    `<cOrgao>${cOrgao}</cOrgao>`,
    `<tpAmb>${tpAmb}</tpAmb>`,
    tagDocumentoTomador(documentoTomador),
    `<chCTe>${chCTe}</chCTe>`,
    `<dhEvento>${dhEvento}</dhEvento>`,
    `<tpEvento>${TP_EVENTO_DESACORDO}</tpEvento>`,
    `<nSeqEvento>${nSeqEvento}</nSeqEvento>`,
    '<detEvento versao="4.00">',
    '<evPrestDesacordo>',
    `<xJust>${xJust}</xJust>`,
    '</evPrestDesacordo>',
    '</detEvento>',
    '</infEvento>',
    '</eventoCTe>'
  ].join('');
}

/**
 * Monta XML do evento "Cancelamento da Prestacao do Servico em Desacordo"
 * (tpEvento 610111) — SEM envelope SOAP. Precisa ser assinado antes de
 * envolver no SOAP.
 */
export function buildCancelDesacordoXml(
  chCTe: string,
  documentoTomador: DocumentoTomador,
  cOrgao: string,
  tpAmb: '1' | '2',
  dhEvento: string,
  nProtDesacordo: string,
  nSeqEvento: number = 1
): string {
  const id = buildEventoId(TP_EVENTO_CANCEL_DESACORDO, chCTe, nSeqEvento);

  return [
    `<eventoCTe versao="4.00" xmlns="${CTE_NAMESPACE}">`,
    `<infEvento Id="${id}">`,
    `<cOrgao>${cOrgao}</cOrgao>`,
    `<tpAmb>${tpAmb}</tpAmb>`,
    tagDocumentoTomador(documentoTomador),
    `<chCTe>${chCTe}</chCTe>`,
    `<dhEvento>${dhEvento}</dhEvento>`,
    `<tpEvento>${TP_EVENTO_CANCEL_DESACORDO}</tpEvento>`,
    `<nSeqEvento>${nSeqEvento}</nSeqEvento>`,
    '<detEvento versao="4.00">',
    '<evCancPrestDesacordo>',
    `<nProt>${nProtDesacordo}</nProt>`,
    '</evCancPrestDesacordo>',
    '</detEvento>',
    '</infEvento>',
    '</eventoCTe>'
  ].join('');
}

/**
 * Envolve XML de evento assinado em envelope SOAP para CTeRecepcaoEvento.
 */
export function wrapEventoEnvelope(signedEventoXml: string): string {
  const inner = signedEventoXml.replace(/<\?xml[^?]*\?>\s*/g, '');

  return [
    '<soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema">',
    '<soap:Body>',
    `<cteDadosMsg xmlns="${CTE_NAMESPACE}/wsdl/CTeRecepcaoEventoV4">`,
    inner,
    '</cteDadosMsg>',
    '</soap:Body>',
    '</soap:Envelope>'
  ].join('');
}

export type EventoCTeResult = {
  readonly cStat: string;
  readonly xMotivo: string;
  readonly nProt?: string;
  readonly chCTe?: string;
  readonly tpEvento?: string;
  readonly dhRegEvento?: string;
};

/**
 * Parseia resposta de CTeRecepcaoEvento (retEventoCTe).
 */
export function parseEventoResponse(body: string): EventoCTeResult {
  const retEvento = body.match(/<retEventoCTe[^>]*>([\s\S]*?)<\/retEventoCTe>/);
  const infEvento = body.match(/<infEvento[^>]*>([\s\S]*?)<\/infEvento>/);
  const source = retEvento ? retEvento[1] : infEvento ? infEvento[1] : body;

  const cStat = extractTag(source, 'cStat');
  if (!cStat) {
    throw new CTeError('Resposta de evento sem cStat');
  }

  return {
    cStat,
    xMotivo: extractTag(source, 'xMotivo') ?? 'Motivo desconhecido',
    nProt: extractTag(source, 'nProt') ?? undefined,
    chCTe: extractTag(source, 'chCTe') ?? undefined,
    tpEvento: extractTag(source, 'tpEvento') ?? undefined,
    dhRegEvento: extractTag(source, 'dhRegEvento') ?? undefined
  };
}

function extractTag(xml: string, tag: string): string | null {
  const match = xml.match(new RegExp(`<${tag}>([^<]*)</${tag}>`));
  return match ? match[1] : null;
}
