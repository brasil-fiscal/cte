import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DesacordoCTeUseCase } from '@cte/application/use-cases/DesacordoCTeUseCase';
import { CTeError } from '@cte/shared/errors/CTeError';
import { SefazRejectError } from '@brasil-fiscal/core';
import type { CertificateProvider, CertificateData } from '@cte/contracts/CertificateProvider';
import type { SefazTransport } from '@cte/contracts/SefazTransport';
import type { XmlSigner } from '@cte/contracts/XmlSigner';

function buildSoapEventoResponse(cStat: string, xMotivo: string, nProt?: string): string {
  return [
    '<soap12:Envelope xmlns:soap12="http://www.w3.org/2003/05/soap-envelope">',
    '<soap12:Body>',
    '<cteDadosMsg xmlns="http://www.portalfiscal.inf.br/cte/wsdl/CTeRecepcaoEvento">',
    '<retEventoCTe xmlns="http://www.portalfiscal.inf.br/cte">',
    '<infEvento>',
    `<cStat>${cStat}</cStat>`,
    `<xMotivo>${xMotivo}</xMotivo>`,
    nProt ? `<nProt>${nProt}</nProt>` : '',
    '<chCTe>23240412345678000195570010000000011234567890</chCTe>',
    '<tpEvento>610110</tpEvento>',
    '<dhRegEvento>2024-04-29T10:00:00-04:00</dhRegEvento>',
    '</infEvento>',
    '</retEventoCTe>',
    '</cteDadosMsg>',
    '</soap12:Body>',
    '</soap12:Envelope>'
  ].join('');
}

const fakeCert: CertificateData = {
  pfx: Buffer.from('fake-pfx'),
  password: 'test',
  notAfter: new Date('2030-01-01'),
  privateKey: 'fake-key',
  certPem: 'fake-cert'
};

// Chave com UF 23 (CE, atendida pelo SVRS na tabela atual)
const VALID_CHAVE = '23240412345678000195570010000000011234567890';
const VALID_CNPJ = '12345678000195';
const VALID_CPF = '12345678901';

function createDeps(
  soapResponse: string,
  opts?: { signWithoutSignature?: boolean }
): { certificate: CertificateProvider; transport: SefazTransport; xmlSigner: XmlSigner } {
  const certificate: CertificateProvider = {
    load: async () => fakeCert
  };
  const transport: SefazTransport = {
    send: async () => ({ xml: soapResponse, statusCode: 200 })
  };
  const xmlSigner: XmlSigner = {
    sign: (xml: string) =>
      opts?.signWithoutSignature ? xml : `${xml}<Signature>fake</Signature>`
  };

  return { certificate, transport, xmlSigner };
}

describe('DesacordoCTeUseCase.registrar', () => {
  it('deve registrar o evento de Desacordo com sucesso (cStat 135)', async () => {
    const response = buildSoapEventoResponse('135', 'Evento registrado e vinculado ao CT-e', '923456789012345');
    const useCase = new DesacordoCTeUseCase({ ...createDeps(response), environment: 'homologation' });

    const result = await useCase.registrar({
      chaveAcesso: VALID_CHAVE,
      cnpjTomador: VALID_CNPJ,
      justificativa: 'Valor do frete divergente do combinado'
    });

    assert.equal(result.cStat, '135');
    assert.equal(result.nProt, '923456789012345');
  });

  it('deve lancar SefazRejectError para cStat diferente de 135/136', async () => {
    const response = buildSoapEventoResponse('573', 'Duplicidade de evento');
    const useCase = new DesacordoCTeUseCase({ ...createDeps(response), environment: 'homologation' });

    await assert.rejects(
      () =>
        useCase.registrar({
          chaveAcesso: VALID_CHAVE,
          cnpjTomador: VALID_CNPJ,
          justificativa: 'Valor do frete divergente do combinado'
        }),
      (err: unknown) => {
        assert.ok(err instanceof SefazRejectError);
        assert.equal(err.cStat, '573');
        return true;
      }
    );
  });

  it('deve lancar CTeError para chave de acesso invalida', async () => {
    const useCase = new DesacordoCTeUseCase({ ...createDeps(''), environment: 'homologation' });

    await assert.rejects(
      () =>
        useCase.registrar({
          chaveAcesso: '123',
          cnpjTomador: VALID_CNPJ,
          justificativa: 'Valor do frete divergente do combinado'
        }),
      (err: unknown) => {
        assert.ok(err instanceof CTeError);
        return true;
      }
    );
  });

  it('deve lancar CTeError para CNPJ invalido', async () => {
    const useCase = new DesacordoCTeUseCase({ ...createDeps(''), environment: 'homologation' });

    await assert.rejects(
      () =>
        useCase.registrar({
          chaveAcesso: VALID_CHAVE,
          cnpjTomador: '123',
          justificativa: 'Valor do frete divergente do combinado'
        }),
      (err: unknown) => {
        assert.ok(err instanceof CTeError);
        return true;
      }
    );
  });

  it('deve registrar o evento de Desacordo com tomador pessoa fisica (CPF)', async () => {
    const response = buildSoapEventoResponse('135', 'Evento registrado e vinculado ao CT-e', '923456789012345');
    const useCase = new DesacordoCTeUseCase({ ...createDeps(response), environment: 'homologation' });

    const result = await useCase.registrar({
      chaveAcesso: VALID_CHAVE,
      cpfTomador: VALID_CPF,
      justificativa: 'Valor do frete divergente do combinado'
    });

    assert.equal(result.cStat, '135');
  });

  it('deve lancar CTeError para CPF invalido', async () => {
    const useCase = new DesacordoCTeUseCase({ ...createDeps(''), environment: 'homologation' });

    await assert.rejects(
      () =>
        useCase.registrar({
          chaveAcesso: VALID_CHAVE,
          cpfTomador: '123',
          justificativa: 'Valor do frete divergente do combinado'
        }),
      (err: unknown) => {
        assert.ok(err instanceof CTeError);
        return true;
      }
    );
  });

  it('deve lancar CTeError quando nem CNPJ nem CPF do tomador sao informados', async () => {
    const useCase = new DesacordoCTeUseCase({ ...createDeps(''), environment: 'homologation' });

    await assert.rejects(
      () =>
        useCase.registrar({
          chaveAcesso: VALID_CHAVE,
          justificativa: 'Valor do frete divergente do combinado'
        }),
      (err: unknown) => {
        assert.ok(err instanceof CTeError);
        assert.ok(err.message.includes('cnpjTomador ou cpfTomador'));
        return true;
      }
    );
  });

  it('deve lancar CTeError quando CNPJ e CPF do tomador sao informados juntos', async () => {
    const useCase = new DesacordoCTeUseCase({ ...createDeps(''), environment: 'homologation' });

    await assert.rejects(
      () =>
        useCase.registrar({
          chaveAcesso: VALID_CHAVE,
          cnpjTomador: VALID_CNPJ,
          cpfTomador: VALID_CPF,
          justificativa: 'Valor do frete divergente do combinado'
        }),
      (err: unknown) => {
        assert.ok(err instanceof CTeError);
        assert.ok(err.message.includes('apenas um'));
        return true;
      }
    );
  });

  it('deve lancar CTeError quando a justificativa tem menos de 15 caracteres', async () => {
    const useCase = new DesacordoCTeUseCase({ ...createDeps(''), environment: 'homologation' });

    await assert.rejects(
      () =>
        useCase.registrar({
          chaveAcesso: VALID_CHAVE,
          cnpjTomador: VALID_CNPJ,
          justificativa: 'muito curta'
        }),
      (err: unknown) => {
        assert.ok(err instanceof CTeError);
        assert.ok(err.message.includes('15 caracteres'));
        return true;
      }
    );
  });

  it('deve lancar CTeError se o XmlSigner nao produzir um elemento Signature', async () => {
    const useCase = new DesacordoCTeUseCase({
      ...createDeps('', { signWithoutSignature: true }),
      environment: 'homologation'
    });

    await assert.rejects(
      () =>
        useCase.registrar({
          chaveAcesso: VALID_CHAVE,
          cnpjTomador: VALID_CNPJ,
          justificativa: 'Valor do frete divergente do combinado'
        }),
      (err: unknown) => {
        assert.ok(err instanceof CTeError);
        assert.ok(err.message.includes('Signature'));
        return true;
      }
    );
  });
});

describe('DesacordoCTeUseCase.cancelar', () => {
  it('deve cancelar o evento de Desacordo com sucesso (cStat 136)', async () => {
    const response = buildSoapEventoResponse('136', 'Evento registrado, nao vinculado ao CT-e', '923456789012346');
    const useCase = new DesacordoCTeUseCase({ ...createDeps(response), environment: 'homologation' });

    const result = await useCase.cancelar({
      chaveAcesso: VALID_CHAVE,
      cnpjTomador: VALID_CNPJ,
      protocoloDesacordo: '923456789012345'
    });

    assert.equal(result.cStat, '136');
  });

  it('deve lancar CTeError quando o protocolo do Desacordo nao e informado', async () => {
    const useCase = new DesacordoCTeUseCase({ ...createDeps(''), environment: 'homologation' });

    await assert.rejects(
      () =>
        useCase.cancelar({
          chaveAcesso: VALID_CHAVE,
          cnpjTomador: VALID_CNPJ,
          protocoloDesacordo: ''
        }),
      (err: unknown) => {
        assert.ok(err instanceof CTeError);
        assert.ok(err.message.includes('Protocolo'));
        return true;
      }
    );
  });
});
