import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { StatusServicoUseCase } from '@cte/application/use-cases/StatusServicoUseCase';
import { transportFake, dadosDoEnvelope } from '../../helpers/transport-fake';
import { depsDeTeste } from '../../helpers/deps';
import { respostaSoap, retConsStatServ } from '../../fixtures/retornos';

describe('StatusServicoUseCase', () => {
  it('servico em operacao (107)', async () => {
    const transport = transportFake(respostaSoap(retConsStatServ()));
    const r = await new StatusServicoUseCase(depsDeTeste(transport)).execute();

    assert.deepEqual(r, {
      online: true,
      codigoStatus: '107',
      motivo: 'Servico em Operacao',
      tempoMedio: 1,
      observacao: undefined
    });

    const req = transport.enviados[0];
    assert.equal(req.url, 'https://homologacao.sefaz.mt.gov.br/ctews2/services/CTeStatusServicoV4');
    assert.equal(
      req.soapAction,
      'http://www.portalfiscal.inf.br/cte/wsdl/CTeStatusServicoV4/cteStatusServicoCT'
    );
    assert.equal(
      dadosDoEnvelope(req),
      '<consStatServCTe xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00">' +
        '<tpAmb>2</tpAmb><cUF>51</cUF><xServ>STATUS</xServ></consStatServCTe>'
    );
  });

  it('servico paralisado', async () => {
    const transport = transportFake(respostaSoap(retConsStatServ('108', 'Servico Paralisado')));
    const r = await new StatusServicoUseCase(depsDeTeste(transport)).execute();
    assert.equal(r.online, false);
    assert.equal(r.codigoStatus, '108');
  });
});
