import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { GerarDacteUseCase } from '@cte/application/use-cases/GerarDacteUseCase';
import { CTeError } from '@cte/shared/errors/CTeError';
import { SAMPLE_CTE_XML } from './sample-cte';

describe('GerarDacteUseCase', () => {
  it('deve gerar PDF como Buffer nao-vazio', async () => {
    const useCase = new GerarDacteUseCase();
    const pdf = await useCase.execute(SAMPLE_CTE_XML);

    assert.ok(Buffer.isBuffer(pdf));
    assert.ok(pdf.length > 0);
  });

  it('deve gerar PDF que comeca com %PDF', async () => {
    const useCase = new GerarDacteUseCase();
    const pdf = await useCase.execute(SAMPLE_CTE_XML);

    const header = pdf.subarray(0, 5).toString('ascii');
    assert.equal(header, '%PDF-');
  });

  it('deve lancar CTeError para XML invalido', async () => {
    const useCase = new GerarDacteUseCase();

    await assert.rejects(
      () => useCase.execute('<xml>sem cte</xml>'),
      (err: unknown) => {
        assert.ok(err instanceof CTeError);
        return true;
      }
    );
  });

  it('deve lancar CTeError para XML vazio', async () => {
    const useCase = new GerarDacteUseCase();

    await assert.rejects(
      () => useCase.execute(''),
      (err: unknown) => {
        assert.ok(err instanceof CTeError);
        return true;
      }
    );
  });
});
