import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { gzipSync } from 'node:zlib';
import { SefazRejectError } from '@brasil-fiscal/core';
import { DistribuicaoDFeUseCase } from '@cte/application/use-cases/DistribuicaoDFeUseCase';
import { CTeError, CTeValidationError } from '@cte/shared/errors';
import { transportFake } from '../../helpers/transport-fake';
import { depsDeTeste } from '../../helpers/deps';

const NS = 'http://www.portalfiscal.inf.br/cte';
const cnpj = '11222333000181';

function zip(xml: string): string {
  return gzipSync(Buffer.from(xml, 'utf-8')).toString('base64');
}

function retDist(cStat: string, xMotivo: string, docs = ''): string {
  return (
    '<?xml version="1.0" encoding="utf-8"?>' +
    '<soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope"><soap:Body>' +
    `<cteDistDFeInteresseResponse xmlns="${NS}/wsdl/CTeDistribuicaoDFe"><cteDistDFeInteresseResult>` +
    `<retDistDFeInt xmlns="${NS}" versao="1.00"><tpAmb>2</tpAmb><verAplic>1.0.0</verAplic>` +
    `<cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo>` +
    '<dhResp>2026-12-11T10:00:00-03:00</dhResp>' +
    '<ultNSU>000000000000002</ultNSU><maxNSU>000000000000005</maxNSU>' +
    (docs ? `<loteDistDFeInt>${docs}</loteDistDFeInt>` : '') +
    '</retDistDFeInt></cteDistDFeInteresseResult></cteDistDFeInteresseResponse>' +
    '</soap:Body></soap:Envelope>'
  );
}

describe('DistribuicaoDFeUseCase', () => {
  it('consulta o Ambiente Nacional e descompacta cada docZip', async () => {
    const cteProc = '<cteProc versao="4.00"><CTe/></cteProc>';
    const evento = '<procEventoCTe versao="4.00"/>';
    const transport = transportFake(
      retDist(
        '138',
        'Documento localizado',
        `<docZip NSU="000000000000001" schema="procCTe_v4.00.xsd">${zip(cteProc)}</docZip>` +
          `<docZip schema="procEventoCTe_v4.00.xsd" NSU="000000000000002">${zip(evento)}</docZip>`
      )
    );
    const r = await new DistribuicaoDFeUseCase(depsDeTeste(transport)).execute({
      cnpj,
      ultNSU: '0'
    });

    assert.equal(r.codigoStatus, '138');
    assert.equal(r.ultNSU, '000000000000002');
    assert.equal(r.maxNSU, '000000000000005');
    assert.deepEqual(r.documentos, [
      { nsu: '000000000000001', schema: 'procCTe_v4.00.xsd', xml: cteProc },
      { nsu: '000000000000002', schema: 'procEventoCTe_v4.00.xsd', xml: evento }
    ]);

    const req = transport.enviados[0];
    assert.equal(
      req.url,
      'https://hom1.cte.fazenda.gov.br/CTeDistribuicaoDFe/CTeDistribuicaoDFe.asmx'
    );
    assert.equal(req.soapAction, `${NS}/wsdl/CTeDistribuicaoDFe/cteDistDFeInteresse`);
    assert.ok(
      req.xml.includes(
        `<cteDistDFeInteresse xmlns="${NS}/wsdl/CTeDistribuicaoDFe"><cteDadosMsg>` +
          `<distDFeInt xmlns="${NS}" versao="1.00"><tpAmb>2</tpAmb><cUFAutor>51</cUFAutor>` +
          `<CNPJ>${cnpj}</CNPJ><distNSU><ultNSU>000000000000000</ultNSU></distNSU></distDFeInt>`
      ),
      req.xml
    );
    assert.ok(!req.xml.includes('cteCabecMsg'), 'servico do AN nao usa cabecalho');
  });

  it('producao usa a URL de producao do AN', async () => {
    const transport = transportFake(retDist('137', 'Nenhum documento localizado'));
    const r = await new DistribuicaoDFeUseCase(depsDeTeste(transport, 'producao')).execute({
      cnpj
    });
    assert.equal(r.documentos.length, 0);
    assert.equal(
      transport.enviados[0].url,
      'https://www1.cte.fazenda.gov.br/CTeDistribuicaoDFe/CTeDistribuicaoDFe.asmx'
    );
    assert.ok(transport.enviados[0].xml.includes('<tpAmb>1</tpAmb>'));
  });

  it('rejeicao lanca SefazRejectError', async () => {
    const transport = transportFake(retDist('656', 'Rejeicao: Consumo indevido'));
    await assert.rejects(
      new DistribuicaoDFeUseCase(depsDeTeste(transport)).execute({ cnpj }),
      (err: unknown) => err instanceof SefazRejectError && err.cStat === '656'
    );
  });

  it('docZip corrompido lanca erro em vez de sumir com o documento', async () => {
    const transport = transportFake(
      retDist(
        '138',
        'ok',
        '<docZip NSU="000000000000001" schema="procCTe_v4.00.xsd">bGl4bw==</docZip>'
      )
    );
    await assert.rejects(
      new DistribuicaoDFeUseCase(depsDeTeste(transport)).execute({ cnpj }),
      (err: unknown) => err instanceof CTeError && /NSU 000000000000001/.test(err.message)
    );
  });

  it('CNPJ ou NSU invalidos nao chegam a SEFAZ', async () => {
    const transport = transportFake(retDist('137', 'x'));
    const uc = new DistribuicaoDFeUseCase(depsDeTeste(transport));
    await assert.rejects(uc.execute({ cnpj: '11222333000199' }), CTeValidationError);
    await assert.rejects(uc.execute({ cnpj, ultNSU: 'abc' }), CTeValidationError);
    assert.equal(transport.enviados.length, 0);
  });
});
