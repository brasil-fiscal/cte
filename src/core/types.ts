export type StatusServicoResult = {
  /** cStat 107 = servico em operacao. */
  readonly online: boolean;
  readonly codigoStatus: string;
  readonly motivo: string;
  /** tMed: tempo medio de resposta em segundos. */
  readonly tempoMedio?: number;
  readonly observacao?: string;
};

/** Rejeicao nao chega aqui: lanca SefazRejectError, como no nfe. */
export type TransmitResult = {
  readonly autorizada: boolean;
  readonly protocolo: string;
  readonly chaveAcesso: string;
  readonly codigoStatus: string;
  readonly motivo: string;
  /** cteProc (CTe assinado + protCTe): o XML que o emitente guarda. */
  readonly xmlProtocolado: string;
  readonly dataAutorizacao?: Date;
};

export type ConsultaResult = {
  readonly codigoStatus: string;
  readonly motivo: string;
  /** cStat 100 ou 150. */
  readonly autorizado: boolean;
  /** cStat 101. */
  readonly cancelado: boolean;
  readonly protocolo?: string;
  readonly dataAutorizacao?: Date;
  readonly protCTe?: string;
  /** procEventoCTe vinculados ao CT-e. */
  readonly eventos: string[];
};

export type EventoResult = {
  readonly sucesso: boolean;
  readonly codigoStatus: string;
  readonly motivo: string;
  readonly protocolo?: string;
  readonly dataRegistro?: Date;
  /** procEventoCTe (eventoCTe assinado + retEventoCTe). */
  readonly xmlProtocolado: string;
};

export type DocumentoDistribuidoResult = {
  readonly nsu: string;
  /** Ex.: procCTe_v4.00.xsd, procEventoCTe_v4.00.xsd. */
  readonly schema: string;
  /** XML ja descompactado. */
  readonly xml: string;
};

/** Rejeicao nao chega aqui: lanca SefazRejectError. */
export type DistribuicaoResult = {
  /** 137 nenhum documento; 138 documentos localizados. */
  readonly codigoStatus: string;
  readonly motivo: string;
  /** Guarde e envie na proxima consulta. */
  readonly ultNSU: string;
  /** Maior NSU disponivel: se ultNSU < maxNSU, ha mais documentos. */
  readonly maxNSU: string;
  readonly documentos: DocumentoDistribuidoResult[];
};
