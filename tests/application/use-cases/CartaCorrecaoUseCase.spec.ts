import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CartaCorrecaoUseCase } from '@cte/application/use-cases/CartaCorrecaoUseCase';
import { CTeValidationError } from '@cte/shared/errors';
import { respostaSoap, retEvento } from '../../fixtures/retornos';
import { transportFake, dadosDoEnvelope } from '../../helpers/transport-fake';
import { depsDeTeste } from '../../helpers/deps';

const chave = '51260911222333000181570010000001231123456780';

describe('CartaCorrecaoUseCase', () => {
  it('registra a CC-e com a sequencia informada', async () => {
    const transport = transportFake(respostaSoap(retEvento(chave, '110110')));
    const r = await new CartaCorrecaoUseCase(depsDeTeste(transport)).execute({
      chaveAcesso: chave,
      sequencia: 2,
      correcoes: [{ grupo: 'ide', campo: 'natOp', valor: 'TRANSPORTE DE CARGA' }]
    });

    assert.equal(r.sucesso, true);
    const evento = dadosDoEnvelope(transport.enviados[0]);
    assert.ok(evento.includes(`Id="ID110110${chave}002"`), evento.slice(0, 200));
    assert.ok(evento.includes('<tpEvento>110110</tpEvento><nSeqEvento>002</nSeqEvento>'));
  });

  it('sem correcoes nao chega a SEFAZ', async () => {
    const transport = transportFake(respostaSoap(retEvento(chave, '110110')));
    await assert.rejects(
      new CartaCorrecaoUseCase(depsDeTeste(transport)).execute({
        chaveAcesso: chave,
        sequencia: 1,
        correcoes: []
      }),
      CTeValidationError
    );
    assert.equal(transport.enviados.length, 0);
  });

  it('campo com mais de 20 caracteres nao chega a SEFAZ', async () => {
    const transport = transportFake(respostaSoap(retEvento(chave, '110110')));
    await assert.rejects(
      new CartaCorrecaoUseCase(depsDeTeste(transport)).execute({
        chaveAcesso: chave,
        sequencia: 1,
        correcoes: [{ grupo: 'ide', campo: 'x'.repeat(21), valor: 'A' }]
      }),
      CTeValidationError
    );
    assert.equal(transport.enviados.length, 0);
  });
});
