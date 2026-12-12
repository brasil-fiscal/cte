import type { CTeDeps } from '@cte/application/deps';
import type { EventoResult } from '@cte/core/types';
import type { DocumentoProps } from '@cte/domain/entities';
import { buildEvCancCTe } from '@cte/infra/xml/evento';
import { CTeValidationError } from '@cte/shared/errors/CTeValidationError';
import type { CampoInvalido } from '@cte/shared/errors/CTeValidationError';
import { enviarEvento } from './enviarEvento';
import { CHAVE_ACESSO } from '@cte/shared/helpers/chave-acesso';

export type CancelaInput = {
  readonly chaveAcesso: string;
  /** nProt da autorizacao (15 digitos). */
  readonly protocolo: string;
  /** 15 a 255 caracteres. */
  readonly justificativa: string;
  readonly autor?: DocumentoProps;
};

export class CancelaCTeUseCase {
  constructor(private readonly deps: CTeDeps) {}

  async execute(input: CancelaInput): Promise<EventoResult> {
    const justificativa = input.justificativa.trim();
    const erros: CampoInvalido[] = [];
    if (!CHAVE_ACESSO.test(input.chaveAcesso)) {
      erros.push({ campo: 'chaveAcesso', mensagem: 'chave de acesso tem 44 posicoes' });
    }
    if (!/^\d{15}$/.test(input.protocolo)) {
      erros.push({ campo: 'protocolo', mensagem: 'protocolo de autorizacao tem 15 digitos' });
    }
    if (justificativa.length < 15 || justificativa.length > 255) {
      erros.push({ campo: 'justificativa', mensagem: 'justificativa de 15 a 255 caracteres' });
    }
    if (erros.length > 0) throw new CTeValidationError(erros);

    return enviarEvento(this.deps, {
      chave: input.chaveAcesso,
      tpEvento: '110111',
      nSeqEvento: 1,
      detalhe: buildEvCancCTe(input.protocolo, justificativa),
      schemaDetalhe: 'evCancCTe',
      autor: input.autor
    });
  }
}
