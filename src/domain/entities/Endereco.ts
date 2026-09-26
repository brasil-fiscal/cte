export type EnderecoProps = {
  readonly logradouro: string;
  readonly numero: string;
  readonly complemento?: string;
  readonly bairro: string;
  /** Codigo IBGE do municipio (7 digitos). */
  readonly codigoMunicipio: string;
  readonly municipio: string;
  /** 8 digitos, sem traco. */
  readonly cep?: string;
  readonly uf: string;
  /** Codigo do pais (tabela BACEN). Omitido quando for Brasil. */
  readonly codigoPais?: string;
  readonly pais?: string;
};

/** Municipio do ide: envio, inicio e fim da prestacao. */
export type MunicipioProps = {
  /** Codigo IBGE (7 digitos). */
  readonly codigo: string;
  readonly nome: string;
  readonly uf: string;
};
