import { CTeError } from '@cte/shared/errors/CTeError';

const CTE_NAMESPACE = 'http://www.portalfiscal.inf.br/cte';

/**
 * SOAPAction confirmada por fonte direta:
 * http://www.portalfiscal.inf.br/cte/wsdl/CTeConsultaProtocolo/CTeConsultaCT
 */
export const CONSULTA_SOAP_ACTION = `${CTE_NAMESPACE}/wsdl/CTeConsultaProtocolo/CTeConsultaCT`;

/**
 * Monta envelope SOAP para consulta de CT-e por chave de acesso
 * (CTeConsultaProtocolo).
 */
export function buildConsultaEnvelope(chaveAcesso: string, tpAmb: '1' | '2'): string {
  return [
    '<soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema">',
    '<soap:Body>',
    `<cteDadosMsg xmlns="${CTE_NAMESPACE}/wsdl/CTeConsultaProtocolo">`,
    `<consSitCTe versao="4.00" xmlns="${CTE_NAMESPACE}">`,
    `<tpAmb>${tpAmb}</tpAmb>`,
    '<xServ>CONSULTAR</xServ>',
    `<chCTe>${chaveAcesso}</chCTe>`,
    '</consSitCTe>',
    '</cteDadosMsg>',
    '</soap:Body>',
    '</soap:Envelope>'
  ].join('');
}

export type ConsultaResponse = {
  readonly cStat: string;
  readonly xMotivo: string;
  readonly nProt?: string;
  readonly dhRecbto?: string;
};

/**
 * Parseia a resposta de CTeConsultaProtocolo (retConsSitCTe).
 * Extrai campos do <protCTe> quando presente, senao do corpo direto.
 */
export function parseConsultaResponse(body: string): ConsultaResponse {
  const protCTe = body.match(/<protCTe[^>]*>([\s\S]*?)<\/protCTe>/);
  const source = protCTe ? protCTe[1] : body;

  const cStat = extractTag(source, 'cStat');
  if (!cStat) {
    throw new CTeError('Resposta de consulta sem cStat');
  }

  return {
    cStat,
    xMotivo: extractTag(source, 'xMotivo') ?? 'Motivo desconhecido',
    nProt: extractTag(source, 'nProt') ?? undefined,
    dhRecbto: extractTag(source, 'dhRecbto') ?? undefined
  };
}

function extractTag(xml: string, tag: string): string | null {
  const match = xml.match(new RegExp(`<${tag}>([^<]*)</${tag}>`));
  return match ? match[1] : null;
}
