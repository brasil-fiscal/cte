import { CTE_NAMESPACE, VERSAO_CTE } from '@cte/shared/namespace';

export type CTeOperacao =
  | 'CTeRecepcaoSincV4'
  | 'CTeConsultaV4'
  | 'CTeStatusServicoV4'
  | 'CTeRecepcaoEventoV4';

const METODO: Record<CTeOperacao, string> = {
  CTeRecepcaoSincV4: 'cteRecepcao',
  CTeConsultaV4: 'cteConsultaCT',
  CTeStatusServicoV4: 'cteStatusServicoCT',
  CTeRecepcaoEventoV4: 'cteRecepcaoEvento'
};

function namespaceWsdl(op: CTeOperacao): string {
  return `${CTE_NAMESPACE}/wsdl/${op}`;
}

export function soapAction(op: CTeOperacao): string {
  return `${namespaceWsdl(op)}/${METODO[op]}`;
}

/**
 * Envelope SOAP 1.2 com o cabecalho cteCabecMsg (cUF + versaoDados), no mesmo
 * formato do sped-cte. `dados` e o XML da mensagem ou, na recepcao, o gzip+base64.
 */
export function buildEnvelope(op: CTeOperacao, cUF: string, dados: string): string {
  const ns = namespaceWsdl(op);
  return (
    '<soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope" ' +
    'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" ' +
    'xmlns:xsd="http://www.w3.org/2001/XMLSchema">' +
    `<soap:Header><cteCabecMsg xmlns="${ns}"><cUF>${cUF}</cUF>` +
    `<versaoDados>${VERSAO_CTE}</versaoDados></cteCabecMsg></soap:Header>` +
    `<soap:Body><cteDadosMsg xmlns="${ns}">${dados}</cteDadosMsg></soap:Body>` +
    '</soap:Envelope>'
  );
}
