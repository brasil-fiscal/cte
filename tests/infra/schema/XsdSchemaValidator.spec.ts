import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { XsdSchemaValidator } from '@cte/infra/schema/XsdSchemaValidator';
import { assertValido, comNamespace } from '@cte/infra/schema/assertValido';
import { CTeSchemaError } from '@cte/shared/errors';

const validador = new XsdSchemaValidator();

describe('XsdSchemaValidator', () => {
  it('acha os XSDs de todos os documentos', () => {
    for (const doc of [
      'cte',
      'cteProc',
      'rodo',
      'eventoCTe',
      'evCancCTe',
      'evCCeCTe',
      'procEventoCTe',
      'consSitCTe',
      'consStatServCTe'
    ] as const) {
      assert.ok(existsSync(validador.schemaPathFor(doc)), doc);
    }
  });

  it('valida um consStatServCTe correto', () => {
    const xml =
      '<consStatServCTe xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00">' +
      '<tpAmb>2</tpAmb><cUF>51</cUF><xServ>STATUS</xServ></consStatServCTe>';
    assert.deepEqual(validador.validate(xml, 'consStatServCTe'), { valid: true, errors: [] });
  });

  it('aponta o campo invalido', () => {
    const xml =
      '<consStatServCTe xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00">' +
      '<tpAmb>7</tpAmb><cUF>51</cUF><xServ>STATUS</xServ></consStatServCTe>';
    const r = validador.validate(xml, 'consStatServCTe');
    assert.equal(r.valid, false);
    assert.ok(r.errors.some((e) => e.field === 'tpAmb'), JSON.stringify(r.errors));
  });

  it('assertValido lanca CTeSchemaError', () => {
    assert.throws(
      () => assertValido(validador, comNamespace('<rodo><RNTRC>123</RNTRC></rodo>'), 'rodo'),
      CTeSchemaError
    );
  });

  it('comNamespace poe o namespace do CT-e na raiz do fragmento', () => {
    assert.equal(
      comNamespace('<rodo><RNTRC>12345678</RNTRC></rodo>'),
      '<rodo xmlns="http://www.portalfiscal.inf.br/cte"><RNTRC>12345678</RNTRC></rodo>'
    );
  });
});
