import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { StatusServicoUseCase } from '@cte/application/use-cases/StatusServicoUseCase';
import { CTeError } from '@cte/shared/errors/CTeError';
import { SefazRejectError } from '@brasil-fiscal/core';
import type { CertificateProvider, CertificateData } from '@cte/contracts/CertificateProvider';
import type { SefazTransport } from '@cte/contracts/SefazTransport';

function buildSoapStatusResponse(
  cStat: string,
  xMotivo: string,
  cUF?: string,
  tMed?: string
): string {
  return [
    '<soap12:Envelope xmlns:soap12="http://www.w3.org/2003/05/soap-envelope">',
    '<soap12:Body>',
    '<retConsStatServCTe xmlns="http://www.portalfiscal.inf.br/cte">',
    `<tpAmb>2</tpAmb>`,
    cUF ? `<cUF>${cUF}</cUF>` : '',
    `<cStat>${cStat}</cStat>`,
    `<xMotivo>${xMotivo}</xMotivo>`,
    '<dhRecbto>2024-04-29T10:00:00-04:00</dhRecbto>',
    tMed ? `<tMed>${tMed}</tMed>` : '',
    '</retConsStatServCTe>',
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

describe('StatusServicoUseCase', () => {
  function createUseCase(soapResponse: string): StatusServicoUseCase {
    const certificate: CertificateProvider = {
      load: async () => fakeCert
    };
    const transport: SefazTransport = {
      send: async () => ({ xml: soapResponse, statusCode: 200 })
    };

    return new StatusServicoUseCase({
      certificate,
      transport,
      environment: 'homologation'
    });
  }

  it('deve retornar StatusServicoResult com emOperacao=true quando o servico esta em operacao (cStat 107)', async () => {
    const response = buildSoapStatusResponse('107', 'Servico em Operacao', '23', '1');

    const useCase = createUseCase(response);
    const result = await useCase.execute('CE');

    assert.equal(result.codigoStatus, '107');
    assert.equal(result.motivo, 'Servico em Operacao');
    assert.equal(result.emOperacao, true);
    assert.equal(result.cUF, '23');
    assert.ok(result.dataConsulta instanceof Date);
  });

  it('deve retornar StatusServicoResult com emOperacao=false quando o servico esta paralisado (cStat 108/109)', async () => {
    const response = buildSoapStatusResponse('108', 'Servico Paralisado Momentaneamente', '23');

    const useCase = createUseCase(response);
    const result = await useCase.execute('CE');

    assert.equal(result.codigoStatus, '108');
    assert.equal(result.emOperacao, false);
  });

  it('deve lancar SefazRejectError para cStat inesperado (fora de 107/108/109)', async () => {
    const response = buildSoapStatusResponse('108', 'Falha no schema XML');
    // Simula um cStat de erro real (fora do conjunto de respostas validas de status)
    const errorResponse = response.replace('<cStat>108</cStat>', '<cStat>215</cStat>');

    const useCase = createUseCase(errorResponse);

    await assert.rejects(
      () => useCase.execute('CE'),
      (err: unknown) => {
        assert.ok(err instanceof SefazRejectError);
        assert.equal(err.cStat, '215');
        return true;
      }
    );
  });

  it('deve lancar CTeError para UF invalida', async () => {
    const useCase = createUseCase('');

    await assert.rejects(
      () => useCase.execute('ceara'),
      (err: unknown) => {
        assert.ok(err instanceof CTeError);
        return true;
      }
    );
  });

  it('deve lancar CTeError para UF sem autorizador mapeado', async () => {
    const useCase = createUseCase('');

    await assert.rejects(
      () => useCase.execute('XX'),
      (err: unknown) => {
        assert.ok(err instanceof CTeError);
        return true;
      }
    );
  });

  it('deve resolver a URL do SVRS para UF atendida por ele', async () => {
    const response = buildSoapStatusResponse('107', 'Servico em Operacao', '23');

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

    const useCase = new StatusServicoUseCase({
      certificate,
      transport,
      environment: 'homologation'
    });

    await useCase.execute('CE');
    assert.ok(capturedUrl.includes('svrs.rs.gov.br'));
  });

  const casosAutorizadorProprio: ReadonlyArray<[uf: string, hostEsperado: string]> = [
    ['MG', 'fazenda.mg.gov.br'],
    ['MS', 'cte.ms.gov.br'],
    ['MT', 'sefaz.mt.gov.br'],
    ['PR', 'cte.fazenda.pr.gov.br'],
    ['SP', 'nfe.fazenda.sp.gov.br'],
    ['RS', 'svrs.rs.gov.br'],
    ['PE', 'nfe.fazenda.sp.gov.br'],
    ['AP', 'nfe.fazenda.sp.gov.br'],
    ['RR', 'nfe.fazenda.sp.gov.br']
  ];

  for (const [uf, hostEsperado] of casosAutorizadorProprio) {
    it(`deve resolver a URL do autorizador proprio para ${uf}`, async () => {
      const response = buildSoapStatusResponse('107', 'Servico em Operacao');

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

      const useCase = new StatusServicoUseCase({
        certificate,
        transport,
        environment: 'homologation'
      });

      await useCase.execute(uf);
      assert.ok(
        capturedUrl.includes(hostEsperado),
        `esperava host "${hostEsperado}" na URL, recebeu "${capturedUrl}"`
      );
    });
  }
});
