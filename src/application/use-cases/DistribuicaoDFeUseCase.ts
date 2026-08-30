import { CertificateProvider } from '@cte/contracts/CertificateProvider';
import { SefazTransport } from '@cte/contracts/SefazTransport';
import { CTeEnvironment } from '@cte/core/types';
import { CTeError } from '@cte/shared/errors/CTeError';
import { SefazRejectError, extractSoapBody } from '@brasil-fiscal/core';
import { getCteAnUrl, CteAnEnvironment } from '@cte/shared/constants/cte-an-urls';
import { ufToIbge } from '@cte/shared/constants/cte-urls';
import {
  buildDistNSUEnvelope,
  parseDistribuicaoResponse,
  DISTRIBUICAO_SOAP_ACTION,
  DistribuicaoResult
} from '@cte/infra/sefaz/distribuicao-soap';

export type { DistribuicaoResult } from '@cte/infra/sefaz/distribuicao-soap';
export type { DFeDocument } from '@cte/infra/sefaz/distribuicao-soap';

type DistribuicaoDeps = {
  readonly certificate: CertificateProvider;
  readonly transport: SefazTransport;
  readonly environment: CTeEnvironment;
};

function toAnEnv(env: CTeEnvironment): CteAnEnvironment {
  return env === 'homologation' ? 'homologacao' : 'producao';
}

function toTpAmb(env: CTeEnvironment): '1' | '2' {
  return env === 'production' ? '1' : '2';
}

export class DistribuicaoDFeUseCase {
  constructor(private readonly deps: DistribuicaoDeps) {}

  /**
   * Consulta CT-e's e demais documentos de interesse do CNPJ a partir de um
   * NSU (Numero Sequencial Unico). Retorna ate 50 documentos por chamada —
   * use `ultNSU` do resultado como `ultNSU` da proxima chamada para paginar.
   * Passe `ultNSU: '0'` (padrao) para comecar do zero.
   */
  async consultarPorNSU(
    cnpj: string,
    uf: string,
    ultNSU: string = '0'
  ): Promise<DistribuicaoResult> {
    this.validateCnpj(cnpj);
    const cUFAutor = ufToIbge(uf);
    const anEnv = toAnEnv(this.deps.environment);
    const tpAmb = toTpAmb(this.deps.environment);

    const url = getCteAnUrl(anEnv, 'CTeDistribuicaoDFe');
    const envelope = buildDistNSUEnvelope(cnpj, cUFAutor, tpAmb, ultNSU);

    const cert = await this.deps.certificate.load();

    const response = await this.deps.transport.send({
      url,
      soapAction: DISTRIBUICAO_SOAP_ACTION,
      xml: envelope,
      pfx: cert.pfx,
      password: cert.password
    });

    const body = extractSoapBody(response.xml);
    const result = parseDistribuicaoResponse(body);

    // 137 = nenhum documento localizado, 138 = documentos localizados
    if (result.cStat === '137' || result.cStat === '138') {
      return result;
    }

    throw new SefazRejectError(result.cStat, result.xMotivo, uf);
  }

  private validateCnpj(cnpj: string): void {
    if (!/^\d{14}$/.test(cnpj)) {
      throw new CTeError(`CNPJ invalido: deve ter 14 digitos numericos, recebeu "${cnpj}"`);
    }
  }
}
