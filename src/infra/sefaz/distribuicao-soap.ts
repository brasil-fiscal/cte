import { gunzipSync } from 'node:zlib';
import { CTeError } from '@cte/shared/errors/CTeError';

const CTE_NAMESPACE = 'http://www.portalfiscal.inf.br/cte';
const WSDL_NAMESPACE = `${CTE_NAMESPACE}/wsdl/CTeDistribuicaoDFe`;

/**
 * SOAPAction e namespace confirmados por WSDL real e por chamada real (ver
 * cte-an-urls.ts). A versao do XML de negocio (`distDFeInt`) e' "1.00" para
 * CT-e — diferente da NF-e, que usa "1.01". Usar "1.01" aqui causa rejeicao
 * cStat 239 "versao do arquivo xml nao e suportada" (confirmado no teste).
 */
export const DISTRIBUICAO_SOAP_ACTION = `${WSDL_NAMESPACE}/cteDistDFeInteresse`;

const DIST_DFE_INT_VERSAO = '1.00';

/**
 * Monta envelope SOAP para consulta por ultimo NSU (distNSU).
 */
export function buildDistNSUEnvelope(
  cnpj: string,
  cUFAutor: string,
  tpAmb: '1' | '2',
  ultNSU: string
): string {
  const nsuPadded = ultNSU.padStart(15, '0');

  return [
    '<soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema">',
    '<soap:Body>',
    `<cteDistDFeInteresse xmlns="${WSDL_NAMESPACE}">`,
    '<cteDadosMsg>',
    `<distDFeInt versao="${DIST_DFE_INT_VERSAO}" xmlns="${CTE_NAMESPACE}">`,
    `<tpAmb>${tpAmb}</tpAmb>`,
    `<cUFAutor>${cUFAutor}</cUFAutor>`,
    `<CNPJ>${cnpj}</CNPJ>`,
    `<distNSU><ultNSU>${nsuPadded}</ultNSU></distNSU>`,
    '</distDFeInt>',
    '</cteDadosMsg>',
    '</cteDistDFeInteresse>',
    '</soap:Body>',
    '</soap:Envelope>'
  ].join('');
}

export type DFeDocument = {
  readonly nsu: string;
  readonly schema: string;
  readonly xml: string;
};

export type DistribuicaoResult = {
  readonly cStat: string;
  readonly xMotivo: string;
  readonly ultNSU: string;
  readonly maxNSU: string;
  readonly documentos: readonly DFeDocument[];
};

/**
 * Parseia a resposta do servico CTeDistribuicaoDFe.
 *
 * O parsing de `docZip` (documento individual, base64+GZip) segue o mesmo
 * formato documentado na NT 2015.002, compartilhado entre NFe/CTe/MDFe —
 * ainda nao observado com um `docZip` real nesta validacao (a consulta de
 * teste nao tinha documentos pendentes de distribuicao para o CNPJ usado),
 * mas a estrutura do envelope de resposta (`retDistDFeInt`, `cStat`,
 * `ultNSU`, `maxNSU`) foi confirmada contra a SEFAZ real.
 */
export function parseDistribuicaoResponse(body: string): DistribuicaoResult {
  const cStat = extractTag(body, 'cStat');
  if (!cStat) {
    throw new CTeError('Resposta de distribuicao sem cStat');
  }

  const xMotivo = extractTag(body, 'xMotivo') ?? 'Motivo desconhecido';
  const ultNSU = extractTag(body, 'ultNSU') ?? '000000000000000';
  const maxNSU = extractTag(body, 'maxNSU') ?? '000000000000000';

  const documentos: DFeDocument[] = [];
  const docZipRegex = /<docZip\s+NSU="(\d+)"\s+schema="([^"]+)"[^>]*>([^<]+)<\/docZip>/g;
  let match: RegExpExecArray | null;

  while ((match = docZipRegex.exec(body)) !== null) {
    const nsu = match[1];
    const schema = match[2];
    const base64Content = match[3];

    try {
      const xml = decompressDocZip(base64Content);
      documentos.push({ nsu, schema, xml });
    } catch {
      documentos.push({
        nsu,
        schema,
        xml: `<erro>Falha ao descompactar documento NSU ${nsu}</erro>`
      });
    }
  }

  return { cStat, xMotivo, ultNSU, maxNSU, documentos };
}

/**
 * Descompacta um docZip (base64 + GZip) para XML.
 */
export function decompressDocZip(base64Content: string): string {
  const buffer = Buffer.from(base64Content, 'base64');
  const decompressed = gunzipSync(buffer);
  return decompressed.toString('utf-8');
}

function extractTag(xml: string, tag: string): string | null {
  const match = xml.match(new RegExp(`<${tag}>([^<]*)</${tag}>`));
  return match ? match[1] : null;
}
