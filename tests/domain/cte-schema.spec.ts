import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { validarCTe } from '@cte/domain/schemas/cte-schema';
import { CTeValidationError } from '@cte/shared/errors';
import { cteValido } from '../fixtures/cte-props';

function camposComErro(fn: () => unknown): string[] {
  try {
    fn();
  } catch (err) {
    assert.ok(err instanceof CTeValidationError, `esperado CTeValidationError, veio ${err}`);
    return err.campos.map((c) => c.campo);
  }
  assert.fail('esperado CTeValidationError');
}

describe('validarCTe', () => {
  it('aceita o CT-e de exemplo', () => {
    const cte = validarCTe(cteValido());
    assert.equal(cte.identificacao.numero, 123);
  });

  it('tira espacos das pontas dos textos', () => {
    const base = cteValido();
    const cte = validarCTe({
      ...base,
      remetente: { ...base.remetente, nome: '  Transportes & Cia Sao Joao  ' }
    });
    assert.equal(cte.remetente.nome, 'Transportes & Cia Sao Joao');
  });

  it('tomador expedidor sem expedidor informado', () => {
    const campos = camposComErro(() =>
      validarCTe(cteValido({ tomador: { tipo: 'expedidor', indicadorIE: 1 } }))
    );
    assert.ok(campos.includes('tomador.tipo'), campos.join());
  });

  it('tomador recebedor sem recebedor informado', () => {
    const campos = camposComErro(() =>
      validarCTe(cteValido({ tomador: { tipo: 'recebedor', indicadorIE: 9 } }))
    );
    assert.ok(campos.includes('tomador.tipo'), campos.join());
  });

  it('emitente com CNPJ alfanumerico e aceito', () => {
    const base = cteValido();
    validarCTe({ ...base, emitente: { ...base.emitente, cnpj: '12ABC34501DE35' } });
  });

  it('CNPJ do emitente com minuscula ou letra no DV e recusado', () => {
    const base = cteValido();
    for (const cnpj of ['12abc34501de35', '12ABC34501DE3A']) {
      const campos = camposComErro(() =>
        validarCTe({ ...base, emitente: { ...base.emitente, cnpj } })
      );
      assert.ok(campos.includes('emitente.cnpj'), `${cnpj}: ${campos.join()}`);
    }
  });

  it('participante com cnpj e cpf ao mesmo tempo', () => {
    const base = cteValido();
    const campos = camposComErro(() =>
      validarCTe({ ...base, destinatario: { ...base.destinatario, cnpj: '11222333000181' } })
    );
    assert.ok(campos.includes('destinatario.cnpj'), campos.join());
  });

  it('carga sem nenhuma quantidade', () => {
    const base = cteValido();
    const campos = camposComErro(() =>
      validarCTe({ ...base, carga: { ...base.carga, quantidades: [] } })
    );
    assert.ok(campos.includes('carga.quantidades'), campos.join());
  });

  it('chave de NF-e transportada com tamanho errado', () => {
    const campos = camposComErro(() =>
      validarCTe(cteValido({ documentos: { tipo: 'nfe', itens: [{ chave: '123' }] } }))
    );
    assert.ok(campos.includes('documentos.itens.0.chave'), campos.join());
  });

  it('CSRT so com idCSRT, sem o codigo', () => {
    const campos = camposComErro(() =>
      validarCTe(
        cteValido({
          responsavelTecnico: {
            cnpj: '11222333000181',
            contato: 'FULANO',
            email: 'dev@example.com',
            telefone: '6533334444',
            idCSRT: '001'
          }
        })
      )
    );
    assert.ok(campos.includes('responsavelTecnico.csrt'), campos.join());
  });
});
