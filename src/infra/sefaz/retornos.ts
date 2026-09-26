import { CTeError } from '@cte/shared/errors/CTeError';
import {
  extrairElemento,
  extrairTodos,
  semPrefixo,
  valorTag
} from '@cte/shared/helpers/xml-extract';

export type RetornoAutorizacao = {
  readonly cStat: string;
  readonly xMotivo: string;
  readonly nProt?: string;
  readonly chCTe?: string;
  readonly dhRecbto?: string;
  /** <protCTe> bruto, para montar o cteProc. */
  readonly protCTe?: string;
};

export type RetornoConsulta = {
  readonly cStat: string;
  readonly xMotivo: string;
  readonly nProt?: string;
  readonly dhRecbto?: string;
  readonly protCTe?: string;
  /** procEventoCTe vinculados (cancelamento, CC-e...). */
  readonly eventos: string[];
};

export type RetornoStatus = {
  readonly cStat: string;
  readonly xMotivo: string;
  readonly tMed?: string;
  readonly xObs?: string;
};

export type RetornoEvento = {
  readonly cStat: string;
  readonly xMotivo: string;
  readonly nProt?: string;
  readonly dhRegEvento?: string;
  /** <retEventoCTe> bruto, para montar o procEventoCTe. */
  readonly retEventoCTe: string;
};

function exigir(resposta: string, nome: string): string {
  const elemento = extrairElemento(resposta, nome);
  if (!elemento) {
    throw new CTeError(`Resposta da SEFAZ sem <${nome}>: ${resposta.slice(0, 300)}`);
  }
  return elemento;
}

/** Na recepcao sincrona o resultado do CT-e fica no protCTe; sem ele, vale a raiz. */
export function parseRetCTe(resposta: string): RetornoAutorizacao {
  const ret = exigir(resposta, 'retCTe');
  const prot = extrairElemento(ret, 'protCTe');
  const alvo = prot ?? ret;
  return {
    cStat: valorTag(alvo, 'cStat') ?? '',
    xMotivo: valorTag(alvo, 'xMotivo') ?? '',
    nProt: valorTag(alvo, 'nProt'),
    chCTe: valorTag(alvo, 'chCTe'),
    dhRecbto: valorTag(alvo, 'dhRecbto'),
    protCTe: prot ? semPrefixo(prot) : undefined
  };
}

export function parseRetConsSitCTe(resposta: string): RetornoConsulta {
  const ret = exigir(resposta, 'retConsSitCTe');
  const prot = extrairElemento(ret, 'protCTe');
  return {
    cStat: valorTag(ret, 'cStat') ?? '',
    xMotivo: valorTag(ret, 'xMotivo') ?? '',
    nProt: prot ? valorTag(prot, 'nProt') : undefined,
    dhRecbto: prot ? valorTag(prot, 'dhRecbto') : undefined,
    protCTe: prot ? semPrefixo(prot) : undefined,
    eventos: extrairTodos(ret, 'procEventoCTe').map(semPrefixo)
  };
}

export function parseRetConsStatServCTe(resposta: string): RetornoStatus {
  const ret = exigir(resposta, 'retConsStatServCTe');
  return {
    cStat: valorTag(ret, 'cStat') ?? '',
    xMotivo: valorTag(ret, 'xMotivo') ?? '',
    tMed: valorTag(ret, 'tMed'),
    xObs: valorTag(ret, 'xObs')
  };
}

export function parseRetEventoCTe(resposta: string): RetornoEvento {
  const ret = exigir(resposta, 'retEventoCTe');
  return {
    cStat: valorTag(ret, 'cStat') ?? '',
    xMotivo: valorTag(ret, 'xMotivo') ?? '',
    nProt: valorTag(ret, 'nProt'),
    dhRegEvento: valorTag(ret, 'dhRegEvento'),
    retEventoCTe: semPrefixo(ret)
  };
}
