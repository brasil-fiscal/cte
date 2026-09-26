export type NFeTransportadaProps = {
  readonly chave: string;
  readonly pin?: string;
  readonly dataPrevistaEntrega?: Date;
};

/** Nota fiscal em papel, modelo 01/1A ou 04 (produtor). */
export type NotaFiscalTransportadaProps = {
  readonly romaneio?: string;
  readonly pedido?: string;
  readonly modelo: '01' | '04';
  readonly serie: string;
  readonly numero: string;
  readonly dataEmissao: Date;
  readonly baseCalculo: number;
  readonly valorICMS: number;
  readonly baseCalculoST: number;
  readonly valorST: number;
  readonly valorProdutos: number;
  readonly valorNota: number;
  readonly cfop: string;
  /** Peso em kg. */
  readonly peso?: number;
  readonly pin?: string;
  readonly dataPrevistaEntrega?: Date;
};

/** tpDoc: 00 declaracao, 10 dutoviario, 59 CF-e SAT, 65 NFC-e, 99 outros. */
export type OutroDocumentoTransportadoProps = {
  readonly tipo: '00' | '10' | '59' | '65' | '99';
  readonly descricao?: string;
  readonly numero?: string;
  readonly dataEmissao?: Date;
  readonly valor?: number;
  readonly dataPrevistaEntrega?: Date;
};

/** O leiaute aceita um tipo so por CT-e (choice entre infNFe, infNF e infOutros). */
export type DocumentosTransportadosProps =
  | { readonly tipo: 'nfe'; readonly itens: NFeTransportadaProps[] }
  | { readonly tipo: 'nf'; readonly itens: NotaFiscalTransportadaProps[] }
  | { readonly tipo: 'outros'; readonly itens: OutroDocumentoTransportadoProps[] };
