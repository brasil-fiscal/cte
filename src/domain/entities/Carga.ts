export type CargaProps = {
  readonly valorCarga: number;
  readonly proPredominante: string;
  readonly outrasCaracteristicas?: string;
  readonly quantidades: readonly QuantidadeCargaProps[];
};

export type QuantidadeCargaProps = {
  readonly cUnid: '00' | '01' | '02' | '03' | '04' | '05';
  readonly tpMed: string;
  readonly qCarga: number;
};
