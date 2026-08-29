import { CertificateProvider } from '@cte/contracts/CertificateProvider';
import { SefazTransport } from '@cte/contracts/SefazTransport';
import { StatusServicoResult, CTeEnvironment } from '@cte/core/types';
import { CTeError } from '@cte/shared/errors/CTeError';
import { SefazRejectError, extractSoapBody } from '@brasil-fiscal/core';
import {
  getCteUrl,
  ufToIbge,
  CTeEnvironment as CteUrlEnvironment
} from '@cte/shared/constants/cte-urls';
import {
  buildStatusServicoEnvelope,
  parseStatusServicoResponse,
  STATUS_SERVICO_SOAP_ACTION
} from '@cte/infra/sefaz/status-servico-soap';

type StatusServicoDeps = {
  readonly certificate: CertificateProvider;
  readonly transport: SefazTransport;
  readonly environment: CTeEnvironment;
};

function toCteEnv(env: CTeEnvironment): CteUrlEnvironment {
  return env === 'homologation' ? 'homologacao' : 'producao';
}

export class StatusServicoUseCase {
  constructor(private readonly deps: StatusServicoDeps) {}

  async execute(uf: string): Promise<StatusServicoResult> {
    this.validateUf(uf);

    const { certificate, transport, environment } = this.deps;
    const cteEnv = toCteEnv(environment);
    const tpAmb: '1' | '2' = environment === 'production' ? '1' : '2';
    const cUF = ufToIbge(uf);

    const url = getCteUrl(uf, cteEnv, 'CTeStatusServico');
    const envelope = buildStatusServicoEnvelope(cUF, tpAmb);

    const cert = await certificate.load();

    const response = await transport.send({
      url,
      soapAction: STATUS_SERVICO_SOAP_ACTION,
      xml: envelope,
      pfx: cert.pfx,
      password: cert.password
    });

    const body = extractSoapBody(response.xml);
    const result = parseStatusServicoResponse(body);

    // 107 = Em Operacao, 108 = Paralisado Momentaneamente, 109 = Paralisado
    // sem Previsao — todos sao respostas VALIDAS do servico, descrevendo o
    // estado real da SEFAZ, nao uma rejeicao da requisicao. Diferente de
    // ConsultarCTeUseCase/DesacordoCTeUseCase (onde cStat fora do esperado e'
    // de fato uma falha de processamento), aqui o proprio objetivo do use
    // case e' informar esse estado — lancar excecao para "servico pausado"
    // obrigaria quem so' quer checar disponibilidade a fazer try/catch.
    if (result.cStat === '107' || result.cStat === '108' || result.cStat === '109') {
      return {
        codigoStatus: result.cStat,
        motivo: result.xMotivo,
        emOperacao: result.cStat === '107',
        cUF: result.cUF,
        dataConsulta: result.dhRecbto ? new Date(result.dhRecbto) : undefined,
        tempoMedioResposta: result.tMed
      };
    }

    throw new SefazRejectError(result.cStat, result.xMotivo, uf);
  }

  private validateUf(uf: string): void {
    if (!/^[A-Z]{2}$/.test(uf)) {
      throw new CTeError(`UF invalida: deve ter 2 letras maiusculas, recebeu "${uf}"`);
    }
  }
}
