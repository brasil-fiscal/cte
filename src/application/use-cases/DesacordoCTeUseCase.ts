import { isValidCnpj, isValidCpf } from '@brasil-fiscal/core';
import type { CTeDeps } from '@cte/application/deps';
import type { EventoResult } from '@cte/core/types';
import type { DocumentoProps } from '@cte/domain/entities';
import { buildEvCancPrestDesacordo, buildEvPrestDesacordo } from '@cte/infra/xml/evento';
import { CTeValidationError } from '@cte/shared/errors/CTeValidationError';
import type { CampoInvalido } from '@cte/shared/errors/CTeValidationError';
import { enviarEvento } from './enviarEvento';
import { CHAVE_ACESSO } from '@cte/shared/helpers/chave-acesso';

export type DesacordoInput = {
  readonly chaveAcesso: string;
  /** Tomador do servico (CNPJ ou CPF): e ele o autor do evento, nao o emitente. */
  readonly tomador: DocumentoProps;
  /** xObs: 15 a 255 caracteres. */
  readonly observacao: string;
};

export type CancelaDesacordoInput = {
  readonly chaveAcesso: string;
  readonly tomador: DocumentoProps;
  /** nProt do evento de desacordo que sera cancelado (15 digitos). */
  readonly protocoloDesacordo: string;
};

function validarBase(chave: string, tomador: DocumentoProps): CampoInvalido[] {
  const erros: CampoInvalido[] = [];
  if (!CHAVE_ACESSO.test(chave)) {
    erros.push({ campo: 'chaveAcesso', mensagem: 'chave de acesso tem 44 posicoes' });
  }
  const { cnpj, cpf } = tomador;
  if ((cnpj === undefined) === (cpf === undefined)) {
    erros.push({ campo: 'tomador', mensagem: 'informe CNPJ ou CPF do tomador, so um dos dois' });
  } else if (cnpj !== undefined && !isValidCnpj(cnpj)) {
    erros.push({ campo: 'tomador.cnpj', mensagem: 'CNPJ invalido' });
  } else if (cpf !== undefined && !isValidCpf(cpf)) {
    erros.push({ campo: 'tomador.cpf', mensagem: 'CPF invalido' });
  }
  return erros;
}

/**
 * Prestacao do Servico em Desacordo (610110) e o cancelamento dela (610111).
 * Registrado pelo tomador, enviado ao autorizador da UF do emitente (cOrgao da chave).
 */
export class DesacordoCTeUseCase {
  constructor(private readonly deps: CTeDeps) {}

  async registrar(input: DesacordoInput): Promise<EventoResult> {
    const observacao = input.observacao.trim();
    const erros = validarBase(input.chaveAcesso, input.tomador);
    if (observacao.length < 15 || observacao.length > 255) {
      erros.push({ campo: 'observacao', mensagem: 'observacao de 15 a 255 caracteres' });
    }
    if (erros.length > 0) throw new CTeValidationError(erros);

    return enviarEvento(this.deps, {
      chave: input.chaveAcesso,
      tpEvento: '610110',
      nSeqEvento: 1,
      detalhe: buildEvPrestDesacordo(observacao),
      schemaDetalhe: 'evPrestDesacordo',
      autor: input.tomador
    });
  }

  async cancelar(input: CancelaDesacordoInput): Promise<EventoResult> {
    const erros = validarBase(input.chaveAcesso, input.tomador);
    if (!/^\d{15}$/.test(input.protocoloDesacordo)) {
      erros.push({ campo: 'protocoloDesacordo', mensagem: 'protocolo do evento tem 15 digitos' });
    }
    if (erros.length > 0) throw new CTeValidationError(erros);

    return enviarEvento(this.deps, {
      chave: input.chaveAcesso,
      tpEvento: '610111',
      nSeqEvento: 1,
      detalhe: buildEvCancPrestDesacordo(input.protocoloDesacordo),
      schemaDetalhe: 'evCancPrestDesacordo',
      autor: input.tomador
    });
  }
}
