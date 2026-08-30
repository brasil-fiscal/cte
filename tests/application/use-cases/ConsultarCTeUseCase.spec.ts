import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ConsultarCTeUseCase } from '@cte/application/use-cases/ConsultarCTeUseCase';
import { CTeError } from '@cte/shared/errors/CTeError';
import { SefazRejectError } from '@brasil-fiscal/core';
import type { CertificateProvider, CertificateData } from '@cte/contracts/CertificateProvider';
import type { SefazTransport } from '@cte/contracts/SefazTransport';

function buildSoapConsultaResponse(cStat: string, xMotivo: string, nProt?: string): string {
  const protCTe = nProt
    ? [
        '<protCTe versao="4.00">',
        '<infProt>',
        `<cStat>${cStat}</cStat>`,
        `<xMotivo>${xMotivo}</xMotivo>`,
        `<nProt>${nProt}</nProt>`,
        '<dhRecbto>2024-04-29T10:00:00-04:00</dhRecbto>',
        '</infProt>',
        '</protCTe>'
      ].join('')
    : '';

  return [
    '<soap12:Envelope xmlns:soap12="http://www.w3.org/2003/05/soap-envelope">',
    '<soap12:Body>',
    '<retConsSitCTe xmlns="http://www.portalfiscal.inf.br/cte">',
    `<cStat>${cStat}</cStat>`,
    `<xMotivo>${xMotivo}</xMotivo>`,
    protCTe,
    '</retConsSitCTe>',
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

describe('ConsultarCTeUseCase', () => {
  function createUseCase(soapResponse: string): ConsultarCTeUseCase {
    const certificate: CertificateProvider = {
      load: async () => fakeCert
    };
    const transport: SefazTransport = {
      send: async () => ({ xml: soapResponse, statusCode: 200 })
    };

    return new ConsultarCTeUseCase({
      certificate,
      transport,
      environment: 'homologation'
    });
  }

  it('deve retornar ConsultarCTeResult para CT-e autorizado (cStat 100)', async () => {
    const response = buildSoapConsultaResponse('100', 'Autorizado o uso do CT-e', '351240000012345');

    const useCase = createUseCase(response);
    const result = await useCase.execute(VALID_CHAVE);

    assert.equal(result.codigoStatus, '100');
    assert.equal(result.protocolo, '351240000012345');
    assert.equal(result.motivo, 'Autorizado o uso do CT-e');
    assert.ok(result.dataAutorizacao instanceof Date);
  });

  it('deve retornar ConsultarCTeResult para CT-e cancelado (cStat 101)', async () => {
    const response = buildSoapConsultaResponse('101', 'Cancelamento de CT-e homologado', '351240000012346');

    const useCase = createUseCase(response);
    const result = await useCase.execute(VALID_CHAVE);

    assert.equal(result.codigoStatus, '101');
    assert.equal(result.protocolo, '351240000012346');
  });

  it('deve lancar SefazRejectError para cStat diferente de 100/101', async () => {
    const response = buildSoapConsultaResponse('656', 'CT-e nao consta na base de dados da SEFAZ');

    const useCase = createUseCase(response);

    await assert.rejects(
      () => useCase.execute(VALID_CHAVE),
      (err: unknown) => {
        assert.ok(err instanceof SefazRejectError);
        assert.equal(err.cStat, '656');
        return true;
      }
    );
  });

  it('deve lancar CTeError para chave com menos de 44 digitos', async () => {
    const useCase = createUseCase('');

    await assert.rejects(
      () => useCase.execute('123'),
      (err: unknown) => {
        assert.ok(err instanceof CTeError);
        assert.ok(err.message.includes('44 digitos'));
        return true;
      }
    );
  });

  it('deve lancar CTeError para chave com letras', async () => {
    const useCase = createUseCase('');

    await assert.rejects(
      () => useCase.execute('2324041234567800019557001000000001123456789A'),
      (err: unknown) => {
        assert.ok(err instanceof CTeError);
        return true;
      }
    );
  });

  it('deve extrair UF corretamente da chave de acesso (23 = CE) e resolver a URL do SVRS', async () => {
    const response = buildSoapConsultaResponse('100', 'Autorizado', '351240000012345');

    let capturedUrl = '';
    const certificate: CertificateProvider = {
      load: async () => fakeCert
    };
    const transport: SefazTransport = {
      send: async (req) => {
        capturedUrl = req.url;
        return { xml: response, statusCode: 200 };
      }
    };

    const useCase = new ConsultarCTeUseCase({
      certificate,
      transport,
      environment: 'homologation'
    });

    await useCase.execute(VALID_CHAVE);
    assert.ok(capturedUrl.includes('svrs.rs.gov.br'));
  });

  it('deve lancar CTeError para codigo IBGE de UF desconhecido na chave', async () => {
    // "00" nao e' codigo IBGE de nenhuma UF
    const chaveInvalida = '00240412345678000195570010000000011234567890';
    const useCase = createUseCase('');

    await assert.rejects(
      () => useCase.execute(chaveInvalida),
      (err: unknown) => {
        assert.ok(err instanceof CTeError);
        return true;
      }
    );
  });

  it('deve resolver a URL de SP para chave emitida pela SEFAZ-PE (grupo "SVSP")', async () => {
    // Chave com UF 26 (PE) — atendida pelo mesmo host de SP, confirmado com teste real
    const chavePe = '26240412345678000195570010000000011234567890';
    const response = buildSoapConsultaResponse('100', 'Autorizado', '351240000012345');

    let capturedUrl = '';
    const certificate: CertificateProvider = { load: async () => fakeCert };
    const transport: SefazTransport = {
      send: async (req) => {
        capturedUrl = req.url;
        return { xml: response, statusCode: 200 };
      }
    };

    const useCase = new ConsultarCTeUseCase({
      certificate,
      transport,
      environment: 'homologation'
    });

    await useCase.execute(chavePe);
    assert.ok(capturedUrl.includes('nfe.fazenda.sp.gov.br'));
  });
});
