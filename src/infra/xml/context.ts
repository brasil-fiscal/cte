/** Valores calculados antes de montar o XML (chave, codigos e data ja formatada). */
export type CTeBuildContext = {
  readonly chave: string;
  readonly cUF: string;
  readonly cCT: string;
  readonly cDV: string;
  readonly tpAmb: '1' | '2';
  /** dhEmi ja no formato AAAA-MM-DDThh:mm:ss-03:00 */
  readonly dhEmi: string;
};
