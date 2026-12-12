import type { CTeDeps } from '@cte/application/deps';
import { tpAmbDe } from '@cte/application/deps';
import type { ConsultaResult } from '@cte/core/types';
import { assertValido } from '@cte/infra/schema/assertValido';
import { buildEnvelope, soapAction } from '@cte/infra/sefaz/soap';
import { parseRetConsSitCTe } from '@cte/infra/sefaz/retornos';
import { getCTeUrl } from '@cte/shared/constants/cte-autorizadores';
import { CHAVE_ACESSO, ufDoCodigo } from '@cte/shared/helpers/chave-acesso';
import { CTeValidationError } from '@cte/shared/errors/CTeValidationError';
import { CTE_NAMESPACE, VERSAO_CTE } from '@cte/shared/namespace';

export class ConsultaProtocoloUseCase {
  constructor(private readonly deps: CTeDeps) {}

  async execute(chaveAcesso: string): Promise<ConsultaResult> {
    if (!CHAVE_ACESSO.test(chaveAcesso)) {
      throw new CTeValidationError([
        { campo: 'chaveAcesso', mensagem: 'chave de acesso tem 44 posicoes' }
      ]);
    }

    const { certificate, transport, schemaValidator, ambiente } = this.deps;
    const cUF = chaveAcesso.slice(0, 2);
    const uf = ufDoCodigo(cUF);
    const dados =
      `<consSitCTe xmlns="${CTE_NAMESPACE}" versao="${VERSAO_CTE}">` +
      `<tpAmb>${tpAmbDe(ambiente)}</tpAmb><xServ>CONSULTAR</xServ>` +
      `<chCTe>${chaveAcesso}</chCTe></consSitCTe>`;
    assertValido(schemaValidator, dados, 'consSitCTe');

    const cert = await certificate.load();
    const resposta = await transport.send({
      url: getCTeUrl(uf, ambiente, 'consulta'),
      soapAction: soapAction('CTeConsultaV4'),
      xml: buildEnvelope('CTeConsultaV4', cUF, dados),
      pfx: cert.pfx,
      password: cert.password
    });

    const r = parseRetConsSitCTe(resposta.xml);
    return {
      codigoStatus: r.cStat,
      motivo: r.xMotivo,
      autorizado: r.cStat === '100' || r.cStat === '150',
      cancelado: r.cStat === '101',
      protocolo: r.nProt,
      dataAutorizacao: r.dhRecbto ? new Date(r.dhRecbto) : undefined,
      protCTe: r.protCTe,
      eventos: r.eventos
    };
  }
}
