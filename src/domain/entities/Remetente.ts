export type RemetenteProps = {
  readonly cnpj?: string;
  readonly cpf?: string;
  readonly nome: string;
  readonly nomeFantasia?: string;
  readonly inscricaoEstadual?: string;
  readonly email?: string;
  readonly endereco: {
    readonly logradouro: string;
    readonly numero: string;
    readonly complemento?: string;
    readonly bairro: string;
    readonly codigoMunicipio: string;
    readonly municipio: string;
    readonly uf: string;
    readonly cep: string;
    readonly codigoPais?: string;
    readonly pais?: string;
    readonly telefone?: string;
  };
};
