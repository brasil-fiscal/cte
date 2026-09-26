export type ComponentePrestacaoProps = {
  /** xNome, ate 15 caracteres (ex.: 'FRETE PESO', 'PEDAGIO'). */
  readonly nome: string;
  readonly valor: number;
};

export type PrestacaoProps = {
  /** vTPrest */
  readonly valorTotal: number;
  /** vRec */
  readonly valorReceber: number;
  readonly componentes?: ComponentePrestacaoProps[];
};
