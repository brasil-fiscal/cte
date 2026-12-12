import { generateAccessKey, generateNumericCode, UF_CODES } from '@brasil-fiscal/core';
import { CTeError } from '@cte/shared/errors/CTeError';

export type ChaveCTeParams = {
  readonly uf: string;
  readonly dataEmissao: Date;
  /** CNPJ (14 digitos) ou CPF (11 digitos) do emitente. */
  readonly documentoEmitente: string;
  readonly serie: number;
  readonly numero: number;
  readonly tipoEmissao: number;
  /** cCT de 8 digitos. Gerado quando ausente. */
  readonly codigoNumerico?: string;
};

export type ChaveCTe = {
  readonly chave: string;
  readonly cUF: string;
  readonly cCT: string;
  readonly cDV: string;
};

/** 44 posicoes; o CNPJ do emitente (posicoes 7 a 20) pode ser alfanumerico. */
export const CHAVE_ACESSO = /^\d{6}[0-9A-Z]{12}\d{26}$/;

export function codigoUF(uf: string): string {
  const codigo = UF_CODES[uf.toUpperCase()];
  if (!codigo) {
    throw new CTeError(`UF invalida: ${uf}`);
  }
  return codigo;
}

export function ufDoCodigo(cUF: string): string {
  const uf = Object.keys(UF_CODES).find((sigla) => UF_CODES[sigla] === cUF);
  if (!uf) {
    throw new CTeError(`Codigo de UF invalido: ${cUF}`);
  }
  return uf;
}

/** O cCT nao pode repetir o numero do CT-e (regra de validacao da SEFAZ). */
function gerarCodigoNumerico(numero: number): string {
  const numeroComZeros = String(numero).padStart(8, '0');
  let codigo = generateNumericCode();
  while (codigo === numeroComZeros) {
    codigo = generateNumericCode();
  }
  return codigo;
}

/**
 * Chave de acesso do CT-e (modelo 57). CPF do emitente entra completado com
 * zeros a esquerda ate 14 posicoes.
 */
export function gerarChaveCTe(params: ChaveCTeParams): ChaveCTe {
  const cUF = codigoUF(params.uf);
  const cCT = params.codigoNumerico ?? gerarCodigoNumerico(params.numero);

  const chave = generateAccessKey({
    uf: cUF,
    dataEmissao: params.dataEmissao,
    cnpj: params.documentoEmitente.padStart(14, '0'),
    modelo: '57',
    serie: params.serie,
    numero: params.numero,
    tipoEmissao: params.tipoEmissao,
    codigoNumerico: cCT
  });

  return { chave, cUF, cCT, cDV: chave.slice(-1) };
}
