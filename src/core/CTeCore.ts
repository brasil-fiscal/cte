import {
  A1CertificateProvider,
  DefaultXmlSigner,
  NodeHttpSefazTransport,
  CertificateProvider,
  XmlSigner,
  SefazTransport
} from '@brasil-fiscal/core';
import { StatusServicoUseCase } from '@cte/application/use-cases/StatusServicoUseCase';
import { ConsultarCTeUseCase } from '@cte/application/use-cases/ConsultarCTeUseCase';
import {
  DesacordoCTeUseCase,
  RegistrarDesacordoInput,
  CancelarDesacordoInput,
  EventoCTeResult
} from '@cte/application/use-cases/DesacordoCTeUseCase';
import {
  DistribuicaoDFeUseCase,
  DistribuicaoResult
} from '@cte/application/use-cases/DistribuicaoDFeUseCase';
import { GerarDacteUseCase } from '@cte/application/use-cases/GerarDacteUseCase';
import { CTeEnvironment, StatusServicoResult, ConsultarCTeResult } from '@cte/core/types';

export type { RegistrarDesacordoInput, CancelarDesacordoInput } from '@cte/application/use-cases/DesacordoCTeUseCase';
export type { StatusServicoResult, ConsultarCTeResult } from '@cte/core/types';
export type { EventoCTeResult } from '@cte/application/use-cases/DesacordoCTeUseCase';
export type { DistribuicaoResult, DFeDocument } from '@cte/application/use-cases/DistribuicaoDFeUseCase';
export type { DacteData } from '@cte/application/use-cases/GerarDacteUseCase';

export type CTeAmbiente = 'homologacao' | 'producao';

export type CTeCoreConfig = {
  readonly pfx: Buffer;
  readonly senha: string;
  readonly ambiente: CTeAmbiente;
  readonly uf: string;
  readonly xmlSigner?: XmlSigner;
  readonly transport?: SefazTransport;
  readonly certificate?: CertificateProvider;
};

type Desacordo = {
  registrar(input: RegistrarDesacordoInput): Promise<EventoCTeResult>;
  cancelar(input: CancelarDesacordoInput): Promise<EventoCTeResult>;
};

function toEnvironment(ambiente: CTeAmbiente): CTeEnvironment {
  return ambiente === 'homologacao' ? 'homologation' : 'production';
}

/**
 * Config padrao do XmlSigner para CT-e. O default do `DefaultXmlSigner` do
 * core (sem argumentos) so' reconhece <infEvento>/<evento>, voltado para NFe.
 * Eventos de CT-e (ex.: Desacordo) usam a raiz <eventoCTe>, entao precisamos
 * de uma config propria — nunca misturar as duas entradas de `infEvento` no
 * mesmo array (o signer usa so' o primeiro match por nome de elemento, e um
 * `parentElement` errado falha silenciosamente em vez de lancar erro).
 */
const CTE_SIGNABLE_ELEMENTS = [
  { elementName: 'infCte', parentElement: 'CTe' },
  { elementName: 'infEvento', parentElement: 'eventoCTe' }
];

export class CTeCore {
  private readonly certificate: CertificateProvider;
  private readonly xmlSigner: XmlSigner;
  private readonly transport: SefazTransport;
  private readonly environment: CTeEnvironment;
  private readonly uf: string;
  readonly desacordo: Desacordo;

  private constructor(config: CTeCoreConfig) {
    this.certificate = config.certificate ?? new A1CertificateProvider(config.pfx, config.senha);
    this.xmlSigner = config.xmlSigner ?? new DefaultXmlSigner(CTE_SIGNABLE_ELEMENTS);
    this.transport = config.transport ?? new NodeHttpSefazTransport();
    this.environment = toEnvironment(config.ambiente);
    this.uf = config.uf;

    const desacordoUseCase = new DesacordoCTeUseCase({
      certificate: this.certificate,
      transport: this.transport,
      xmlSigner: this.xmlSigner,
      environment: this.environment
    });

    this.desacordo = {
      registrar: (input: RegistrarDesacordoInput): Promise<EventoCTeResult> =>
        desacordoUseCase.registrar(input),
      cancelar: (input: CancelarDesacordoInput): Promise<EventoCTeResult> =>
        desacordoUseCase.cancelar(input)
    };
  }

  static create(config: CTeCoreConfig): CTeCore {
    return new CTeCore(config);
  }

  async statusServico(uf?: string): Promise<StatusServicoResult> {
    const useCase = new StatusServicoUseCase({
      certificate: this.certificate,
      transport: this.transport,
      environment: this.environment
    });
    return useCase.execute(uf ?? this.uf);
  }

  async consultar(chaveAcesso: string): Promise<ConsultarCTeResult> {
    const useCase = new ConsultarCTeUseCase({
      certificate: this.certificate,
      transport: this.transport,
      environment: this.environment
    });
    return useCase.execute(chaveAcesso);
  }

  /**
   * Consulta CT-e's e demais documentos de interesse do CNPJ a partir de um
   * NSU, via o Ambiente Nacional (servico separado de CTeStatusServico/
   * CTeConsultaProtocolo, que sao por UF). Use para "puxar" os documentos
   * emitidos contra o CNPJ num periodo, paginando pelo `ultNSU` retornado.
   */
  async distribuicaoPorNSU(cnpj: string, ultNSU?: string): Promise<DistribuicaoResult> {
    const useCase = new DistribuicaoDFeUseCase({
      certificate: this.certificate,
      transport: this.transport,
      environment: this.environment
    });
    return useCase.consultarPorNSU(cnpj, this.uf, ultNSU);
  }

  /**
   * Gera o PDF do DACTE a partir do XML autorizado do CT-e (o mesmo XML
   * retornado por `consultar()` ou `distribuicaoPorNSU()`). Requer `pdfkit`
   * instalado como dependencia (peerDependency opcional do pacote).
   */
  async dacte(xmlAutorizado: string): Promise<Buffer> {
    const useCase = new GerarDacteUseCase();
    return useCase.execute(xmlAutorizado);
  }

  // TODO: transmitir(), cancelar() do CT-e, cartaCorrecao(), inutilizar()
}
