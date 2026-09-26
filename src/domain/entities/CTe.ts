import { MunicipioProps } from './Endereco';
import {
  DocumentoProps,
  EmitenteProps,
  ParticipanteProps,
  TomadorProps
} from './Participantes';
import { PrestacaoProps } from './Prestacao';
import { ImpostoProps } from './Imposto';
import { CargaProps } from './Carga';
import { DocumentosTransportadosProps } from './Documentos';
import { ModalRodoviarioProps } from './ModalRodoviario';

export type CTeIdentificacao = {
  readonly cfop: string;
  readonly naturezaOperacao: string;
  readonly serie: number;
  readonly numero: number;
  /** Padrao: agora. */
  readonly dataEmissao?: Date;
  /** cCT de 8 digitos. Gerado quando ausente. */
  readonly codigoNumerico?: string;
  /** tpImp: 1 retrato (padrao), 2 paisagem. */
  readonly formatoImpressao?: 1 | 2;
  readonly municipioEnvio: MunicipioProps;
  readonly municipioInicio: MunicipioProps;
  readonly municipioFim: MunicipioProps;
  /** O recebedor retira no aeroporto, filial, porto ou estacao? Padrao: false. */
  readonly retira?: boolean;
  readonly detalheRetira?: string;
};

export type ObservacaoCampoProps = {
  /** xCampo, ate 20 caracteres. */
  readonly campo: string;
  readonly texto: string;
};

export type ObservacoesProps = {
  /** xObs */
  readonly observacao?: string;
  /** ObsCont, ate 10. */
  readonly contribuinte?: ObservacaoCampoProps[];
  /** ObsFisco, ate 10. */
  readonly fisco?: ObservacaoCampoProps[];
};

export type ResponsavelTecnicoProps = {
  readonly cnpj: string;
  readonly contato: string;
  readonly email: string;
  readonly telefone: string;
  /** idCSRT (3 digitos) e CSRT, quando a UF exigir. O hashCSRT e calculado pela lib. */
  readonly idCSRT?: string;
  readonly csrt?: string;
};

export type CTeProps = {
  readonly identificacao: CTeIdentificacao;
  readonly emitente: EmitenteProps;
  readonly tomador: TomadorProps;
  readonly remetente: ParticipanteProps;
  readonly expedidor?: ParticipanteProps;
  readonly recebedor?: ParticipanteProps;
  readonly destinatario: ParticipanteProps;
  readonly prestacao: PrestacaoProps;
  readonly imposto: ImpostoProps;
  readonly carga: CargaProps;
  readonly documentos: DocumentosTransportadosProps;
  readonly rodoviario: ModalRodoviarioProps;
  readonly observacoes?: ObservacoesProps;
  /** autXML, ate 10. */
  readonly autorizadosXml?: DocumentoProps[];
  readonly responsavelTecnico?: ResponsavelTecnicoProps;
};
