import { CertificateProvider } from '@cte/contracts/CertificateProvider';
import { SefazTransport } from '@cte/contracts/SefazTransport';
import { XmlSigner } from '@cte/contracts/XmlSigner';
import { CTeEnvironment } from '@cte/core/types';
import { CTeError } from '@cte/shared/errors/CTeError';
import { SefazRejectError, extractSoapBody, formatDate } from '@brasil-fiscal/core';
import { getCteUrl, ibgeToUf, CTeEnvironment as CteUrlEnvironment } from '@cte/shared/constants/cte-urls';
import {
  buildDesacordoXml,
  buildCancelDesacordoXml,
  wrapEventoEnvelope,
  parseEventoResponse,
  EVENTO_SOAP_ACTION,
  EventoCTeResult,
  DocumentoTomador
} from '@cte/infra/sefaz/evento-soap';

export type { EventoCTeResult } from '@cte/infra/sefaz/evento-soap';

type DesacordoDeps = {
  readonly certificate: CertificateProvider;
  readonly transport: SefazTransport;
  readonly xmlSigner: XmlSigner;
  readonly environment: CTeEnvironment;
};

/**
 * Exatamente um entre `cnpjTomador`/`cpfTomador` deve ser informado — o
 * tomador do servico pode ser pessoa juridica (CNPJ) ou, desde que a SEFAZ
 * passou a aceitar, pessoa fisica nao-contribuinte (CPF).
 */
export type RegistrarDesacordoInput = {
  readonly chaveAcesso: string;
  readonly cnpjTomador?: string;
  readonly cpfTomador?: string;
  readonly justificativa: string;
};

export type CancelarDesacordoInput = {
  readonly chaveAcesso: string;
  readonly cnpjTomador?: string;
  readonly cpfTomador?: string;
  readonly protocoloDesacordo: string;
};

function toCteEnv(env: CTeEnvironment): CteUrlEnvironment {
  return env === 'homologation' ? 'homologacao' : 'producao';
}

export class DesacordoCTeUseCase {
  constructor(private readonly deps: DesacordoDeps) {}

  async registrar(input: RegistrarDesacordoInput): Promise<EventoCTeResult> {
    this.validateChave(input.chaveAcesso);
    const documentoTomador = this.validateDocumentoTomador(input);
    if (!input.justificativa || input.justificativa.length < 15) {
      throw new CTeError('Justificativa deve ter no minimo 15 caracteres');
    }

    const cOrgao = input.chaveAcesso.substring(0, 2);
    const eventoXml = buildDesacordoXml(
      input.chaveAcesso,
      documentoTomador,
      cOrgao,
      this.tpAmb(),
      formatDate(new Date()),
      input.justificativa
    );

    return this.enviar(eventoXml, cOrgao);
  }

  async cancelar(input: CancelarDesacordoInput): Promise<EventoCTeResult> {
    this.validateChave(input.chaveAcesso);
    const documentoTomador = this.validateDocumentoTomador(input);
    if (!input.protocoloDesacordo) {
      throw new CTeError('Protocolo do evento de Desacordo e obrigatorio para cancela-lo');
    }

    const cOrgao = input.chaveAcesso.substring(0, 2);
    const eventoXml = buildCancelDesacordoXml(
      input.chaveAcesso,
      documentoTomador,
      cOrgao,
      this.tpAmb(),
      formatDate(new Date()),
      input.protocoloDesacordo
    );

    return this.enviar(eventoXml, cOrgao);
  }

  private async enviar(eventoXml: string, cOrgao: string): Promise<EventoCTeResult> {
    const { certificate, transport, xmlSigner, environment } = this.deps;
    const uf = ibgeToUf(cOrgao);

    const cert = await certificate.load();
    const signedXml = xmlSigner.sign(eventoXml, cert);

    // Guarda de seguranca: o `DefaultXmlSigner` do core so' reconhece
    // <infEvento>/<evento> por padrao (config voltada para NFe). Eventos de
    // CT-e usam a raiz <eventoCTe> — o `CTeCore` precisa instanciar o signer
    // com a config estendida (ver CTeCore.ts). Se isso for esquecido, o
    // `.replace()` interno do signer nao encontra o par de tags e devolve o
    // XML sem assinatura, silenciosamente. Falhar aqui de forma explicita e'
    // preferivel a enviar um evento nao assinado para a SEFAZ.
    if (!signedXml.includes('<Signature')) {
      throw new CTeError(
        'Falha ao assinar o evento: elemento <Signature> nao encontrado no XML resultante. ' +
          'Verifique se o XmlSigner esta configurado para reconhecer a raiz <eventoCTe>.'
      );
    }

    const envelope = wrapEventoEnvelope(signedXml);
    const url = getCteUrl(uf, toCteEnv(environment), 'CTeRecepcaoEvento');

    const response = await transport.send({
      url,
      soapAction: EVENTO_SOAP_ACTION,
      xml: envelope,
      pfx: cert.pfx,
      password: cert.password
    });

    const body = extractSoapBody(response.xml);
    const result = parseEventoResponse(body);

    if (result.cStat === '135' || result.cStat === '136') {
      return result;
    }

    throw new SefazRejectError(result.cStat, result.xMotivo, uf);
  }

  private tpAmb(): '1' | '2' {
    return this.deps.environment === 'production' ? '1' : '2';
  }

  private validateChave(chaveAcesso: string): void {
    if (!/^\d{44}$/.test(chaveAcesso)) {
      throw new CTeError('Chave de acesso invalida: deve ter 44 digitos numericos');
    }
  }

  /**
   * Exige exatamente um entre `cnpjTomador`/`cpfTomador` — nunca os dois,
   * nunca nenhum. Retorna o `DocumentoTomador` ja' validado, pronto para
   * montar o XML do evento.
   */
  private validateDocumentoTomador(input: {
    readonly cnpjTomador?: string;
    readonly cpfTomador?: string;
  }): DocumentoTomador {
    const { cnpjTomador, cpfTomador } = input;

    if (cnpjTomador && cpfTomador) {
      throw new CTeError('Informe apenas um entre cnpjTomador e cpfTomador, nao os dois');
    }
    if (!cnpjTomador && !cpfTomador) {
      throw new CTeError('E necessario informar cnpjTomador ou cpfTomador');
    }
    if (cnpjTomador) {
      if (!/^\d{14}$/.test(cnpjTomador)) {
        throw new CTeError('CNPJ do tomador invalido: deve ter 14 digitos numericos');
      }
      return { cnpj: cnpjTomador };
    }

    if (!/^\d{11}$/.test(cpfTomador as string)) {
      throw new CTeError('CPF do tomador invalido: deve ter 11 digitos numericos');
    }
    return { cpf: cpfTomador };
  }
}
