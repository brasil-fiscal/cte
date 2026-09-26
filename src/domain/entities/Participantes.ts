import { EnderecoProps } from './Endereco';

/** Exatamente um dos dois. */
export type DocumentoProps = {
  readonly cnpj?: string;
  readonly cpf?: string;
};

export type EmitenteProps = DocumentoProps & {
  readonly inscricaoEstadual?: string;
  readonly inscricaoEstadualST?: string;
  readonly razaoSocial: string;
  readonly nomeFantasia?: string;
  readonly telefone?: string;
  readonly endereco: Omit<EnderecoProps, 'codigoPais' | 'pais'>;
  /** 1 Simples Nacional, 2 Simples com excesso de sublimite, 3 Regime Normal, 4 MEI. */
  readonly crt: 1 | 2 | 3 | 4;
};

/** Remetente, expedidor, recebedor, destinatario ou tomador "outros". */
export type ParticipanteProps = DocumentoProps & {
  /** Numero da IE, 'ISENTO' ou omitido. */
  readonly inscricaoEstadual?: string;
  readonly nome: string;
  /** Usado so no remetente e no tomador "outros" (o leiaute nao tem xFant nos demais). */
  readonly nomeFantasia?: string;
  readonly telefone?: string;
  readonly email?: string;
  readonly endereco: EnderecoProps;
};

/** indIEToma: 1 contribuinte do ICMS, 2 contribuinte isento, 9 nao contribuinte. */
export type IndicadorIETomador = 1 | 2 | 9;

export type TomadorProps =
  | {
      readonly tipo: 'remetente' | 'expedidor' | 'recebedor' | 'destinatario';
      readonly indicadorIE: IndicadorIETomador;
    }
  | ({ readonly tipo: 'outros'; readonly indicadorIE: IndicadorIETomador } & ParticipanteProps);
