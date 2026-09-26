import { DFeError, SefazRejectError } from '@brasil-fiscal/core';
import type { CTeDeps } from '@cte/application/deps';
import { prepararCTe } from '@cte/application/prepararCTe';
import type { TransmitResult } from '@cte/core/types';
import type { CTeProps } from '@cte/domain/entities';
import { buildEnvelope, soapAction } from '@cte/infra/sefaz/soap';
import { parseRetCTe } from '@cte/infra/sefaz/retornos';
import type { RetornoAutorizacao } from '@cte/infra/sefaz/retornos';
import { montarCteProc } from '@cte/infra/sefaz/proc';
import { getCTeUrl } from '@cte/shared/constants/cte-autorizadores';
import { codigoUF } from '@cte/shared/helpers/chave-acesso';
import { gzipBase64 } from '@cte/shared/helpers/compressao';
import { CTeTimeoutError } from '@cte/shared/errors/CTeTimeoutError';
import { CTeEnvioIncertoError } from '@cte/shared/errors/CTeEnvioIncertoError';

/** 100 = autorizado; 150 = autorizado fora de prazo. */
const AUTORIZADO = new Set(['100', '150']);

export class TransmitCTeUseCase {
  constructor(private readonly deps: CTeDeps) {}

  async execute(cte: CTeProps): Promise<TransmitResult> {
    const { certificate, transport, ambiente } = this.deps;
    const cert = await certificate.load();
    const { chave, uf, xml } = prepararCTe(cte, cert, this.deps);

    let r: RetornoAutorizacao;
    try {
      const resposta = await transport.send({
        url: getCTeUrl(uf, ambiente, 'recepcao'),
        soapAction: soapAction('CTeRecepcaoSincV4'),
        xml: buildEnvelope('CTeRecepcaoSincV4', codigoUF(uf), gzipBase64(xml)),
        pfx: cert.pfx,
        password: cert.password
      });
      r = parseRetCTe(resposta.xml);
    } catch (err) {
      // Depois que o envio comeca, nao da para saber se a SEFAZ autorizou: quem
      // chama recebe a chave e consulta antes de reenviar.
      const causa = err instanceof Error ? err : new Error(String(err));
      if (err instanceof DFeError && /timeout/i.test(err.message)) {
        throw new CTeTimeoutError(chave, causa);
      }
      throw new CTeEnvioIncertoError(chave, causa);
    }

    if (AUTORIZADO.has(r.cStat) && r.protCTe) {
      return {
        autorizada: true,
        protocolo: r.nProt ?? '',
        chaveAcesso: chave,
        codigoStatus: r.cStat,
        motivo: r.xMotivo,
        xmlProtocolado: montarCteProc(xml, r.protCTe),
        dataAutorizacao: r.dhRecbto ? new Date(r.dhRecbto) : undefined
      };
    }

    throw new SefazRejectError(r.cStat, r.xMotivo, uf);
  }
}
