import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CTE_NAMESPACE, VERSAO_CTE, VERSAO_PROCESSO } from '@cte/shared/namespace';

describe('namespace', () => {
  it('expoe namespace, versao do leiaute e versao do processo', () => {
    assert.equal(CTE_NAMESPACE, 'http://www.portalfiscal.inf.br/cte');
    assert.equal(VERSAO_CTE, '4.00');
    assert.ok(VERSAO_PROCESSO.length <= 20, 'verProc tem no maximo 20 caracteres');
  });
});
