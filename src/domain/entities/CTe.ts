import { EmitenteProps } from './Emitente';
import { RemetenteProps } from './Remetente';
import { DestinatarioProps } from './Destinatario';
import { CargaProps } from './Carga';

export type CTeIdentificacao = {
  readonly naturezaOperacao: string;
  readonly tipoServico: 0 | 1 | 2 | 3;
  readonly modal: 1 | 2 | 3 | 4 | 5 | 6;
  readonly ufInicio: string;
  readonly municipioInicio: string;
  readonly ufFim: string;
  readonly municipioFim: string;
  readonly serie: number;
  readonly numero: number;
  readonly dataEmissao?: Date;
  readonly tipoEmissao?: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 9;
  readonly ambiente?: 1 | 2;
  readonly tipoCTe?: 0 | 1 | 2 | 3;
  readonly tomador: 0 | 1 | 2 | 3 | 4;
};

export type CTeProps = {
  readonly identificacao: CTeIdentificacao;
  readonly emitente: EmitenteProps;
  readonly remetente: RemetenteProps;
  readonly destinatario: DestinatarioProps;
  readonly carga: CargaProps;
  readonly valorServico: {
    readonly valorTotalServico: number;
    readonly valorReceber: number;
  };
  readonly informacoesComplementares?: string;
};

export class CTe {
  public readonly identificacao: CTeIdentificacao;
  public readonly emitente: EmitenteProps;
  public readonly remetente: RemetenteProps;
  public readonly destinatario: DestinatarioProps;
  public readonly carga: CargaProps;
  public readonly valorServico: CTeProps['valorServico'];
  public readonly informacoesComplementares?: string;

  constructor(props: CTeProps) {
    this.identificacao = {
      ...props.identificacao,
      dataEmissao: props.identificacao.dataEmissao ?? new Date(),
      tipoEmissao: props.identificacao.tipoEmissao ?? 1,
      tipoCTe: props.identificacao.tipoCTe ?? 0
    };
    this.emitente = props.emitente;
    this.remetente = props.remetente;
    this.destinatario = props.destinatario;
    this.carga = props.carga;
    this.valorServico = props.valorServico;
    this.informacoesComplementares = props.informacoesComplementares;
  }
}
