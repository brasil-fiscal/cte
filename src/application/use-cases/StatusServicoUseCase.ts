import type { CTeDeps } from '@cte/application/deps';
import { tpAmbDe } from '@cte/application/deps';
import type { StatusServicoResult } from '@cte/core/types';
import { assertValido } from '@cte/infra/schema/assertValido';
import { buildEnvelope, soapAction } from '@cte/infra/sefaz/soap';
import { parseRetConsStatServCTe } from '@cte/infra/sefaz/retornos';
import { getCTeUrl } from '@cte/shared/constants/cte-autorizadores';
import { codigoUF } from '@cte/shared/helpers/chave-acesso';
import { CTE_NAMESPACE, VERSAO_CTE } from '@cte/shared/namespace';

export class StatusServicoUseCase {
  constructor(private readonly deps: CTeDeps) {}

  async execute(): Promise<StatusServicoResult> {
    const { certificate, transport, schemaValidator, ambiente, uf } = this.deps;
    const cUF = codigoUF(uf);
    const dados =
      `<consStatServCTe xmlns="${CTE_NAMESPACE}" versao="${VERSAO_CTE}">` +
      `<tpAmb>${tpAmbDe(ambiente)}</tpAmb><cUF>${cUF}</cUF><xServ>STATUS</xServ>` +
      '</consStatServCTe>';
    assertValido(schemaValidator, dados, 'consStatServCTe');

    const cert = await certificate.load();
    const resposta = await transport.send({
      url: getCTeUrl(uf, ambiente, 'status'),
      soapAction: soapAction('CTeStatusServicoV4'),
      xml: buildEnvelope('CTeStatusServicoV4', cUF, dados),
      pfx: cert.pfx,
      password: cert.password
    });

    const r = parseRetConsStatServCTe(resposta.xml);
    return {
      online: r.cStat === '107',
      codigoStatus: r.cStat,
      motivo: r.xMotivo,
      tempoMedio: r.tMed !== undefined ? Number(r.tMed) : undefined,
      observacao: r.xObs
    };
  }
}
