import { CTE_URLS } from './cte-urls';
import { CTeError } from '@cte/shared/errors/CTeError';

export type CTeAutorizador = 'MG' | 'MS' | 'MT' | 'PR' | 'RS' | 'SP' | 'SVRS' | 'SVSP';
export type CTeAmbiente = 'homologacao' | 'producao';
export type CTeServico = 'recepcao' | 'consulta' | 'status' | 'evento' | 'qrCode';
export type CTeServiceUrls = Readonly<Record<CTeServico, string>>;

/**
 * UF do emitente → autorizador do CT-e modelo 57.
 * Fonte: nfephp-org/sped-cte, storage/autorizadores.json.
 */
export const UF_AUTORIZADOR: Readonly<Record<string, CTeAutorizador>> = {
  AC: 'SVRS',
  AL: 'SVRS',
  AM: 'SVRS',
  AP: 'SVSP',
  BA: 'SVRS',
  CE: 'SVRS',
  DF: 'SVRS',
  ES: 'SVRS',
  GO: 'SVRS',
  MA: 'SVRS',
  MG: 'MG',
  MS: 'MS',
  MT: 'MT',
  PA: 'SVRS',
  PB: 'SVRS',
  PE: 'SVSP',
  PI: 'SVRS',
  PR: 'PR',
  RJ: 'SVRS',
  RN: 'SVRS',
  RO: 'SVRS',
  RR: 'SVSP',
  RS: 'RS',
  SC: 'SVRS',
  SE: 'SVRS',
  SP: 'SP',
  TO: 'SVRS'
};

export function getAutorizador(uf: string): CTeAutorizador {
  const autorizador = UF_AUTORIZADOR[uf.toUpperCase()];
  if (!autorizador) {
    throw new CTeError(`UF sem autorizador de CT-e: ${uf}`);
  }
  return autorizador;
}

export function getCTeUrl(uf: string, ambiente: CTeAmbiente, servico: CTeServico): string {
  return CTE_URLS[getAutorizador(uf)][ambiente][servico];
}
