import { CTeError } from '@cte/shared/errors/CTeError';

const CTE_NAMESPACE = 'http://www.portalfiscal.inf.br/cte';

/**
 * SOAPAction confirmada por WSDL real (`?wsdl` contra o host de homologacao
 * do SVRS, autenticado com certificado A1). Namespace do servico e'
 * `CTeStatusServicoV4`, nao `CteStatusServico` como versoes anteriores desta
 * lib assumiam por inferencia — o "V4" e a capitalizacao ("CTe", nao "Cte")
 * fazem parte do path real.
 */
export const STATUS_SERVICO_SOAP_ACTION = `${CTE_NAMESPACE}/wsdl/CTeStatusServicoV4/cteStatusServicoCT`;

/**
 * Monta envelope SOAP para consulta de status do servico (CTeStatusServico).
 */
export function buildStatusServicoEnvelope(cUF: string, tpAmb: '1' | '2'): string {
  return [
    '<soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema">',
    '<soap:Body>',
    `<cteDadosMsg xmlns="${CTE_NAMESPACE}/wsdl/CTeStatusServicoV4">`,
    `<consStatServCTe versao="4.00" xmlns="${CTE_NAMESPACE}">`,
    `<tpAmb>${tpAmb}</tpAmb>`,
    `<cUF>${cUF}</cUF>`,
    '<xServ>STATUS</xServ>',
    '</consStatServCTe>',
    '</cteDadosMsg>',
    '</soap:Body>',
    '</soap:Envelope>'
  ].join('');
}

export type StatusServicoResponse = {
  readonly cStat: string;
  readonly xMotivo: string;
  readonly cUF?: string;
  readonly dhRecbto?: string;
  readonly tMed?: string;
};

/**
 * Parseia a resposta de CTeStatusServico (retConsStatServCTe).
 */
export function parseStatusServicoResponse(body: string): StatusServicoResponse {
  const ret = body.match(/<retConsStatServCTe[^>]*>([\s\S]*?)<\/retConsStatServCTe>/);
  const source = ret ? ret[1] : body;

  const cStat = extractTag(source, 'cStat');
  if (!cStat) {
    throw new CTeError('Resposta de status do servico sem cStat');
  }

  return {
    cStat,
    xMotivo: extractTag(source, 'xMotivo') ?? 'Motivo desconhecido',
    cUF: extractTag(source, 'cUF') ?? undefined,
    dhRecbto: extractTag(source, 'dhRecbto') ?? undefined,
    tMed: extractTag(source, 'tMed') ?? undefined
  };
}

function extractTag(xml: string, tag: string): string | null {
  const match = xml.match(new RegExp(`<${tag}>([^<]*)</${tag}>`));
  return match ? match[1] : null;
}
