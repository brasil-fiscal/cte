/** cUnid: 00 M3, 01 KG, 02 TON, 03 UNIDADE, 04 LITROS, 05 MMBTU. */
export type UnidadeMedidaCarga = '00' | '01' | '02' | '03' | '04' | '05';

export type QuantidadeCargaProps = {
  readonly unidade: UnidadeMedidaCarga;
  /** tpMed, ex.: 'PESO BRUTO', 'VOLUMES'. */
  readonly tipoMedida: string;
  readonly quantidade: number;
};

export type CargaProps = {
  /** vCarga */
  readonly valor?: number;
  /** proPred */
  readonly produtoPredominante: string;
  /** xOutCat */
  readonly outrasCaracteristicas?: string;
  readonly quantidades: QuantidadeCargaProps[];
  /** vCargaAverb */
  readonly valorAverbacao?: number;
};
