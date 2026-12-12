import type { CTeDeps } from '@cte/application/deps';
import type { EventoResult } from '@cte/core/types';
import type { DocumentoProps } from '@cte/domain/entities';
import { buildEvCCeCTe } from '@cte/infra/xml/evento';
import type { CorrecaoProps } from '@cte/infra/xml/evento';
import { CTeValidationError } from '@cte/shared/errors/CTeValidationError';
import type { CampoInvalido } from '@cte/shared/errors/CTeValidationError';
import { enviarEvento } from './enviarEvento';
import { CHAVE_ACESSO } from '@cte/shared/helpers/chave-acesso';

export type { CorrecaoProps } from '@cte/infra/xml/evento';

export type CartaCorrecaoInput = {
  readonly chaveAcesso: string;
  /** nSeqEvento: 1 na primeira CC-e, 2 na segunda... (cada nova substitui a anterior). */
  readonly sequencia: number;
  readonly correcoes: CorrecaoProps[];
  readonly autor?: DocumentoProps;
};

function tamanho(valor: string, min: number, max: number): boolean {
  return valor.length >= min && valor.length <= max;
}

export class CartaCorrecaoUseCase {
  constructor(private readonly deps: CTeDeps) {}

  async execute(input: CartaCorrecaoInput): Promise<EventoResult> {
    const erros: CampoInvalido[] = [];
    if (!CHAVE_ACESSO.test(input.chaveAcesso)) {
      erros.push({ campo: 'chaveAcesso', mensagem: 'chave de acesso tem 44 posicoes' });
    }
    if (!Number.isInteger(input.sequencia) || input.sequencia < 1 || input.sequencia > 999) {
      erros.push({ campo: 'sequencia', mensagem: 'sequencia de 1 a 999' });
    }
    if (input.correcoes.length === 0) {
      erros.push({ campo: 'correcoes', mensagem: 'informe ao menos uma correcao' });
    }
    input.correcoes.forEach((c, i) => {
      if (!tamanho(c.grupo, 1, 20)) {
        erros.push({ campo: `correcoes.${i}.grupo`, mensagem: '1 a 20 caracteres' });
      }
      if (!tamanho(c.campo, 1, 20)) {
        erros.push({ campo: `correcoes.${i}.campo`, mensagem: '1 a 20 caracteres' });
      }
      if (!tamanho(c.valor, 1, 500)) {
        erros.push({ campo: `correcoes.${i}.valor`, mensagem: '1 a 500 caracteres' });
      }
      if (
        c.numeroItem !== undefined &&
        (!Number.isInteger(c.numeroItem) || c.numeroItem < 1 || c.numeroItem > 99)
      ) {
        erros.push({ campo: `correcoes.${i}.numeroItem`, mensagem: 'de 1 a 99' });
      }
    });
    if (erros.length > 0) throw new CTeValidationError(erros);

    return enviarEvento(this.deps, {
      chave: input.chaveAcesso,
      tpEvento: '110110',
      nSeqEvento: input.sequencia,
      detalhe: buildEvCCeCTe(input.correcoes),
      schemaDetalhe: 'evCCeCTe',
      autor: input.autor
    });
  }
}
