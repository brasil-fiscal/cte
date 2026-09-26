import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getAutorizador, getCTeUrl } from '@cte/shared/constants/cte-autorizadores';
import { CTeError } from '@cte/shared/errors';

describe('autorizadores do CT-e', () => {
  it('UF com autorizador proprio', () => {
    assert.equal(getAutorizador('MT'), 'MT');
    assert.equal(getAutorizador('sp'), 'SP');
  });

  it('UF atendida por SVRS e por SVSP', () => {
    assert.equal(getAutorizador('BA'), 'SVRS');
    assert.equal(getAutorizador('PE'), 'SVSP');
  });

  it('URL de recepcao de MT em homologacao', () => {
    assert.equal(
      getCTeUrl('MT', 'homologacao', 'recepcao'),
      'https://homologacao.sefaz.mt.gov.br/ctews2/services/CTeRecepcaoSincV4'
    );
  });

  it('URL de status de UF atendida pela SVRS em producao', () => {
    assert.equal(
      getCTeUrl('BA', 'producao', 'status'),
      'https://cte.svrs.rs.gov.br/ws/CTeStatusServicoV4/CTeStatusServicoV4.asmx'
    );
  });

  it('todo autorizador tem as 5 URLs nos 2 ambientes', () => {
    for (const uf of ['MG', 'MS', 'MT', 'PR', 'RS', 'SP', 'BA', 'PE']) {
      for (const amb of ['homologacao', 'producao'] as const) {
        for (const s of ['recepcao', 'consulta', 'status', 'evento', 'qrCode'] as const) {
          assert.match(getCTeUrl(uf, amb, s), /^https?:\/\//, `${uf} ${amb} ${s}`);
        }
      }
    }
  });

  it('UF inexistente lanca CTeError', () => {
    assert.throws(() => getAutorizador('XX'), CTeError);
  });
});
