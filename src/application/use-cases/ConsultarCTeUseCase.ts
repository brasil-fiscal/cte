import { CertificateProvider } from '@cte/contracts/CertificateProvider';
import { SefazTransport } from '@cte/contracts/SefazTransport';
import { ConsultarCTeResult, CTeEnvironment } from '@cte/core/types';
import { CTeError } from '@cte/shared/errors/CTeError';
import { SefazRejectError, extractSoapBody } from '@brasil-fiscal/core';
import { getCteUrl, ibgeToUf, CTeEnvironment as CteUrlEnvironment } from '@cte/shared/constants/cte-urls';
import {
  buildConsultaEnvelope,
  parseConsultaResponse,
  CONSULTA_SOAP_ACTION
} from '@cte/infra/sefaz/consulta-soap';

type ConsultarDeps = {
  readonly certificate: CertificateProvider;
  readonly transport: SefazTransport;
  readonly environment: CTeEnvironment;
};

function toCteEnv(env: CTeEnvironment): CteUrlEnvironment {
  return env === 'homologation' ? 'homologacao' : 'producao';
}

export class ConsultarCTeUseCase {
  constructor(private readonly deps: ConsultarDeps) {}

  async execute(chaveAcesso: string): Promise<ConsultarCTeResult> {
    this.validateChave(chaveAcesso);

    const { certificate, transport, environment } = this.deps;
    const uf = ibgeToUf(chaveAcesso.substring(0, 2));
    const cteEnv = toCteEnv(environment);
    const tpAmb: '1' | '2' = environment === 'production' ? '1' : '2';

    const url = getCteUrl(uf, cteEnv, 'CTeConsultaProtocolo');
    const envelope = buildConsultaEnvelope(chaveAcesso, tpAmb);

    const cert = await certificate.load();

    const response = await transport.send({
      url,
      soapAction: CONSULTA_SOAP_ACTION,
      xml: envelope,
      pfx: cert.pfx,
      password: cert.password
    });

    const body = extractSoapBody(response.xml);
    const result = parseConsultaResponse(body);

    if (result.cStat === '100' || result.cStat === '101') {
      return {
        codigoStatus: result.cStat,
        motivo: result.xMotivo,
        protocolo: result.nProt,
        dataAutorizacao: result.dhRecbto ? new Date(result.dhRecbto) : undefined
      };
    }

    throw new SefazRejectError(result.cStat, result.xMotivo, uf);
  }

  private validateChave(chave: string): void {
    if (!/^\d{44}$/.test(chave)) {
      throw new CTeError(
        `Chave de acesso invalida: deve ter 44 digitos numericos, recebeu "${chave}"`
      );
    }
  }
}
