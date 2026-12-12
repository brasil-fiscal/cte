import { isValidCnpj, SefazRejectError } from '@brasil-fiscal/core';
import type { CTeDeps } from '@cte/application/deps';
import { tpAmbDe } from '@cte/application/deps';
import type { DistribuicaoResult } from '@cte/core/types';
import {
  buildDistDFeInt,
  buildEnvelopeDistribuicao,
  parseRetDistDFeInt,
  SOAP_ACTION_DISTRIBUICAO
} from '@cte/infra/sefaz/distribuicao';
import { CTE_DISTRIBUICAO_URL } from '@cte/shared/constants/cte-an-urls';
import { CTeValidationError } from '@cte/shared/errors/CTeValidationError';
import type { CampoInvalido } from '@cte/shared/errors/CTeValidationError';
import { codigoUF } from '@cte/shared/helpers/chave-acesso';

export type DistribuicaoInput = {
  /** CNPJ interessado (normalmente o do certificado). */
  readonly cnpj: string;
  /** Ultimo NSU ja recebido; '0' (padrao) comeca do inicio. */
  readonly ultNSU?: string;
};

/** 137 nenhum documento localizado; 138 documentos localizados. */
const OK = new Set(['137', '138']);

/**
 * Distribuicao de DF-e por NSU (Ambiente Nacional): CT-e e eventos em que o CNPJ
 * aparece. Ate 50 documentos por chamada; repita com o ultNSU devolvido enquanto
 * ultNSU < maxNSU.
 */
export class DistribuicaoDFeUseCase {
  constructor(private readonly deps: CTeDeps) {}

  async execute(input: DistribuicaoInput): Promise<DistribuicaoResult> {
    const ultNSU = input.ultNSU ?? '0';
    const erros: CampoInvalido[] = [];
    if (!isValidCnpj(input.cnpj)) {
      erros.push({ campo: 'cnpj', mensagem: 'CNPJ invalido' });
    }
    if (!/^\d{1,15}$/.test(ultNSU)) {
      erros.push({ campo: 'ultNSU', mensagem: 'NSU de 1 a 15 digitos' });
    }
    if (erros.length > 0) throw new CTeValidationError(erros);

    const { certificate, transport, ambiente, uf } = this.deps;
    const dados = buildDistDFeInt({
      tpAmb: tpAmbDe(ambiente),
      cUFAutor: codigoUF(uf),
      cnpj: input.cnpj,
      ultNSU
    });

    const cert = await certificate.load();
    const resposta = await transport.send({
      url: CTE_DISTRIBUICAO_URL[ambiente],
      soapAction: SOAP_ACTION_DISTRIBUICAO,
      xml: buildEnvelopeDistribuicao(dados),
      pfx: cert.pfx,
      password: cert.password
    });

    const r = parseRetDistDFeInt(resposta.xml);
    if (!OK.has(r.cStat)) {
      throw new SefazRejectError(r.cStat, r.xMotivo, 'AN');
    }
    return {
      codigoStatus: r.cStat,
      motivo: r.xMotivo,
      ultNSU: r.ultNSU,
      maxNSU: r.maxNSU,
      documentos: r.documentos
    };
  }
}
