import { gunzipSync } from 'node:zlib';
import { CTeError } from '@cte/shared/errors/CTeError';
import { extrairElemento, valorTag } from '@cte/shared/helpers/xml-extract';
import { CTE_NAMESPACE } from '@cte/shared/namespace';

const NS_WSDL = `${CTE_NAMESPACE}/wsdl/CTeDistribuicaoDFe`;

export const SOAP_ACTION_DISTRIBUICAO = `${NS_WSDL}/cteDistDFeInteresse`;

/** distDFeInt do CT-e e versao 1.00 (a 1.01 da NF-e volta cStat 239). */
const VERSAO_DIST = '1.00';

export type DistDFeIntParams = {
  readonly tpAmb: '1' | '2';
  readonly cUFAutor: string;
  readonly cnpj: string;
  readonly ultNSU: string;
};

export function buildDistDFeInt(p: DistDFeIntParams): string {
  return (
    `<distDFeInt xmlns="${CTE_NAMESPACE}" versao="${VERSAO_DIST}">` +
    `<tpAmb>${p.tpAmb}</tpAmb><cUFAutor>${p.cUFAutor}</cUFAutor><CNPJ>${p.cnpj}</CNPJ>` +
    `<distNSU><ultNSU>${p.ultNSU.padStart(15, '0')}</ultNSU></distNSU>` +
    '</distDFeInt>'
  );
}

/** Sem cteCabecMsg: o servico do Ambiente Nacional recebe so o corpo. */
export function buildEnvelopeDistribuicao(dados: string): string {
  return (
    '<soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope" ' +
    'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" ' +
    'xmlns:xsd="http://www.w3.org/2001/XMLSchema">' +
    `<soap:Body><cteDistDFeInteresse xmlns="${NS_WSDL}"><cteDadosMsg>${dados}</cteDadosMsg>` +
    '</cteDistDFeInteresse></soap:Body></soap:Envelope>'
  );
}

export type DocumentoDistribuido = {
  readonly nsu: string;
  /** Ex.: procCTe_v4.00.xsd, procEventoCTe_v4.00.xsd. */
  readonly schema: string;
  readonly xml: string;
};

export type RetornoDistribuicao = {
  readonly cStat: string;
  readonly xMotivo: string;
  readonly ultNSU: string;
  readonly maxNSU: string;
  readonly documentos: DocumentoDistribuido[];
};

function atributo(abertura: string, nome: string): string | undefined {
  return abertura.match(new RegExp(`\\s${nome}="([^"]*)"`))?.[1];
}

export function parseRetDistDFeInt(resposta: string): RetornoDistribuicao {
  const ret = extrairElemento(resposta, 'retDistDFeInt');
  const cStat = ret ? valorTag(ret, 'cStat') : undefined;
  if (!ret || !cStat) {
    throw new CTeError('Resposta da distribuicao sem retDistDFeInt/cStat');
  }

  const documentos: DocumentoDistribuido[] = [];
  const re = /<(?:[\w-]+:)?docZip(\s[^>]*)>([^<]*)<\/(?:[\w-]+:)?docZip>/g;
  for (const m of ret.matchAll(re)) {
    const nsu = atributo(m[1], 'NSU');
    const schema = atributo(m[1], 'schema');
    if (!nsu || !schema) throw new CTeError('docZip sem NSU ou schema');
    let xml: string;
    try {
      xml = gunzipSync(Buffer.from(m[2], 'base64')).toString('utf-8');
    } catch (cause) {
      throw new CTeError(
        `Falha ao descompactar o docZip do NSU ${nsu}`,
        cause instanceof Error ? cause : undefined
      );
    }
    documentos.push({ nsu, schema, xml });
  }

  return {
    cStat,
    xMotivo: valorTag(ret, 'xMotivo') ?? '',
    ultNSU: valorTag(ret, 'ultNSU') ?? '',
    maxNSU: valorTag(ret, 'maxNSU') ?? '',
    documentos
  };
}
