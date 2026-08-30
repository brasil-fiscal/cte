import { CTeError } from '@cte/shared/errors/CTeError';

export type CteAnService = 'CTeDistribuicaoDFe';
export type CteAnEnvironment = 'homologacao' | 'producao';

/**
 * URLs do Ambiente Nacional (AN) do CT-e. Distribuicao de DF-e (NT 2015.002)
 * e' um servico nacional, nao segue o modelo UF → Autorizador (diferente de
 * CTeStatusServico/CTeConsultaProtocolo/CTeRecepcaoEvento, que sao por UF).
 *
 * **Confirmado por WSDL real** (`?wsdl` contra os dois hosts, autenticado com
 * certificado A1) e por chamada real (`cteDistDFeInteresse` retornou cStat
 * 137 "Nenhum documento localizado" em homologacao — resposta de negocio
 * valida, nao erro de schema/URL).
 */
const AN_URLS: Record<CteAnEnvironment, Record<CteAnService, string>> = {
  homologacao: {
    CTeDistribuicaoDFe: 'https://hom1.cte.fazenda.gov.br/CTeDistribuicaoDFe/CTeDistribuicaoDFe.asmx'
  },
  producao: {
    CTeDistribuicaoDFe: 'https://www1.cte.fazenda.gov.br/CTeDistribuicaoDFe/CTeDistribuicaoDFe.asmx'
  }
};

/**
 * Retorna a URL do servico nacional (AN) do CT-e para o ambiente informado.
 */
export function getCteAnUrl(environment: CteAnEnvironment, service: CteAnService): string {
  const url = AN_URLS[environment][service];
  if (!url) {
    throw new CTeError(`Servico ${service} nao configurado para ambiente ${environment}`);
  }
  return url;
}
