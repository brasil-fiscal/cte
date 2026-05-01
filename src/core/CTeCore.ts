import {
  A1CertificateProvider,
  DefaultXmlSigner,
  NodeHttpSefazTransport,
  CertificateProvider,
  XmlSigner,
  SefazTransport
} from '@brasil-fiscal/core';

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

export class CTeCore {
  private readonly certificate: CertificateProvider;
  private readonly xmlSigner: XmlSigner;
  private readonly transport: SefazTransport;
  private readonly ambiente: CTeAmbiente;
  private readonly uf: string;

  private constructor(config: CTeCoreConfig) {
    this.certificate = config.certificate ?? new A1CertificateProvider(config.pfx, config.senha);
    this.xmlSigner = config.xmlSigner ?? new DefaultXmlSigner();
    this.transport = config.transport ?? new NodeHttpSefazTransport();
    this.ambiente = config.ambiente;
    this.uf = config.uf;
  }

  static create(config: CTeCoreConfig): CTeCore {
    return new CTeCore(config);
  }

  // TODO: transmitir(), consultar(), cancelar(), cartaCorrecao(), inutilizar()
}
