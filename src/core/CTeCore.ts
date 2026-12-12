import {
  A1CertificateProvider,
  DefaultXmlSigner,
  NodeHttpSefazTransport
} from '@brasil-fiscal/core';
import type { CertificateProvider, SefazTransport, XmlSigner } from '@brasil-fiscal/core';
import type { CTeDeps } from '@cte/application/deps';
import { StatusServicoUseCase } from '@cte/application/use-cases/StatusServicoUseCase';
import { TransmitCTeUseCase } from '@cte/application/use-cases/TransmitCTeUseCase';
import { ConsultaProtocoloUseCase } from '@cte/application/use-cases/ConsultaProtocoloUseCase';
import { CancelaCTeUseCase } from '@cte/application/use-cases/CancelaCTeUseCase';
import type { CancelaInput } from '@cte/application/use-cases/CancelaCTeUseCase';
import { CartaCorrecaoUseCase } from '@cte/application/use-cases/CartaCorrecaoUseCase';
import type { CartaCorrecaoInput } from '@cte/application/use-cases/CartaCorrecaoUseCase';
import { DesacordoCTeUseCase } from '@cte/application/use-cases/DesacordoCTeUseCase';
import type {
  CancelaDesacordoInput,
  DesacordoInput
} from '@cte/application/use-cases/DesacordoCTeUseCase';
import { DistribuicaoDFeUseCase } from '@cte/application/use-cases/DistribuicaoDFeUseCase';
import type { DistribuicaoInput } from '@cte/application/use-cases/DistribuicaoDFeUseCase';
import { GerarDacteUseCase } from '@cte/application/use-cases/GerarDacteUseCase';
import type { CTeProps } from '@cte/domain/entities';
import { CTE_SIGNABLE_ELEMENTS } from '@cte/infra/xml/assinatura';
import { CTeXmlBuilder } from '@cte/infra/xml/CTeXmlBuilder';
import { XsdSchemaValidator } from '@cte/infra/schema/XsdSchemaValidator';
import { getAutorizador } from '@cte/shared/constants/cte-autorizadores';
import type { CTeAmbiente } from '@cte/shared/constants/cte-autorizadores';
import type {
  ConsultaResult,
  DistribuicaoResult,
  EventoResult,
  StatusServicoResult,
  TransmitResult
} from './types';

export type CTeCoreConfig = {
  readonly pfx: Buffer;
  readonly senha: string;
  readonly ambiente: CTeAmbiente;
  /** UF do emitente. */
  readonly uf: string;
  readonly xmlSigner?: XmlSigner;
  readonly transport?: SefazTransport;
  readonly certificate?: CertificateProvider;
  readonly schemaValidator?: XsdSchemaValidator;
};

export class CTeCore {
  private constructor(private readonly deps: CTeDeps) {}

  static create(config: CTeCoreConfig): CTeCore {
    getAutorizador(config.uf);
    return new CTeCore({
      certificate: config.certificate ?? new A1CertificateProvider(config.pfx, config.senha),
      transport: config.transport ?? new NodeHttpSefazTransport(),
      xmlSigner: config.xmlSigner ?? new DefaultXmlSigner(CTE_SIGNABLE_ELEMENTS),
      schemaValidator: config.schemaValidator ?? new XsdSchemaValidator(),
      xmlBuilder: new CTeXmlBuilder(),
      ambiente: config.ambiente,
      uf: config.uf.toUpperCase()
    });
  }

  statusServico(): Promise<StatusServicoResult> {
    return new StatusServicoUseCase(this.deps).execute();
  }

  transmitir(cte: CTeProps): Promise<TransmitResult> {
    return new TransmitCTeUseCase(this.deps).execute(cte);
  }

  consultarProtocolo(chaveAcesso: string): Promise<ConsultaResult> {
    return new ConsultaProtocoloUseCase(this.deps).execute(chaveAcesso);
  }

  cancelar(input: CancelaInput): Promise<EventoResult> {
    return new CancelaCTeUseCase(this.deps).execute(input);
  }

  cartaCorrecao(input: CartaCorrecaoInput): Promise<EventoResult> {
    return new CartaCorrecaoUseCase(this.deps).execute(input);
  }

  /** Tomador registra a prestacao do servico em desacordo (evento 610110). */
  desacordo(input: DesacordoInput): Promise<EventoResult> {
    return new DesacordoCTeUseCase(this.deps).registrar(input);
  }

  /** Cancela o desacordo registrado (evento 610111). */
  cancelarDesacordo(input: CancelaDesacordoInput): Promise<EventoResult> {
    return new DesacordoCTeUseCase(this.deps).cancelar(input);
  }

  /** CT-e e eventos de interesse do CNPJ, por NSU (Ambiente Nacional). */
  distribuicao(input: DistribuicaoInput): Promise<DistribuicaoResult> {
    return new DistribuicaoDFeUseCase(this.deps).execute(input);
  }

  /** PDF do DACTE a partir do xmlProtocolado (ou do CTe sem protocolo, para conferencia). */
  dacte(xml: string): Promise<Buffer> {
    return new GerarDacteUseCase().execute(xml);
  }
}
