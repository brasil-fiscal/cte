import type { CTeAmbiente } from './cte-autorizadores';

/**
 * CTeDistribuicaoDFe e servico do Ambiente Nacional, nao do autorizador da UF.
 * URLs confirmadas por WSDL e chamada real (cStat 137) em homologacao e producao
 * por Max Souza (PR #1 do brasil-fiscal/cte).
 */
export const CTE_DISTRIBUICAO_URL: Readonly<Record<CTeAmbiente, string>> = {
  homologacao: 'https://hom1.cte.fazenda.gov.br/CTeDistribuicaoDFe/CTeDistribuicaoDFe.asmx',
  producao: 'https://www1.cte.fazenda.gov.br/CTeDistribuicaoDFe/CTeDistribuicaoDFe.asmx'
};
