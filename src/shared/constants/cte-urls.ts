import { CTeError } from '@cte/shared/errors/CTeError';

export type CTeService = 'CTeStatusServico' | 'CTeConsultaProtocolo' | 'CTeRecepcaoEvento';

export type CTeEnvironment = 'homologacao' | 'producao';

/**
 * Autorizadores de CT-e. Tabela de autorizadores por UF e' distinta da NF-e
 * (nem todo estado que tem webservice proprio de NFe tem o mesmo host para
 * CTe, e vice-versa) — nao reaproveitar `sefaz-urls.ts` do lib-nfe.
 *
 * Cobertura das 27 UFs:
 * - SVRS: AC, AL, AM, BA, CE, DF, ES, GO, MA, PA, PB, PI, RJ, RN, RO, RS, SC,
 *   SE, TO (RS incluido no SVRS pois nenhuma pesquisa encontrou host proprio
 *   de CT-e para RS distinto do SVRS — diferente da NF-e, onde RS tem host
 *   proprio `sefazrs.rs.gov.br` separado do SVRS `svrs.rs.gov.br`)
 * - SP (inclui o grupo "SVSP"): AP, PE, RR, SP — confirmado com teste real
 *   (consulta de CT-e emitido por SEFAZ-PE contra o host proprio de SP
 *   retornou resposta de negocio valida, nao erro de rota/schema — ver
 *   comentario em AUTORIZADOR_URLS). O "SVSP" (Sefaz Virtual de Sao Paulo)
 *   nao e' um host separado: reaproveita a mesma infraestrutura de SP.
 * - Webservice proprio: MG, MS, MT, PR
 */
export type Autorizador = 'SVRS' | 'MG' | 'MS' | 'MT' | 'PR' | 'SP';

type ServiceUrls = {
  readonly [service in CTeService]: string;
};

type AutorizadorUrls = {
  readonly [env in CTeEnvironment]: ServiceUrls;
};

/**
 * Mapeamento de UF para autorizador do CT-e. Cobre as 27 UFs — ver nivel de
 * confianca de cada URL nos comentarios de `AUTORIZADOR_URLS` abaixo.
 */
export const UF_AUTORIZADOR: Record<string, Autorizador> = {
  AC: 'SVRS',
  AL: 'SVRS',
  AM: 'SVRS',
  AP: 'SP',
  BA: 'SVRS',
  CE: 'SVRS',
  DF: 'SVRS',
  ES: 'SVRS',
  GO: 'SVRS',
  MA: 'SVRS',
  MG: 'MG',
  MS: 'MS',
  MT: 'MT',
  PA: 'SVRS',
  PB: 'SVRS',
  PE: 'SP',
  PI: 'SVRS',
  PR: 'PR',
  RJ: 'SVRS',
  RN: 'SVRS',
  RO: 'SVRS',
  RR: 'SP',
  RS: 'SVRS',
  SC: 'SVRS',
  SE: 'SVRS',
  SP: 'SP',
  TO: 'SVRS'
};

/**
 * URLs dos webservices de CT-e (v4.00) por autorizador e ambiente.
 *
 * Nivel de confianca por autorizador (revisar periodicamente, hosts de SEFAZ
 * mudam sem aviso):
 * - SVRS: **confirmado por WSDL real** (`?wsdl` contra o host de homologacao,
 *   autenticado com certificado A1 real — os 3 servicos retornaram 200 com o
 *   WSDL). Producao confirmada contra a documentacao oficial do SVRS
 *   (dfe-portal.svrs.rs.gov.br/Cte/Servicos), mesmo padrao de path trocando
 *   so' o subdominio. Path e' `ws/{Servico}V4/{Servico}V4.asmx` — uma
 *   pesquisa anterior havia encontrado `ws/ctestatusservico/CteStatusServico.asmx`
 *   (sem "V4", casing diferente), que se mostrou **incorreto** (404) no teste
 *   real; corrigido nesta validacao.
 * - SP, PR, MG: confirmados via fetch direto das paginas oficiais da SEFAZ
 *   (portal.fazenda.sp.gov.br, sped.fazenda.pr.gov.br,
 *   portalsped.fazenda.mg.gov.br) — maior nivel de confianca desta tabela.
 *   O host de SP tambem atende AP/PE/RR (grupo "SVSP") — confirmado com
 *   teste real: consulta de um CT-e emitido pela SEFAZ-PE contra
 *   `nfe.fazenda.sp.gov.br/CTeWS/WS/CTeConsultaV4.asmx` retornou `cStat 731`
 *   ("Consulta a uma Chave de Acesso muito antiga") — uma rejeicao de
 *   negocio legitima, nao um erro de rota/schema, confirmando que a SEFAZ-SP
 *   reconhece e processa chaves de PE nesse mesmo endpoint.
 * - MS: confirmado por busca (nao fetch direto da pagina, que redireciona
 *   para uma landing page sem o detalhe tecnico) — padrao consistente
 *   `ws/CTeXxxV4` em homologacao e producao. CTeRecepcaoEvento de producao
 *   nao apareceu explicitamente na busca; inferido por simetria com
 *   homologacao (mesmo padrao de path, so' troca o subdominio).
 * - MT: **ATENCAO, confianca baixa**. A pagina oficial (sefaz.mt.gov.br)
 *   retornou CTeStatusServico/CTeConsultaProtocolo em `ctews/services/...`
 *   (sem sufixo de versao), mas uma busca separada encontrou
 *   `ctews2/services/CteRecepcaoEvento` para o mesmo autorizador — o sufixo
 *   "2" e a ausencia de "V4" no primeiro grupo sugerem que a pagina oficial
 *   pode estar desatualizada (referenciando ainda a v3, desativada em
 *   fev/2024) e que o path correto para v4 seja `ctews2` em todos os
 *   servicos. CONFIRMAR contra o WSDL real (`?wsdl`) antes de usar em
 *   producao. CTeRecepcaoEvento de homologacao nao foi encontrado; inferido
 *   por simetria com producao.
 */
export const AUTORIZADOR_URLS: Record<Autorizador, AutorizadorUrls> = {
  SVRS: {
    homologacao: {
      CTeStatusServico:
        'https://cte-homologacao.svrs.rs.gov.br/ws/CTeStatusServicoV4/CTeStatusServicoV4.asmx',
      CTeConsultaProtocolo:
        'https://cte-homologacao.svrs.rs.gov.br/ws/CTeConsultaV4/CTeConsultaV4.asmx',
      CTeRecepcaoEvento:
        'https://cte-homologacao.svrs.rs.gov.br/ws/CTeRecepcaoEventoV4/CTeRecepcaoEventoV4.asmx'
    },
    producao: {
      CTeStatusServico: 'https://cte.svrs.rs.gov.br/ws/CTeStatusServicoV4/CTeStatusServicoV4.asmx',
      CTeConsultaProtocolo: 'https://cte.svrs.rs.gov.br/ws/CTeConsultaV4/CTeConsultaV4.asmx',
      CTeRecepcaoEvento:
        'https://cte.svrs.rs.gov.br/ws/CTeRecepcaoEventoV4/CTeRecepcaoEventoV4.asmx'
    }
  },
  MG: {
    homologacao: {
      CTeStatusServico: 'https://hcte.fazenda.mg.gov.br/cte/services/CTeStatusServicoV4',
      CTeConsultaProtocolo: 'https://hcte.fazenda.mg.gov.br/cte/services/CTeConsultaV4',
      CTeRecepcaoEvento: 'https://hcte.fazenda.mg.gov.br/cte/services/CTeRecepcaoEventoV4'
    },
    producao: {
      CTeStatusServico: 'https://cte.fazenda.mg.gov.br/cte/services/CTeStatusServicoV4',
      CTeConsultaProtocolo: 'https://cte.fazenda.mg.gov.br/cte/services/CTeConsultaV4',
      CTeRecepcaoEvento: 'https://cte.fazenda.mg.gov.br/cte/services/CTeRecepcaoEventoV4'
    }
  },
  MS: {
    homologacao: {
      CTeStatusServico: 'https://homologacao.cte.ms.gov.br/ws/CTeStatusServicoV4',
      CTeConsultaProtocolo: 'https://homologacao.cte.ms.gov.br/ws/CTeConsultaV4',
      CTeRecepcaoEvento: 'https://homologacao.cte.ms.gov.br/ws/CTeRecepcaoEventoV4'
    },
    producao: {
      CTeStatusServico: 'https://producao.cte.ms.gov.br/ws/CTeStatusServicoV4',
      CTeConsultaProtocolo: 'https://producao.cte.ms.gov.br/ws/CTeConsultaV4',
      // Inferida por simetria com homologacao — nao apareceu explicitamente na fonte.
      CTeRecepcaoEvento: 'https://producao.cte.ms.gov.br/ws/CTeRecepcaoEventoV4'
    }
  },
  MT: {
    homologacao: {
      CTeStatusServico: 'https://homologacao.sefaz.mt.gov.br/ctews/services/CteStatusServico',
      CTeConsultaProtocolo: 'https://homologacao.sefaz.mt.gov.br/ctews/services/CteConsulta',
      // Nao encontrado para homologacao — inferido por simetria com producao
      // (troca so' o host). Confianca BAIXA, ver comentario acima da tabela.
      CTeRecepcaoEvento: 'https://homologacao.sefaz.mt.gov.br/ctews2/services/CteRecepcaoEvento'
    },
    producao: {
      CTeStatusServico: 'https://cte.sefaz.mt.gov.br/ctews/services/CteStatusServico',
      CTeConsultaProtocolo: 'https://cte.sefaz.mt.gov.br/ctews/services/CteConsulta',
      CTeRecepcaoEvento: 'https://cte.sefaz.mt.gov.br/ctews2/services/CteRecepcaoEvento'
    }
  },
  PR: {
    homologacao: {
      CTeStatusServico: 'https://homologacao.cte.fazenda.pr.gov.br/cte4/CTeStatusServicoV4',
      CTeConsultaProtocolo: 'https://homologacao.cte.fazenda.pr.gov.br/cte4/CTeConsultaV4',
      CTeRecepcaoEvento: 'https://homologacao.cte.fazenda.pr.gov.br/cte4/CTeRecepcaoEventoV4'
    },
    producao: {
      CTeStatusServico: 'https://cte.fazenda.pr.gov.br/cte4/CTeStatusServicoV4',
      CTeConsultaProtocolo: 'https://cte.fazenda.pr.gov.br/cte4/CTeConsultaV4',
      CTeRecepcaoEvento: 'https://cte.fazenda.pr.gov.br/cte4/CTeRecepcaoEventoV4'
    }
  },
  // Atende SP e tambem AP/PE/RR ("SVSP") — mesmo host, sem distincao de
  // path por UF (a UF de interesse vai no corpo da mensagem, nao na URL).
  SP: {
    homologacao: {
      CTeStatusServico: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeStatusServicoV4.asmx',
      CTeConsultaProtocolo: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeConsultaV4.asmx',
      CTeRecepcaoEvento:
        'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeRecepcaoEventoV4.asmx'
    },
    producao: {
      CTeStatusServico: 'https://nfe.fazenda.sp.gov.br/CTeWS/WS/CTeStatusServicoV4.asmx',
      CTeConsultaProtocolo: 'https://nfe.fazenda.sp.gov.br/CTeWS/WS/CTeConsultaV4.asmx',
      CTeRecepcaoEvento: 'https://nfe.fazenda.sp.gov.br/CTeWS/WS/CTeRecepcaoEventoV4.asmx'
    }
  }
};

/**
 * Mapeamento reverso: codigo IBGE da UF → sigla da UF.
 * Tabela completa (todas as 27 UFs) — nao depende da cobertura de webservices.
 */
const IBGE_TO_UF: Record<string, string> = {
  '12': 'AC',
  '27': 'AL',
  '13': 'AM',
  '16': 'AP',
  '29': 'BA',
  '23': 'CE',
  '53': 'DF',
  '32': 'ES',
  '52': 'GO',
  '21': 'MA',
  '31': 'MG',
  '50': 'MS',
  '51': 'MT',
  '15': 'PA',
  '25': 'PB',
  '26': 'PE',
  '22': 'PI',
  '41': 'PR',
  '33': 'RJ',
  '24': 'RN',
  '11': 'RO',
  '14': 'RR',
  '43': 'RS',
  '42': 'SC',
  '28': 'SE',
  '35': 'SP',
  '17': 'TO'
};

/**
 * Retorna a URL do webservice de CT-e para a UF, ambiente e servico informados.
 * Lanca CTeError se a UF ou o servico ainda nao tiverem URL confirmada.
 */
export function getCteUrl(uf: string, environment: CTeEnvironment, service: CTeService): string {
  const autorizador = UF_AUTORIZADOR[uf];
  if (!autorizador) {
    throw new CTeError(
      `UF nao configurada para CT-e: ${uf} (nenhum autorizador de webservice mapeado para esta UF)`
    );
  }

  const url = AUTORIZADOR_URLS[autorizador][environment][service];
  if (!url) {
    throw new CTeError(
      `Servico ${service} nao configurado para o autorizador ${autorizador} em ${environment}`
    );
  }

  return url;
}

/**
 * Converte codigo IBGE (2 digitos) para sigla da UF.
 */
export function ibgeToUf(codigoIbge: string): string {
  const uf = IBGE_TO_UF[codigoIbge];
  if (!uf) {
    throw new CTeError(`Codigo IBGE de UF desconhecido: ${codigoIbge}`);
  }
  return uf;
}

const UF_TO_IBGE: Record<string, string> = Object.fromEntries(
  Object.entries(IBGE_TO_UF).map(([codigo, uf]) => [uf, codigo])
);

/**
 * Converte sigla da UF para codigo IBGE (2 digitos).
 */
export function ufToIbge(uf: string): string {
  const codigo = UF_TO_IBGE[uf];
  if (!codigo) {
    throw new CTeError(`UF desconhecida: ${uf}`);
  }
  return codigo;
}
