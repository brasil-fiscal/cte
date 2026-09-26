import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { GerarDacteUseCase } from '@cte/application/use-cases/GerarDacteUseCase';
import { prepararCTe } from '@cte/application/prepararCTe';
import { montarCteProc } from '@cte/infra/sefaz/proc';
import { CTeError } from '@cte/shared/errors';
import { cteValido } from '../../fixtures/cte-props';
import { protCTe } from '../../fixtures/retornos';
import { certificadoDeTeste, depsPreparo } from '../../helpers/assinatura';

function ehPdf(pdf: Buffer): boolean {
  return (
    pdf.subarray(0, 5).toString('latin1') === '%PDF-' &&
    pdf.subarray(-1024).toString('latin1').includes('%%EOF')
  );
}

describe('GerarDacteUseCase', () => {
  it('gera PDF a partir do cteProc autorizado', async () => {
    const cert = await certificadoDeTeste();
    const { chave, xml } = prepararCTe(cteValido(), cert, depsPreparo());
    const pdf = await new GerarDacteUseCase().execute(montarCteProc(xml, protCTe(chave)));
    assert.ok(ehPdf(pdf));
    assert.ok(pdf.length > 5000, `PDF pequeno demais: ${pdf.length} bytes`);
  });

  it('gera PDF de pre-visualizacao para CT-e ainda sem protocolo', async () => {
    const cert = await certificadoDeTeste();
    const { xml } = prepararCTe(cteValido(), cert, depsPreparo());
    assert.ok(ehPdf(await new GerarDacteUseCase().execute(xml)));
  });

  it('gera PDF com muitos documentos transportados sem quebrar', async () => {
    const cert = await certificadoDeTeste();
    const itens = Array.from({ length: 40 }, (_, i) => ({
      chave: '5126091122233300018155001' + String(i + 1).padStart(9, '0') + '1123456780'
    }));
    const { chave, xml } = prepararCTe(
      cteValido({ documentos: { tipo: 'nfe', itens } }),
      cert,
      depsPreparo()
    );
    assert.ok(ehPdf(await new GerarDacteUseCase().execute(montarCteProc(xml, protCTe(chave)))));
  });

  it('XML que nao e CT-e lanca CTeError', async () => {
    await assert.rejects(new GerarDacteUseCase().execute('<nfeProc/>'), CTeError);
  });
});
