import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import * as api from '../src/index';

describe('API publica', () => {
  it('exporta fachada, erros e utilitarios', () => {
    for (const nome of [
      'CTeCore',
      'CTeError',
      'CTeValidationError',
      'CTeSchemaError',
      'CTeEnvioIncertoError',
      'CTeTimeoutError',
      'SefazRejectError',
      'CertificateError',
      'XsdSchemaValidator',
      'A1CertificateProvider',
      'NodeHttpSefazTransport',
      'getAutorizador'
    ]) {
      assert.ok(nome in api, `faltou exportar ${nome}`);
    }
  });
});
