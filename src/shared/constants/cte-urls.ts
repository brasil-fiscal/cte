import type { CTeAutorizador, CTeServiceUrls } from './cte-autorizadores';

/**
 * URLs dos webservices do CT-e 4.00 (modelo 57), por autorizador e ambiente.
 * Fonte: nfephp-org/sped-cte, storage/wscte_4.00_mod57.xml.
 */
export const CTE_URLS: Record<CTeAutorizador, { homologacao: CTeServiceUrls; producao: CTeServiceUrls }> = {
  MG: {
    homologacao: {
      recepcao: 'https://hcte.fazenda.mg.gov.br/cte/services/CTeRecepcaoSincV4',
      consulta: 'https://hcte.fazenda.mg.gov.br/cte/services/CTeConsultaV4',
      status: 'https://hcte.fazenda.mg.gov.br/cte/services/CTeStatusServicoV4',
      evento: 'https://hcte.fazenda.mg.gov.br/cte/services/CTeRecepcaoEventoV4',
      qrCode: 'https://portalcte.fazenda.mg.gov.br/portalcte/sistema/qrcode.xhtml'
    },
    producao: {
      recepcao: 'https://cte.fazenda.mg.gov.br/cte/services/CTeRecepcaoSincV4',
      consulta: 'https://cte.fazenda.mg.gov.br/cte/services/CTeConsultaV4',
      status: 'https://cte.fazenda.mg.gov.br/cte/services/CTeStatusServicoV4',
      evento: 'https://cte.fazenda.mg.gov.br/cte/services/CTeRecepcaoEventoV4',
      qrCode: 'https://portalcte.fazenda.mg.gov.br/portalcte/sistema/qrcode.xhtml'
    }
  },
  MS: {
    homologacao: {
      recepcao: 'https://homologacao.cte.ms.gov.br/ws/CTeRecepcaoSincV4',
      consulta: 'https://homologacao.cte.ms.gov.br/ws/CTeConsultaV4',
      status: 'https://homologacao.cte.ms.gov.br/ws/CTeStatusServicoV4',
      evento: 'https://homologacao.cte.ms.gov.br/ws/CTeRecepcaoEventoV4',
      qrCode: 'http://www.dfe.ms.gov.br/cte/qrcode'
    },
    producao: {
      recepcao: 'https://producao.cte.ms.gov.br/ws/CTeRecepcaoSincV4',
      consulta: 'https://producao.cte.ms.gov.br/ws/CTeConsultaV4',
      status: 'https://producao.cte.ms.gov.br/ws/CTeStatusServicoV4',
      evento: 'https://producao.cte.ms.gov.br/ws/CTeRecepcaoEventoV4',
      qrCode: 'http://www.dfe.ms.gov.br/cte/qrcode'
    }
  },
  MT: {
    homologacao: {
      recepcao: 'https://homologacao.sefaz.mt.gov.br/ctews2/services/CTeRecepcaoSincV4',
      consulta: 'https://homologacao.sefaz.mt.gov.br/ctews2/services/CTeConsultaV4',
      status: 'https://homologacao.sefaz.mt.gov.br/ctews2/services/CTeStatusServicoV4',
      evento: 'https://homologacao.sefaz.mt.gov.br/ctews2/services/CTeRecepcaoEventoV4',
      qrCode: 'https://homologacao.sefaz.mt.gov.br/cte/qrcode'
    },
    producao: {
      recepcao: 'https://cte.sefaz.mt.gov.br/ctews2/services/CTeRecepcaoSincV4',
      consulta: 'https://cte.sefaz.mt.gov.br/ctews2/services/CTeConsultaV4',
      status: 'https://cte.sefaz.mt.gov.br/ctews2/services/CTeStatusServicoV4',
      evento: 'https://cte.sefaz.mt.gov.br/ctews2/services/CTeRecepcaoEventoV4',
      qrCode: 'https://www.sefaz.mt.gov.br/cte/qrcode'
    }
  },
  PR: {
    homologacao: {
      recepcao: 'https://homologacao.cte.fazenda.pr.gov.br/cte4/CTeRecepcaoSincV4',
      consulta: 'https://homologacao.cte.fazenda.pr.gov.br/cte4/CTeConsultaV4',
      status: 'https://homologacao.cte.fazenda.pr.gov.br/cte4/CTeStatusServicoV4',
      evento: 'https://homologacao.cte.fazenda.pr.gov.br/cte4/CTeRecepcaoEventoV4',
      qrCode: 'http://www.fazenda.pr.gov.br/cte/qrcode'
    },
    producao: {
      recepcao: 'https://cte.fazenda.pr.gov.br/cte4/CTeRecepcaoSincV4',
      consulta: 'https://cte.fazenda.pr.gov.br/cte4/CTeConsultaV4',
      status: 'https://cte.fazenda.pr.gov.br/cte4/CTeStatusServicoV4',
      evento: 'https://cte.fazenda.pr.gov.br/cte4/CTeRecepcaoEventoV4',
      qrCode: 'http://www.fazenda.pr.gov.br/cte/qrcode'
    }
  },
  RS: {
    homologacao: {
      recepcao: 'https://cte-homologacao.svrs.rs.gov.br/ws/CTeRecepcaoSincV4/CTeRecepcaoSincV4.asmx',
      consulta: 'https://cte-homologacao.svrs.rs.gov.br/ws/CTeConsultaV4/CTeConsultaV4.asmx',
      status: 'https://cte-homologacao.svrs.rs.gov.br/ws/CTeStatusServicoV4/CTeStatusServicoV4.asmx',
      evento: 'https://cte-homologacao.svrs.rs.gov.br/ws/CTeRecepcaoEventoV4/CTeRecepcaoEventoV4.asmx',
      qrCode: 'https://dfe-portal.svrs.rs.gov.br/cte/qrCode'
    },
    producao: {
      recepcao: 'https://cte.svrs.rs.gov.br/ws/CTeRecepcaoSincV4/CTeRecepcaoSincV4.asmx',
      consulta: 'https://cte.svrs.rs.gov.br/ws/CTeConsultaV4/CTeConsultaV4.asmx',
      status: 'https://cte.svrs.rs.gov.br/ws/CTeStatusServicoV4/CTeStatusServicoV4.asmx',
      evento: 'https://cte.svrs.rs.gov.br/ws/CTeRecepcaoEventoV4/CTeRecepcaoEventoV4.asmx',
      qrCode: 'https://dfe-portal.svrs.rs.gov.br/cte/qrCode'
    }
  },
  SP: {
    homologacao: {
      recepcao: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeRecepcaoSincV4.asmx',
      consulta: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeConsultaV4.asmx',
      status: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeStatusServicoV4.asmx',
      evento: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeRecepcaoEventoV4.asmx',
      qrCode: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeConsulta/qrCode'
    },
    producao: {
      recepcao: 'https://nfe.fazenda.sp.gov.br/CTeWS/WS/CTeRecepcaoSincV4.asmx',
      consulta: 'https://nfe.fazenda.sp.gov.br/CTeWS/WS/CTeConsultaV4.asmx',
      status: 'https://nfe.fazenda.sp.gov.br/CTeWS/WS/CTeStatusServicoV4.asmx',
      evento: 'https://nfe.fazenda.sp.gov.br/CTeWS/WS/CTeRecepcaoEventoV4.asmx',
      qrCode: 'https://nfe.fazenda.sp.gov.br/CTeConsulta/qrCode'
    }
  },
  SVRS: {
    homologacao: {
      recepcao: 'https://cte-homologacao.svrs.rs.gov.br/ws/CTeRecepcaoSincV4/CTeRecepcaoSincV4.asmx',
      consulta: 'https://cte-homologacao.svrs.rs.gov.br/ws/CTeConsultaV4/CTeConsultaV4.asmx',
      status: 'https://cte-homologacao.svrs.rs.gov.br/ws/CTeStatusServicoV4/CTeStatusServicoV4.asmx',
      evento: 'https://cte-homologacao.svrs.rs.gov.br/ws/CTeRecepcaoEventoV4/CTeRecepcaoEventoV4.asmx',
      qrCode: 'https://dfe-portal.svrs.rs.gov.br/cte/qrCode'
    },
    producao: {
      recepcao: 'https://cte.svrs.rs.gov.br/ws/CTeRecepcaoSincV4/CTeRecepcaoSincV4.asmx',
      consulta: 'https://cte.svrs.rs.gov.br/ws/CTeConsultaV4/CTeConsultaV4.asmx',
      status: 'https://cte.svrs.rs.gov.br/ws/CTeStatusServicoV4/CTeStatusServicoV4.asmx',
      evento: 'https://cte.svrs.rs.gov.br/ws/CTeRecepcaoEventoV4/CTeRecepcaoEventoV4.asmx',
      qrCode: 'https://dfe-portal.svrs.rs.gov.br/cte/qrCode'
    }
  },
  SVSP: {
    homologacao: {
      recepcao: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeRecepcaoSincV4.asmx',
      consulta: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeConsultaV4.asmx',
      status: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeStatusServicoV4.asmx',
      evento: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeRecepcaoEventoV4.asmx',
      qrCode: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeConsulta/qrCode'
    },
    producao: {
      recepcao: 'https://nfe.fazenda.sp.gov.br/CTeWS/WS/CTeRecepcaoSincV4.asmx',
      consulta: 'https://nfe.fazenda.sp.gov.br/CTeWS/WS/CTeConsultaV4.asmx',
      status: 'https://nfe.fazenda.sp.gov.br/CTeWS/WS/CTeStatusServicoV4.asmx',
      evento: 'https://nfe.fazenda.sp.gov.br/CTeWS/WS/CTeRecepcaoEventoV4.asmx',
      qrCode: 'https://nfe.fazenda.sp.gov.br/CTeConsulta/qrCode'
    }
  }
};
