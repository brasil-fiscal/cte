import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ConsultaProtocoloUseCase } from '@cte/application/use-cases/ConsultaProtocoloUseCase';
import { CTeValidationError } from '@cte/shared/errors';
import { respostaSoap, retConsSit } from '../../fixtures/retornos';
import { transportFake, dadosDoEnvelope } from '../../helpers/transport-fake';
import { depsDeTeste } from '../../helpers/deps';

const chaveMT = '51260911222333000181570010000001231123456780';
const chaveSP = '35260911222333000181570010000001231123456780';

describe('ConsultaProtocoloUseCase', () => {
  it('CT-e autorizado', async () => {
    const transport = transportFake(respostaSoap(retConsSit(chaveMT)));
    const r = await new ConsultaProtocoloUseCase(depsDeTeste(transport)).execute(chaveMT);

    assert.equal(r.autorizado, true);
    assert.equal(r.cancelado, false);
    assert.equal(r.protocolo, '151260000000001');
    assert.deepEqual(r.dataAutorizacao, new Date('2026-09-26T11:00:05-03:00'));
    assert.equal(
      dadosDoEnvelope(transport.enviados[0]),
      '<consSitCTe xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00">' +
        `<tpAmb>2</tpAmb><xServ>CONSULTAR</xServ><chCTe>${chaveMT}</chCTe></consSitCTe>`
    );
  });

  it('CT-e cancelado (101)', async () => {
    const transport = transportFake(
      respostaSoap(retConsSit(chaveMT, '101', 'Cancelamento de CT-e homologado'))
    );
    const r = await new ConsultaProtocoloUseCase(depsDeTeste(transport)).execute(chaveMT);
    assert.equal(r.cancelado, true);
    assert.equal(r.autorizado, false);
  });

  it('consulta vai para o autorizador da UF da chave, nao da configuracao', async () => {
    const transport = transportFake(respostaSoap(retConsSit(chaveSP)));
    await new ConsultaProtocoloUseCase(depsDeTeste(transport)).execute(chaveSP);
    assert.equal(
      transport.enviados[0].url,
      'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeConsultaV4.asmx'
    );
  });

  it('chave invalida nao chega a SEFAZ', async () => {
    const transport = transportFake(respostaSoap(retConsSit(chaveMT)));
    await assert.rejects(
      new ConsultaProtocoloUseCase(depsDeTeste(transport)).execute('123'),
      CTeValidationError
    );
    assert.equal(transport.enviados.length, 0);
  });
});
