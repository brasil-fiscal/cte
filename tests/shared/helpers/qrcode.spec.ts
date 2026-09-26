import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildQrCodeUrl, inserirInfCTeSupl } from '@cte/shared/helpers/qrcode';
import { CTeError } from '@cte/shared/errors';

const chave = '51260911222333000181570010000001231123456780';

describe('QR Code do CT-e', () => {
  it('monta a URL com chCTe e tpAmb', () => {
    assert.equal(
      buildQrCodeUrl('https://homologacao.sefaz.mt.gov.br/cte/qrcode', chave, '2'),
      `https://homologacao.sefaz.mt.gov.br/cte/qrcode?chCTe=${chave}&tpAmb=2`
    );
  });

  it('insere o infCTeSupl entre </infCte> e <Signature, com & escapado', () => {
    const assinado = '<CTe><infCte Id="x"></infCte><Signature xmlns="ds"></Signature></CTe>';
    assert.equal(
      inserirInfCTeSupl(assinado, 'https://x/qr?chCTe=1&tpAmb=2'),
      '<CTe><infCte Id="x"></infCte><infCTeSupl><qrCodCTe>https://x/qr?chCTe=1&amp;tpAmb=2' +
        '</qrCodCTe></infCTeSupl><Signature xmlns="ds"></Signature></CTe>'
    );
  });

  it('recusa XML sem assinatura', () => {
    assert.throws(() => inserirInfCTeSupl('<CTe><infCte></infCte></CTe>', 'https://x'), CTeError);
  });
});
