import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DFeError } from '@brasil-fiscal/core';
import {
  CTeError,
  CTeValidationError,
  CTeSchemaError,
  CTeTimeoutError
} from '@cte/shared/errors';

describe('erros do CT-e', () => {
  it('CTeError estende DFeError', () => {
    const erro = new CTeError('falhou');
    assert.ok(erro instanceof DFeError);
    assert.equal(erro.name, 'CTeError');
  });

  it('CTeValidationError lista os campos na mensagem', () => {
    const erro = new CTeValidationError([{ campo: 'emitente.cnpj', mensagem: 'invalido' }]);
    assert.ok(erro instanceof CTeError);
    assert.deepEqual(erro.campos, [{ campo: 'emitente.cnpj', mensagem: 'invalido' }]);
    assert.match(erro.message, /emitente\.cnpj \(invalido\)/);
  });

  it('CTeSchemaError guarda o documento e os erros do xmllint', () => {
    const erro = new CTeSchemaError('cte', [{ field: 'xNome', message: 'pattern' }]);
    assert.equal(erro.documento, 'cte');
    assert.match(erro.message, /xNome: pattern/);
  });

  it('CTeTimeoutError orienta consultar antes de reenviar', () => {
    const chave = '5'.repeat(44);
    const erro = new CTeTimeoutError(chave);
    assert.equal(erro.chaveAcesso, chave);
    assert.match(erro.message, /consultarProtocolo/);
  });
});
