export type CTeEnvironment = 'homologation' | 'production';

export type StatusServicoResult = {
  readonly codigoStatus: string;
  readonly motivo: string;
  readonly emOperacao: boolean;
  readonly cUF?: string;
  readonly dataConsulta?: Date;
  readonly tempoMedioResposta?: string;
};

export type ConsultarCTeResult = {
  readonly codigoStatus: string;
  readonly motivo: string;
  readonly protocolo?: string;
  readonly dataAutorizacao?: Date;
};
