# CT-e v1 (normal, rodoviário) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transformar o esqueleto de `@brasil-fiscal/cte` numa lib que emite, consulta, cancela, corrige (CC-e) e imprime (DACTE) um CT-e normal modelo 57 do modal rodoviário, leiaute 4.00.

**Architecture:** Mesma arquitetura em camadas do `@brasil-fiscal/nfe` (domain → application → infra → core/fachada), sobre o `@brasil-fiscal/core` publicado (certificado A1, assinatura XML, transporte mTLS), **sem mudar o `core`**. O XML é montado por funções pequenas, uma por grupo do leiaute; todo documento passa pelo XSD oficial (`xmllint`) antes de ir para a SEFAZ; a recepção é síncrona com o CT-e compactado em gzip+base64.

**Tech Stack:** TypeScript 6 (strict, CommonJS), Node ≥ 18 (a máquina tem 24.5), `zod/v4`, `node:test` via `tsx`, `xmllint` (libxml2), `pdfkit` + `qrcode` (peer opcionais), `@brasil-fiscal/core` ^1.6.0.

**Spec:** `cte/docs/superpowers/specs/2026-09-26-cte-v1-rodoviario-design.md`

## Global Constraints

- **Sem commits.** O dono do projeto revisa e commita. Onde o ciclo TDD pediria commit, o passo é "Checkpoint": rodar a suíte e mostrar `git status --short` ao usuário.
- Todo caminho é relativo a `/Users/raphaelserafim/Documents/Jobs/brasil-fiscal/cte` (a raiz do pacote), salvo quando dito.
- `@brasil-fiscal/core` **^1.6.0**, instalado do npm. Não mexer em `../core` nem em `../nfe`.
- `zod` **^4**, sempre importado como `import { z } from 'zod/v4';`.
- Imports internos pelo alias `@cte/*` (já configurado em `tsconfig.json`).
- TypeScript strict, return type explícito em toda função, aspas simples, ponto e vírgula, sem trailing comma, 100 colunas (`.prettierrc` do `nfe`).
- Erros da lib estendem `CTeError` (que estende `DFeError` do core). Rejeição da SEFAZ lança `SefazRejectError` do core, como no `nfe`.
- Namespace do CT-e: `http://www.portalfiscal.inf.br/cte`. Versão do leiaute: `4.00`.
- XSDs: pacote `PL_CTe_400_RTC` do `nfephp-org/sped-cte`, em `schemas/`.
- Rodar testes: `npx tsx --test 'tests/**/*.spec.ts'` (um arquivo: `npx tsx --test tests/caminho/arquivo.spec.ts`).
- Fora da v1 (não implementar): inutilização, `tpCTe` 1/2/3, `tpServ` 1–4, `occ`, outros modais, CT-e OS/Simplificado/GTV-e, contingência, outros eventos, DACTE paisagem.

## Review Focus

1. **Texto com `&`, acentos e espaços nas pontas** (ex.: `' Transportes & Cia São João '`): o XML precisa sair escapado (`&amp;`), sem espaço nas pontas (o `TString` do XSD proíbe) e passar no XSD. Teste na Task 6 (lista de variantes).
2. **Emitente com CPF**: a chave de acesso usa o CPF completado com zeros até 14 posições, e o `emit` sai com `<CPF>`. Teste na Task 2 (chave) e na Task 6 (XSD).
3. **Tomador = expedidor/recebedor sem o participante informado**: tem que falhar com `CTeValidationError` antes de montar XML, e não com XML inválido. Teste na Task 3.
4. **CNPJ alfanumérico** (válido desde jul/2026): o `core` calcula o DV com `Number()` e geraria `NaN` na chave. Na v1 ele é recusado com mensagem clara. Teste na Task 3.
5. **Resposta da SEFAZ com prefixo de namespace diferente** (`env:`, `soapenv:`, `ns2:`): o parser acha `retCTe`/`retEventoCTe` pelo nome do elemento, qualquer que seja o envelope. Teste na Task 7.

---

## File Structure

```
cte/
  package.json                      deps, peer deps, files (dist + schemas)
  tsconfig.json                     sem rootDir (tests compilam junto)
  eslint.config.mjs, .prettierrc    copiados do nfe
  schemas/                          46 XSDs PL_CTe_400_RTC
  examples/homologacao.ts           roteiro de homologação real
  src/
    index.ts                        API pública
    core/
      CTeCore.ts                    fachada
      types.ts                      StatusServicoResult, TransmitResult, ConsultaResult, EventoResult
    domain/
      entities/                     tipos de entrada (um arquivo por grupo)
        Endereco.ts  Participantes.ts  Prestacao.ts  Imposto.ts
        Carga.ts  Documentos.ts  ModalRodoviario.ts  CTe.ts  index.ts
      schemas/cte-schema.ts         validação zod + validarCTe()
    application/
      deps.ts                       CTeDeps
      prepararCTe.ts                valida → chave → XML → assina → QR → XSD
      use-cases/
        StatusServicoUseCase.ts  TransmitCTeUseCase.ts  ConsultaProtocoloUseCase.ts
        enviarEvento.ts  CancelaCTeUseCase.ts  CartaCorrecaoUseCase.ts
        GerarDacteUseCase.ts
    infra/
      xml/
        context.ts                  CTeBuildContext
        xml.ts                      dec2/dec4/documento + reexports do core
        CTeXmlBuilder.ts            monta <CTe>
        evento.ts                   <eventoCTe>, evCancCTe, evCCeCTe
        builders/
          ide.ts  participantes.ts  compl.ts  prestacao.ts
          imposto.ts  normal.ts  extras.ts
      schema/
        XsdSchemaValidator.ts       xmllint (cópia adaptada do nfe)
        assertValido.ts
      sefaz/
        soap.ts                     envelope + SOAPAction
        retornos.ts                 parsers retCTe, retConsSitCTe, retConsStatServCTe, retEventoCTe
        proc.ts                     cteProc, procEventoCTe
      dacte/
        barcode128.ts  pdfkit.d.ts  qrcode.d.ts   (cópias do nfe)
        dacte-parser.ts             XML → DacteData
        DacteGenerator.ts           DacteData → PDF
    shared/
      namespace.ts                  CTE_NAMESPACE, VERSAO_CTE, VERSAO_PROCESSO
      constants/cte-autorizadores.ts  cte-urls.ts
      errors/                       CTeError, CTeValidationError, CTeSchemaError, CTeTimeoutError, index
      helpers/                      chave-acesso.ts, compressao.ts, qrcode.ts, xml-extract.ts
  tests/                            espelha src/
    helpers/generate-test-certificate.ts   (cópia do nfe)
    helpers/assinatura.ts                  certificado de teste carregado uma vez
    fixtures/cte-props.ts                  CT-e válido de exemplo
    fixtures/retornos.ts                   respostas SOAP de exemplo
```

---

### Task 1: Base do pacote (dependências, config, schemas, limpeza do esqueleto)

**Files:**
- Modify: `package.json`, `tsconfig.json`
- Create: `eslint.config.mjs`, `.prettierrc` (cópia do nfe), `schemas/*.xsd` (46 arquivos), `src/shared/namespace.ts`, `tests/helpers/generate-test-certificate.ts` (cópia do nfe), `tests/shared/namespace.spec.ts`
- Delete: `src/domain/entities/CTe.ts`, `Emitente.ts`, `Remetente.ts`, `Destinatario.ts`, `Carga.ts`, `index.ts`
- Modify: `src/index.ts`, `src/core/CTeCore.ts` (esvaziados até a Task 11)

**Interfaces:**
- Produces: `CTE_NAMESPACE = 'http://www.portalfiscal.inf.br/cte'`, `VERSAO_CTE = '4.00'`, `VERSAO_PROCESSO = '@brasil-fiscal/cte'` em `@cte/shared/namespace`; diretório `schemas/` com os XSDs; helper de teste `generateTestCertificate()`.

- [ ] **Step 1: Ajustar `package.json`**

Trocar os blocos `files`, `dependencies` e `devDependencies`, e acrescentar `peerDependencies`/`peerDependenciesMeta` (o resto fica igual):

```json
  "files": [
    "dist",
    "schemas"
  ],
```

```json
  "devDependencies": {
    "@types/node": "^25.6.0",
    "@typescript-eslint/eslint-plugin": "^8.58.2",
    "@typescript-eslint/parser": "^8.58.2",
    "eslint": "^10.2.1",
    "eslint-config-prettier": "^10.1.8",
    "pdfkit": "^0.18.0",
    "prettier": "^3.8.3",
    "qrcode": "^1.5.4",
    "tsc-alias": "^1.8.16",
    "tsx": "^4.21.0",
    "typescript": "^6.0.3"
  },
  "dependencies": {
    "@brasil-fiscal/core": "^1.6.0",
    "zod": "^4.3.6"
  },
  "peerDependencies": {
    "pdfkit": ">=0.13.0",
    "qrcode": ">=1.5.0"
  },
  "peerDependenciesMeta": {
    "pdfkit": {
      "optional": true
    },
    "qrcode": {
      "optional": true
    }
  }
```

- [ ] **Step 2: Tirar `rootDir` do `tsconfig.json`**

Remover a linha `"rootDir": "src",` (o `include` tem `tests`, e com `rootDir: src` o `tsc --noEmit` falha). O `tsconfig.build.json` já exclui `tests`, então o build continua saindo em `dist/index.js`.

- [ ] **Step 3: Copiar config de lint/format e o helper de certificado do nfe**

```bash
cp ../nfe/eslint.config.mjs ../nfe/.prettierrc .
mkdir -p tests/helpers
cp ../nfe/tests/helpers/generate-test-certificate.ts tests/helpers/
```

- [ ] **Step 4: Baixar os XSDs oficiais**

```bash
mkdir -p schemas
for f in $(gh api repos/nfephp-org/sped-cte/contents/schemes/PL_CTe_400_RTC --jq '.[].name'); do
  curl -sfL "https://raw.githubusercontent.com/nfephp-org/sped-cte/master/schemes/PL_CTe_400_RTC/$f" \
    -o "schemas/$f" || echo "FALHOU $f"
done
ls schemas | wc -l
```

Expected: `46`, sem nenhuma linha `FALHOU`. Os arquivos `cte_v4.00.xsd`, `procCTe_v4.00.xsd`, `cteModalRodoviario_v4.00.xsd`, `eventoCTe_v4.00.xsd`, `evCancCTe_v4.00.xsd`, `evCCeCTe_v4.00.xsd`, `procEventoCTe_v4.00.xsd`, `consSitCTe_v4.00.xsd` e `consStatServCTe_v4.00.xsd` precisam existir.

- [ ] **Step 5: Apagar as entidades do esqueleto e esvaziar a fachada**

```bash
rm src/domain/entities/CTe.ts src/domain/entities/Emitente.ts src/domain/entities/Remetente.ts \
   src/domain/entities/Destinatario.ts src/domain/entities/Carga.ts src/domain/entities/index.ts
```

`src/core/CTeCore.ts` (provisório, reescrito na Task 11):

```typescript
export class CTeCore {}
```

`src/index.ts` (provisório, reescrito na Task 11):

```typescript
// @brasil-fiscal/cte — API publica montada na Task 11
export { CTeCore } from './core/CTeCore';
```

- [ ] **Step 6: Escrever o teste da constante de namespace (falha)**

`tests/shared/namespace.spec.ts`:

```typescript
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
```

- [ ] **Step 7: Instalar e ver o teste falhar**

```bash
npm install
npx tsx --test tests/shared/namespace.spec.ts
```

Expected: FAIL com `Cannot find module '@cte/shared/namespace'`.

- [ ] **Step 8: Implementar**

`src/shared/namespace.ts`:

```typescript
export const CTE_NAMESPACE = 'http://www.portalfiscal.inf.br/cte';
export const VERSAO_CTE = '4.00';
/** verProc: identifica o aplicativo emissor (maximo 20 caracteres). */
export const VERSAO_PROCESSO = '@brasil-fiscal/cte';
```

- [ ] **Step 9: Ver passar e checar tipos**

```bash
npx tsx --test tests/shared/namespace.spec.ts
npx tsc --noEmit -p tsconfig.json
```

Expected: 1 teste PASS; `tsc` sem erros.

- [ ] **Step 10: Checkpoint (sem commit)** — `git status --short` e mostrar ao usuário.

---

### Task 2: Erros, autorizadores/URLs, chave de acesso e gzip

**Files:**
- Create: `src/shared/errors/CTeError.ts`, `CTeValidationError.ts`, `CTeSchemaError.ts`, `CTeTimeoutError.ts`, `index.ts`
- Create: `src/shared/constants/cte-autorizadores.ts`, `src/shared/constants/cte-urls.ts`
- Create: `src/shared/helpers/chave-acesso.ts`, `src/shared/helpers/compressao.ts`
- Test: `tests/shared/errors.spec.ts`, `tests/shared/constants/cte-autorizadores.spec.ts`, `tests/shared/helpers/chave-acesso.spec.ts`, `tests/shared/helpers/compressao.spec.ts`

**Interfaces:**
- Consumes: `generateAccessKey`, `generateNumericCode`, `calcMod11`, `UF_CODES`, `DFeError`, `ValidationError` do `@brasil-fiscal/core`.
- Produces:
  - `class CTeError extends DFeError` — `(message: string, cause?: Error)`
  - `type CampoInvalido = { campo: string; mensagem: string }`; `class CTeValidationError extends CTeError` — `(campos: CampoInvalido[])`, propriedade `campos`
  - `class CTeSchemaError extends CTeError` — `(documento: string, erros: ValidationError[])`, propriedades `documento`, `erros`
  - `class CTeTimeoutError extends CTeError` — `(chaveAcesso: string, cause?: Error)`, propriedade `chaveAcesso`
  - `type CTeAutorizador`, `type CTeAmbiente = 'homologacao' | 'producao'`, `type CTeServico = 'recepcao' | 'consulta' | 'status' | 'evento' | 'qrCode'`, `type CTeServiceUrls`
  - `getAutorizador(uf: string): CTeAutorizador`; `getCTeUrl(uf: string, ambiente: CTeAmbiente, servico: CTeServico): string`
  - `codigoUF(uf: string): string`; `ufDoCodigo(cUF: string): string`
  - `gerarChaveCTe(p: ChaveCTeParams): ChaveCTe` com `ChaveCTe = { chave, cUF, cCT, cDV }`
  - `gzipBase64(xml: string): string`

- [ ] **Step 1: Escrever os testes (falham)**

`tests/shared/errors.spec.ts`:

```typescript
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
```

`tests/shared/constants/cte-autorizadores.spec.ts`:

```typescript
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
```

`tests/shared/helpers/chave-acesso.spec.ts`:

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calcMod11 } from '@brasil-fiscal/core';
import { gerarChaveCTe, codigoUF, ufDoCodigo } from '@cte/shared/helpers/chave-acesso';
import { CTeError } from '@cte/shared/errors';

const base = {
  uf: 'MT',
  dataEmissao: new Date(2026, 8, 26, 10, 0, 0),
  documentoEmitente: '11222333000181',
  serie: 1,
  numero: 123,
  tipoEmissao: 1,
  codigoNumerico: '12345678'
};

describe('gerarChaveCTe', () => {
  it('monta os 44 digitos na ordem do leiaute, com modelo 57', () => {
    const r = gerarChaveCTe(base);
    assert.equal(r.chave.length, 44);
    assert.equal(r.chave.slice(0, 2), '51');
    assert.equal(r.chave.slice(2, 6), '2609');
    assert.equal(r.chave.slice(6, 20), '11222333000181');
    assert.equal(r.chave.slice(20, 22), '57');
    assert.equal(r.chave.slice(22, 25), '001');
    assert.equal(r.chave.slice(25, 34), '000000123');
    assert.equal(r.chave.slice(34, 35), '1');
    assert.equal(r.chave.slice(35, 43), '12345678');
    assert.equal(r.cDV, String(calcMod11(r.chave.slice(0, 43))));
    assert.equal(r.cUF, '51');
    assert.equal(r.cCT, '12345678');
  });

  it('completa o CPF do emitente com zeros ate 14 posicoes', () => {
    const r = gerarChaveCTe({ ...base, documentoEmitente: '12345678909' });
    assert.equal(r.chave.slice(6, 20), '00012345678909');
  });

  it('gera cCT de 8 digitos diferente do numero quando nao informado', () => {
    for (let i = 0; i < 20; i++) {
      const r = gerarChaveCTe({ ...base, codigoNumerico: undefined });
      assert.match(r.cCT, /^\d{8}$/);
      assert.notEqual(r.cCT, '00000123');
    }
  });

  it('UF invalida lanca CTeError', () => {
    assert.throws(() => gerarChaveCTe({ ...base, uf: 'XX' }), CTeError);
  });
});

describe('codigoUF / ufDoCodigo', () => {
  it('converte nos dois sentidos', () => {
    assert.equal(codigoUF('mt'), '51');
    assert.equal(ufDoCodigo('51'), 'MT');
  });

  it('codigo inexistente lanca CTeError', () => {
    assert.throws(() => ufDoCodigo('99'), CTeError);
  });
});
```

`tests/shared/helpers/compressao.spec.ts`:

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { gzipBase64 } from '@cte/shared/helpers/compressao';

describe('gzipBase64', () => {
  it('compacta em gzip e codifica em base64, preservando UTF-8', () => {
    const xml = '<CTe><xNome>São João & Cia</xNome></CTe>';
    const b64 = gzipBase64(xml);
    assert.match(b64, /^[A-Za-z0-9+/]+=*$/);
    assert.equal(gunzipSync(Buffer.from(b64, 'base64')).toString('utf-8'), xml);
  });
});
```

- [ ] **Step 2: Ver falhar**

Run: `npx tsx --test 'tests/shared/**/*.spec.ts'`
Expected: FAIL com `Cannot find module '@cte/shared/errors'` (e os demais módulos).

- [ ] **Step 3: Implementar os erros**

`src/shared/errors/CTeError.ts`:

```typescript
import { DFeError } from '@brasil-fiscal/core';

export class CTeError extends DFeError {
  constructor(message: string, cause?: Error) {
    super(message, cause);
    this.name = 'CTeError';
  }
}
```

`src/shared/errors/CTeValidationError.ts`:

```typescript
import { CTeError } from './CTeError';

export type CampoInvalido = {
  readonly campo: string;
  readonly mensagem: string;
};

export class CTeValidationError extends CTeError {
  constructor(public readonly campos: CampoInvalido[]) {
    super(
      'Dados do CT-e invalidos: ' + campos.map((c) => `${c.campo} (${c.mensagem})`).join('; ')
    );
    this.name = 'CTeValidationError';
  }
}
```

`src/shared/errors/CTeSchemaError.ts`:

```typescript
import type { ValidationError } from '@brasil-fiscal/core';
import { CTeError } from './CTeError';

export class CTeSchemaError extends CTeError {
  constructor(
    public readonly documento: string,
    public readonly erros: ValidationError[]
  ) {
    super(
      `XML de ${documento} nao passou no XSD: ` +
        erros.map((e) => `${e.field}: ${e.message}`).join('; ')
    );
    this.name = 'CTeSchemaError';
  }
}
```

`src/shared/errors/CTeTimeoutError.ts`:

```typescript
import { CTeError } from './CTeError';

/**
 * O envio passou do tempo limite. O CT-e pode ter sido autorizado mesmo assim:
 * quem chama deve consultar pela chave antes de reemitir, para nao gerar duplicidade.
 */
export class CTeTimeoutError extends CTeError {
  constructor(
    public readonly chaveAcesso: string,
    cause?: Error
  ) {
    super(
      `Timeout ao enviar o CT-e ${chaveAcesso}. Nao reenvie sem antes consultar: ` +
        'use consultarProtocolo(chaveAcesso) para saber se ele foi autorizado.',
      cause
    );
    this.name = 'CTeTimeoutError';
  }
}
```

`src/shared/errors/index.ts`:

```typescript
export { CTeError } from './CTeError';
export { CTeValidationError } from './CTeValidationError';
export type { CampoInvalido } from './CTeValidationError';
export { CTeSchemaError } from './CTeSchemaError';
export { CTeTimeoutError } from './CTeTimeoutError';
export { SefazRejectError, CertificateError } from '@brasil-fiscal/core';
```

- [ ] **Step 4: Implementar autorizadores e URLs**

`src/shared/constants/cte-autorizadores.ts`:

```typescript
import { CTE_URLS } from './cte-urls';
import { CTeError } from '@cte/shared/errors/CTeError';

export type CTeAutorizador = 'MG' | 'MS' | 'MT' | 'PR' | 'RS' | 'SP' | 'SVRS' | 'SVSP';
export type CTeAmbiente = 'homologacao' | 'producao';
export type CTeServico = 'recepcao' | 'consulta' | 'status' | 'evento' | 'qrCode';
export type CTeServiceUrls = Readonly<Record<CTeServico, string>>;

/**
 * UF do emitente → autorizador do CT-e modelo 57.
 * Fonte: nfephp-org/sped-cte, storage/autorizadores.json.
 */
export const UF_AUTORIZADOR: Readonly<Record<string, CTeAutorizador>> = {
  AC: 'SVRS',
  AL: 'SVRS',
  AM: 'SVRS',
  AP: 'SVSP',
  BA: 'SVRS',
  CE: 'SVRS',
  DF: 'SVRS',
  ES: 'SVRS',
  GO: 'SVRS',
  MA: 'SVRS',
  MG: 'MG',
  MS: 'MS',
  MT: 'MT',
  PA: 'SVRS',
  PB: 'SVRS',
  PE: 'SVSP',
  PI: 'SVRS',
  PR: 'PR',
  RJ: 'SVRS',
  RN: 'SVRS',
  RO: 'SVRS',
  RR: 'SVSP',
  RS: 'RS',
  SC: 'SVRS',
  SE: 'SVRS',
  SP: 'SP',
  TO: 'SVRS'
};

export function getAutorizador(uf: string): CTeAutorizador {
  const autorizador = UF_AUTORIZADOR[uf.toUpperCase()];
  if (!autorizador) {
    throw new CTeError(`UF sem autorizador de CT-e: ${uf}`);
  }
  return autorizador;
}

export function getCTeUrl(uf: string, ambiente: CTeAmbiente, servico: CTeServico): string {
  return CTE_URLS[getAutorizador(uf)][ambiente][servico];
}
```

`src/shared/constants/cte-urls.ts` (gerado a partir de `storage/wscte_4.00_mod57.xml` do sped-cte; copiar exatamente):

```typescript
import type { CTeAutorizador, CTeServiceUrls } from './cte-autorizadores';

/**
 * URLs dos webservices do CT-e 4.00 (modelo 57), por autorizador e ambiente.
 * Fonte: nfephp-org/sped-cte, storage/wscte_4.00_mod57.xml.
 */
export const CTE_URLS: Record<CTeAutorizador, { homologacao: CTeServiceUrls; producao: CTeServiceUrls }> = {
  MG: {
    homologacao: {
      recepcao: 'https://hcte.fazenda.mg.gov.br/cte/services/CTeRecepcaoSincV4',
      consulta: 'https://hcte.fazenda.mg.gov.br/cte/services/CTeConsultaV4',
      status: 'https://hcte.fazenda.mg.gov.br/cte/services/CTeStatusServicoV4',
      evento: 'https://hcte.fazenda.mg.gov.br/cte/services/CTeRecepcaoEventoV4',
      qrCode: 'https://portalcte.fazenda.mg.gov.br/portalcte/sistema/qrcode.xhtml'
    },
    producao: {
      recepcao: 'https://cte.fazenda.mg.gov.br/cte/services/CTeRecepcaoSincV4',
      consulta: 'https://cte.fazenda.mg.gov.br/cte/services/CTeConsultaV4',
      status: 'https://cte.fazenda.mg.gov.br/cte/services/CTeStatusServicoV4',
      evento: 'https://cte.fazenda.mg.gov.br/cte/services/CTeRecepcaoEventoV4',
      qrCode: 'https://portalcte.fazenda.mg.gov.br/portalcte/sistema/qrcode.xhtml'
    }
  },
  MS: {
    homologacao: {
      recepcao: 'https://homologacao.cte.ms.gov.br/ws/CTeRecepcaoSincV4',
      consulta: 'https://homologacao.cte.ms.gov.br/ws/CTeConsultaV4',
      status: 'https://homologacao.cte.ms.gov.br/ws/CTeStatusServicoV4',
      evento: 'https://homologacao.cte.ms.gov.br/ws/CTeRecepcaoEventoV4',
      qrCode: 'http://www.dfe.ms.gov.br/cte/qrcode'
    },
    producao: {
      recepcao: 'https://producao.cte.ms.gov.br/ws/CTeRecepcaoSincV4',
      consulta: 'https://producao.cte.ms.gov.br/ws/CTeConsultaV4',
      status: 'https://producao.cte.ms.gov.br/ws/CTeStatusServicoV4',
      evento: 'https://producao.cte.ms.gov.br/ws/CTeRecepcaoEventoV4',
      qrCode: 'http://www.dfe.ms.gov.br/cte/qrcode'
    }
  },
  MT: {
    homologacao: {
      recepcao: 'https://homologacao.sefaz.mt.gov.br/ctews2/services/CTeRecepcaoSincV4',
      consulta: 'https://homologacao.sefaz.mt.gov.br/ctews2/services/CTeConsultaV4',
      status: 'https://homologacao.sefaz.mt.gov.br/ctews2/services/CTeStatusServicoV4',
      evento: 'https://homologacao.sefaz.mt.gov.br/ctews2/services/CTeRecepcaoEventoV4',
      qrCode: 'https://homologacao.sefaz.mt.gov.br/cte/qrcode'
    },
    producao: {
      recepcao: 'https://cte.sefaz.mt.gov.br/ctews2/services/CTeRecepcaoSincV4',
      consulta: 'https://cte.sefaz.mt.gov.br/ctews2/services/CTeConsultaV4',
      status: 'https://cte.sefaz.mt.gov.br/ctews2/services/CTeStatusServicoV4',
      evento: 'https://cte.sefaz.mt.gov.br/ctews2/services/CTeRecepcaoEventoV4',
      qrCode: 'https://www.sefaz.mt.gov.br/cte/qrcode'
    }
  },
  PR: {
    homologacao: {
      recepcao: 'https://homologacao.cte.fazenda.pr.gov.br/cte4/CTeRecepcaoSincV4',
      consulta: 'https://homologacao.cte.fazenda.pr.gov.br/cte4/CTeConsultaV4',
      status: 'https://homologacao.cte.fazenda.pr.gov.br/cte4/CTeStatusServicoV4',
      evento: 'https://homologacao.cte.fazenda.pr.gov.br/cte4/CTeRecepcaoEventoV4',
      qrCode: 'http://www.fazenda.pr.gov.br/cte/qrcode'
    },
    producao: {
      recepcao: 'https://cte.fazenda.pr.gov.br/cte4/CTeRecepcaoSincV4',
      consulta: 'https://cte.fazenda.pr.gov.br/cte4/CTeConsultaV4',
      status: 'https://cte.fazenda.pr.gov.br/cte4/CTeStatusServicoV4',
      evento: 'https://cte.fazenda.pr.gov.br/cte4/CTeRecepcaoEventoV4',
      qrCode: 'http://www.fazenda.pr.gov.br/cte/qrcode'
    }
  },
  RS: {
    homologacao: {
      recepcao: 'https://cte-homologacao.svrs.rs.gov.br/ws/CTeRecepcaoSincV4/CTeRecepcaoSincV4.asmx',
      consulta: 'https://cte-homologacao.svrs.rs.gov.br/ws/CTeConsultaV4/CTeConsultaV4.asmx',
      status: 'https://cte-homologacao.svrs.rs.gov.br/ws/CTeStatusServicoV4/CTeStatusServicoV4.asmx',
      evento: 'https://cte-homologacao.svrs.rs.gov.br/ws/CTeRecepcaoEventoV4/CTeRecepcaoEventoV4.asmx',
      qrCode: 'https://dfe-portal.svrs.rs.gov.br/cte/qrCode'
    },
    producao: {
      recepcao: 'https://cte.svrs.rs.gov.br/ws/CTeRecepcaoSincV4/CTeRecepcaoSincV4.asmx',
      consulta: 'https://cte.svrs.rs.gov.br/ws/CTeConsultaV4/CTeConsultaV4.asmx',
      status: 'https://cte.svrs.rs.gov.br/ws/CTeStatusServicoV4/CTeStatusServicoV4.asmx',
      evento: 'https://cte.svrs.rs.gov.br/ws/CTeRecepcaoEventoV4/CTeRecepcaoEventoV4.asmx',
      qrCode: 'https://dfe-portal.svrs.rs.gov.br/cte/qrCode'
    }
  },
  SP: {
    homologacao: {
      recepcao: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeRecepcaoSincV4.asmx',
      consulta: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeConsultaV4.asmx',
      status: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeStatusServicoV4.asmx',
      evento: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeRecepcaoEventoV4.asmx',
      qrCode: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeConsulta/qrCode'
    },
    producao: {
      recepcao: 'https://nfe.fazenda.sp.gov.br/CTeWS/WS/CTeRecepcaoSincV4.asmx',
      consulta: 'https://nfe.fazenda.sp.gov.br/CTeWS/WS/CTeConsultaV4.asmx',
      status: 'https://nfe.fazenda.sp.gov.br/CTeWS/WS/CTeStatusServicoV4.asmx',
      evento: 'https://nfe.fazenda.sp.gov.br/CTeWS/WS/CTeRecepcaoEventoV4.asmx',
      qrCode: 'https://nfe.fazenda.sp.gov.br/CTeConsulta/qrCode'
    }
  },
  SVRS: {
    homologacao: {
      recepcao: 'https://cte-homologacao.svrs.rs.gov.br/ws/CTeRecepcaoSincV4/CTeRecepcaoSincV4.asmx',
      consulta: 'https://cte-homologacao.svrs.rs.gov.br/ws/CTeConsultaV4/CTeConsultaV4.asmx',
      status: 'https://cte-homologacao.svrs.rs.gov.br/ws/CTeStatusServicoV4/CTeStatusServicoV4.asmx',
      evento: 'https://cte-homologacao.svrs.rs.gov.br/ws/CTeRecepcaoEventoV4/CTeRecepcaoEventoV4.asmx',
      qrCode: 'https://dfe-portal.svrs.rs.gov.br/cte/qrCode'
    },
    producao: {
      recepcao: 'https://cte.svrs.rs.gov.br/ws/CTeRecepcaoSincV4/CTeRecepcaoSincV4.asmx',
      consulta: 'https://cte.svrs.rs.gov.br/ws/CTeConsultaV4/CTeConsultaV4.asmx',
      status: 'https://cte.svrs.rs.gov.br/ws/CTeStatusServicoV4/CTeStatusServicoV4.asmx',
      evento: 'https://cte.svrs.rs.gov.br/ws/CTeRecepcaoEventoV4/CTeRecepcaoEventoV4.asmx',
      qrCode: 'https://dfe-portal.svrs.rs.gov.br/cte/qrCode'
    }
  },
  SVSP: {
    homologacao: {
      recepcao: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeRecepcaoSincV4.asmx',
      consulta: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeConsultaV4.asmx',
      status: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeStatusServicoV4.asmx',
      evento: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeRecepcaoEventoV4.asmx',
      qrCode: 'https://homologacao.nfe.fazenda.sp.gov.br/CTeConsulta/qrCode'
    },
    producao: {
      recepcao: 'https://nfe.fazenda.sp.gov.br/CTeWS/WS/CTeRecepcaoSincV4.asmx',
      consulta: 'https://nfe.fazenda.sp.gov.br/CTeWS/WS/CTeConsultaV4.asmx',
      status: 'https://nfe.fazenda.sp.gov.br/CTeWS/WS/CTeStatusServicoV4.asmx',
      evento: 'https://nfe.fazenda.sp.gov.br/CTeWS/WS/CTeRecepcaoEventoV4.asmx',
      qrCode: 'https://nfe.fazenda.sp.gov.br/CTeConsulta/qrCode'
    }
  }
};
```

- [ ] **Step 5: Implementar chave de acesso e gzip**

`src/shared/helpers/chave-acesso.ts`:

```typescript
import { generateAccessKey, generateNumericCode, UF_CODES } from '@brasil-fiscal/core';
import { CTeError } from '@cte/shared/errors/CTeError';

export type ChaveCTeParams = {
  readonly uf: string;
  readonly dataEmissao: Date;
  /** CNPJ (14 digitos) ou CPF (11 digitos) do emitente. */
  readonly documentoEmitente: string;
  readonly serie: number;
  readonly numero: number;
  readonly tipoEmissao: number;
  /** cCT de 8 digitos. Gerado quando ausente. */
  readonly codigoNumerico?: string;
};

export type ChaveCTe = {
  readonly chave: string;
  readonly cUF: string;
  readonly cCT: string;
  readonly cDV: string;
};

export function codigoUF(uf: string): string {
  const codigo = UF_CODES[uf.toUpperCase()];
  if (!codigo) {
    throw new CTeError(`UF invalida: ${uf}`);
  }
  return codigo;
}

export function ufDoCodigo(cUF: string): string {
  const uf = Object.keys(UF_CODES).find((sigla) => UF_CODES[sigla] === cUF);
  if (!uf) {
    throw new CTeError(`Codigo de UF invalido: ${cUF}`);
  }
  return uf;
}

/** O cCT nao pode repetir o numero do CT-e (regra de validacao da SEFAZ). */
function gerarCodigoNumerico(numero: number): string {
  const numeroComZeros = String(numero).padStart(8, '0');
  let codigo = generateNumericCode();
  while (codigo === numeroComZeros) {
    codigo = generateNumericCode();
  }
  return codigo;
}

/**
 * Chave de acesso do CT-e (modelo 57). CPF do emitente entra completado com
 * zeros a esquerda ate 14 posicoes.
 */
export function gerarChaveCTe(params: ChaveCTeParams): ChaveCTe {
  const cUF = codigoUF(params.uf);
  const cCT = params.codigoNumerico ?? gerarCodigoNumerico(params.numero);

  const chave = generateAccessKey({
    uf: cUF,
    dataEmissao: params.dataEmissao,
    cnpj: params.documentoEmitente.padStart(14, '0'),
    modelo: '57',
    serie: params.serie,
    numero: params.numero,
    tipoEmissao: params.tipoEmissao,
    codigoNumerico: cCT
  });

  return { chave, cUF, cCT, cDV: chave.slice(-1) };
}
```

`src/shared/helpers/compressao.ts`:

```typescript
import { gzipSync } from 'node:zlib';

/** A recepcao sincrona do CT-e 4.00 recebe o XML compactado em gzip e codificado em base64. */
export function gzipBase64(xml: string): string {
  return gzipSync(Buffer.from(xml, 'utf-8'), { level: 9 }).toString('base64');
}
```

- [ ] **Step 6: Ver passar**

Run: `npx tsx --test 'tests/shared/**/*.spec.ts'`
Expected: PASS em todos (errors 4, autorizadores 6, chave 6, gzip 1).

- [ ] **Step 7: Checkpoint (sem commit)** — `npx tsc --noEmit -p tsconfig.json` sem erros; `git status --short` ao usuário.

---

### Task 3: Tipos de entrada e validação zod

**Files:**
- Create: `src/domain/entities/Endereco.ts`, `Participantes.ts`, `Prestacao.ts`, `Imposto.ts`, `Carga.ts`, `Documentos.ts`, `ModalRodoviario.ts`, `CTe.ts`, `index.ts`
- Create: `src/domain/schemas/cte-schema.ts`
- Create: `tests/fixtures/cte-props.ts`
- Test: `tests/domain/cte-schema.spec.ts`

**Interfaces:**
- Consumes: `CTeValidationError`, `CampoInvalido` (Task 2).
- Produces: os tipos `EnderecoProps`, `MunicipioProps`, `DocumentoProps`, `EmitenteProps`, `ParticipanteProps`, `TomadorProps`, `PrestacaoProps`, `ComponentePrestacaoProps`, `ICMSProps`, `DesoneracaoProps`, `PartilhaUFFimProps`, `IbsCbsProps`, `ImpostoProps`, `CargaProps`, `QuantidadeCargaProps`, `DocumentosTransportadosProps`, `NFeTransportadaProps`, `NotaFiscalTransportadaProps`, `OutroDocumentoTransportadoProps`, `ModalRodoviarioProps`, `CTeIdentificacao`, `ObservacoesProps`, `ObservacaoCampoProps`, `ResponsavelTecnicoProps`, `CTeProps`; a função `validarCTe(input: unknown): CTeProps`; a fixture `cteValido(overrides?: Partial<CTeProps>): CTeProps`.

- [ ] **Step 1: Escrever os tipos**

`src/domain/entities/Endereco.ts`:

```typescript
export type EnderecoProps = {
  readonly logradouro: string;
  readonly numero: string;
  readonly complemento?: string;
  readonly bairro: string;
  /** Codigo IBGE do municipio (7 digitos). */
  readonly codigoMunicipio: string;
  readonly municipio: string;
  /** 8 digitos, sem traco. */
  readonly cep?: string;
  readonly uf: string;
  /** Codigo do pais (tabela BACEN). Omitido quando for Brasil. */
  readonly codigoPais?: string;
  readonly pais?: string;
};

/** Municipio do ide: envio, inicio e fim da prestacao. */
export type MunicipioProps = {
  /** Codigo IBGE (7 digitos). */
  readonly codigo: string;
  readonly nome: string;
  readonly uf: string;
};
```

`src/domain/entities/Participantes.ts`:

```typescript
import { EnderecoProps } from './Endereco';

/** Exatamente um dos dois. */
export type DocumentoProps = {
  readonly cnpj?: string;
  readonly cpf?: string;
};

export type EmitenteProps = DocumentoProps & {
  readonly inscricaoEstadual?: string;
  readonly inscricaoEstadualST?: string;
  readonly razaoSocial: string;
  readonly nomeFantasia?: string;
  readonly telefone?: string;
  readonly endereco: Omit<EnderecoProps, 'codigoPais' | 'pais'>;
  /** 1 Simples Nacional, 2 Simples com excesso de sublimite, 3 Regime Normal, 4 MEI. */
  readonly crt: 1 | 2 | 3 | 4;
};

/** Remetente, expedidor, recebedor, destinatario ou tomador "outros". */
export type ParticipanteProps = DocumentoProps & {
  /** Numero da IE, 'ISENTO' ou omitido. */
  readonly inscricaoEstadual?: string;
  readonly nome: string;
  /** Usado so no remetente e no tomador "outros" (o leiaute nao tem xFant nos demais). */
  readonly nomeFantasia?: string;
  readonly telefone?: string;
  readonly email?: string;
  readonly endereco: EnderecoProps;
};

/** indIEToma: 1 contribuinte do ICMS, 2 contribuinte isento, 9 nao contribuinte. */
export type IndicadorIETomador = 1 | 2 | 9;

export type TomadorProps =
  | {
      readonly tipo: 'remetente' | 'expedidor' | 'recebedor' | 'destinatario';
      readonly indicadorIE: IndicadorIETomador;
    }
  | ({ readonly tipo: 'outros'; readonly indicadorIE: IndicadorIETomador } & ParticipanteProps);
```

`src/domain/entities/Prestacao.ts`:

```typescript
export type ComponentePrestacaoProps = {
  /** xNome, ate 15 caracteres (ex.: 'FRETE PESO', 'PEDAGIO'). */
  readonly nome: string;
  readonly valor: number;
};

export type PrestacaoProps = {
  /** vTPrest */
  readonly valorTotal: number;
  /** vRec */
  readonly valorReceber: number;
  readonly componentes?: ComponentePrestacaoProps[];
};
```

`src/domain/entities/Imposto.ts`:

```typescript
export type DesoneracaoProps = {
  /** vICMSDeson */
  readonly valor: number;
  /** cBenef */
  readonly codigoBeneficio: string;
};

export type ICMSProps =
  | {
      readonly cst: '00';
      readonly baseCalculo: number;
      readonly aliquota: number;
      readonly valor: number;
    }
  | {
      readonly cst: '20';
      readonly percentualReducao: number;
      readonly baseCalculo: number;
      readonly aliquota: number;
      readonly valor: number;
      readonly desoneracao?: DesoneracaoProps;
    }
  | { readonly cst: '40' | '41' | '51'; readonly desoneracao?: DesoneracaoProps }
  | {
      readonly cst: '60';
      readonly baseCalculoSTRetido: number;
      readonly valorSTRetido: number;
      readonly aliquotaSTRetido: number;
      readonly valorCredito?: number;
      readonly desoneracao?: DesoneracaoProps;
    }
  | {
      readonly cst: '90';
      readonly percentualReducao?: number;
      readonly baseCalculo: number;
      readonly aliquota: number;
      readonly valor: number;
      readonly valorCredito?: number;
      readonly desoneracao?: DesoneracaoProps;
    }
  | {
      /** ICMS devido a UF de origem da prestacao, quando diferente da UF do emitente. */
      readonly cst: 'OutraUF';
      readonly percentualReducao?: number;
      readonly baseCalculo: number;
      readonly aliquota: number;
      readonly valor: number;
      readonly desoneracao?: DesoneracaoProps;
    }
  | { readonly cst: 'SN' };

/** ICMSUFFim: partilha com a UF de termino quando o tomador nao e contribuinte. */
export type PartilhaUFFimProps = {
  readonly baseCalculo: number;
  readonly percentualFCP: number;
  readonly aliquotaInterna: number;
  readonly aliquotaInterestadual: number;
  readonly valorFCP: number;
  readonly valorUFFim: number;
  readonly valorUFInicio: number;
};

/**
 * IBS/CBS com tributacao integral (NT 2025.001). Mesmos nomes do `nfe`.
 * A base padrao e o valor total da prestacao.
 */
export type IbsCbsProps = {
  /** CST do IBS/CBS, 3 digitos. */
  readonly cst: string;
  /** cClassTrib, 6 digitos. */
  readonly cClassTrib: string;
  readonly baseCalculo?: number;
  readonly pIBSUF: number;
  readonly pIBSMun: number;
  readonly pCBS: number;
};

export type ImpostoProps = {
  readonly icms: ICMSProps;
  /** vTotTrib (Lei da Transparencia). */
  readonly valorTotalTributos?: number;
  /** infAdFisco */
  readonly informacoesFisco?: string;
  readonly partilhaUFFim?: PartilhaUFFimProps;
  readonly ibsCbs?: IbsCbsProps;
};
```

`src/domain/entities/Carga.ts`:

```typescript
/** cUnid: 00 M3, 01 KG, 02 TON, 03 UNIDADE, 04 LITROS, 05 MMBTU. */
export type UnidadeMedidaCarga = '00' | '01' | '02' | '03' | '04' | '05';

export type QuantidadeCargaProps = {
  readonly unidade: UnidadeMedidaCarga;
  /** tpMed, ex.: 'PESO BRUTO', 'VOLUMES'. */
  readonly tipoMedida: string;
  readonly quantidade: number;
};

export type CargaProps = {
  /** vCarga */
  readonly valor?: number;
  /** proPred */
  readonly produtoPredominante: string;
  /** xOutCat */
  readonly outrasCaracteristicas?: string;
  readonly quantidades: QuantidadeCargaProps[];
  /** vCargaAverb */
  readonly valorAverbacao?: number;
};
```

`src/domain/entities/Documentos.ts`:

```typescript
export type NFeTransportadaProps = {
  readonly chave: string;
  readonly pin?: string;
  readonly dataPrevistaEntrega?: Date;
};

/** Nota fiscal em papel, modelo 01/1A ou 04 (produtor). */
export type NotaFiscalTransportadaProps = {
  readonly romaneio?: string;
  readonly pedido?: string;
  readonly modelo: '01' | '04';
  readonly serie: string;
  readonly numero: string;
  readonly dataEmissao: Date;
  readonly baseCalculo: number;
  readonly valorICMS: number;
  readonly baseCalculoST: number;
  readonly valorST: number;
  readonly valorProdutos: number;
  readonly valorNota: number;
  readonly cfop: string;
  /** Peso em kg. */
  readonly peso?: number;
  readonly pin?: string;
  readonly dataPrevistaEntrega?: Date;
};

/** tpDoc: 00 declaracao, 10 dutoviario, 59 CF-e SAT, 65 NFC-e, 99 outros. */
export type OutroDocumentoTransportadoProps = {
  readonly tipo: '00' | '10' | '59' | '65' | '99';
  readonly descricao?: string;
  readonly numero?: string;
  readonly dataEmissao?: Date;
  readonly valor?: number;
  readonly dataPrevistaEntrega?: Date;
};

/** O leiaute aceita um tipo so por CT-e (choice entre infNFe, infNF e infOutros). */
export type DocumentosTransportadosProps =
  | { readonly tipo: 'nfe'; readonly itens: NFeTransportadaProps[] }
  | { readonly tipo: 'nf'; readonly itens: NotaFiscalTransportadaProps[] }
  | { readonly tipo: 'outros'; readonly itens: OutroDocumentoTransportadoProps[] };
```

`src/domain/entities/ModalRodoviario.ts`:

```typescript
export type ModalRodoviarioProps = {
  /** RNTRC da ANTT: 8 digitos ou 'ISENTO'. */
  readonly rntrc: string;
};
```

`src/domain/entities/CTe.ts`:

```typescript
import { MunicipioProps } from './Endereco';
import {
  DocumentoProps,
  EmitenteProps,
  ParticipanteProps,
  TomadorProps
} from './Participantes';
import { PrestacaoProps } from './Prestacao';
import { ImpostoProps } from './Imposto';
import { CargaProps } from './Carga';
import { DocumentosTransportadosProps } from './Documentos';
import { ModalRodoviarioProps } from './ModalRodoviario';

export type CTeIdentificacao = {
  readonly cfop: string;
  readonly naturezaOperacao: string;
  readonly serie: number;
  readonly numero: number;
  /** Padrao: agora. */
  readonly dataEmissao?: Date;
  /** cCT de 8 digitos. Gerado quando ausente. */
  readonly codigoNumerico?: string;
  /** tpImp: 1 retrato (padrao), 2 paisagem. */
  readonly formatoImpressao?: 1 | 2;
  readonly municipioEnvio: MunicipioProps;
  readonly municipioInicio: MunicipioProps;
  readonly municipioFim: MunicipioProps;
  /** O recebedor retira no aeroporto, filial, porto ou estacao? Padrao: false. */
  readonly retira?: boolean;
  readonly detalheRetira?: string;
};

export type ObservacaoCampoProps = {
  /** xCampo, ate 20 caracteres. */
  readonly campo: string;
  readonly texto: string;
};

export type ObservacoesProps = {
  /** xObs */
  readonly observacao?: string;
  /** ObsCont, ate 10. */
  readonly contribuinte?: ObservacaoCampoProps[];
  /** ObsFisco, ate 10. */
  readonly fisco?: ObservacaoCampoProps[];
};

export type ResponsavelTecnicoProps = {
  readonly cnpj: string;
  readonly contato: string;
  readonly email: string;
  readonly telefone: string;
  /** idCSRT (3 digitos) e CSRT, quando a UF exigir. O hashCSRT e calculado pela lib. */
  readonly idCSRT?: string;
  readonly csrt?: string;
};

export type CTeProps = {
  readonly identificacao: CTeIdentificacao;
  readonly emitente: EmitenteProps;
  readonly tomador: TomadorProps;
  readonly remetente: ParticipanteProps;
  readonly expedidor?: ParticipanteProps;
  readonly recebedor?: ParticipanteProps;
  readonly destinatario: ParticipanteProps;
  readonly prestacao: PrestacaoProps;
  readonly imposto: ImpostoProps;
  readonly carga: CargaProps;
  readonly documentos: DocumentosTransportadosProps;
  readonly rodoviario: ModalRodoviarioProps;
  readonly observacoes?: ObservacoesProps;
  /** autXML, ate 10. */
  readonly autorizadosXml?: DocumentoProps[];
  readonly responsavelTecnico?: ResponsavelTecnicoProps;
};
```

`src/domain/entities/index.ts`:

```typescript
export type { EnderecoProps, MunicipioProps } from './Endereco';
export type {
  DocumentoProps,
  EmitenteProps,
  ParticipanteProps,
  TomadorProps,
  IndicadorIETomador
} from './Participantes';
export type { PrestacaoProps, ComponentePrestacaoProps } from './Prestacao';
export type {
  ICMSProps,
  DesoneracaoProps,
  PartilhaUFFimProps,
  IbsCbsProps,
  ImpostoProps
} from './Imposto';
export type { CargaProps, QuantidadeCargaProps, UnidadeMedidaCarga } from './Carga';
export type {
  DocumentosTransportadosProps,
  NFeTransportadaProps,
  NotaFiscalTransportadaProps,
  OutroDocumentoTransportadoProps
} from './Documentos';
export type { ModalRodoviarioProps } from './ModalRodoviario';
export type {
  CTeProps,
  CTeIdentificacao,
  ObservacoesProps,
  ObservacaoCampoProps,
  ResponsavelTecnicoProps
} from './CTe';
```

- [ ] **Step 2: Escrever a fixture**

`tests/fixtures/cte-props.ts`:

```typescript
import type { CTeProps } from '@cte/domain/entities';

const CUIABA = { codigo: '5103403', nome: 'CUIABA', uf: 'MT' };
const VARZEA = { codigo: '5108402', nome: 'VARZEA GRANDE', uf: 'MT' };

export const CHAVE_NFE_EXEMPLO = '51260911222333000181550010000012341123456780';

/** CT-e normal rodoviario valido, emitido em MT, tomador = remetente. */
export function cteValido(overrides: Partial<CTeProps> = {}): CTeProps {
  return {
    identificacao: {
      cfop: '5353',
      naturezaOperacao: 'PRESTACAO DE SERVICO DE TRANSPORTE',
      serie: 1,
      numero: 123,
      dataEmissao: new Date('2026-09-26T10:00:00-04:00'),
      codigoNumerico: '12345678',
      municipioEnvio: CUIABA,
      municipioInicio: CUIABA,
      municipioFim: VARZEA
    },
    emitente: {
      cnpj: '11222333000181',
      inscricaoEstadual: '131234567',
      razaoSocial: 'TRANSPORTADORA TESTE LTDA',
      telefone: '6533334444',
      endereco: {
        logradouro: 'RUA DAS FLORES',
        numero: '100',
        bairro: 'CENTRO',
        codigoMunicipio: '5103403',
        municipio: 'CUIABA',
        cep: '78005000',
        uf: 'MT'
      },
      crt: 3
    },
    tomador: { tipo: 'remetente', indicadorIE: 1 },
    remetente: {
      cnpj: '44555666000109',
      inscricaoEstadual: '132000000',
      nome: 'DISTRIBUIDORA REMETENTE LTDA',
      endereco: {
        logradouro: 'AVENIDA INDUSTRIAL',
        numero: '2000',
        bairro: 'DISTRITO INDUSTRIAL',
        codigoMunicipio: '5103403',
        municipio: 'CUIABA',
        cep: '78098000',
        uf: 'MT'
      }
    },
    destinatario: {
      cpf: '12345678909',
      nome: 'JOAO DA SILVA',
      endereco: {
        logradouro: 'RUA SETE',
        numero: '7',
        bairro: 'CRISTO REI',
        codigoMunicipio: '5108402',
        municipio: 'VARZEA GRANDE',
        cep: '78118000',
        uf: 'MT'
      }
    },
    prestacao: {
      valorTotal: 1500,
      valorReceber: 1500,
      componentes: [
        { nome: 'FRETE PESO', valor: 1400 },
        { nome: 'PEDAGIO', valor: 100 }
      ]
    },
    imposto: { icms: { cst: '00', baseCalculo: 1500, aliquota: 12, valor: 180 } },
    carga: {
      valor: 25000,
      produtoPredominante: 'ELETRONICOS',
      quantidades: [{ unidade: '01', tipoMedida: 'PESO BRUTO', quantidade: 1250.5 }]
    },
    documentos: { tipo: 'nfe', itens: [{ chave: CHAVE_NFE_EXEMPLO }] },
    rodoviario: { rntrc: '12345678' },
    ...overrides
  };
}
```

- [ ] **Step 3: Escrever os testes do schema (falham)**

`tests/domain/cte-schema.spec.ts`:

```typescript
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

  it('CNPJ alfanumerico ainda nao e suportado, com mensagem clara', () => {
    const base = cteValido();
    try {
      validarCTe({ ...base, emitente: { ...base.emitente, cnpj: '12ABC34501DE35' } });
      assert.fail('esperado erro');
    } catch (err) {
      assert.ok(err instanceof CTeValidationError);
      assert.match(err.message, /alfanumerico/);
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
```

- [ ] **Step 4: Ver falhar**

Run: `npx tsx --test tests/domain/cte-schema.spec.ts`
Expected: FAIL com `Cannot find module '@cte/domain/schemas/cte-schema'`.

- [ ] **Step 5: Implementar o schema**

`src/domain/schemas/cte-schema.ts`:

```typescript
import { z } from 'zod/v4';
import type { CTeProps } from '@cte/domain/entities';
import { CTeValidationError } from '@cte/shared/errors/CTeValidationError';

const UFS = [
  'AC', 'AL', 'AM', 'AP', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MG', 'MS', 'MT', 'PA',
  'PB', 'PE', 'PI', 'PR', 'RJ', 'RN', 'RO', 'RR', 'RS', 'SC', 'SE', 'SP', 'TO'
] as const;

const texto = (max: number): z.ZodString => z.string().trim().min(1).max(max);
const uf = z.enum(UFS);
const valor = z.number().finite().nonnegative();
const percentual = z.number().finite().min(0).max(100);
const cnpj = z
  .string()
  .regex(/^\d{14}$/, 'CNPJ deve ter 14 digitos numericos (CNPJ alfanumerico ainda nao suportado)');
const cpf = z.string().regex(/^\d{11}$/, 'CPF deve ter 11 digitos numericos');
const codigoMunicipio = z.string().regex(/^\d{7}$/, 'codigo IBGE do municipio tem 7 digitos');
const telefone = z.string().regex(/^\d{6,14}$/, 'telefone com 6 a 14 digitos, so numeros');
const ieParticipante = z.string().regex(/^(\d{2,14}|ISENTO)$/, 'IE numerica ou ISENTO');
const ieEmitente = z.string().regex(/^\d{2,14}$/, 'IE do emitente numerica');
const chave44 = z.string().regex(/^\d{44}$/, 'chave de acesso tem 44 digitos');

const MSG_DOCUMENTO = 'informe exatamente um entre cnpj e cpf';
const umDocumento = (d: { cnpj?: string; cpf?: string }): boolean =>
  Boolean(d.cnpj) !== Boolean(d.cpf);

const municipio = z.object({ codigo: codigoMunicipio, nome: texto(60), uf });

const endereco = z.object({
  logradouro: texto(255),
  numero: texto(60),
  complemento: texto(60).optional(),
  bairro: texto(60),
  codigoMunicipio,
  municipio: texto(60),
  cep: z.string().regex(/^\d{8}$/, 'CEP com 8 digitos').optional(),
  uf,
  codigoPais: z.string().regex(/^\d{1,4}$/).optional(),
  pais: texto(60).optional()
});

const participanteBase = z.object({
  cnpj: cnpj.optional(),
  cpf: cpf.optional(),
  inscricaoEstadual: ieParticipante.optional(),
  nome: texto(60),
  nomeFantasia: texto(60).optional(),
  telefone: telefone.optional(),
  email: z.email().max(60).optional(),
  endereco
});

const participante = participanteBase.refine(umDocumento, {
  message: MSG_DOCUMENTO,
  path: ['cnpj']
});

const emitente = z
  .object({
    cnpj: cnpj.optional(),
    cpf: cpf.optional(),
    inscricaoEstadual: ieEmitente.optional(),
    inscricaoEstadualST: ieEmitente.optional(),
    razaoSocial: texto(60),
    nomeFantasia: texto(60).optional(),
    telefone: telefone.optional(),
    endereco: endereco.omit({ codigoPais: true, pais: true }),
    crt: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)])
  })
  .refine(umDocumento, { message: MSG_DOCUMENTO, path: ['cnpj'] });

const indicadorIE = z.union([z.literal(1), z.literal(2), z.literal(9)]);

// discriminatedUnion (e nao union) para o zod apontar o campo exato que falhou.
const tomador = z.discriminatedUnion('tipo', [
  z.object({ tipo: z.literal('remetente'), indicadorIE }),
  z.object({ tipo: z.literal('expedidor'), indicadorIE }),
  z.object({ tipo: z.literal('recebedor'), indicadorIE }),
  z.object({ tipo: z.literal('destinatario'), indicadorIE }),
  participanteBase
    .extend({ tipo: z.literal('outros'), indicadorIE })
    .refine(umDocumento, { message: MSG_DOCUMENTO, path: ['cnpj'] })
]);

const desoneracao = z.object({ valor, codigoBeneficio: texto(10) }).optional();

const icms = z.discriminatedUnion('cst', [
  z.object({ cst: z.literal('00'), baseCalculo: valor, aliquota: percentual, valor }),
  z.object({
    cst: z.literal('20'),
    percentualReducao: percentual,
    baseCalculo: valor,
    aliquota: percentual,
    valor,
    desoneracao
  }),
  z.object({ cst: z.literal('40'), desoneracao }),
  z.object({ cst: z.literal('41'), desoneracao }),
  z.object({ cst: z.literal('51'), desoneracao }),
  z.object({
    cst: z.literal('60'),
    baseCalculoSTRetido: valor,
    valorSTRetido: valor,
    aliquotaSTRetido: percentual,
    valorCredito: valor.optional(),
    desoneracao
  }),
  z.object({
    cst: z.literal('90'),
    percentualReducao: percentual.optional(),
    baseCalculo: valor,
    aliquota: percentual,
    valor,
    valorCredito: valor.optional(),
    desoneracao
  }),
  z.object({
    cst: z.literal('OutraUF'),
    percentualReducao: percentual.optional(),
    baseCalculo: valor,
    aliquota: percentual,
    valor,
    desoneracao
  }),
  z.object({ cst: z.literal('SN') })
]);

const imposto = z.object({
  icms,
  valorTotalTributos: valor.optional(),
  informacoesFisco: texto(2000).optional(),
  partilhaUFFim: z
    .object({
      baseCalculo: valor,
      percentualFCP: percentual,
      aliquotaInterna: percentual,
      aliquotaInterestadual: percentual,
      valorFCP: valor,
      valorUFFim: valor,
      valorUFInicio: valor
    })
    .optional(),
  ibsCbs: z
    .object({
      cst: z.string().regex(/^\d{3}$/, 'CST do IBS/CBS tem 3 digitos'),
      cClassTrib: z.string().regex(/^\d{6}$/, 'cClassTrib tem 6 digitos'),
      baseCalculo: valor.optional(),
      pIBSUF: percentual,
      pIBSMun: percentual,
      pCBS: percentual
    })
    .optional()
});

const carga = z.object({
  valor: valor.optional(),
  produtoPredominante: texto(60),
  outrasCaracteristicas: texto(30).optional(),
  quantidades: z
    .array(
      z.object({
        unidade: z.enum(['00', '01', '02', '03', '04', '05']),
        tipoMedida: texto(20),
        quantidade: z.number().finite().nonnegative()
      })
    )
    .min(1, 'informe ao menos uma quantidade da carga'),
  valorAverbacao: z.number().finite().positive().optional()
});

const documentos = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('nfe'),
    itens: z
      .array(
        z.object({
          chave: chave44,
          pin: z.string().regex(/^\d{2,9}$/).optional(),
          dataPrevistaEntrega: z.date().optional()
        })
      )
      .min(1)
  }),
  z.object({
    tipo: z.literal('nf'),
    itens: z
      .array(
        z.object({
          romaneio: texto(20).optional(),
          pedido: texto(20).optional(),
          modelo: z.enum(['01', '04']),
          serie: texto(3),
          numero: texto(20),
          dataEmissao: z.date(),
          baseCalculo: valor,
          valorICMS: valor,
          baseCalculoST: valor,
          valorST: valor,
          valorProdutos: valor,
          valorNota: valor,
          cfop: z.string().regex(/^[123567]\d{3}$/),
          peso: z.number().finite().positive().optional(),
          pin: z.string().regex(/^\d{2,9}$/).optional(),
          dataPrevistaEntrega: z.date().optional()
        })
      )
      .min(1)
  }),
  z.object({
    tipo: z.literal('outros'),
    itens: z
      .array(
        z.object({
          tipo: z.enum(['00', '10', '59', '65', '99']),
          descricao: texto(100).optional(),
          numero: texto(20).optional(),
          dataEmissao: z.date().optional(),
          valor: z.number().finite().positive().optional(),
          dataPrevistaEntrega: z.date().optional()
        })
      )
      .min(1)
  })
]);

const observacaoCampo = z.object({ campo: texto(20), texto: texto(160) });

const cteSchema = z
  .object({
    identificacao: z.object({
      cfop: z.string().regex(/^[123567]\d{3}$/, 'CFOP invalido'),
      naturezaOperacao: texto(60),
      serie: z.number().int().min(0).max(999),
      numero: z.number().int().min(1).max(999999999),
      dataEmissao: z.date().optional(),
      codigoNumerico: z.string().regex(/^\d{8}$/).optional(),
      formatoImpressao: z.union([z.literal(1), z.literal(2)]).optional(),
      municipioEnvio: municipio,
      municipioInicio: municipio,
      municipioFim: municipio,
      retira: z.boolean().optional(),
      detalheRetira: texto(160).optional()
    }),
    emitente,
    tomador,
    remetente: participante,
    expedidor: participante.optional(),
    recebedor: participante.optional(),
    destinatario: participante,
    prestacao: z.object({
      valorTotal: valor,
      valorReceber: valor,
      componentes: z.array(z.object({ nome: texto(15), valor })).optional()
    }),
    imposto,
    carga,
    documentos,
    rodoviario: z.object({
      rntrc: z.string().regex(/^(\d{8}|ISENTO)$/, 'RNTRC tem 8 digitos ou ISENTO')
    }),
    observacoes: z
      .object({
        observacao: texto(2000).optional(),
        contribuinte: z.array(observacaoCampo).max(10).optional(),
        fisco: z.array(observacaoCampo).max(10).optional()
      })
      .optional(),
    autorizadosXml: z
      .array(
        z
          .object({ cnpj: cnpj.optional(), cpf: cpf.optional() })
          .refine(umDocumento, { message: MSG_DOCUMENTO, path: ['cnpj'] })
      )
      .max(10)
      .optional(),
    responsavelTecnico: z
      .object({
        cnpj,
        contato: texto(60),
        email: z.email().max(60),
        telefone,
        idCSRT: z.string().regex(/^\d{3}$/, 'idCSRT tem 3 digitos').optional(),
        csrt: z.string().min(1).optional()
      })
      .optional()
  })
  .superRefine((cte, ctx) => {
    if (cte.tomador.tipo === 'expedidor' && !cte.expedidor) {
      ctx.addIssue({
        code: 'custom',
        path: ['tomador', 'tipo'],
        message: 'o tomador e o expedidor, mas o expedidor nao foi informado'
      });
    }
    if (cte.tomador.tipo === 'recebedor' && !cte.recebedor) {
      ctx.addIssue({
        code: 'custom',
        path: ['tomador', 'tipo'],
        message: 'o tomador e o recebedor, mas o recebedor nao foi informado'
      });
    }
    const rt = cte.responsavelTecnico;
    if (rt && Boolean(rt.idCSRT) !== Boolean(rt.csrt)) {
      ctx.addIssue({
        code: 'custom',
        path: ['responsavelTecnico', rt.idCSRT ? 'csrt' : 'idCSRT'],
        message: 'idCSRT e csrt vao juntos'
      });
    }
  });

/**
 * Valida a entrada do usuario e devolve o CT-e normalizado (textos sem espacos
 * nas pontas). Qualquer problema vira CTeValidationError, antes de montar XML.
 */
export function validarCTe(input: unknown): CTeProps {
  const resultado = cteSchema.safeParse(input);
  if (!resultado.success) {
    throw new CTeValidationError(
      resultado.error.issues.map((issue) => ({
        campo: issue.path.map(String).join('.'),
        mensagem: issue.message
      }))
    );
  }
  return resultado.data as unknown as CTeProps;
}
```

- [ ] **Step 6: Ver passar**

Run: `npx tsx --test tests/domain/cte-schema.spec.ts`
Expected: 9 PASS.

Se "tomador expedidor sem expedidor" falhar porque o `superRefine` não roda (o zod v4 pula refinamentos do objeto quando algum campo interno falha): confirmar que a fixture passa sozinha (primeiro teste). Com a fixture válida, só o `superRefine` acusa erro, então ele roda.

- [ ] **Step 7: Checkpoint (sem commit)** — `npx tsc --noEmit -p tsconfig.json`; `git status --short` ao usuário.

---

### Task 4: XML — identificação, participantes e complemento

**Files:**
- Create: `src/infra/xml/context.ts`, `src/infra/xml/xml.ts`
- Create: `src/infra/xml/builders/ide.ts`, `participantes.ts`, `compl.ts`
- Test: `tests/infra/xml/builders-ide-participantes.spec.ts`

**Interfaces:**
- Consumes: tipos da Task 3; `tag`, `tagGroup`, `escapeXml`, `formatNumber`, `formatDate`, `formatDateOnly` do core; `VERSAO_PROCESSO` (Task 1).
- Produces:
  - `type CTeBuildContext = { chave: string; cUF: string; cCT: string; cDV: string; tpAmb: '1' | '2'; dhEmi: string }`
  - `dec2(v: number): string`, `dec4(v: number): string`, `dec2Opcional(v?: number): string | undefined`, `dataXml(d?: Date): string | undefined`, `documento(d: DocumentoProps): string`
  - `buildIde(cte: CTeProps, ctx: CTeBuildContext): string`
  - `buildToma(t: TomadorProps): string`, `buildEndereco(grupo: string, e: EnderecoProps): string`, `buildEmit(e: EmitenteProps): string`, `buildParticipante(grupo: 'rem' | 'exped' | 'receb' | 'dest', p: ParticipanteProps): string`
  - `buildCompl(o?: ObservacoesProps): string`

- [ ] **Step 1: Escrever os testes (falham)**

`tests/infra/xml/builders-ide-participantes.spec.ts`:

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildIde } from '@cte/infra/xml/builders/ide';
import { buildEmit, buildParticipante, buildToma } from '@cte/infra/xml/builders/participantes';
import { buildCompl } from '@cte/infra/xml/builders/compl';
import type { CTeBuildContext } from '@cte/infra/xml/context';
import { cteValido } from '../../fixtures/cte-props';

const ctx: CTeBuildContext = {
  chave: '51260911222333000181570010000001231123456780',
  cUF: '51',
  cCT: '12345678',
  cDV: '0',
  tpAmb: '2',
  dhEmi: '2026-09-26T11:00:00-03:00'
};

describe('buildIde', () => {
  it('monta o ide na ordem do leiaute, com toma3', () => {
    const xml = buildIde(cteValido(), ctx);
    assert.ok(
      xml.startsWith(
        '<ide><cUF>51</cUF><cCT>12345678</cCT><CFOP>5353</CFOP>' +
          '<natOp>PRESTACAO DE SERVICO DE TRANSPORTE</natOp><mod>57</mod><serie>1</serie>' +
          '<nCT>123</nCT><dhEmi>2026-09-26T11:00:00-03:00</dhEmi><tpImp>1</tpImp>' +
          '<tpEmis>1</tpEmis><cDV>0</cDV><tpAmb>2</tpAmb><tpCTe>0</tpCTe><procEmi>0</procEmi>' +
          '<verProc>@brasil-fiscal/cte</verProc>' +
          '<cMunEnv>5103403</cMunEnv><xMunEnv>CUIABA</xMunEnv><UFEnv>MT</UFEnv>' +
          '<modal>01</modal><tpServ>0</tpServ>'
      ),
      xml
    );
    assert.ok(
      xml.endsWith(
        '<cMunFim>5108402</cMunFim><xMunFim>VARZEA GRANDE</xMunFim><UFFim>MT</UFFim>' +
          '<retira>1</retira><indIEToma>1</indIEToma><toma3><toma>0</toma></toma3></ide>'
      ),
      xml
    );
  });

  it('retira = sim vira 0 e leva o detalhe', () => {
    const base = cteValido();
    const xml = buildIde(
      { ...base, identificacao: { ...base.identificacao, retira: true, detalheRetira: 'FILIAL' } },
      ctx
    );
    assert.ok(xml.includes('<retira>0</retira><xDetRetira>FILIAL</xDetRetira>'), xml);
  });
});

describe('buildToma', () => {
  it('toma3 com o codigo de cada papel', () => {
    assert.equal(buildToma({ tipo: 'expedidor', indicadorIE: 1 }), '<toma3><toma>1</toma></toma3>');
    assert.equal(buildToma({ tipo: 'recebedor', indicadorIE: 1 }), '<toma3><toma>2</toma></toma3>');
    assert.equal(
      buildToma({ tipo: 'destinatario', indicadorIE: 9 }),
      '<toma3><toma>3</toma></toma3>'
    );
  });

  it('toma4 com os dados do terceiro', () => {
    const xml = buildToma({
      tipo: 'outros',
      indicadorIE: 1,
      cnpj: '99888777000166',
      inscricaoEstadual: '131000000',
      nome: 'PAGADOR TERCEIRO LTDA',
      endereco: {
        logradouro: 'RUA A',
        numero: '1',
        bairro: 'CENTRO',
        codigoMunicipio: '5103403',
        municipio: 'CUIABA',
        uf: 'MT'
      }
    });
    assert.equal(
      xml,
      '<toma4><toma>4</toma><CNPJ>99888777000166</CNPJ><IE>131000000</IE>' +
        '<xNome>PAGADOR TERCEIRO LTDA</xNome><enderToma><xLgr>RUA A</xLgr><nro>1</nro>' +
        '<xBairro>CENTRO</xBairro><cMun>5103403</cMun><xMun>CUIABA</xMun><UF>MT</UF>' +
        '</enderToma></toma4>'
    );
  });
});

describe('participantes', () => {
  it('emit com endereco, fone dentro do enderEmit e CRT', () => {
    assert.equal(
      buildEmit(cteValido().emitente),
      '<emit><CNPJ>11222333000181</CNPJ><IE>131234567</IE>' +
        '<xNome>TRANSPORTADORA TESTE LTDA</xNome><enderEmit><xLgr>RUA DAS FLORES</xLgr>' +
        '<nro>100</nro><xBairro>CENTRO</xBairro><cMun>5103403</cMun><xMun>CUIABA</xMun>' +
        '<CEP>78005000</CEP><UF>MT</UF><fone>6533334444</fone></enderEmit><CRT>3</CRT></emit>'
    );
  });

  it('dest com CPF e sem xFant mesmo quando informado', () => {
    const dest = { ...cteValido().destinatario, nomeFantasia: 'NAO VAI' };
    const xml = buildParticipante('dest', dest);
    assert.ok(xml.startsWith('<dest><CPF>12345678909</CPF><xNome>JOAO DA SILVA</xNome>'), xml);
    assert.ok(!xml.includes('xFant'), xml);
    assert.ok(xml.includes('<enderDest><xLgr>RUA SETE</xLgr>'), xml);
  });

  it('rem aceita xFant e escapa caracteres especiais', () => {
    const rem = { ...cteValido().remetente, nome: 'A & B', nomeFantasia: 'A<B' };
    const xml = buildParticipante('rem', rem);
    assert.ok(xml.includes('<xNome>A &amp; B</xNome><xFant>A&lt;B</xFant>'), xml);
    assert.ok(xml.includes('<enderReme>'), xml);
  });

  it('exped e receb usam enderExped e enderReceb', () => {
    const p = cteValido().remetente;
    assert.ok(buildParticipante('exped', p).includes('<enderExped>'));
    assert.ok(buildParticipante('receb', p).includes('<enderReceb>'));
  });
});

describe('buildCompl', () => {
  it('vazio quando nao ha observacoes', () => {
    assert.equal(buildCompl(undefined), '');
  });

  it('xObs, ObsCont e ObsFisco com o atributo xCampo', () => {
    assert.equal(
      buildCompl({
        observacao: 'ENTREGAR PELA MANHA',
        contribuinte: [{ campo: 'PEDIDO', texto: '123' }],
        fisco: [{ campo: 'LEI', texto: 'ART 1' }]
      }),
      '<compl><xObs>ENTREGAR PELA MANHA</xObs>' +
        '<ObsCont xCampo="PEDIDO"><xTexto>123</xTexto></ObsCont>' +
        '<ObsFisco xCampo="LEI"><xTexto>ART 1</xTexto></ObsFisco></compl>'
    );
  });
});
```

- [ ] **Step 2: Ver falhar**

Run: `npx tsx --test tests/infra/xml/builders-ide-participantes.spec.ts`
Expected: FAIL com `Cannot find module '@cte/infra/xml/builders/ide'`.

- [ ] **Step 3: Implementar helpers e contexto**

`src/infra/xml/context.ts`:

```typescript
/** Valores calculados antes de montar o XML (chave, codigos e data ja formatada). */
export type CTeBuildContext = {
  readonly chave: string;
  readonly cUF: string;
  readonly cCT: string;
  readonly cDV: string;
  readonly tpAmb: '1' | '2';
  /** dhEmi ja no formato AAAA-MM-DDThh:mm:ss-03:00 */
  readonly dhEmi: string;
};
```

`src/infra/xml/xml.ts`:

```typescript
import { tag, formatNumber, formatDateOnly } from '@brasil-fiscal/core';
import type { DocumentoProps } from '@cte/domain/entities';

export { tag, tagGroup, escapeXml, formatDate } from '@brasil-fiscal/core';

export function dec2(valor: number): string {
  return formatNumber(valor, 2);
}

export function dec4(valor: number): string {
  return formatNumber(valor, 4);
}

export function dec2Opcional(valor: number | undefined): string | undefined {
  return valor === undefined ? undefined : dec2(valor);
}

/** Data sem hora (TData: AAAA-MM-DD). */
export function dataXml(data: Date | undefined): string | undefined {
  return data ? formatDateOnly(data) : undefined;
}

/** <CNPJ> ou <CPF>, o que estiver preenchido. */
export function documento(d: DocumentoProps): string {
  return d.cnpj ? tag('CNPJ', d.cnpj) : tag('CPF', d.cpf);
}
```

- [ ] **Step 4: Implementar ide, participantes e compl**

`src/infra/xml/builders/participantes.ts`:

```typescript
import type {
  EmitenteProps,
  EnderecoProps,
  ParticipanteProps,
  TomadorProps
} from '@cte/domain/entities';
import { documento, tag, tagGroup } from '@cte/infra/xml/xml';

type GrupoParticipante = 'rem' | 'exped' | 'receb' | 'dest';

const TAG_ENDERECO: Record<GrupoParticipante, string> = {
  rem: 'enderReme',
  exped: 'enderExped',
  receb: 'enderReceb',
  dest: 'enderDest'
};

const CODIGO_TOMA3 = {
  remetente: '0',
  expedidor: '1',
  recebedor: '2',
  destinatario: '3'
} as const;

/** TEndereco: xLgr, nro, xCpl, xBairro, cMun, xMun, CEP, UF, cPais, xPais. */
export function buildEndereco(grupo: string, e: EnderecoProps): string {
  return tagGroup(
    grupo,
    tag('xLgr', e.logradouro) +
      tag('nro', e.numero) +
      tag('xCpl', e.complemento) +
      tag('xBairro', e.bairro) +
      tag('cMun', e.codigoMunicipio) +
      tag('xMun', e.municipio) +
      tag('CEP', e.cep) +
      tag('UF', e.uf) +
      tag('cPais', e.codigoPais) +
      tag('xPais', e.pais)
  );
}

export function buildEmit(e: EmitenteProps): string {
  const end = e.endereco;
  const enderEmit = tagGroup(
    'enderEmit',
    tag('xLgr', end.logradouro) +
      tag('nro', end.numero) +
      tag('xCpl', end.complemento) +
      tag('xBairro', end.bairro) +
      tag('cMun', end.codigoMunicipio) +
      tag('xMun', end.municipio) +
      tag('CEP', end.cep) +
      tag('UF', end.uf) +
      tag('fone', e.telefone)
  );
  return tagGroup(
    'emit',
    documento(e) +
      tag('IE', e.inscricaoEstadual) +
      tag('IEST', e.inscricaoEstadualST) +
      tag('xNome', e.razaoSocial) +
      tag('xFant', e.nomeFantasia) +
      enderEmit +
      tag('CRT', String(e.crt))
  );
}

/** rem tem xFant; exped, receb e dest nao. */
export function buildParticipante(grupo: GrupoParticipante, p: ParticipanteProps): string {
  return tagGroup(
    grupo,
    documento(p) +
      tag('IE', p.inscricaoEstadual) +
      tag('xNome', p.nome) +
      (grupo === 'rem' ? tag('xFant', p.nomeFantasia) : '') +
      tag('fone', p.telefone) +
      buildEndereco(TAG_ENDERECO[grupo], p.endereco) +
      tag('email', p.email)
  );
}

export function buildToma(t: TomadorProps): string {
  if (t.tipo !== 'outros') {
    return tagGroup('toma3', tag('toma', CODIGO_TOMA3[t.tipo]));
  }
  return tagGroup(
    'toma4',
    tag('toma', '4') +
      documento(t) +
      tag('IE', t.inscricaoEstadual) +
      tag('xNome', t.nome) +
      tag('xFant', t.nomeFantasia) +
      tag('fone', t.telefone) +
      buildEndereco('enderToma', t.endereco) +
      tag('email', t.email)
  );
}
```

`src/infra/xml/builders/ide.ts`:

```typescript
import type { CTeProps, MunicipioProps } from '@cte/domain/entities';
import type { CTeBuildContext } from '@cte/infra/xml/context';
import { tag, tagGroup } from '@cte/infra/xml/xml';
import { VERSAO_PROCESSO } from '@cte/shared/namespace';
import { buildToma } from './participantes';

function municipio(sufixo: 'Env' | 'Ini' | 'Fim', m: MunicipioProps): string {
  return tag(`cMun${sufixo}`, m.codigo) + tag(`xMun${sufixo}`, m.nome) + tag(`UF${sufixo}`, m.uf);
}

/**
 * ide do CT-e normal (tpCTe 0), servico normal (tpServ 0), modal rodoviario (01),
 * emissao normal (tpEmis 1) pelo aplicativo do contribuinte (procEmi 0).
 */
export function buildIde(cte: CTeProps, ctx: CTeBuildContext): string {
  const id = cte.identificacao;
  return tagGroup(
    'ide',
    tag('cUF', ctx.cUF) +
      tag('cCT', ctx.cCT) +
      tag('CFOP', id.cfop) +
      tag('natOp', id.naturezaOperacao) +
      tag('mod', '57') +
      tag('serie', String(id.serie)) +
      tag('nCT', String(id.numero)) +
      tag('dhEmi', ctx.dhEmi) +
      tag('tpImp', String(id.formatoImpressao ?? 1)) +
      tag('tpEmis', '1') +
      tag('cDV', ctx.cDV) +
      tag('tpAmb', ctx.tpAmb) +
      tag('tpCTe', '0') +
      tag('procEmi', '0') +
      tag('verProc', VERSAO_PROCESSO) +
      municipio('Env', id.municipioEnvio) +
      tag('modal', '01') +
      tag('tpServ', '0') +
      municipio('Ini', id.municipioInicio) +
      municipio('Fim', id.municipioFim) +
      // retira: 0 = sim, 1 = nao
      tag('retira', id.retira ? '0' : '1') +
      tag('xDetRetira', id.detalheRetira) +
      tag('indIEToma', String(cte.tomador.indicadorIE)) +
      buildToma(cte.tomador)
  );
}
```

`src/infra/xml/builders/compl.ts`:

```typescript
import type { ObservacaoCampoProps, ObservacoesProps } from '@cte/domain/entities';
import { escapeXml, tag, tagGroup } from '@cte/infra/xml/xml';

function observacoes(grupo: 'ObsCont' | 'ObsFisco', itens?: ObservacaoCampoProps[]): string {
  return (itens ?? [])
    .map((o) => tagGroup(grupo, tag('xTexto', o.texto), `xCampo="${escapeXml(o.campo)}"`))
    .join('');
}

export function buildCompl(o: ObservacoesProps | undefined): string {
  if (!o) return '';
  return tagGroup(
    'compl',
    tag('xObs', o.observacao) +
      observacoes('ObsCont', o.contribuinte) +
      observacoes('ObsFisco', o.fisco)
  );
}
```

- [ ] **Step 5: Ver passar**

Run: `npx tsx --test tests/infra/xml/builders-ide-participantes.spec.ts`
Expected: 10 PASS.

- [ ] **Step 6: Checkpoint (sem commit)** — `npx tsc --noEmit -p tsconfig.json`; `git status --short` ao usuário.

---

### Task 5: XML — prestação, impostos, carga/documentos/modal, extras e o `<CTe>` completo

**Files:**
- Create: `src/infra/xml/builders/prestacao.ts`, `imposto.ts`, `normal.ts`, `extras.ts`
- Create: `src/infra/xml/CTeXmlBuilder.ts`
- Test: `tests/infra/xml/builders-valores-carga.spec.ts`, `tests/infra/xml/CTeXmlBuilder.spec.ts`

**Interfaces:**
- Consumes: Task 4 inteira; `CTE_NAMESPACE`, `VERSAO_CTE` (Task 1).
- Produces:
  - `buildVPrest(p: PrestacaoProps): string`
  - `buildICMS(icms: ICMSProps): string` (conteúdo de `<ICMS>`), `buildIbsCbs(ibs: IbsCbsProps | undefined, valorPrestacao: number): { xml: string; vIBS: number; vCBS: number }`, `buildImp(imp: ImpostoProps, valorPrestacao: number): string`
  - `buildInfCTeNorm(cte: CTeProps): string`
  - `buildAutXML(lista?: DocumentoProps[]): string`, `buildInfRespTec(r: ResponsavelTecnicoProps | undefined, chave: string): string`
  - `class CTeXmlBuilder { build(cte: CTeProps, ctx: CTeBuildContext): string }` — devolve `<CTe xmlns="..."><infCte versao="4.00" Id="CTe{chave}">…</infCte></CTe>`, sem assinatura.

- [ ] **Step 1: Escrever os testes (falham)**

`tests/infra/xml/builders-valores-carga.spec.ts`:

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { buildVPrest } from '@cte/infra/xml/builders/prestacao';
import { buildICMS, buildImp, buildIbsCbs } from '@cte/infra/xml/builders/imposto';
import { buildInfCTeNorm } from '@cte/infra/xml/builders/normal';
import { buildAutXML, buildInfRespTec } from '@cte/infra/xml/builders/extras';
import { cteValido, CHAVE_NFE_EXEMPLO } from '../../fixtures/cte-props';

describe('buildVPrest', () => {
  it('valor total, a receber e componentes com 2 casas', () => {
    assert.equal(
      buildVPrest(cteValido().prestacao),
      '<vPrest><vTPrest>1500.00</vTPrest><vRec>1500.00</vRec>' +
        '<Comp><xNome>FRETE PESO</xNome><vComp>1400.00</vComp></Comp>' +
        '<Comp><xNome>PEDAGIO</xNome><vComp>100.00</vComp></Comp></vPrest>'
    );
  });
});

describe('buildICMS', () => {
  it('00', () => {
    assert.equal(
      buildICMS({ cst: '00', baseCalculo: 1500, aliquota: 12, valor: 180 }),
      '<ICMS00><CST>00</CST><vBC>1500.00</vBC><pICMS>12.00</pICMS><vICMS>180.00</vICMS></ICMS00>'
    );
  });

  it('20 com desoneracao', () => {
    assert.equal(
      buildICMS({
        cst: '20',
        percentualReducao: 20,
        baseCalculo: 1200,
        aliquota: 12,
        valor: 144,
        desoneracao: { valor: 36, codigoBeneficio: 'MT000001' }
      }),
      '<ICMS20><CST>20</CST><pRedBC>20.00</pRedBC><vBC>1200.00</vBC><pICMS>12.00</pICMS>' +
        '<vICMS>144.00</vICMS><vICMSDeson>36.00</vICMSDeson><cBenef>MT000001</cBenef></ICMS20>'
    );
  });

  it('40, 41 e 51 vao no grupo ICMS45', () => {
    for (const cst of ['40', '41', '51'] as const) {
      assert.equal(buildICMS({ cst }), `<ICMS45><CST>${cst}</CST></ICMS45>`);
    }
  });

  it('60 com credito', () => {
    assert.equal(
      buildICMS({
        cst: '60',
        baseCalculoSTRetido: 1000,
        valorSTRetido: 120,
        aliquotaSTRetido: 12,
        valorCredito: 10
      }),
      '<ICMS60><CST>60</CST><vBCSTRet>1000.00</vBCSTRet><vICMSSTRet>120.00</vICMSSTRet>' +
        '<pICMSSTRet>12.00</pICMSSTRet><vCred>10.00</vCred></ICMS60>'
    );
  });

  it('90 sem reducao', () => {
    assert.equal(
      buildICMS({ cst: '90', baseCalculo: 100, aliquota: 7, valor: 7 }),
      '<ICMS90><CST>90</CST><vBC>100.00</vBC><pICMS>7.00</pICMS><vICMS>7.00</vICMS></ICMS90>'
    );
  });

  it('OutraUF usa CST 90 e as tags com sufixo OutraUF', () => {
    assert.equal(
      buildICMS({ cst: 'OutraUF', baseCalculo: 100, aliquota: 12, valor: 12 }),
      '<ICMSOutraUF><CST>90</CST><vBCOutraUF>100.00</vBCOutraUF>' +
        '<pICMSOutraUF>12.00</pICMSOutraUF><vICMSOutraUF>12.00</vICMSOutraUF></ICMSOutraUF>'
    );
  });

  it('Simples Nacional', () => {
    assert.equal(buildICMS({ cst: 'SN' }), '<ICMSSN><CST>90</CST><indSN>1</indSN></ICMSSN>');
  });
});

describe('buildIbsCbs e buildImp', () => {
  it('calcula IBS/CBS sobre o valor da prestacao e soma o vTotDFe', () => {
    const ibs = buildIbsCbs(
      { cst: '000', cClassTrib: '000001', pIBSUF: 0.1, pIBSMun: 0, pCBS: 0.9 },
      1500
    );
    assert.equal(ibs.vIBS, 1.5);
    assert.equal(ibs.vCBS, 13.5);
    assert.equal(
      ibs.xml,
      '<IBSCBS><CST>000</CST><cClassTrib>000001</cClassTrib><gIBSCBS><vBC>1500.00</vBC>' +
        '<gIBSUF><pIBSUF>0.1000</pIBSUF><vIBSUF>1.50</vIBSUF></gIBSUF>' +
        '<gIBSMun><pIBSMun>0.0000</pIBSMun><vIBSMun>0.00</vIBSMun></gIBSMun>' +
        '<vIBS>1.50</vIBS><gCBS><pCBS>0.9000</pCBS><vCBS>13.50</vCBS></gCBS></gIBSCBS></IBSCBS>'
    );

    const imp = buildImp(
      {
        icms: { cst: '00', baseCalculo: 1500, aliquota: 12, valor: 180 },
        ibsCbs: { cst: '000', cClassTrib: '000001', pIBSUF: 0.1, pIBSMun: 0, pCBS: 0.9 }
      },
      1500
    );
    assert.ok(imp.endsWith('</IBSCBS><vTotDFe>1515.00</vTotDFe></imp>'), imp);
  });

  it('sem IBS/CBS nao sai vTotDFe', () => {
    const imp = buildImp(cteValido().imposto, 1500);
    assert.ok(!imp.includes('vTotDFe'), imp);
  });

  it('vTotTrib, infAdFisco e ICMSUFFim na ordem do leiaute', () => {
    const imp = buildImp(
      {
        icms: { cst: '00', baseCalculo: 100, aliquota: 12, valor: 12 },
        valorTotalTributos: 30,
        informacoesFisco: 'OBS FISCO',
        partilhaUFFim: {
          baseCalculo: 100,
          percentualFCP: 2,
          aliquotaInterna: 17,
          aliquotaInterestadual: 12,
          valorFCP: 2,
          valorUFFim: 5,
          valorUFInicio: 0
        }
      },
      100
    );
    assert.ok(
      imp.includes(
        '</ICMS><vTotTrib>30.00</vTotTrib><infAdFisco>OBS FISCO</infAdFisco><ICMSUFFim>' +
          '<vBCUFFim>100.00</vBCUFFim><pFCPUFFim>2.00</pFCPUFFim><pICMSUFFim>17.00</pICMSUFFim>' +
          '<pICMSInter>12.00</pICMSInter><vFCPUFFim>2.00</vFCPUFFim><vICMSUFFim>5.00</vICMSUFFim>' +
          '<vICMSUFIni>0.00</vICMSUFIni></ICMSUFFim></imp>'
      ),
      imp
    );
  });
});

describe('buildInfCTeNorm', () => {
  it('carga, NF-e transportada e modal rodoviario', () => {
    assert.equal(
      buildInfCTeNorm(cteValido()),
      '<infCTeNorm><infCarga><vCarga>25000.00</vCarga><proPred>ELETRONICOS</proPred>' +
        '<infQ><cUnid>01</cUnid><tpMed>PESO BRUTO</tpMed><qCarga>1250.5000</qCarga></infQ>' +
        `</infCarga><infDoc><infNFe><chave>${CHAVE_NFE_EXEMPLO}</chave></infNFe></infDoc>` +
        '<infModal versaoModal="4.00"><rodo><RNTRC>12345678</RNTRC></rodo></infModal>' +
        '</infCTeNorm>'
    );
  });

  it('nota fiscal modelo 01', () => {
    const xml = buildInfCTeNorm(
      cteValido({
        documentos: {
          tipo: 'nf',
          itens: [
            {
              modelo: '01',
              serie: '1',
              numero: '555',
              dataEmissao: new Date(2026, 8, 20),
              baseCalculo: 100,
              valorICMS: 12,
              baseCalculoST: 0,
              valorST: 0,
              valorProdutos: 100,
              valorNota: 100,
              cfop: '5102',
              peso: 10.5
            }
          ]
        }
      })
    );
    assert.ok(
      xml.includes(
        '<infDoc><infNF><mod>01</mod><serie>1</serie><nDoc>555</nDoc><dEmi>2026-09-20</dEmi>' +
          '<vBC>100.00</vBC><vICMS>12.00</vICMS><vBCST>0.00</vBCST><vST>0.00</vST>' +
          '<vProd>100.00</vProd><vNF>100.00</vNF><nCFOP>5102</nCFOP><nPeso>10.500</nPeso>' +
          '</infNF></infDoc>'
      ),
      xml
    );
  });

  it('outros documentos', () => {
    const xml = buildInfCTeNorm(
      cteValido({
        documentos: {
          tipo: 'outros',
          itens: [{ tipo: '99', descricao: 'DECLARACAO DE CONTEUDO', numero: '42', valor: 300 }]
        }
      })
    );
    assert.ok(
      xml.includes(
        '<infDoc><infOutros><tpDoc>99</tpDoc><descOutros>DECLARACAO DE CONTEUDO</descOutros>' +
          '<nDoc>42</nDoc><vDocFisc>300.00</vDocFisc></infOutros></infDoc>'
      ),
      xml
    );
  });
});

describe('autXML e infRespTec', () => {
  it('autXML por CNPJ ou CPF', () => {
    assert.equal(
      buildAutXML([{ cnpj: '11222333000181' }, { cpf: '12345678909' }]),
      '<autXML><CNPJ>11222333000181</CNPJ></autXML><autXML><CPF>12345678909</CPF></autXML>'
    );
    assert.equal(buildAutXML(undefined), '');
  });

  it('infRespTec calcula hashCSRT = base64(sha1(CSRT + chave))', () => {
    const chave = '51260911222333000181570010000001231123456780';
    const esperado = createHash('sha1').update('SEGREDO' + chave, 'utf8').digest('base64');
    assert.equal(
      buildInfRespTec(
        {
          cnpj: '11222333000181',
          contato: 'FULANO',
          email: 'dev@example.com',
          telefone: '6533334444',
          idCSRT: '001',
          csrt: 'SEGREDO'
        },
        chave
      ),
      '<infRespTec><CNPJ>11222333000181</CNPJ><xContato>FULANO</xContato>' +
        '<email>dev@example.com</email><fone>6533334444</fone><idCSRT>001</idCSRT>' +
        `<hashCSRT>${esperado}</hashCSRT></infRespTec>`
    );
  });
});
```

`tests/infra/xml/CTeXmlBuilder.spec.ts`:

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { CTeXmlBuilder } from '@cte/infra/xml/CTeXmlBuilder';
import type { CTeBuildContext } from '@cte/infra/xml/context';
import { cteValido } from '../../fixtures/cte-props';

const ctx: CTeBuildContext = {
  chave: '51260911222333000181570010000001231123456780',
  cUF: '51',
  cCT: '12345678',
  cDV: '0',
  tpAmb: '2',
  dhEmi: '2026-09-26T11:00:00-03:00'
};

describe('CTeXmlBuilder', () => {
  it('embrulha o infCte com namespace, versao e Id', () => {
    const xml = new CTeXmlBuilder().build(cteValido(), ctx);
    assert.ok(
      xml.startsWith(
        '<CTe xmlns="http://www.portalfiscal.inf.br/cte">' +
          `<infCte versao="4.00" Id="CTe${ctx.chave}"><ide>`
      ),
      xml.slice(0, 200)
    );
    assert.ok(xml.endsWith('</infCte></CTe>'));
  });

  it('grupos na ordem do leiaute', () => {
    const base = cteValido();
    const xml = new CTeXmlBuilder().build(
      {
        ...base,
        observacoes: { observacao: 'OBS' },
        expedidor: base.remetente,
        recebedor: base.destinatario,
        autorizadosXml: [{ cnpj: '11222333000181' }],
        responsavelTecnico: {
          cnpj: '11222333000181',
          contato: 'FULANO',
          email: 'dev@example.com',
          telefone: '6533334444'
        }
      },
      ctx
    );
    const ordem = [
      '<ide>',
      '<compl>',
      '<emit>',
      '<rem>',
      '<exped>',
      '<receb>',
      '<dest>',
      '<vPrest>',
      '<imp>',
      '<infCTeNorm>',
      '<autXML>',
      '<infRespTec>'
    ].map((t) => xml.indexOf(t));
    assert.ok(ordem.every((pos) => pos >= 0), `algum grupo faltou: ${ordem}`);
    assert.deepEqual(
      ordem,
      [...ordem].sort((a, b) => a - b)
    );
  });
});
```

- [ ] **Step 2: Ver falhar**

Run: `npx tsx --test tests/infra/xml/builders-valores-carga.spec.ts tests/infra/xml/CTeXmlBuilder.spec.ts`
Expected: FAIL com `Cannot find module '@cte/infra/xml/builders/prestacao'`.

- [ ] **Step 3: Implementar prestação e impostos**

`src/infra/xml/builders/prestacao.ts`:

```typescript
import type { PrestacaoProps } from '@cte/domain/entities';
import { dec2, tag, tagGroup } from '@cte/infra/xml/xml';

export function buildVPrest(p: PrestacaoProps): string {
  const componentes = (p.componentes ?? [])
    .map((c) => tagGroup('Comp', tag('xNome', c.nome) + tag('vComp', dec2(c.valor))))
    .join('');
  return tagGroup(
    'vPrest',
    tag('vTPrest', dec2(p.valorTotal)) + tag('vRec', dec2(p.valorReceber)) + componentes
  );
}
```

`src/infra/xml/builders/imposto.ts`:

```typescript
import type {
  DesoneracaoProps,
  IbsCbsProps,
  ICMSProps,
  ImpostoProps,
  PartilhaUFFimProps
} from '@cte/domain/entities';
import { dec2, dec2Opcional, dec4, tag, tagGroup } from '@cte/infra/xml/xml';

function desoneracao(d: DesoneracaoProps | undefined): string {
  return d ? tag('vICMSDeson', dec2(d.valor)) + tag('cBenef', d.codigoBeneficio) : '';
}

/** Conteudo do grupo <ICMS> (um dos ICMS00, 20, 45, 60, 90, OutraUF, SN). */
export function buildICMS(icms: ICMSProps): string {
  switch (icms.cst) {
    case '00':
      return tagGroup(
        'ICMS00',
        tag('CST', '00') +
          tag('vBC', dec2(icms.baseCalculo)) +
          tag('pICMS', dec2(icms.aliquota)) +
          tag('vICMS', dec2(icms.valor))
      );
    case '20':
      return tagGroup(
        'ICMS20',
        tag('CST', '20') +
          tag('pRedBC', dec2(icms.percentualReducao)) +
          tag('vBC', dec2(icms.baseCalculo)) +
          tag('pICMS', dec2(icms.aliquota)) +
          tag('vICMS', dec2(icms.valor)) +
          desoneracao(icms.desoneracao)
      );
    case '40':
    case '41':
    case '51':
      return tagGroup('ICMS45', tag('CST', icms.cst) + desoneracao(icms.desoneracao));
    case '60':
      return tagGroup(
        'ICMS60',
        tag('CST', '60') +
          tag('vBCSTRet', dec2(icms.baseCalculoSTRetido)) +
          tag('vICMSSTRet', dec2(icms.valorSTRetido)) +
          tag('pICMSSTRet', dec2(icms.aliquotaSTRetido)) +
          tag('vCred', dec2Opcional(icms.valorCredito)) +
          desoneracao(icms.desoneracao)
      );
    case '90':
      return tagGroup(
        'ICMS90',
        tag('CST', '90') +
          tag('pRedBC', dec2Opcional(icms.percentualReducao)) +
          tag('vBC', dec2(icms.baseCalculo)) +
          tag('pICMS', dec2(icms.aliquota)) +
          tag('vICMS', dec2(icms.valor)) +
          tag('vCred', dec2Opcional(icms.valorCredito)) +
          desoneracao(icms.desoneracao)
      );
    case 'OutraUF':
      return tagGroup(
        'ICMSOutraUF',
        tag('CST', '90') +
          tag('pRedBCOutraUF', dec2Opcional(icms.percentualReducao)) +
          tag('vBCOutraUF', dec2(icms.baseCalculo)) +
          tag('pICMSOutraUF', dec2(icms.aliquota)) +
          tag('vICMSOutraUF', dec2(icms.valor)) +
          desoneracao(icms.desoneracao)
      );
    case 'SN':
      return tagGroup('ICMSSN', tag('CST', '90') + tag('indSN', '1'));
  }
}

function buildUFFim(p: PartilhaUFFimProps | undefined): string {
  if (!p) return '';
  return tagGroup(
    'ICMSUFFim',
    tag('vBCUFFim', dec2(p.baseCalculo)) +
      tag('pFCPUFFim', dec2(p.percentualFCP)) +
      tag('pICMSUFFim', dec2(p.aliquotaInterna)) +
      tag('pICMSInter', dec2(p.aliquotaInterestadual)) +
      tag('vFCPUFFim', dec2(p.valorFCP)) +
      tag('vICMSUFFim', dec2(p.valorUFFim)) +
      tag('vICMSUFIni', dec2(p.valorUFInicio))
  );
}

function arredondar(valor: number): number {
  return Math.round(valor * 100) / 100;
}

/**
 * Grupo IBSCBS (TTribCTe) com tributacao integral. As aliquotas saem com 4 casas
 * (TDec_0302_04RTC) e os valores com 2.
 */
export function buildIbsCbs(
  ibs: IbsCbsProps | undefined,
  valorPrestacao: number
): { xml: string; vIBS: number; vCBS: number } {
  if (!ibs) return { xml: '', vIBS: 0, vCBS: 0 };

  const base = ibs.baseCalculo ?? valorPrestacao;
  const vIBSUF = arredondar((base * ibs.pIBSUF) / 100);
  const vIBSMun = arredondar((base * ibs.pIBSMun) / 100);
  const vIBS = arredondar(vIBSUF + vIBSMun);
  const vCBS = arredondar((base * ibs.pCBS) / 100);

  const xml = tagGroup(
    'IBSCBS',
    tag('CST', ibs.cst) +
      tag('cClassTrib', ibs.cClassTrib) +
      tagGroup(
        'gIBSCBS',
        tag('vBC', dec2(base)) +
          tagGroup('gIBSUF', tag('pIBSUF', dec4(ibs.pIBSUF)) + tag('vIBSUF', dec2(vIBSUF))) +
          tagGroup('gIBSMun', tag('pIBSMun', dec4(ibs.pIBSMun)) + tag('vIBSMun', dec2(vIBSMun))) +
          tag('vIBS', dec2(vIBS)) +
          tagGroup('gCBS', tag('pCBS', dec4(ibs.pCBS)) + tag('vCBS', dec2(vCBS)))
      )
  );
  return { xml, vIBS, vCBS };
}

/** imp: ICMS, vTotTrib, infAdFisco, ICMSUFFim, IBSCBS, vTotDFe (= vTPrest + IBS + CBS). */
export function buildImp(imp: ImpostoProps, valorPrestacao: number): string {
  const ibs = buildIbsCbs(imp.ibsCbs, valorPrestacao);
  const vTotDFe = ibs.xml ? tag('vTotDFe', dec2(valorPrestacao + ibs.vIBS + ibs.vCBS)) : '';
  return tagGroup(
    'imp',
    tagGroup('ICMS', buildICMS(imp.icms)) +
      tag('vTotTrib', dec2Opcional(imp.valorTotalTributos)) +
      tag('infAdFisco', imp.informacoesFisco) +
      buildUFFim(imp.partilhaUFFim) +
      ibs.xml +
      vTotDFe
  );
}
```

- [ ] **Step 4: Implementar carga/documentos/modal e extras**

`src/infra/xml/builders/normal.ts`:

```typescript
import type { CargaProps, CTeProps, DocumentosTransportadosProps } from '@cte/domain/entities';
import { dataXml, dec2, dec2Opcional, dec4, tag, tagGroup, formatNumber } from '@cte/infra/xml/xml';
import { VERSAO_CTE } from '@cte/shared/namespace';

function buildInfCarga(c: CargaProps): string {
  const quantidades = c.quantidades
    .map((q) =>
      tagGroup(
        'infQ',
        tag('cUnid', q.unidade) + tag('tpMed', q.tipoMedida) + tag('qCarga', dec4(q.quantidade))
      )
    )
    .join('');
  return tagGroup(
    'infCarga',
    tag('vCarga', dec2Opcional(c.valor)) +
      tag('proPred', c.produtoPredominante) +
      tag('xOutCat', c.outrasCaracteristicas) +
      quantidades +
      tag('vCargaAverb', dec2Opcional(c.valorAverbacao))
  );
}

function buildInfDoc(d: DocumentosTransportadosProps): string {
  switch (d.tipo) {
    case 'nfe':
      return tagGroup(
        'infDoc',
        d.itens
          .map((n) =>
            tagGroup(
              'infNFe',
              tag('chave', n.chave) + tag('PIN', n.pin) + tag('dPrev', dataXml(n.dataPrevistaEntrega))
            )
          )
          .join('')
      );
    case 'nf':
      return tagGroup(
        'infDoc',
        d.itens
          .map((n) =>
            tagGroup(
              'infNF',
              tag('nRoma', n.romaneio) +
                tag('nPed', n.pedido) +
                tag('mod', n.modelo) +
                tag('serie', n.serie) +
                tag('nDoc', n.numero) +
                tag('dEmi', dataXml(n.dataEmissao)) +
                tag('vBC', dec2(n.baseCalculo)) +
                tag('vICMS', dec2(n.valorICMS)) +
                tag('vBCST', dec2(n.baseCalculoST)) +
                tag('vST', dec2(n.valorST)) +
                tag('vProd', dec2(n.valorProdutos)) +
                tag('vNF', dec2(n.valorNota)) +
                tag('nCFOP', n.cfop) +
                tag('nPeso', n.peso === undefined ? undefined : formatNumber(n.peso, 3)) +
                tag('PIN', n.pin) +
                tag('dPrev', dataXml(n.dataPrevistaEntrega))
            )
          )
          .join('')
      );
    case 'outros':
      return tagGroup(
        'infDoc',
        d.itens
          .map((o) =>
            tagGroup(
              'infOutros',
              tag('tpDoc', o.tipo) +
                tag('descOutros', o.descricao) +
                tag('nDoc', o.numero) +
                tag('dEmi', dataXml(o.dataEmissao)) +
                tag('vDocFisc', dec2Opcional(o.valor)) +
                tag('dPrev', dataXml(o.dataPrevistaEntrega))
            )
          )
          .join('')
      );
  }
}

/** infCTeNorm: infCarga, infDoc e infModal (rodo). */
export function buildInfCTeNorm(cte: CTeProps): string {
  const infModal = tagGroup(
    'infModal',
    tagGroup('rodo', tag('RNTRC', cte.rodoviario.rntrc)),
    `versaoModal="${VERSAO_CTE}"`
  );
  return tagGroup(
    'infCTeNorm',
    buildInfCarga(cte.carga) + buildInfDoc(cte.documentos) + infModal
  );
}
```

Acrescentar `formatNumber` ao reexport de `src/infra/xml/xml.ts` (primeira linha de export):

```typescript
export { tag, tagGroup, escapeXml, formatDate, formatNumber } from '@brasil-fiscal/core';
```

`src/infra/xml/builders/extras.ts`:

```typescript
import { createHash } from 'node:crypto';
import type { DocumentoProps, ResponsavelTecnicoProps } from '@cte/domain/entities';
import { documento, tag, tagGroup } from '@cte/infra/xml/xml';

export function buildAutXML(lista: DocumentoProps[] | undefined): string {
  return (lista ?? []).map((a) => tagGroup('autXML', documento(a))).join('');
}

/** hashCSRT = base64(SHA-1(CSRT + chave de acesso)), igual ao nfe. */
export function buildInfRespTec(r: ResponsavelTecnicoProps | undefined, chave: string): string {
  if (!r) return '';
  const csrt =
    r.idCSRT && r.csrt
      ? tag('idCSRT', r.idCSRT) +
        tag('hashCSRT', createHash('sha1').update(r.csrt + chave, 'utf8').digest('base64'))
      : '';
  return tagGroup(
    'infRespTec',
    tag('CNPJ', r.cnpj) +
      tag('xContato', r.contato) +
      tag('email', r.email) +
      tag('fone', r.telefone) +
      csrt
  );
}
```

- [ ] **Step 5: Implementar o builder do documento**

`src/infra/xml/CTeXmlBuilder.ts`:

```typescript
import type { CTeProps } from '@cte/domain/entities';
import type { CTeBuildContext } from './context';
import { buildIde } from './builders/ide';
import { buildCompl } from './builders/compl';
import { buildEmit, buildParticipante } from './builders/participantes';
import { buildVPrest } from './builders/prestacao';
import { buildImp } from './builders/imposto';
import { buildInfCTeNorm } from './builders/normal';
import { buildAutXML, buildInfRespTec } from './builders/extras';
import { CTE_NAMESPACE, VERSAO_CTE } from '@cte/shared/namespace';

/** Monta o <CTe> sem assinatura e sem infCTeSupl (entram depois, nessa ordem). */
export class CTeXmlBuilder {
  build(cte: CTeProps, ctx: CTeBuildContext): string {
    const infCte =
      buildIde(cte, ctx) +
      buildCompl(cte.observacoes) +
      buildEmit(cte.emitente) +
      buildParticipante('rem', cte.remetente) +
      (cte.expedidor ? buildParticipante('exped', cte.expedidor) : '') +
      (cte.recebedor ? buildParticipante('receb', cte.recebedor) : '') +
      buildParticipante('dest', cte.destinatario) +
      buildVPrest(cte.prestacao) +
      buildImp(cte.imposto, cte.prestacao.valorTotal) +
      buildInfCTeNorm(cte) +
      buildAutXML(cte.autorizadosXml) +
      buildInfRespTec(cte.responsavelTecnico, ctx.chave);

    return (
      `<CTe xmlns="${CTE_NAMESPACE}">` +
      `<infCte versao="${VERSAO_CTE}" Id="CTe${ctx.chave}">${infCte}</infCte>` +
      '</CTe>'
    );
  }
}
```

- [ ] **Step 6: Ver passar**

Run: `npx tsx --test tests/infra/xml/builders-valores-carga.spec.ts tests/infra/xml/CTeXmlBuilder.spec.ts`
Expected: 18 PASS.

- [ ] **Step 7: Checkpoint (sem commit)** — `npx tsc --noEmit -p tsconfig.json`; `git status --short` ao usuário.

---

### Task 6: XSD, assinatura, QR Code e `prepararCTe` (o CT-e pronto para envio)

**Files:**
- Create: `src/infra/schema/XsdSchemaValidator.ts`, `src/infra/schema/assertValido.ts`
- Create: `src/infra/xml/assinatura.ts`, `src/shared/helpers/qrcode.ts`
- Create: `src/application/prepararCTe.ts`
- Create: `tests/helpers/assinatura.ts`
- Test: `tests/infra/schema/XsdSchemaValidator.spec.ts`, `tests/shared/helpers/qrcode.spec.ts`, `tests/application/prepararCTe.spec.ts`

**Interfaces:**
- Consumes: `validarCTe` (Task 3); `gerarChaveCTe`, `getCTeUrl`, `CTeAmbiente`, `CTeSchemaError`, `CTeError` (Task 2); `CTeXmlBuilder` (Task 5); `DefaultXmlSigner`, `A1CertificateProvider`, `formatDate`, `CertificateData`, `XmlSigner` do core.
- Produces:
  - `type CTeSchemaDocument = 'cte' | 'cteProc' | 'rodo' | 'eventoCTe' | 'evCancCTe' | 'evCCeCTe' | 'procEventoCTe' | 'consSitCTe' | 'consStatServCTe'`
  - `class XsdSchemaValidator { constructor(schemasDir?: string); validate(xml: string, documento?: CTeSchemaDocument): ValidationResult }`
  - `assertValido(v: XsdSchemaValidator, xml: string, doc: CTeSchemaDocument): void` (lança `CTeSchemaError`); `comNamespace(fragmento: string): string`
  - `CTE_SIGNABLE_ELEMENTS: SignableElementConfig[]` (infCte/CTe e infEvento/eventoCTe)
  - `buildQrCodeUrl(urlBase: string, chave: string, tpAmb: '1' | '2'): string`; `inserirInfCTeSupl(cteAssinado: string, qrCodeUrl: string): string`
  - `type PrepararDeps = { xmlBuilder: CTeXmlBuilder; xmlSigner: XmlSigner; schemaValidator: XsdSchemaValidator; ambiente: CTeAmbiente }`
  - `type CTePreparado = { chave: string; uf: string; xml: string }`
  - `prepararCTe(input: unknown, cert: CertificateData, deps: PrepararDeps): CTePreparado`
  - Teste: `certificadoDeTeste(): Promise<CertificateData>`, `depsPreparo(): PrepararDeps`

- [ ] **Step 1: Escrever os testes (falham)**

`tests/helpers/assinatura.ts`:

```typescript
import { A1CertificateProvider, DefaultXmlSigner } from '@brasil-fiscal/core';
import type { CertificateData } from '@brasil-fiscal/core';
import { generateTestCertificate } from './generate-test-certificate';
import { CTE_SIGNABLE_ELEMENTS } from '@cte/infra/xml/assinatura';
import { CTeXmlBuilder } from '@cte/infra/xml/CTeXmlBuilder';
import { XsdSchemaValidator } from '@cte/infra/schema/XsdSchemaValidator';
import type { PrepararDeps } from '@cte/application/prepararCTe';

let certificado: Promise<CertificateData> | undefined;

/** Certificado autoassinado gerado uma vez por execucao (openssl). */
export function certificadoDeTeste(): Promise<CertificateData> {
  if (!certificado) {
    const { pfx, password } = generateTestCertificate({ cn: 'TRANSPORTADORA TESTE:11222333000181' });
    certificado = new A1CertificateProvider(pfx, password).load();
  }
  return certificado;
}

export function depsPreparo(): PrepararDeps {
  return {
    xmlBuilder: new CTeXmlBuilder(),
    xmlSigner: new DefaultXmlSigner(CTE_SIGNABLE_ELEMENTS),
    schemaValidator: new XsdSchemaValidator(),
    ambiente: 'homologacao'
  };
}
```

`tests/infra/schema/XsdSchemaValidator.spec.ts`:

```typescript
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
```

`tests/shared/helpers/qrcode.spec.ts`:

```typescript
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
```

`tests/application/prepararCTe.spec.ts`:

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { prepararCTe } from '@cte/application/prepararCTe';
import type { CTeProps } from '@cte/domain/entities';
import { CTeSchemaError, CTeValidationError } from '@cte/shared/errors';
import { cteValido } from '../fixtures/cte-props';
import { certificadoDeTeste, depsPreparo } from '../helpers/assinatura';

type Variante = [string, (base: CTeProps) => CTeProps];

const variantes: Variante[] = [
  [
    'tomador outros (toma4)',
    (b) => ({
      ...b,
      tomador: {
        tipo: 'outros',
        indicadorIE: 9,
        cpf: '12345678909',
        nome: 'PAGADOR TERCEIRO',
        endereco: b.destinatario.endereco
      }
    })
  ],
  [
    'expedidor e recebedor, tomador recebedor',
    (b) => ({
      ...b,
      expedidor: b.remetente,
      recebedor: b.destinatario,
      tomador: { tipo: 'recebedor', indicadorIE: 9 }
    })
  ],
  [
    'ICMS 20 com desoneracao',
    (b) => ({
      ...b,
      imposto: {
        icms: {
          cst: '20',
          percentualReducao: 20,
          baseCalculo: 1200,
          aliquota: 12,
          valor: 144,
          desoneracao: { valor: 36, codigoBeneficio: 'MT000001' }
        }
      }
    })
  ],
  ['ICMS 40 (grupo ICMS45)', (b) => ({ ...b, imposto: { icms: { cst: '40' } } })],
  [
    'ICMS 60',
    (b) => ({
      ...b,
      imposto: {
        icms: { cst: '60', baseCalculoSTRetido: 1500, valorSTRetido: 180, aliquotaSTRetido: 12 }
      }
    })
  ],
  [
    'ICMS 90 com reducao e credito',
    (b) => ({
      ...b,
      imposto: {
        icms: {
          cst: '90',
          percentualReducao: 10,
          baseCalculo: 1350,
          aliquota: 12,
          valor: 162,
          valorCredito: 5
        }
      }
    })
  ],
  [
    'ICMS OutraUF',
    (b) => ({
      ...b,
      imposto: { icms: { cst: 'OutraUF', baseCalculo: 1500, aliquota: 12, valor: 180 } }
    })
  ],
  [
    'Simples Nacional',
    (b) => ({ ...b, emitente: { ...b.emitente, crt: 1 }, imposto: { icms: { cst: 'SN' } } })
  ],
  [
    'IBS/CBS',
    (b) => ({
      ...b,
      imposto: {
        ...b.imposto,
        ibsCbs: { cst: '000', cClassTrib: '000001', pIBSUF: 0.1, pIBSMun: 0, pCBS: 0.9 }
      }
    })
  ],
  [
    'partilha com a UF de fim e vTotTrib',
    (b) => ({
      ...b,
      imposto: {
        ...b.imposto,
        valorTotalTributos: 300,
        informacoesFisco: 'INFORMACAO AO FISCO',
        partilhaUFFim: {
          baseCalculo: 1500,
          percentualFCP: 2,
          aliquotaInterna: 17,
          aliquotaInterestadual: 12,
          valorFCP: 30,
          valorUFFim: 75,
          valorUFInicio: 0
        }
      }
    })
  ],
  [
    'notas fiscais modelo 01',
    (b) => ({
      ...b,
      documentos: {
        tipo: 'nf',
        itens: [
          {
            modelo: '01',
            serie: '1',
            numero: '555',
            dataEmissao: new Date(2026, 8, 20),
            baseCalculo: 100,
            valorICMS: 12,
            baseCalculoST: 0,
            valorST: 0,
            valorProdutos: 100,
            valorNota: 100,
            cfop: '5102',
            peso: 10.5
          }
        ]
      }
    })
  ],
  [
    'outros documentos',
    (b) => ({
      ...b,
      documentos: {
        tipo: 'outros',
        itens: [{ tipo: '99', descricao: 'DECLARACAO DE CONTEUDO', numero: '42', valor: 300 }]
      }
    })
  ],
  [
    'observacoes, autXML e responsavel tecnico com CSRT',
    (b) => ({
      ...b,
      observacoes: {
        observacao: 'ENTREGAR PELA MANHA',
        contribuinte: [{ campo: 'PEDIDO', texto: '123' }],
        fisco: [{ campo: 'LEI', texto: 'ART 1' }]
      },
      autorizadosXml: [{ cnpj: '11222333000181' }, { cpf: '12345678909' }],
      responsavelTecnico: {
        cnpj: '11222333000181',
        contato: 'FULANO DE TAL',
        email: 'dev@example.com',
        telefone: '6533334444',
        idCSRT: '001',
        csrt: 'SEGREDO'
      }
    })
  ],
  [
    'emitente com CPF',
    (b) => ({ ...b, emitente: { ...b.emitente, cnpj: undefined, cpf: '12345678909' } })
  ],
  [
    'textos com &, acento e espacos nas pontas',
    (b) => ({
      ...b,
      remetente: { ...b.remetente, nome: '  Transportes & Cia São João  ' },
      observacoes: { observacao: ' Frágil & urgente ' }
    })
  ]
];

describe('prepararCTe', () => {
  it('CT-e de exemplo passa no XSD, com infCTeSupl entre infCte e Signature', async () => {
    const cert = await certificadoDeTeste();
    const r = prepararCTe(cteValido(), cert, depsPreparo());

    assert.match(r.chave, /^51\d{42}$/);
    assert.equal(r.uf, 'MT');
    assert.ok(
      r.xml.includes(
        '</infCte><infCTeSupl><qrCodCTe>https://homologacao.sefaz.mt.gov.br/cte/qrcode' +
          `?chCTe=${r.chave}&amp;tpAmb=2</qrCodCTe></infCTeSupl><Signature`
      ),
      r.xml.slice(-1500)
    );
  });

  for (const [nome, variar] of variantes) {
    it(`passa no XSD: ${nome}`, async () => {
      const cert = await certificadoDeTeste();
      const r = prepararCTe(variar(cteValido()), cert, depsPreparo());
      assert.ok(r.xml.includes('<Signature'));
    });
  }

  it('emitente com CPF vai para a chave completado com zeros e sai como <CPF>', async () => {
    const cert = await certificadoDeTeste();
    const base = cteValido();
    const r = prepararCTe(
      { ...base, emitente: { ...base.emitente, cnpj: undefined, cpf: '12345678909' } },
      cert,
      depsPreparo()
    );
    assert.equal(r.chave.slice(6, 20), '00012345678909');
    assert.ok(r.xml.includes('<emit><CPF>12345678909</CPF>'));
  });

  it('texto fora do Latin-1 (emoji) vira CTeSchemaError antes de ir a SEFAZ', async () => {
    const cert = await certificadoDeTeste();
    const base = cteValido();
    assert.throws(
      () =>
        prepararCTe(
          { ...base, remetente: { ...base.remetente, nome: 'LOJA 🚚 EXPRESSA' } },
          cert,
          depsPreparo()
        ),
      CTeSchemaError
    );
  });

  it('entrada invalida vira CTeValidationError antes de assinar', async () => {
    const cert = await certificadoDeTeste();
    const base = cteValido();
    assert.throws(
      () =>
        prepararCTe(
          { ...base, identificacao: { ...base.identificacao, cfop: '9999' } },
          cert,
          depsPreparo()
        ),
      CTeValidationError
    );
  });
});
```

- [ ] **Step 2: Ver falhar**

Run: `npx tsx --test tests/infra/schema/XsdSchemaValidator.spec.ts tests/shared/helpers/qrcode.spec.ts tests/application/prepararCTe.spec.ts`
Expected: FAIL com `Cannot find module '@cte/infra/schema/XsdSchemaValidator'`.

- [ ] **Step 3: Implementar validador XSD e assert**

`src/infra/schema/XsdSchemaValidator.ts` (adaptado de `../nfe/src/infra/schema/XsdSchemaValidator.ts`):

```typescript
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import type { SchemaValidator, ValidationError, ValidationResult } from '@brasil-fiscal/core';

/** src/infra/schema e dist/infra/schema ficam 3 niveis abaixo da raiz do pacote. */
const DEFAULT_SCHEMAS_DIR = resolve(__dirname, '..', '..', '..', 'schemas');

export type CTeSchemaDocument =
  | 'cte'
  | 'cteProc'
  | 'rodo'
  | 'eventoCTe'
  | 'evCancCTe'
  | 'evCCeCTe'
  | 'procEventoCTe'
  | 'consSitCTe'
  | 'consStatServCTe';

const SCHEMA_FILES: Record<CTeSchemaDocument, string> = {
  cte: 'cte_v4.00.xsd',
  cteProc: 'procCTe_v4.00.xsd',
  rodo: 'cteModalRodoviario_v4.00.xsd',
  eventoCTe: 'eventoCTe_v4.00.xsd',
  evCancCTe: 'evCancCTe_v4.00.xsd',
  evCCeCTe: 'evCCeCTe_v4.00.xsd',
  procEventoCTe: 'procEventoCTe_v4.00.xsd',
  consSitCTe: 'consSitCTe_v4.00.xsd',
  consStatServCTe: 'consStatServCTe_v4.00.xsd'
};

/** Valida XML contra o XSD oficial usando o xmllint (libxml2) do sistema. */
export class XsdSchemaValidator implements SchemaValidator {
  private readonly schemasDir: string;

  constructor(schemasDir?: string) {
    this.schemasDir = schemasDir ?? DEFAULT_SCHEMAS_DIR;
  }

  schemaPathFor(documento: CTeSchemaDocument): string {
    return resolve(this.schemasDir, SCHEMA_FILES[documento]);
  }

  validate(xml: string, documento: CTeSchemaDocument = 'cte'): ValidationResult {
    try {
      execFileSync('xmllint', ['--noout', '--schema', this.schemaPathFor(documento), '-'], {
        input: xml,
        stdio: ['pipe', 'pipe', 'pipe'],
        encoding: 'utf-8'
      });
      return { valid: true, errors: [] };
    } catch (error: unknown) {
      const stderr = this.extractStderr(error);
      if (!stderr) throw error;

      const errors = this.parseErrors(stderr);
      if (errors.length === 0 && !stderr.includes('validates')) throw error;

      return { valid: false, errors };
    }
  }

  private extractStderr(error: unknown): string | null {
    if (
      error !== null &&
      typeof error === 'object' &&
      'stderr' in error &&
      typeof (error as Record<string, unknown>).stderr === 'string'
    ) {
      return (error as Record<string, unknown>).stderr as string;
    }
    return null;
  }

  private parseErrors(stderr: string): ValidationError[] {
    const errors: ValidationError[] = [];
    for (const line of stderr.split('\n')) {
      const match = line.match(/^-:(\d+):\s*element\s+(\S+):\s*Schemas validity error\s*:\s*(.+)$/);
      if (match) {
        errors.push({ field: match[2], message: match[3].trim() });
      }
    }
    return errors;
  }
}
```

`src/infra/schema/assertValido.ts`:

```typescript
import type { CTeSchemaDocument, XsdSchemaValidator } from './XsdSchemaValidator';
import { CTeSchemaError } from '@cte/shared/errors/CTeSchemaError';
import { CTE_NAMESPACE } from '@cte/shared/namespace';

export function assertValido(
  validador: XsdSchemaValidator,
  xml: string,
  documento: CTeSchemaDocument
): void {
  const resultado = validador.validate(xml, documento);
  if (!resultado.valid) {
    throw new CTeSchemaError(documento, resultado.errors);
  }
}

/**
 * Fragmentos que o XSD principal aceita como xs:any (rodo, evCancCTe, evCCeCTe)
 * sao validados a parte, com o namespace do CT-e declarado na raiz.
 */
export function comNamespace(fragmento: string): string {
  return fragmento.replace(/^<([\w]+)/, `<$1 xmlns="${CTE_NAMESPACE}"`);
}
```

- [ ] **Step 4: Implementar assinatura e QR Code**

`src/infra/xml/assinatura.ts`:

```typescript
import type { SignableElementConfig } from '@brasil-fiscal/core';

/** Elementos que o DefaultXmlSigner do core assina no CT-e e nos eventos. */
export const CTE_SIGNABLE_ELEMENTS: SignableElementConfig[] = [
  { elementName: 'infCte', parentElement: 'CTe' },
  { elementName: 'infEvento', parentElement: 'eventoCTe' }
];
```

`src/shared/helpers/qrcode.ts`:

```typescript
import { escapeXml } from '@brasil-fiscal/core';
import { CTeError } from '@cte/shared/errors/CTeError';

/** URL do QR Code do CT-e em emissao normal: {url}?chCTe={chave}&tpAmb={1|2}. */
export function buildQrCodeUrl(urlBase: string, chave: string, tpAmb: '1' | '2'): string {
  return `${urlBase}?chCTe=${chave}&tpAmb=${tpAmb}`;
}

/**
 * O leiaute pede infCte, infCTeSupl, Signature, nessa ordem. O QR Code nao entra
 * no digest (a assinatura referencia so o infCte), entao ele e inserido depois de assinar.
 */
export function inserirInfCTeSupl(cteAssinado: string, qrCodeUrl: string): string {
  const marcador = '</infCte><Signature';
  if (!cteAssinado.includes(marcador)) {
    throw new CTeError('CT-e sem assinatura: o infCTeSupl entra entre </infCte> e <Signature>');
  }
  const infCTeSupl = `<infCTeSupl><qrCodCTe>${escapeXml(qrCodeUrl)}</qrCodCTe></infCTeSupl>`;
  return cteAssinado.replace(marcador, `</infCte>${infCTeSupl}<Signature`);
}
```

- [ ] **Step 5: Implementar `prepararCTe`**

`src/application/prepararCTe.ts`:

```typescript
import { formatDate } from '@brasil-fiscal/core';
import type { CertificateData, XmlSigner } from '@brasil-fiscal/core';
import { validarCTe } from '@cte/domain/schemas/cte-schema';
import type { CTeXmlBuilder } from '@cte/infra/xml/CTeXmlBuilder';
import type { XsdSchemaValidator } from '@cte/infra/schema/XsdSchemaValidator';
import { assertValido, comNamespace } from '@cte/infra/schema/assertValido';
import { getCTeUrl } from '@cte/shared/constants/cte-autorizadores';
import type { CTeAmbiente } from '@cte/shared/constants/cte-autorizadores';
import { gerarChaveCTe } from '@cte/shared/helpers/chave-acesso';
import { buildQrCodeUrl, inserirInfCTeSupl } from '@cte/shared/helpers/qrcode';

export type PrepararDeps = {
  readonly xmlBuilder: CTeXmlBuilder;
  readonly xmlSigner: XmlSigner;
  readonly schemaValidator: XsdSchemaValidator;
  readonly ambiente: CTeAmbiente;
};

export type CTePreparado = {
  readonly chave: string;
  /** UF do emitente: define o autorizador. */
  readonly uf: string;
  /** <CTe> assinado, com infCTeSupl, validado no XSD. */
  readonly xml: string;
};

/**
 * Valida a entrada, calcula a chave, monta o XML, assina, insere o QR Code e
 * confere no XSD. Nada aqui fala com a SEFAZ.
 */
export function prepararCTe(
  input: unknown,
  cert: CertificateData,
  deps: PrepararDeps
): CTePreparado {
  const cte = validarCTe(input);
  const id = cte.identificacao;
  const uf = cte.emitente.endereco.uf;
  const dataEmissao = id.dataEmissao ?? new Date();
  const tpAmb = deps.ambiente === 'producao' ? '1' : '2';

  const { chave, cUF, cCT, cDV } = gerarChaveCTe({
    uf,
    dataEmissao,
    documentoEmitente: (cte.emitente.cnpj ?? cte.emitente.cpf) as string,
    serie: id.serie,
    numero: id.numero,
    tipoEmissao: 1,
    codigoNumerico: id.codigoNumerico
  });

  const xml = deps.xmlBuilder.build(cte, {
    chave,
    cUF,
    cCT,
    cDV,
    tpAmb,
    dhEmi: formatDate(dataEmissao)
  });

  const assinado = deps.xmlSigner.sign(xml, cert);
  const qrCode = buildQrCodeUrl(getCTeUrl(uf, deps.ambiente, 'qrCode'), chave, tpAmb);
  const final = inserirInfCTeSupl(assinado, qrCode);

  assertValido(deps.schemaValidator, final, 'cte');
  const rodo = final.match(/<rodo>[\s\S]*?<\/rodo>/);
  if (rodo) {
    assertValido(deps.schemaValidator, comNamespace(rodo[0]), 'rodo');
  }

  return { chave, uf, xml: final };
}
```

- [ ] **Step 6: Ver passar**

Run: `npx tsx --test tests/infra/schema/XsdSchemaValidator.spec.ts tests/shared/helpers/qrcode.spec.ts tests/application/prepararCTe.spec.ts`
Expected: 5 + 3 + 19 PASS.

Se alguma variante falhar no XSD, a mensagem do `CTeSchemaError` diz o elemento e a regra (`[facet 'pattern']`, `This element is not expected`). Corrigir o builder da Task 4/5, e não o teste: a variante descreve um CT-e real que a SEFAZ aceita.

- [ ] **Step 7: Checkpoint (sem commit)** — `npx tsx --test 'tests/**/*.spec.ts'` inteiro verde; `npx tsc --noEmit -p tsconfig.json`; `git status --short` ao usuário.

---

### Task 7: SOAP, parsers de retorno e montagem dos `proc`

**Files:**
- Create: `src/shared/helpers/xml-extract.ts`
- Create: `src/infra/sefaz/soap.ts`, `src/infra/sefaz/retornos.ts`, `src/infra/sefaz/proc.ts`
- Create: `tests/fixtures/retornos.ts`
- Test: `tests/infra/sefaz/soap.spec.ts`, `tests/infra/sefaz/retornos.spec.ts`, `tests/infra/sefaz/proc.spec.ts`

**Interfaces:**
- Consumes: `CTE_NAMESPACE`, `VERSAO_CTE` (Task 1); `CTeError` (Task 2); `prepararCTe`, `XsdSchemaValidator`, `certificadoDeTeste`, `depsPreparo` (Task 6, só nos testes).
- Produces:
  - `extrairElemento(xml: string, nome: string): string | undefined`, `extrairTodos(xml: string, nome: string): string[]`, `valorTag(xml: string, nome: string): string | undefined`
  - `type CTeOperacao = 'CTeRecepcaoSincV4' | 'CTeConsultaV4' | 'CTeStatusServicoV4' | 'CTeRecepcaoEventoV4'`; `soapAction(op: CTeOperacao): string`; `buildEnvelope(op: CTeOperacao, cUF: string, dados: string): string`
  - `parseRetCTe(resposta: string): RetornoAutorizacao` — `{ cStat, xMotivo, nProt?, chCTe?, dhRecbto?, protCTe? }`
  - `parseRetConsSitCTe(resposta: string): RetornoConsulta` — `{ cStat, xMotivo, nProt?, dhRecbto?, protCTe?, eventos: string[] }`
  - `parseRetConsStatServCTe(resposta: string): RetornoStatus` — `{ cStat, xMotivo, tMed?, xObs? }`
  - `parseRetEventoCTe(resposta: string): RetornoEvento` — `{ cStat, xMotivo, nProt?, dhRegEvento?, retEventoCTe }`
  - `montarCteProc(cteAssinado: string, protCTe: string): string`; `montarProcEventoCTe(eventoAssinado: string, retEventoCTe: string): string`
  - Fixtures: `respostaSoap(corpo, prefixo?)`, `protCTe(chave, digVal?)`, `retCTeAutorizado(chave, digVal?)`, `retCTeRejeitado(cStat?, xMotivo?)`, `retConsStatServ(cStat?, xMotivo?)`, `retConsSit(chave, cStat?, xMotivo?)`, `retEvento(chave, tpEvento?, cStat?, xMotivo?)`

- [ ] **Step 1: Escrever as fixtures de retorno**

`tests/fixtures/retornos.ts`:

```typescript
const NS = 'http://www.portalfiscal.inf.br/cte';

/** Envelope SOAP 1.2 como a SEFAZ devolve (prefixo configuravel). */
export function respostaSoap(corpo: string, prefixo = 'soap'): string {
  return (
    '<?xml version="1.0" encoding="utf-8"?>' +
    `<${prefixo}:Envelope xmlns:${prefixo}="http://www.w3.org/2003/05/soap-envelope">` +
    `<${prefixo}:Body><cteResult xmlns="${NS}/wsdl">${corpo}</cteResult>` +
    `</${prefixo}:Body></${prefixo}:Envelope>`
  );
}

export function protCTe(chave: string, digVal = 'AAAAAAAAAAAAAAAAAAAAAAAAAAA='): string {
  return (
    '<protCTe versao="4.00"><infProt Id="CTe151260000000001"><tpAmb>2</tpAmb>' +
    `<verAplic>MT-4.00</verAplic><chCTe>${chave}</chCTe>` +
    '<dhRecbto>2026-09-26T11:00:05-03:00</dhRecbto><nProt>151260000000001</nProt>' +
    `<digVal>${digVal}</digVal><cStat>100</cStat><xMotivo>Autorizado o uso do CT-e</xMotivo>` +
    '</infProt></protCTe>'
  );
}

export function retCTeAutorizado(chave: string, digVal?: string): string {
  return (
    `<retCTe xmlns="${NS}" versao="4.00"><tpAmb>2</tpAmb><cUF>51</cUF>` +
    '<verAplic>MT-4.00</verAplic><cStat>100</cStat><xMotivo>Autorizado o uso do CT-e</xMotivo>' +
    `${protCTe(chave, digVal)}</retCTe>`
  );
}

export function retCTeRejeitado(
  cStat = '539',
  xMotivo = 'Rejeicao: Duplicidade de CT-e com diferenca na Chave de Acesso'
): string {
  return (
    `<retCTe xmlns="${NS}" versao="4.00"><tpAmb>2</tpAmb><cUF>51</cUF>` +
    `<verAplic>MT-4.00</verAplic><cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo></retCTe>`
  );
}

export function retConsStatServ(cStat = '107', xMotivo = 'Servico em Operacao'): string {
  return (
    `<retConsStatServCTe xmlns="${NS}" versao="4.00"><tpAmb>2</tpAmb>` +
    `<verAplic>MT-4.00</verAplic><cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo>` +
    '<cUF>51</cUF><dhRecbto>2026-09-26T11:00:00-03:00</dhRecbto><tMed>1</tMed>' +
    '</retConsStatServCTe>'
  );
}

export function retConsSit(
  chave: string,
  cStat = '100',
  xMotivo = 'Autorizado o uso do CT-e'
): string {
  const prot = cStat === '100' || cStat === '101' ? protCTe(chave) : '';
  return (
    `<retConsSitCTe xmlns="${NS}" versao="4.00"><tpAmb>2</tpAmb><verAplic>MT-4.00</verAplic>` +
    `<cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo><cUF>51</cUF>${prot}</retConsSitCTe>`
  );
}

export function retEvento(
  chave: string,
  tpEvento = '110111',
  cStat = '135',
  xMotivo = 'Evento registrado e vinculado a CT-e'
): string {
  return (
    `<retEventoCTe xmlns="${NS}" versao="4.00"><infEvento Id="ID151260000000002">` +
    '<tpAmb>2</tpAmb><verAplic>MT-4.00</verAplic><cOrgao>51</cOrgao>' +
    `<cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo><chCTe>${chave}</chCTe>` +
    `<tpEvento>${tpEvento}</tpEvento><xEvento>Registrado</xEvento><nSeqEvento>1</nSeqEvento>` +
    '<dhRegEvento>2026-09-26T12:00:00-03:00</dhRegEvento><nProt>151260000000002</nProt>' +
    '</infEvento></retEventoCTe>'
  );
}
```

- [ ] **Step 2: Escrever os testes (falham)**

`tests/infra/sefaz/soap.spec.ts`:

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildEnvelope, soapAction } from '@cte/infra/sefaz/soap';

describe('SOAP do CT-e', () => {
  it('SOAPAction = namespace do WSDL + metodo', () => {
    assert.equal(
      soapAction('CTeRecepcaoSincV4'),
      'http://www.portalfiscal.inf.br/cte/wsdl/CTeRecepcaoSincV4/cteRecepcao'
    );
    assert.equal(
      soapAction('CTeConsultaV4'),
      'http://www.portalfiscal.inf.br/cte/wsdl/CTeConsultaV4/cteConsultaCT'
    );
    assert.equal(
      soapAction('CTeStatusServicoV4'),
      'http://www.portalfiscal.inf.br/cte/wsdl/CTeStatusServicoV4/cteStatusServicoCT'
    );
    assert.equal(
      soapAction('CTeRecepcaoEventoV4'),
      'http://www.portalfiscal.inf.br/cte/wsdl/CTeRecepcaoEventoV4/cteRecepcaoEvento'
    );
  });

  it('envelope SOAP 1.2 com cteCabecMsg e cteDadosMsg', () => {
    const ns = 'http://www.portalfiscal.inf.br/cte/wsdl/CTeStatusServicoV4';
    assert.equal(
      buildEnvelope('CTeStatusServicoV4', '51', '<x/>'),
      '<soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope" ' +
        'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" ' +
        'xmlns:xsd="http://www.w3.org/2001/XMLSchema">' +
        `<soap:Header><cteCabecMsg xmlns="${ns}"><cUF>51</cUF><versaoDados>4.00</versaoDados>` +
        '</cteCabecMsg></soap:Header>' +
        `<soap:Body><cteDadosMsg xmlns="${ns}"><x/></cteDadosMsg></soap:Body></soap:Envelope>`
    );
  });
});
```

`tests/infra/sefaz/retornos.spec.ts`:

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseRetCTe,
  parseRetConsSitCTe,
  parseRetConsStatServCTe,
  parseRetEventoCTe
} from '@cte/infra/sefaz/retornos';
import { CTeError } from '@cte/shared/errors';
import {
  respostaSoap,
  retCTeAutorizado,
  retCTeRejeitado,
  retConsStatServ,
  retConsSit,
  retEvento
} from '../../fixtures/retornos';

const chave = '51260911222333000181570010000001231123456780';

describe('parseRetCTe', () => {
  it('autorizado: le o protCTe', () => {
    const r = parseRetCTe(respostaSoap(retCTeAutorizado(chave)));
    assert.equal(r.cStat, '100');
    assert.equal(r.nProt, '151260000000001');
    assert.equal(r.chCTe, chave);
    assert.equal(r.dhRecbto, '2026-09-26T11:00:05-03:00');
    assert.ok(r.protCTe?.startsWith('<protCTe versao="4.00">'));
  });

  it('rejeitado sem protCTe: le o cStat da raiz', () => {
    const r = parseRetCTe(respostaSoap(retCTeRejeitado('539', 'Rejeicao: Duplicidade')));
    assert.equal(r.cStat, '539');
    assert.equal(r.xMotivo, 'Rejeicao: Duplicidade');
    assert.equal(r.protCTe, undefined);
  });

  it('funciona com outros prefixos de envelope e de elemento', () => {
    const corpo =
      '<ns2:retCTe xmlns:ns2="http://www.portalfiscal.inf.br/cte" versao="4.00">' +
      '<ns2:tpAmb>2</ns2:tpAmb><ns2:cStat>539</ns2:cStat>' +
      '<ns2:xMotivo>Rejeicao: Duplicidade</ns2:xMotivo></ns2:retCTe>';
    for (const prefixo of ['env', 'soapenv', 'soap12']) {
      const r = parseRetCTe(respostaSoap(corpo, prefixo));
      assert.equal(r.cStat, '539', prefixo);
      assert.equal(r.xMotivo, 'Rejeicao: Duplicidade', prefixo);
    }
  });

  it('resposta sem retCTe lanca CTeError com o inicio da resposta', () => {
    assert.throws(() => parseRetCTe('<html>Service Unavailable</html>'), CTeError);
  });
});

describe('outros retornos', () => {
  it('status do servico', () => {
    const r = parseRetConsStatServCTe(respostaSoap(retConsStatServ()));
    assert.deepEqual(r, { cStat: '107', xMotivo: 'Servico em Operacao', tMed: '1', xObs: undefined });
  });

  it('consulta de CT-e autorizado', () => {
    const r = parseRetConsSitCTe(respostaSoap(retConsSit(chave)));
    assert.equal(r.cStat, '100');
    assert.equal(r.nProt, '151260000000001');
    assert.ok(r.protCTe);
    assert.deepEqual(r.eventos, []);
  });

  it('consulta de CT-e inexistente', () => {
    const r = parseRetConsSitCTe(respostaSoap(retConsSit(chave, '217', 'Rejeicao: CT-e nao consta')));
    assert.equal(r.cStat, '217');
    assert.equal(r.protCTe, undefined);
  });

  it('retorno de evento', () => {
    const r = parseRetEventoCTe(respostaSoap(retEvento(chave)));
    assert.equal(r.cStat, '135');
    assert.equal(r.nProt, '151260000000002');
    assert.equal(r.dhRegEvento, '2026-09-26T12:00:00-03:00');
    assert.ok(r.retEventoCTe.startsWith('<retEventoCTe'));
  });
});
```

`tests/infra/sefaz/proc.spec.ts`:

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { montarCteProc } from '@cte/infra/sefaz/proc';
import { prepararCTe } from '@cte/application/prepararCTe';
import { XsdSchemaValidator } from '@cte/infra/schema/XsdSchemaValidator';
import { cteValido } from '../../fixtures/cte-props';
import { protCTe } from '../../fixtures/retornos';
import { certificadoDeTeste, depsPreparo } from '../../helpers/assinatura';

describe('montarCteProc', () => {
  it('junta CTe assinado e protCTe num cteProc valido no XSD', async () => {
    const cert = await certificadoDeTeste();
    const { chave, xml } = prepararCTe(cteValido(), cert, depsPreparo());
    const digVal = xml.match(/<DigestValue>([^<]+)<\/DigestValue>/)?.[1];

    const proc = montarCteProc(xml, protCTe(chave, digVal));

    assert.ok(
      proc.startsWith(
        '<?xml version="1.0" encoding="UTF-8"?>' +
          '<cteProc xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00"><CTe'
      )
    );
    assert.deepEqual(new XsdSchemaValidator().validate(proc, 'cteProc'), {
      valid: true,
      errors: []
    });
  });
});
```

- [ ] **Step 3: Ver falhar**

Run: `npx tsx --test 'tests/infra/sefaz/*.spec.ts'`
Expected: FAIL com `Cannot find module '@cte/infra/sefaz/soap'`.

- [ ] **Step 4: Implementar extração de XML**

`src/shared/helpers/xml-extract.ts`:

```typescript
/** Prefixo de namespace opcional antes do nome do elemento (ns2:, env:, soap:...). */
const PREFIXO = '(?:[\\w-]+:)?';

/** Primeiro elemento <nome ...>...</nome>, aceitando qualquer prefixo. */
export function extrairElemento(xml: string, nome: string): string | undefined {
  const re = new RegExp(`<${PREFIXO}${nome}(?:\\s[^>]*)?>[\\s\\S]*?</${PREFIXO}${nome}>`);
  return xml.match(re)?.[0];
}

export function extrairTodos(xml: string, nome: string): string[] {
  const re = new RegExp(`<${PREFIXO}${nome}(?:\\s[^>]*)?>[\\s\\S]*?</${PREFIXO}${nome}>`, 'g');
  return xml.match(re) ?? [];
}

/** Texto do primeiro <nome>texto</nome>. */
export function valorTag(xml: string, nome: string): string | undefined {
  const re = new RegExp(`<${PREFIXO}${nome}(?:\\s[^>]*)?>([^<]*)</${PREFIXO}${nome}>`);
  return xml.match(re)?.[1];
}
```

- [ ] **Step 5: Implementar SOAP, retornos e proc**

`src/infra/sefaz/soap.ts`:

```typescript
import { CTE_NAMESPACE, VERSAO_CTE } from '@cte/shared/namespace';

export type CTeOperacao =
  | 'CTeRecepcaoSincV4'
  | 'CTeConsultaV4'
  | 'CTeStatusServicoV4'
  | 'CTeRecepcaoEventoV4';

const METODO: Record<CTeOperacao, string> = {
  CTeRecepcaoSincV4: 'cteRecepcao',
  CTeConsultaV4: 'cteConsultaCT',
  CTeStatusServicoV4: 'cteStatusServicoCT',
  CTeRecepcaoEventoV4: 'cteRecepcaoEvento'
};

function namespaceWsdl(op: CTeOperacao): string {
  return `${CTE_NAMESPACE}/wsdl/${op}`;
}

export function soapAction(op: CTeOperacao): string {
  return `${namespaceWsdl(op)}/${METODO[op]}`;
}

/**
 * Envelope SOAP 1.2 com o cabecalho cteCabecMsg (cUF + versaoDados), no mesmo
 * formato do sped-cte. `dados` e o XML da mensagem ou, na recepcao, o gzip+base64.
 */
export function buildEnvelope(op: CTeOperacao, cUF: string, dados: string): string {
  const ns = namespaceWsdl(op);
  return (
    '<soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope" ' +
    'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" ' +
    'xmlns:xsd="http://www.w3.org/2001/XMLSchema">' +
    `<soap:Header><cteCabecMsg xmlns="${ns}"><cUF>${cUF}</cUF>` +
    `<versaoDados>${VERSAO_CTE}</versaoDados></cteCabecMsg></soap:Header>` +
    `<soap:Body><cteDadosMsg xmlns="${ns}">${dados}</cteDadosMsg></soap:Body>` +
    '</soap:Envelope>'
  );
}
```

`src/infra/sefaz/retornos.ts`:

```typescript
import { CTeError } from '@cte/shared/errors/CTeError';
import { extrairElemento, extrairTodos, valorTag } from '@cte/shared/helpers/xml-extract';

export type RetornoAutorizacao = {
  readonly cStat: string;
  readonly xMotivo: string;
  readonly nProt?: string;
  readonly chCTe?: string;
  readonly dhRecbto?: string;
  /** <protCTe> bruto, para montar o cteProc. */
  readonly protCTe?: string;
};

export type RetornoConsulta = {
  readonly cStat: string;
  readonly xMotivo: string;
  readonly nProt?: string;
  readonly dhRecbto?: string;
  readonly protCTe?: string;
  /** procEventoCTe vinculados (cancelamento, CC-e...). */
  readonly eventos: string[];
};

export type RetornoStatus = {
  readonly cStat: string;
  readonly xMotivo: string;
  readonly tMed?: string;
  readonly xObs?: string;
};

export type RetornoEvento = {
  readonly cStat: string;
  readonly xMotivo: string;
  readonly nProt?: string;
  readonly dhRegEvento?: string;
  /** <retEventoCTe> bruto, para montar o procEventoCTe. */
  readonly retEventoCTe: string;
};

function exigir(resposta: string, nome: string): string {
  const elemento = extrairElemento(resposta, nome);
  if (!elemento) {
    throw new CTeError(`Resposta da SEFAZ sem <${nome}>: ${resposta.slice(0, 300)}`);
  }
  return elemento;
}

/** Na recepcao sincrona o resultado do CT-e fica no protCTe; sem ele, vale a raiz. */
export function parseRetCTe(resposta: string): RetornoAutorizacao {
  const ret = exigir(resposta, 'retCTe');
  const prot = extrairElemento(ret, 'protCTe');
  const alvo = prot ?? ret;
  return {
    cStat: valorTag(alvo, 'cStat') ?? '',
    xMotivo: valorTag(alvo, 'xMotivo') ?? '',
    nProt: valorTag(alvo, 'nProt'),
    chCTe: valorTag(alvo, 'chCTe'),
    dhRecbto: valorTag(alvo, 'dhRecbto'),
    protCTe: prot
  };
}

export function parseRetConsSitCTe(resposta: string): RetornoConsulta {
  const ret = exigir(resposta, 'retConsSitCTe');
  const prot = extrairElemento(ret, 'protCTe');
  return {
    cStat: valorTag(ret, 'cStat') ?? '',
    xMotivo: valorTag(ret, 'xMotivo') ?? '',
    nProt: prot ? valorTag(prot, 'nProt') : undefined,
    dhRecbto: prot ? valorTag(prot, 'dhRecbto') : undefined,
    protCTe: prot,
    eventos: extrairTodos(ret, 'procEventoCTe')
  };
}

export function parseRetConsStatServCTe(resposta: string): RetornoStatus {
  const ret = exigir(resposta, 'retConsStatServCTe');
  return {
    cStat: valorTag(ret, 'cStat') ?? '',
    xMotivo: valorTag(ret, 'xMotivo') ?? '',
    tMed: valorTag(ret, 'tMed'),
    xObs: valorTag(ret, 'xObs')
  };
}

export function parseRetEventoCTe(resposta: string): RetornoEvento {
  const ret = exigir(resposta, 'retEventoCTe');
  return {
    cStat: valorTag(ret, 'cStat') ?? '',
    xMotivo: valorTag(ret, 'xMotivo') ?? '',
    nProt: valorTag(ret, 'nProt'),
    dhRegEvento: valorTag(ret, 'dhRegEvento'),
    retEventoCTe: ret
  };
}
```

`src/infra/sefaz/proc.ts`:

```typescript
import { CTE_NAMESPACE, VERSAO_CTE } from '@cte/shared/namespace';

const DECLARACAO = '<?xml version="1.0" encoding="UTF-8"?>';

function semDeclaracao(xml: string): string {
  return xml.replace(/<\?xml[^?]*\?>\s*/g, '');
}

/** cteProc = CTe assinado + protCTe da SEFAZ. E o XML que o emitente guarda. */
export function montarCteProc(cteAssinado: string, protCTe: string): string {
  return (
    DECLARACAO +
    `<cteProc xmlns="${CTE_NAMESPACE}" versao="${VERSAO_CTE}">` +
    semDeclaracao(cteAssinado) +
    protCTe +
    '</cteProc>'
  );
}

/** procEventoCTe = eventoCTe assinado + retEventoCTe da SEFAZ. */
export function montarProcEventoCTe(eventoAssinado: string, retEventoCTe: string): string {
  return (
    DECLARACAO +
    `<procEventoCTe xmlns="${CTE_NAMESPACE}" versao="${VERSAO_CTE}">` +
    semDeclaracao(eventoAssinado) +
    retEventoCTe +
    '</procEventoCTe>'
  );
}
```

- [ ] **Step 6: Ver passar**

Run: `npx tsx --test 'tests/infra/sefaz/*.spec.ts'`
Expected: 2 + 8 + 1 PASS.

- [ ] **Step 7: Checkpoint (sem commit)** — suíte inteira verde; `npx tsc --noEmit -p tsconfig.json`; `git status --short` ao usuário.

---

### Task 8: Casos de uso — status do serviço, emissão e consulta

**Files:**
- Create: `src/application/deps.ts`, `src/core/types.ts`
- Create: `src/application/use-cases/StatusServicoUseCase.ts`, `TransmitCTeUseCase.ts`, `ConsultaProtocoloUseCase.ts`
- Create: `tests/helpers/transport-fake.ts`, `tests/helpers/deps.ts`
- Test: `tests/application/use-cases/StatusServicoUseCase.spec.ts`, `TransmitCTeUseCase.spec.ts`, `ConsultaProtocoloUseCase.spec.ts`

**Interfaces:**
- Consumes: Tasks 2, 6 e 7 inteiras; `DFeError`, `SefazRejectError`, `SefazTransport`, `SefazRequest`, `CertificateProvider`, `XmlSigner`, `DefaultXmlSigner` do core.
- Produces:
  - `type CTeDeps = { certificate; transport; xmlSigner; schemaValidator: XsdSchemaValidator; xmlBuilder: CTeXmlBuilder; ambiente: CTeAmbiente; uf: string }`; `tpAmbDe(ambiente: CTeAmbiente): '1' | '2'`
  - `type StatusServicoResult = { online: boolean; codigoStatus: string; motivo: string; tempoMedio?: number; observacao?: string }`
  - `type TransmitResult = { autorizada: boolean; protocolo: string; chaveAcesso: string; codigoStatus: string; motivo: string; xmlProtocolado: string; dataAutorizacao?: Date }`
  - `type ConsultaResult = { codigoStatus: string; motivo: string; autorizado: boolean; cancelado: boolean; protocolo?: string; dataAutorizacao?: Date; protCTe?: string; eventos: string[] }`
  - `type EventoResult = { sucesso: boolean; codigoStatus: string; motivo: string; protocolo?: string; dataRegistro?: Date; xmlProtocolado: string }` (usado na Task 9)
  - `new StatusServicoUseCase(deps).execute(): Promise<StatusServicoResult>`
  - `new TransmitCTeUseCase(deps).execute(cte: CTeProps): Promise<TransmitResult>`
  - `new ConsultaProtocoloUseCase(deps).execute(chaveAcesso: string): Promise<ConsultaResult>`
  - Testes: `transportFake(responder)` com `.enviados: SefazRequest[]`; `depsDeTeste(transport, ambiente?)`; `dadosDoEnvelope(req): string`

- [ ] **Step 1: Escrever helpers de teste**

`tests/helpers/transport-fake.ts`:

```typescript
import type { SefazRequest, SefazResponse, SefazTransport } from '@brasil-fiscal/core';

export type TransportFake = SefazTransport & { readonly enviados: SefazRequest[] };

/** Transporte que nao sai da maquina: registra o pedido e devolve o que o responder mandar. */
export function transportFake(
  responder: string | Error | ((req: SefazRequest) => string)
): TransportFake {
  const enviados: SefazRequest[] = [];
  return {
    enviados,
    async send(req: SefazRequest): Promise<SefazResponse> {
      enviados.push(req);
      if (responder instanceof Error) throw responder;
      const xml = typeof responder === 'function' ? responder(req) : responder;
      return { xml, statusCode: 200 };
    }
  };
}

/** Conteudo do <cteDadosMsg> do envelope enviado. */
export function dadosDoEnvelope(req: SefazRequest): string {
  const m = req.xml.match(/<cteDadosMsg[^>]*>([\s\S]*)<\/cteDadosMsg>/);
  if (!m) throw new Error('envelope sem cteDadosMsg');
  return m[1];
}
```

`tests/helpers/deps.ts`:

```typescript
import { DefaultXmlSigner } from '@brasil-fiscal/core';
import type { SefazTransport } from '@brasil-fiscal/core';
import type { CTeDeps } from '@cte/application/deps';
import type { CTeAmbiente } from '@cte/shared/constants/cte-autorizadores';
import { CTE_SIGNABLE_ELEMENTS } from '@cte/infra/xml/assinatura';
import { CTeXmlBuilder } from '@cte/infra/xml/CTeXmlBuilder';
import { XsdSchemaValidator } from '@cte/infra/schema/XsdSchemaValidator';
import { certificadoDeTeste } from './assinatura';

export function depsDeTeste(
  transport: SefazTransport,
  ambiente: CTeAmbiente = 'homologacao'
): CTeDeps {
  return {
    certificate: { load: certificadoDeTeste },
    transport,
    xmlSigner: new DefaultXmlSigner(CTE_SIGNABLE_ELEMENTS),
    schemaValidator: new XsdSchemaValidator(),
    xmlBuilder: new CTeXmlBuilder(),
    ambiente,
    uf: 'MT'
  };
}
```

- [ ] **Step 2: Escrever os testes (falham)**

`tests/application/use-cases/StatusServicoUseCase.spec.ts`:

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { StatusServicoUseCase } from '@cte/application/use-cases/StatusServicoUseCase';
import { transportFake, dadosDoEnvelope } from '../../helpers/transport-fake';
import { depsDeTeste } from '../../helpers/deps';
import { respostaSoap, retConsStatServ } from '../../fixtures/retornos';

describe('StatusServicoUseCase', () => {
  it('servico em operacao (107)', async () => {
    const transport = transportFake(respostaSoap(retConsStatServ()));
    const r = await new StatusServicoUseCase(depsDeTeste(transport)).execute();

    assert.deepEqual(r, {
      online: true,
      codigoStatus: '107',
      motivo: 'Servico em Operacao',
      tempoMedio: 1,
      observacao: undefined
    });

    const req = transport.enviados[0];
    assert.equal(req.url, 'https://homologacao.sefaz.mt.gov.br/ctews2/services/CTeStatusServicoV4');
    assert.equal(
      req.soapAction,
      'http://www.portalfiscal.inf.br/cte/wsdl/CTeStatusServicoV4/cteStatusServicoCT'
    );
    assert.equal(
      dadosDoEnvelope(req),
      '<consStatServCTe xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00">' +
        '<tpAmb>2</tpAmb><cUF>51</cUF><xServ>STATUS</xServ></consStatServCTe>'
    );
  });

  it('servico paralisado', async () => {
    const transport = transportFake(respostaSoap(retConsStatServ('108', 'Servico Paralisado')));
    const r = await new StatusServicoUseCase(depsDeTeste(transport)).execute();
    assert.equal(r.online, false);
    assert.equal(r.codigoStatus, '108');
  });
});
```

`tests/application/use-cases/TransmitCTeUseCase.spec.ts`:

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { DFeError, SefazRejectError } from '@brasil-fiscal/core';
import type { SefazRequest } from '@brasil-fiscal/core';
import { TransmitCTeUseCase } from '@cte/application/use-cases/TransmitCTeUseCase';
import { XsdSchemaValidator } from '@cte/infra/schema/XsdSchemaValidator';
import { CTeTimeoutError, CTeValidationError } from '@cte/shared/errors';
import { cteValido } from '../../fixtures/cte-props';
import { respostaSoap, retCTeAutorizado, retCTeRejeitado } from '../../fixtures/retornos';
import { transportFake, dadosDoEnvelope } from '../../helpers/transport-fake';
import { depsDeTeste } from '../../helpers/deps';

function cteEnviado(req: SefazRequest): string {
  return gunzipSync(Buffer.from(dadosDoEnvelope(req), 'base64')).toString('utf-8');
}

/** Responde "autorizado" com a chave e o digest do CT-e que chegou. */
function autorizaOQueChegar(req: SefazRequest): string {
  const cte = cteEnviado(req);
  const chave = cte.match(/Id="CTe(\d{44})"/)?.[1] ?? '';
  const digVal = cte.match(/<DigestValue>([^<]+)<\/DigestValue>/)?.[1];
  return respostaSoap(retCTeAutorizado(chave, digVal));
}

describe('TransmitCTeUseCase', () => {
  it('envia o CT-e compactado e devolve o cteProc', async () => {
    const transport = transportFake(autorizaOQueChegar);
    const r = await new TransmitCTeUseCase(depsDeTeste(transport)).execute(cteValido());

    assert.equal(r.autorizada, true);
    assert.equal(r.codigoStatus, '100');
    assert.equal(r.protocolo, '151260000000001');
    assert.match(r.chaveAcesso, /^51\d{42}$/);
    assert.deepEqual(r.dataAutorizacao, new Date('2026-09-26T11:00:05-03:00'));
    assert.deepEqual(new XsdSchemaValidator().validate(r.xmlProtocolado, 'cteProc'), {
      valid: true,
      errors: []
    });

    const req = transport.enviados[0];
    assert.equal(
      req.url,
      'https://homologacao.sefaz.mt.gov.br/ctews2/services/CTeRecepcaoSincV4'
    );
    assert.equal(
      req.soapAction,
      'http://www.portalfiscal.inf.br/cte/wsdl/CTeRecepcaoSincV4/cteRecepcao'
    );
    assert.ok(req.xml.includes('<cUF>51</cUF><versaoDados>4.00</versaoDados>'));
    assert.ok(cteEnviado(req).startsWith('<CTe xmlns="http://www.portalfiscal.inf.br/cte">'));
  });

  it('rejeicao lanca SefazRejectError com cStat e motivo', async () => {
    const transport = transportFake(respostaSoap(retCTeRejeitado('539', 'Rejeicao: Duplicidade')));
    await assert.rejects(
      new TransmitCTeUseCase(depsDeTeste(transport)).execute(cteValido()),
      (err: unknown) =>
        err instanceof SefazRejectError && err.cStat === '539' && err.uf === 'MT'
    );
  });

  it('timeout vira CTeTimeoutError com a chave, para consultar antes de reenviar', async () => {
    const transport = transportFake(new DFeError('Timeout ao comunicar com SEFAZ'));
    await assert.rejects(
      new TransmitCTeUseCase(depsDeTeste(transport)).execute(cteValido()),
      (err: unknown) => err instanceof CTeTimeoutError && /^51\d{42}$/.test(err.chaveAcesso)
    );
  });

  it('outros erros de rede passam como estao', async () => {
    const transport = transportFake(new DFeError('Erro de conexao com SEFAZ: ECONNREFUSED'));
    await assert.rejects(
      new TransmitCTeUseCase(depsDeTeste(transport)).execute(cteValido()),
      (err: unknown) => err instanceof DFeError && !(err instanceof CTeTimeoutError)
    );
  });

  it('entrada invalida nao chega a SEFAZ', async () => {
    const transport = transportFake(autorizaOQueChegar);
    await assert.rejects(
      new TransmitCTeUseCase(depsDeTeste(transport)).execute(
        cteValido({ rodoviario: { rntrc: 'ABC' } })
      ),
      CTeValidationError
    );
    assert.equal(transport.enviados.length, 0);
  });
});
```

`tests/application/use-cases/ConsultaProtocoloUseCase.spec.ts`:

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ConsultaProtocoloUseCase } from '@cte/application/use-cases/ConsultaProtocoloUseCase';
import { CTeValidationError } from '@cte/shared/errors';
import { respostaSoap, retConsSit } from '../../fixtures/retornos';
import { transportFake, dadosDoEnvelope } from '../../helpers/transport-fake';
import { depsDeTeste } from '../../helpers/deps';

const chaveMT = '51260911222333000181570010000001231123456780';
const chaveSP = '35260911222333000181570010000001231123456780';

describe('ConsultaProtocoloUseCase', () => {
  it('CT-e autorizado', async () => {
    const transport = transportFake(respostaSoap(retConsSit(chaveMT)));
    const r = await new ConsultaProtocoloUseCase(depsDeTeste(transport)).execute(chaveMT);

    assert.equal(r.autorizado, true);
    assert.equal(r.cancelado, false);
    assert.equal(r.protocolo, '151260000000001');
    assert.deepEqual(r.dataAutorizacao, new Date('2026-09-26T11:00:05-03:00'));
    assert.equal(
      dadosDoEnvelope(transport.enviados[0]),
      '<consSitCTe xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00">' +
        `<tpAmb>2</tpAmb><xServ>CONSULTAR</xServ><chCTe>${chaveMT}</chCTe></consSitCTe>`
    );
  });

  it('CT-e cancelado (101)', async () => {
    const transport = transportFake(
      respostaSoap(retConsSit(chaveMT, '101', 'Cancelamento de CT-e homologado'))
    );
    const r = await new ConsultaProtocoloUseCase(depsDeTeste(transport)).execute(chaveMT);
    assert.equal(r.cancelado, true);
    assert.equal(r.autorizado, false);
  });

  it('consulta vai para o autorizador da UF da chave, nao da configuracao', async () => {
    const transport = transportFake(respostaSoap(retConsSit(chaveSP)));
    await new ConsultaProtocoloUseCase(depsDeTeste(transport)).execute(chaveSP);
    assert.equal(
      transport.enviados[0].url,
      'https://homologacao.nfe.fazenda.sp.gov.br/CTeWS/WS/CTeConsultaV4.asmx'
    );
  });

  it('chave invalida nao chega a SEFAZ', async () => {
    const transport = transportFake(respostaSoap(retConsSit(chaveMT)));
    await assert.rejects(
      new ConsultaProtocoloUseCase(depsDeTeste(transport)).execute('123'),
      CTeValidationError
    );
    assert.equal(transport.enviados.length, 0);
  });
});
```

- [ ] **Step 3: Ver falhar**

Run: `npx tsx --test 'tests/application/use-cases/*.spec.ts'`
Expected: FAIL com `Cannot find module '@cte/application/use-cases/StatusServicoUseCase'`.

- [ ] **Step 4: Implementar dependências e tipos de resultado**

`src/application/deps.ts`:

```typescript
import type { CertificateProvider, SefazTransport, XmlSigner } from '@brasil-fiscal/core';
import type { CTeXmlBuilder } from '@cte/infra/xml/CTeXmlBuilder';
import type { XsdSchemaValidator } from '@cte/infra/schema/XsdSchemaValidator';
import type { CTeAmbiente } from '@cte/shared/constants/cte-autorizadores';

export type CTeDeps = {
  readonly certificate: CertificateProvider;
  readonly transport: SefazTransport;
  readonly xmlSigner: XmlSigner;
  readonly schemaValidator: XsdSchemaValidator;
  readonly xmlBuilder: CTeXmlBuilder;
  readonly ambiente: CTeAmbiente;
  /** UF do emitente configurada no CTeCore (usada no status do servico). */
  readonly uf: string;
};

export function tpAmbDe(ambiente: CTeAmbiente): '1' | '2' {
  return ambiente === 'producao' ? '1' : '2';
}
```

`src/core/types.ts`:

```typescript
export type StatusServicoResult = {
  /** cStat 107 = servico em operacao. */
  readonly online: boolean;
  readonly codigoStatus: string;
  readonly motivo: string;
  /** tMed: tempo medio de resposta em segundos. */
  readonly tempoMedio?: number;
  readonly observacao?: string;
};

/** Rejeicao nao chega aqui: lanca SefazRejectError, como no nfe. */
export type TransmitResult = {
  readonly autorizada: boolean;
  readonly protocolo: string;
  readonly chaveAcesso: string;
  readonly codigoStatus: string;
  readonly motivo: string;
  /** cteProc (CTe assinado + protCTe): o XML que o emitente guarda. */
  readonly xmlProtocolado: string;
  readonly dataAutorizacao?: Date;
};

export type ConsultaResult = {
  readonly codigoStatus: string;
  readonly motivo: string;
  /** cStat 100 ou 150. */
  readonly autorizado: boolean;
  /** cStat 101. */
  readonly cancelado: boolean;
  readonly protocolo?: string;
  readonly dataAutorizacao?: Date;
  readonly protCTe?: string;
  /** procEventoCTe vinculados ao CT-e. */
  readonly eventos: string[];
};

export type EventoResult = {
  readonly sucesso: boolean;
  readonly codigoStatus: string;
  readonly motivo: string;
  readonly protocolo?: string;
  readonly dataRegistro?: Date;
  /** procEventoCTe (eventoCTe assinado + retEventoCTe). */
  readonly xmlProtocolado: string;
};
```

- [ ] **Step 5: Implementar os três casos de uso**

`src/application/use-cases/StatusServicoUseCase.ts`:

```typescript
import type { CTeDeps } from '@cte/application/deps';
import { tpAmbDe } from '@cte/application/deps';
import type { StatusServicoResult } from '@cte/core/types';
import { assertValido } from '@cte/infra/schema/assertValido';
import { buildEnvelope, soapAction } from '@cte/infra/sefaz/soap';
import { parseRetConsStatServCTe } from '@cte/infra/sefaz/retornos';
import { getCTeUrl } from '@cte/shared/constants/cte-autorizadores';
import { codigoUF } from '@cte/shared/helpers/chave-acesso';
import { CTE_NAMESPACE, VERSAO_CTE } from '@cte/shared/namespace';

export class StatusServicoUseCase {
  constructor(private readonly deps: CTeDeps) {}

  async execute(): Promise<StatusServicoResult> {
    const { certificate, transport, schemaValidator, ambiente, uf } = this.deps;
    const cUF = codigoUF(uf);
    const dados =
      `<consStatServCTe xmlns="${CTE_NAMESPACE}" versao="${VERSAO_CTE}">` +
      `<tpAmb>${tpAmbDe(ambiente)}</tpAmb><cUF>${cUF}</cUF><xServ>STATUS</xServ>` +
      '</consStatServCTe>';
    assertValido(schemaValidator, dados, 'consStatServCTe');

    const cert = await certificate.load();
    const resposta = await transport.send({
      url: getCTeUrl(uf, ambiente, 'status'),
      soapAction: soapAction('CTeStatusServicoV4'),
      xml: buildEnvelope('CTeStatusServicoV4', cUF, dados),
      pfx: cert.pfx,
      password: cert.password
    });

    const r = parseRetConsStatServCTe(resposta.xml);
    return {
      online: r.cStat === '107',
      codigoStatus: r.cStat,
      motivo: r.xMotivo,
      tempoMedio: r.tMed !== undefined ? Number(r.tMed) : undefined,
      observacao: r.xObs
    };
  }
}
```

`src/application/use-cases/TransmitCTeUseCase.ts`:

```typescript
import { DFeError, SefazRejectError } from '@brasil-fiscal/core';
import type { SefazResponse } from '@brasil-fiscal/core';
import type { CTeDeps } from '@cte/application/deps';
import { prepararCTe } from '@cte/application/prepararCTe';
import type { TransmitResult } from '@cte/core/types';
import type { CTeProps } from '@cte/domain/entities';
import { buildEnvelope, soapAction } from '@cte/infra/sefaz/soap';
import { parseRetCTe } from '@cte/infra/sefaz/retornos';
import { montarCteProc } from '@cte/infra/sefaz/proc';
import { getCTeUrl } from '@cte/shared/constants/cte-autorizadores';
import { codigoUF } from '@cte/shared/helpers/chave-acesso';
import { gzipBase64 } from '@cte/shared/helpers/compressao';
import { CTeTimeoutError } from '@cte/shared/errors/CTeTimeoutError';

/** 100 = autorizado; 150 = autorizado fora de prazo. */
const AUTORIZADO = new Set(['100', '150']);

export class TransmitCTeUseCase {
  constructor(private readonly deps: CTeDeps) {}

  async execute(cte: CTeProps): Promise<TransmitResult> {
    const { certificate, transport, ambiente } = this.deps;
    const cert = await certificate.load();
    const { chave, uf, xml } = prepararCTe(cte, cert, this.deps);

    let resposta: SefazResponse;
    try {
      resposta = await transport.send({
        url: getCTeUrl(uf, ambiente, 'recepcao'),
        soapAction: soapAction('CTeRecepcaoSincV4'),
        xml: buildEnvelope('CTeRecepcaoSincV4', codigoUF(uf), gzipBase64(xml)),
        pfx: cert.pfx,
        password: cert.password
      });
    } catch (err) {
      // Timeout nao diz se a SEFAZ autorizou: quem chama consulta pela chave antes de reenviar.
      if (err instanceof DFeError && /timeout/i.test(err.message)) {
        throw new CTeTimeoutError(chave, err);
      }
      throw err;
    }

    const r = parseRetCTe(resposta.xml);
    if (AUTORIZADO.has(r.cStat) && r.protCTe) {
      return {
        autorizada: true,
        protocolo: r.nProt ?? '',
        chaveAcesso: chave,
        codigoStatus: r.cStat,
        motivo: r.xMotivo,
        xmlProtocolado: montarCteProc(xml, r.protCTe),
        dataAutorizacao: r.dhRecbto ? new Date(r.dhRecbto) : undefined
      };
    }

    throw new SefazRejectError(r.cStat, r.xMotivo, uf);
  }
}
```

`src/application/use-cases/ConsultaProtocoloUseCase.ts`:

```typescript
import type { CTeDeps } from '@cte/application/deps';
import { tpAmbDe } from '@cte/application/deps';
import type { ConsultaResult } from '@cte/core/types';
import { assertValido } from '@cte/infra/schema/assertValido';
import { buildEnvelope, soapAction } from '@cte/infra/sefaz/soap';
import { parseRetConsSitCTe } from '@cte/infra/sefaz/retornos';
import { getCTeUrl } from '@cte/shared/constants/cte-autorizadores';
import { ufDoCodigo } from '@cte/shared/helpers/chave-acesso';
import { CTeValidationError } from '@cte/shared/errors/CTeValidationError';
import { CTE_NAMESPACE, VERSAO_CTE } from '@cte/shared/namespace';

export class ConsultaProtocoloUseCase {
  constructor(private readonly deps: CTeDeps) {}

  async execute(chaveAcesso: string): Promise<ConsultaResult> {
    if (!/^\d{44}$/.test(chaveAcesso)) {
      throw new CTeValidationError([
        { campo: 'chaveAcesso', mensagem: 'chave de acesso tem 44 digitos' }
      ]);
    }

    const { certificate, transport, schemaValidator, ambiente } = this.deps;
    const cUF = chaveAcesso.slice(0, 2);
    const uf = ufDoCodigo(cUF);
    const dados =
      `<consSitCTe xmlns="${CTE_NAMESPACE}" versao="${VERSAO_CTE}">` +
      `<tpAmb>${tpAmbDe(ambiente)}</tpAmb><xServ>CONSULTAR</xServ>` +
      `<chCTe>${chaveAcesso}</chCTe></consSitCTe>`;
    assertValido(schemaValidator, dados, 'consSitCTe');

    const cert = await certificate.load();
    const resposta = await transport.send({
      url: getCTeUrl(uf, ambiente, 'consulta'),
      soapAction: soapAction('CTeConsultaV4'),
      xml: buildEnvelope('CTeConsultaV4', cUF, dados),
      pfx: cert.pfx,
      password: cert.password
    });

    const r = parseRetConsSitCTe(resposta.xml);
    return {
      codigoStatus: r.cStat,
      motivo: r.xMotivo,
      autorizado: r.cStat === '100' || r.cStat === '150',
      cancelado: r.cStat === '101',
      protocolo: r.nProt,
      dataAutorizacao: r.dhRecbto ? new Date(r.dhRecbto) : undefined,
      protCTe: r.protCTe,
      eventos: r.eventos
    };
  }
}
```

- [ ] **Step 6: Ver passar**

Run: `npx tsx --test 'tests/application/use-cases/*.spec.ts'`
Expected: 2 + 5 + 4 PASS.

- [ ] **Step 7: Checkpoint (sem commit)** — suíte inteira verde; `npx tsc --noEmit -p tsconfig.json`; `git status --short` ao usuário.

---

### Task 9: Eventos — cancelamento e carta de correção

**Files:**
- Create: `src/infra/xml/evento.ts`
- Create: `src/application/use-cases/enviarEvento.ts`, `CancelaCTeUseCase.ts`, `CartaCorrecaoUseCase.ts`
- Test: `tests/infra/xml/evento.spec.ts`, `tests/application/use-cases/CancelaCTeUseCase.spec.ts`, `tests/application/use-cases/CartaCorrecaoUseCase.spec.ts`

**Interfaces:**
- Consumes: `CTeDeps`, `tpAmbDe`, `EventoResult` (Task 8); `assertValido`, `comNamespace` (Task 6); `buildEnvelope`, `soapAction`, `parseRetEventoCTe`, `montarProcEventoCTe` (Task 7); `documento`, `tag`, `formatDate` (Task 4 / core).
- Produces:
  - `type EventoParams = { chave: string; tpAmb: '1' | '2'; autor: DocumentoProps; tpEvento: '110111' | '110110'; nSeqEvento: number; dhEvento: string; detalhe: string }`
  - `buildEventoCTe(p: EventoParams): string`; `buildEvCancCTe(nProt: string, xJust: string): string`; `type CorrecaoProps = { grupo: string; campo: string; valor: string; numeroItem?: number }`; `buildEvCCeCTe(correcoes: CorrecaoProps[]): string`; `X_COND_USO_CCE: string`
  - `enviarEvento(deps: CTeDeps, e: { chave; tpEvento; nSeqEvento; detalhe; schemaDetalhe: 'evCancCTe' | 'evCCeCTe'; autor?: DocumentoProps }): Promise<EventoResult>`
  - `type CancelaInput = { chaveAcesso: string; protocolo: string; justificativa: string; autor?: DocumentoProps }`; `new CancelaCTeUseCase(deps).execute(input): Promise<EventoResult>`
  - `type CartaCorrecaoInput = { chaveAcesso: string; sequencia: number; correcoes: CorrecaoProps[]; autor?: DocumentoProps }`; `new CartaCorrecaoUseCase(deps).execute(input): Promise<EventoResult>`

- [ ] **Step 1: Escrever os testes (falham)**

`tests/infra/xml/evento.spec.ts`:

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { DefaultXmlSigner } from '@brasil-fiscal/core';
import {
  buildEventoCTe,
  buildEvCancCTe,
  buildEvCCeCTe,
  X_COND_USO_CCE
} from '@cte/infra/xml/evento';
import { CTE_SIGNABLE_ELEMENTS } from '@cte/infra/xml/assinatura';
import { XsdSchemaValidator } from '@cte/infra/schema/XsdSchemaValidator';
import { comNamespace } from '@cte/infra/schema/assertValido';
import { certificadoDeTeste } from '../../helpers/assinatura';

const chave = '51260911222333000181570010000001231123456780';
const validador = new XsdSchemaValidator();

describe('eventoCTe', () => {
  it('Id = ID + tpEvento + chave + sequencia com 3 digitos', () => {
    const xml = buildEventoCTe({
      chave,
      tpAmb: '2',
      autor: { cnpj: '11222333000181' },
      tpEvento: '110111',
      nSeqEvento: 1,
      dhEvento: '2026-09-26T12:00:00-03:00',
      detalhe: buildEvCancCTe('151260000000001', 'ERRO NO VALOR DO FRETE')
    });
    assert.equal(
      xml,
      '<eventoCTe xmlns="http://www.portalfiscal.inf.br/cte" versao="4.00">' +
        `<infEvento Id="ID110111${chave}001"><cOrgao>51</cOrgao><tpAmb>2</tpAmb>` +
        `<CNPJ>11222333000181</CNPJ><chCTe>${chave}</chCTe>` +
        '<dhEvento>2026-09-26T12:00:00-03:00</dhEvento><tpEvento>110111</tpEvento>' +
        '<nSeqEvento>001</nSeqEvento><detEvento versaoEvento="4.00"><evCancCTe>' +
        '<descEvento>Cancelamento</descEvento><nProt>151260000000001</nProt>' +
        '<xJust>ERRO NO VALOR DO FRETE</xJust></evCancCTe></detEvento></infEvento></eventoCTe>'
    );
  });

  it('evento assinado passa no XSD, e os detalhes nos XSDs proprios', async () => {
    const cert = await certificadoDeTeste();
    const detalhe = buildEvCCeCTe([
      { grupo: 'ide', campo: 'natOp', valor: 'TRANSPORTE DE CARGA' },
      { grupo: 'infQ', campo: 'qCarga', valor: '1300.0000', numeroItem: 1 }
    ]);
    const assinado = new DefaultXmlSigner(CTE_SIGNABLE_ELEMENTS).sign(
      buildEventoCTe({
        chave,
        tpAmb: '2',
        autor: { cnpj: '11222333000181' },
        tpEvento: '110110',
        nSeqEvento: 2,
        dhEvento: '2026-09-26T12:00:00-03:00',
        detalhe
      }),
      cert
    );

    assert.deepEqual(validador.validate(assinado, 'eventoCTe'), { valid: true, errors: [] });
    assert.deepEqual(validador.validate(comNamespace(detalhe), 'evCCeCTe'), {
      valid: true,
      errors: []
    });
    assert.deepEqual(
      validador.validate(
        comNamespace(buildEvCancCTe('151260000000001', 'ERRO NO VALOR DO FRETE')),
        'evCancCTe'
      ),
      { valid: true, errors: [] }
    );
  });

  it('CC-e leva cada correcao e o texto legal das condicoes de uso', () => {
    const xml = buildEvCCeCTe([{ grupo: 'compl', campo: 'xObs', valor: 'A & B' }]);
    assert.ok(
      xml.startsWith(
        '<evCCeCTe><descEvento>Carta de Correcao</descEvento><infCorrecao>' +
          '<grupoAlterado>compl</grupoAlterado><campoAlterado>xObs</campoAlterado>' +
          '<valorAlterado>A &amp; B</valorAlterado></infCorrecao>'
      ),
      xml
    );
    assert.ok(xml.endsWith(`<xCondUso>${X_COND_USO_CCE}</xCondUso></evCCeCTe>`));
  });
});
```

`tests/application/use-cases/CancelaCTeUseCase.spec.ts`:

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SefazRejectError } from '@brasil-fiscal/core';
import { CancelaCTeUseCase } from '@cte/application/use-cases/CancelaCTeUseCase';
import { XsdSchemaValidator } from '@cte/infra/schema/XsdSchemaValidator';
import { CTeValidationError } from '@cte/shared/errors';
import { respostaSoap, retEvento } from '../../fixtures/retornos';
import { transportFake, dadosDoEnvelope } from '../../helpers/transport-fake';
import { depsDeTeste } from '../../helpers/deps';

const chave = '51260911222333000181570010000001231123456780';
const entrada = {
  chaveAcesso: chave,
  protocolo: '151260000000001',
  justificativa: '  ERRO NO VALOR DO FRETE  '
};

describe('CancelaCTeUseCase', () => {
  it('registra o cancelamento e devolve o procEventoCTe', async () => {
    const transport = transportFake(respostaSoap(retEvento(chave)));
    const r = await new CancelaCTeUseCase(depsDeTeste(transport)).execute(entrada);

    assert.equal(r.sucesso, true);
    assert.equal(r.codigoStatus, '135');
    assert.equal(r.protocolo, '151260000000002');
    assert.deepEqual(new XsdSchemaValidator().validate(r.xmlProtocolado, 'procEventoCTe'), {
      valid: true,
      errors: []
    });

    const req = transport.enviados[0];
    assert.equal(
      req.url,
      'https://homologacao.sefaz.mt.gov.br/ctews2/services/CTeRecepcaoEventoV4'
    );
    const evento = dadosDoEnvelope(req);
    assert.ok(evento.includes('<CNPJ>11222333000181</CNPJ>'), 'autor = CNPJ da chave');
    assert.ok(evento.includes('<xJust>ERRO NO VALOR DO FRETE</xJust>'), 'justificativa aparada');
    assert.ok(evento.includes('<Signature'), 'evento assinado');
  });

  it('justificativa curta nao chega a SEFAZ', async () => {
    const transport = transportFake(respostaSoap(retEvento(chave)));
    await assert.rejects(
      new CancelaCTeUseCase(depsDeTeste(transport)).execute({ ...entrada, justificativa: 'ERRO' }),
      (err: unknown) =>
        err instanceof CTeValidationError && err.campos[0].campo === 'justificativa'
    );
    assert.equal(transport.enviados.length, 0);
  });

  it('protocolo com tamanho errado nao chega a SEFAZ', async () => {
    const transport = transportFake(respostaSoap(retEvento(chave)));
    await assert.rejects(
      new CancelaCTeUseCase(depsDeTeste(transport)).execute({ ...entrada, protocolo: '123' }),
      CTeValidationError
    );
    assert.equal(transport.enviados.length, 0);
  });

  it('rejeicao do evento lanca SefazRejectError', async () => {
    const transport = transportFake(
      respostaSoap(retEvento(chave, '110111', '220', 'Rejeicao: CT-e autorizado ha mais de 7 dias'))
    );
    await assert.rejects(
      new CancelaCTeUseCase(depsDeTeste(transport)).execute(entrada),
      (err: unknown) => err instanceof SefazRejectError && err.cStat === '220'
    );
  });
});
```

`tests/application/use-cases/CartaCorrecaoUseCase.spec.ts`:

```typescript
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
```

- [ ] **Step 2: Ver falhar**

Run: `npx tsx --test tests/infra/xml/evento.spec.ts tests/application/use-cases/CancelaCTeUseCase.spec.ts tests/application/use-cases/CartaCorrecaoUseCase.spec.ts`
Expected: FAIL com `Cannot find module '@cte/infra/xml/evento'`.

- [ ] **Step 3: Implementar o XML dos eventos**

`src/infra/xml/evento.ts`:

```typescript
import type { DocumentoProps } from '@cte/domain/entities';
import { documento, tag } from '@cte/infra/xml/xml';
import { CTE_NAMESPACE, VERSAO_CTE } from '@cte/shared/namespace';

export type EventoParams = {
  readonly chave: string;
  readonly tpAmb: '1' | '2';
  readonly autor: DocumentoProps;
  readonly tpEvento: '110111' | '110110';
  readonly nSeqEvento: number;
  readonly dhEvento: string;
  /** XML do detalhe (evCancCTe ou evCCeCTe), sem namespace. */
  readonly detalhe: string;
};

export type CorrecaoProps = {
  /** grupoAlterado, ex.: 'ide', 'compl', 'infQ'. */
  readonly grupo: string;
  /** campoAlterado, ex.: 'natOp', 'xObs'. */
  readonly campo: string;
  /** valorAlterado */
  readonly valor: string;
  /** nroItemAlterado: ocorrencia do grupo, quando ele se repete. */
  readonly numeroItem?: number;
};

/** Texto literal exigido pelo XSD do evCCeCTe (versao sem acentos). */
export const X_COND_USO_CCE =
  'A Carta de Correcao e disciplinada pelo Art. 58-B do CONVENIO/SINIEF 06/89: ' +
  'Fica permitida a utilizacao de carta de correcao, para regularizacao de erro ' +
  'ocorrido na emissao de documentos fiscais relativos a prestacao de servico de ' +
  'transporte, desde que o erro nao esteja relacionado com: I - as variaveis que ' +
  'determinam o valor do imposto tais como: base de calculo, aliquota, diferenca de ' +
  'preco, quantidade, valor da prestacao;II - a correcao de dados cadastrais que ' +
  'implique mudanca do emitente, tomador, remetente ou do destinatario;III - a data ' +
  'de emissao ou de saida.';

/** Id = "ID" + tpEvento + chave + nSeqEvento (3 digitos). cOrgao = UF da chave. */
export function buildEventoCTe(p: EventoParams): string {
  const seq = String(p.nSeqEvento).padStart(3, '0');
  return (
    `<eventoCTe xmlns="${CTE_NAMESPACE}" versao="${VERSAO_CTE}">` +
    `<infEvento Id="ID${p.tpEvento}${p.chave}${seq}">` +
    tag('cOrgao', p.chave.slice(0, 2)) +
    tag('tpAmb', p.tpAmb) +
    documento(p.autor) +
    tag('chCTe', p.chave) +
    tag('dhEvento', p.dhEvento) +
    tag('tpEvento', p.tpEvento) +
    tag('nSeqEvento', seq) +
    `<detEvento versaoEvento="${VERSAO_CTE}">${p.detalhe}</detEvento>` +
    '</infEvento></eventoCTe>'
  );
}

export function buildEvCancCTe(nProt: string, xJust: string): string {
  return (
    '<evCancCTe>' +
    tag('descEvento', 'Cancelamento') +
    tag('nProt', nProt) +
    tag('xJust', xJust) +
    '</evCancCTe>'
  );
}

export function buildEvCCeCTe(correcoes: CorrecaoProps[]): string {
  const infCorrecao = correcoes
    .map(
      (c) =>
        '<infCorrecao>' +
        tag('grupoAlterado', c.grupo) +
        tag('campoAlterado', c.campo) +
        tag('valorAlterado', c.valor) +
        tag('nroItemAlterado', c.numeroItem === undefined ? undefined : String(c.numeroItem)) +
        '</infCorrecao>'
    )
    .join('');
  return (
    '<evCCeCTe>' +
    tag('descEvento', 'Carta de Correcao') +
    infCorrecao +
    tag('xCondUso', X_COND_USO_CCE) +
    '</evCCeCTe>'
  );
}
```

- [ ] **Step 4: Implementar o envio de evento e os dois casos de uso**

`src/application/use-cases/enviarEvento.ts`:

```typescript
import { formatDate, SefazRejectError } from '@brasil-fiscal/core';
import type { CTeDeps } from '@cte/application/deps';
import { tpAmbDe } from '@cte/application/deps';
import type { EventoResult } from '@cte/core/types';
import type { DocumentoProps } from '@cte/domain/entities';
import { assertValido, comNamespace } from '@cte/infra/schema/assertValido';
import { buildEventoCTe } from '@cte/infra/xml/evento';
import { buildEnvelope, soapAction } from '@cte/infra/sefaz/soap';
import { parseRetEventoCTe } from '@cte/infra/sefaz/retornos';
import { montarProcEventoCTe } from '@cte/infra/sefaz/proc';
import { getCTeUrl } from '@cte/shared/constants/cte-autorizadores';
import { ufDoCodigo } from '@cte/shared/helpers/chave-acesso';

/** 135 registrado e vinculado; 134 e 136 registrado com ressalva/sem vinculo. */
const REGISTRADO = new Set(['134', '135', '136']);

export type EventoEnvio = {
  readonly chave: string;
  readonly tpEvento: '110111' | '110110';
  readonly nSeqEvento: number;
  readonly detalhe: string;
  readonly schemaDetalhe: 'evCancCTe' | 'evCCeCTe';
  /** Padrao: CNPJ do emitente, tirado da chave. */
  readonly autor?: DocumentoProps;
};

export async function enviarEvento(deps: CTeDeps, e: EventoEnvio): Promise<EventoResult> {
  const { certificate, transport, xmlSigner, schemaValidator, ambiente } = deps;
  const cUF = e.chave.slice(0, 2);
  const uf = ufDoCodigo(cUF);

  assertValido(schemaValidator, comNamespace(e.detalhe), e.schemaDetalhe);

  const evento = buildEventoCTe({
    chave: e.chave,
    tpAmb: tpAmbDe(ambiente),
    autor: e.autor ?? { cnpj: e.chave.slice(6, 20) },
    tpEvento: e.tpEvento,
    nSeqEvento: e.nSeqEvento,
    dhEvento: formatDate(new Date()),
    detalhe: e.detalhe
  });

  const cert = await certificate.load();
  const assinado = xmlSigner.sign(evento, cert);
  assertValido(schemaValidator, assinado, 'eventoCTe');

  const resposta = await transport.send({
    url: getCTeUrl(uf, ambiente, 'evento'),
    soapAction: soapAction('CTeRecepcaoEventoV4'),
    xml: buildEnvelope('CTeRecepcaoEventoV4', cUF, assinado),
    pfx: cert.pfx,
    password: cert.password
  });

  const r = parseRetEventoCTe(resposta.xml);
  if (!REGISTRADO.has(r.cStat)) {
    throw new SefazRejectError(r.cStat, r.xMotivo, uf);
  }

  return {
    sucesso: true,
    codigoStatus: r.cStat,
    motivo: r.xMotivo,
    protocolo: r.nProt,
    dataRegistro: r.dhRegEvento ? new Date(r.dhRegEvento) : undefined,
    xmlProtocolado: montarProcEventoCTe(assinado, r.retEventoCTe)
  };
}
```

`src/application/use-cases/CancelaCTeUseCase.ts`:

```typescript
import type { CTeDeps } from '@cte/application/deps';
import type { EventoResult } from '@cte/core/types';
import type { DocumentoProps } from '@cte/domain/entities';
import { buildEvCancCTe } from '@cte/infra/xml/evento';
import { CTeValidationError } from '@cte/shared/errors/CTeValidationError';
import type { CampoInvalido } from '@cte/shared/errors/CTeValidationError';
import { enviarEvento } from './enviarEvento';

export type CancelaInput = {
  readonly chaveAcesso: string;
  /** nProt da autorizacao (15 digitos). */
  readonly protocolo: string;
  /** 15 a 255 caracteres. */
  readonly justificativa: string;
  readonly autor?: DocumentoProps;
};

export class CancelaCTeUseCase {
  constructor(private readonly deps: CTeDeps) {}

  async execute(input: CancelaInput): Promise<EventoResult> {
    const justificativa = input.justificativa.trim();
    const erros: CampoInvalido[] = [];
    if (!/^\d{44}$/.test(input.chaveAcesso)) {
      erros.push({ campo: 'chaveAcesso', mensagem: 'chave de acesso tem 44 digitos' });
    }
    if (!/^\d{15}$/.test(input.protocolo)) {
      erros.push({ campo: 'protocolo', mensagem: 'protocolo de autorizacao tem 15 digitos' });
    }
    if (justificativa.length < 15 || justificativa.length > 255) {
      erros.push({ campo: 'justificativa', mensagem: 'justificativa de 15 a 255 caracteres' });
    }
    if (erros.length > 0) throw new CTeValidationError(erros);

    return enviarEvento(this.deps, {
      chave: input.chaveAcesso,
      tpEvento: '110111',
      nSeqEvento: 1,
      detalhe: buildEvCancCTe(input.protocolo, justificativa),
      schemaDetalhe: 'evCancCTe',
      autor: input.autor
    });
  }
}
```

`src/application/use-cases/CartaCorrecaoUseCase.ts`:

```typescript
import type { CTeDeps } from '@cte/application/deps';
import type { EventoResult } from '@cte/core/types';
import type { DocumentoProps } from '@cte/domain/entities';
import { buildEvCCeCTe } from '@cte/infra/xml/evento';
import type { CorrecaoProps } from '@cte/infra/xml/evento';
import { CTeValidationError } from '@cte/shared/errors/CTeValidationError';
import type { CampoInvalido } from '@cte/shared/errors/CTeValidationError';
import { enviarEvento } from './enviarEvento';

export type { CorrecaoProps } from '@cte/infra/xml/evento';

export type CartaCorrecaoInput = {
  readonly chaveAcesso: string;
  /** nSeqEvento: 1 na primeira CC-e, 2 na segunda... (cada nova substitui a anterior). */
  readonly sequencia: number;
  readonly correcoes: CorrecaoProps[];
  readonly autor?: DocumentoProps;
};

function tamanho(valor: string, min: number, max: number): boolean {
  return valor.length >= min && valor.length <= max;
}

export class CartaCorrecaoUseCase {
  constructor(private readonly deps: CTeDeps) {}

  async execute(input: CartaCorrecaoInput): Promise<EventoResult> {
    const erros: CampoInvalido[] = [];
    if (!/^\d{44}$/.test(input.chaveAcesso)) {
      erros.push({ campo: 'chaveAcesso', mensagem: 'chave de acesso tem 44 digitos' });
    }
    if (!Number.isInteger(input.sequencia) || input.sequencia < 1 || input.sequencia > 999) {
      erros.push({ campo: 'sequencia', mensagem: 'sequencia de 1 a 999' });
    }
    if (input.correcoes.length === 0) {
      erros.push({ campo: 'correcoes', mensagem: 'informe ao menos uma correcao' });
    }
    input.correcoes.forEach((c, i) => {
      if (!tamanho(c.grupo, 1, 20)) {
        erros.push({ campo: `correcoes.${i}.grupo`, mensagem: '1 a 20 caracteres' });
      }
      if (!tamanho(c.campo, 1, 20)) {
        erros.push({ campo: `correcoes.${i}.campo`, mensagem: '1 a 20 caracteres' });
      }
      if (!tamanho(c.valor, 1, 500)) {
        erros.push({ campo: `correcoes.${i}.valor`, mensagem: '1 a 500 caracteres' });
      }
      if (
        c.numeroItem !== undefined &&
        (!Number.isInteger(c.numeroItem) || c.numeroItem < 1 || c.numeroItem > 99)
      ) {
        erros.push({ campo: `correcoes.${i}.numeroItem`, mensagem: 'de 1 a 99' });
      }
    });
    if (erros.length > 0) throw new CTeValidationError(erros);

    return enviarEvento(this.deps, {
      chave: input.chaveAcesso,
      tpEvento: '110110',
      nSeqEvento: input.sequencia,
      detalhe: buildEvCCeCTe(input.correcoes),
      schemaDetalhe: 'evCCeCTe',
      autor: input.autor
    });
  }
}
```

- [ ] **Step 5: Ver passar**

Run: `npx tsx --test tests/infra/xml/evento.spec.ts tests/application/use-cases/CancelaCTeUseCase.spec.ts tests/application/use-cases/CartaCorrecaoUseCase.spec.ts`
Expected: 3 + 4 + 3 PASS.

- [ ] **Step 6: Checkpoint (sem commit)** — suíte inteira verde; `npx tsc --noEmit -p tsconfig.json`; `git status --short` ao usuário.

---

### Task 10: DACTE (PDF retrato A4)

**Files:**
- Create: `src/infra/dacte/barcode128.ts`, `src/infra/dacte/pdfkit.d.ts`, `src/infra/dacte/qrcode.d.ts` (cópias do nfe)
- Create: `src/infra/dacte/dacte-parser.ts`, `src/infra/dacte/DacteGenerator.ts`
- Create: `src/application/use-cases/GerarDacteUseCase.ts`
- Test: `tests/infra/dacte/dacte-parser.spec.ts`, `tests/infra/dacte/DacteGenerator.spec.ts`

**Interfaces:**
- Consumes: `extrairElemento`, `extrairTodos`, `valorTag` (Task 7); `CTeError` (Task 2); nos testes, `prepararCTe`, `montarCteProc`, fixtures (Tasks 6 e 7).
- Produces:
  - `type DacteParticipante = { nome; documento; ie?; endereco; municipio; uf; cep?; telefone? }` (todos `string`)
  - `type DacteData` (campos abaixo, todos já formatados para exibição)
  - `parseDacte(xml: string): DacteData` (aceita `cteProc` ou `CTe` sem protocolo); `formatarChave(chave: string): string`; `formatarDocumento(doc: string): string`
  - `class DacteGenerator { generate(d: DacteData): Promise<Buffer> }`
  - `class GerarDacteUseCase { execute(xml: string): Promise<Buffer> }`

- [ ] **Step 1: Copiar os utilitários de PDF do nfe**

```bash
mkdir -p src/infra/dacte
cp ../nfe/src/infra/danfe/barcode128.ts ../nfe/src/infra/danfe/pdfkit.d.ts \
   ../nfe/src/infra/danfe/qrcode.d.ts src/infra/dacte/
```

`barcode128.ts` exporta `encodeCode128C(digits: string): readonly BarcodeBar[]` e `getBarcodeWidth(bars): number`; não tem import interno do nfe, então funciona sem ajuste.

- [ ] **Step 2: Escrever os testes (falham)**

`tests/infra/dacte/dacte-parser.spec.ts`:

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseDacte, formatarChave } from '@cte/infra/dacte/dacte-parser';
import { prepararCTe } from '@cte/application/prepararCTe';
import { montarCteProc } from '@cte/infra/sefaz/proc';
import { CTeError } from '@cte/shared/errors';
import type { CTeProps } from '@cte/domain/entities';
import { cteValido } from '../../fixtures/cte-props';
import { protCTe } from '../../fixtures/retornos';
import { certificadoDeTeste, depsPreparo } from '../../helpers/assinatura';

async function cteProc(props: CTeProps = cteValido()): Promise<string> {
  const cert = await certificadoDeTeste();
  const { chave, xml } = prepararCTe(props, cert, depsPreparo());
  return montarCteProc(xml, protCTe(chave));
}

describe('parseDacte', () => {
  it('le identificacao, protocolo e QR Code', async () => {
    const d = parseDacte(await cteProc());
    assert.match(d.chave, /^51\d{42}$/);
    assert.equal(d.numero, '123');
    assert.equal(d.serie, '1');
    assert.equal(d.dataEmissao, '26/09/2026 11:00:00');
    assert.equal(d.tpAmb, '2');
    assert.equal(d.protocolo, '151260000000001');
    assert.equal(d.dataAutorizacao, '26/09/2026 11:00:05');
    assert.equal(d.cfop, '5353');
    assert.equal(d.inicio, 'CUIABA - MT');
    assert.equal(d.fim, 'VARZEA GRANDE - MT');
    assert.equal(
      d.qrCode,
      `https://homologacao.sefaz.mt.gov.br/cte/qrcode?chCTe=${d.chave}&tpAmb=2`
    );
  });

  it('le participantes com documento formatado', async () => {
    const d = parseDacte(await cteProc());
    assert.equal(d.emitente.nome, 'TRANSPORTADORA TESTE LTDA');
    assert.equal(d.emitente.documento, '11.222.333/0001-81');
    assert.equal(d.emitente.telefone, '6533334444');
    assert.equal(d.remetente?.nome, 'DISTRIBUIDORA REMETENTE LTDA');
    assert.equal(d.destinatario?.documento, '123.456.789-09');
    assert.equal(d.destinatario?.endereco, 'RUA SETE, 7 - CRISTO REI');
    assert.equal(d.expedidor, undefined);
    assert.equal(d.tomador.papel, 'REMETENTE');
    assert.equal(d.tomador.participante?.nome, 'DISTRIBUIDORA REMETENTE LTDA');
  });

  it('le carga, valores, ICMS, documentos e RNTRC', async () => {
    const d = parseDacte(await cteProc());
    assert.equal(d.produtoPredominante, 'ELETRONICOS');
    assert.equal(d.valorCarga, '25.000,00');
    assert.deepEqual(d.quantidades, [{ unidade: 'KG', tipo: 'PESO BRUTO', quantidade: '1.250,5000' }]);
    assert.deepEqual(d.componentes, [
      { nome: 'FRETE PESO', valor: '1.400,00' },
      { nome: 'PEDAGIO', valor: '100,00' }
    ]);
    assert.equal(d.valorTotal, '1.500,00');
    assert.equal(d.valorReceber, '1.500,00');
    assert.equal(d.icms.situacao, '00 - TRIBUTACAO NORMAL');
    assert.equal(d.icms.baseCalculo, '1.500,00');
    assert.equal(d.icms.aliquota, '12,00');
    assert.equal(d.icms.valor, '180,00');
    assert.equal(d.documentos.length, 1);
    assert.ok(d.documentos[0].startsWith('NF-e 5126 0911 2223 3300'), d.documentos[0]);
    assert.equal(d.rntrc, '12345678');
  });

  it('tomador outros traz o proprio participante', async () => {
    const base = cteValido();
    const d = parseDacte(
      await cteProc({
        ...base,
        tomador: {
          tipo: 'outros',
          indicadorIE: 9,
          cpf: '12345678909',
          nome: 'PAGADOR TERCEIRO',
          endereco: base.destinatario.endereco
        }
      })
    );
    assert.equal(d.tomador.papel, 'OUTROS');
    assert.equal(d.tomador.participante?.nome, 'PAGADOR TERCEIRO');
  });

  it('CT-e sem protocolo (so assinado) tambem e lido', async () => {
    const cert = await certificadoDeTeste();
    const { xml } = prepararCTe(cteValido(), cert, depsPreparo());
    const d = parseDacte(xml);
    assert.equal(d.protocolo, undefined);
    assert.equal(d.numero, '123');
  });

  it('XML sem infCte lanca CTeError', () => {
    assert.throws(() => parseDacte('<nfeProc/>'), CTeError);
  });

  it('formatarChave agrupa de 4 em 4', () => {
    assert.equal(formatarChave('12345678'), '1234 5678');
  });
});
```

`tests/infra/dacte/DacteGenerator.spec.ts`:

```typescript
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
```

- [ ] **Step 3: Ver falhar**

Run: `npx tsx --test 'tests/infra/dacte/*.spec.ts'`
Expected: FAIL com `Cannot find module '@cte/infra/dacte/dacte-parser'`.

- [ ] **Step 4: Implementar o parser**

`src/infra/dacte/dacte-parser.ts`:

```typescript
import { CTeError } from '@cte/shared/errors/CTeError';
import { extrairElemento, extrairTodos, valorTag } from '@cte/shared/helpers/xml-extract';

export type DacteParticipante = {
  readonly nome: string;
  readonly documento: string;
  readonly ie?: string;
  readonly endereco: string;
  readonly municipio: string;
  readonly uf: string;
  readonly cep?: string;
  readonly telefone?: string;
};

export type DacteData = {
  readonly chave: string;
  readonly numero: string;
  readonly serie: string;
  readonly dataEmissao: string;
  readonly tpAmb: '1' | '2';
  readonly protocolo?: string;
  readonly dataAutorizacao?: string;
  readonly qrCode?: string;
  readonly cfop: string;
  readonly naturezaOperacao: string;
  readonly inicio: string;
  readonly fim: string;
  readonly emitente: DacteParticipante;
  readonly remetente?: DacteParticipante;
  readonly expedidor?: DacteParticipante;
  readonly recebedor?: DacteParticipante;
  readonly destinatario?: DacteParticipante;
  readonly tomador: { readonly papel: string; readonly participante?: DacteParticipante };
  readonly produtoPredominante: string;
  readonly outrasCaracteristicas?: string;
  readonly valorCarga?: string;
  readonly quantidades: { readonly unidade: string; readonly tipo: string; readonly quantidade: string }[];
  readonly componentes: { readonly nome: string; readonly valor: string }[];
  readonly valorTotal: string;
  readonly valorReceber: string;
  readonly icms: {
    readonly situacao: string;
    readonly baseCalculo?: string;
    readonly aliquota?: string;
    readonly valor?: string;
    readonly reducao?: string;
  };
  readonly documentos: string[];
  readonly rntrc: string;
  readonly observacoes?: string;
};

const PAPEL_TOMADOR: Record<string, string> = {
  '0': 'REMETENTE',
  '1': 'EXPEDIDOR',
  '2': 'RECEBEDOR',
  '3': 'DESTINATARIO',
  '4': 'OUTROS'
};

const UNIDADES: Record<string, string> = {
  '00': 'M3',
  '01': 'KG',
  '02': 'TON',
  '03': 'UNIDADE',
  '04': 'LITROS',
  '05': 'MMBTU'
};

const SITUACAO_ICMS: Record<string, string> = {
  ICMS00: 'TRIBUTACAO NORMAL',
  ICMS20: 'COM REDUCAO DE BC',
  ICMS45: 'ISENTO, NAO TRIBUTADO OU DIFERIDO',
  ICMS60: 'COBRADO ANTERIORMENTE POR ST',
  ICMS90: 'OUTROS',
  ICMSOutraUF: 'DEVIDO A OUTRA UF',
  ICMSSN: 'SIMPLES NACIONAL'
};

function desescapar(valor: string): string {
  return valor
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

/** Texto de uma tag, ja sem o escape de XML. */
function texto(xml: string, nome: string): string | undefined {
  const valor = valorTag(xml, nome);
  return valor === undefined ? undefined : desescapar(valor);
}

function numeroBR(valor: string | undefined, casas = 2): string | undefined {
  if (valor === undefined) return undefined;
  const n = Number(valor);
  if (Number.isNaN(n)) return valor;
  return n.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

/** 2026-09-26T11:00:05-03:00 → 26/09/2026 11:00:05 (hora local do documento). */
function dataHora(valor: string | undefined): string | undefined {
  if (!valor) return undefined;
  return `${valor.slice(8, 10)}/${valor.slice(5, 7)}/${valor.slice(0, 4)} ${valor.slice(11, 19)}`;
}

export function formatarDocumento(doc: string): string {
  if (/^\d{14}$/.test(doc)) return doc.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  if (/^\d{11}$/.test(doc)) return doc.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  return doc;
}

export function formatarChave(chave: string): string {
  return chave.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function participante(grupo: string | undefined, tagEndereco: string): DacteParticipante | undefined {
  if (!grupo) return undefined;
  const end = extrairElemento(grupo, tagEndereco) ?? '';
  const logradouro = [texto(end, 'xLgr'), texto(end, 'nro')].filter(Boolean).join(', ');
  return {
    nome: texto(grupo, 'xNome') ?? '',
    documento: formatarDocumento(texto(grupo, 'CNPJ') ?? texto(grupo, 'CPF') ?? ''),
    ie: texto(grupo, 'IE'),
    endereco: [logradouro, texto(end, 'xCpl'), texto(end, 'xBairro')].filter(Boolean).join(' - '),
    municipio: texto(end, 'xMun') ?? '',
    uf: texto(end, 'UF') ?? '',
    cep: texto(end, 'CEP'),
    telefone: texto(grupo, 'fone')
  };
}

function documentos(infCte: string): string[] {
  const nfes = extrairTodos(infCte, 'infNFe').map(
    (n) => `NF-e ${formatarChave(texto(n, 'chave') ?? '')}`
  );
  const nfs = extrairTodos(infCte, 'infNF').map(
    (n) => `NF mod. ${texto(n, 'mod')} serie ${texto(n, 'serie')} numero ${texto(n, 'nDoc')}`
  );
  const outros = extrairTodos(infCte, 'infOutros').map((o) =>
    [`DOC ${texto(o, 'tpDoc')}`, texto(o, 'descOutros'), texto(o, 'nDoc')].filter(Boolean).join(' ')
  );
  return [...nfes, ...nfs, ...outros];
}

/** Le um cteProc (ou um CTe sem protocolo) e devolve os dados ja formatados para o DACTE. */
export function parseDacte(xml: string): DacteData {
  const infCte = extrairElemento(xml, 'infCte');
  if (!infCte) {
    throw new CTeError('XML invalido: esperado CT-e com <infCte>');
  }
  const ide = extrairElemento(infCte, 'ide') ?? '';
  const prot = extrairElemento(xml, 'protCTe');
  const emit = extrairElemento(infCte, 'emit');
  const rem = participante(extrairElemento(infCte, 'rem'), 'enderReme');
  const exped = participante(extrairElemento(infCte, 'exped'), 'enderExped');
  const receb = participante(extrairElemento(infCte, 'receb'), 'enderReceb');
  const dest = participante(extrairElemento(infCte, 'dest'), 'enderDest');

  const codigoToma = texto(ide, 'toma') ?? '';
  const tomadorPorPapel: Record<string, DacteParticipante | undefined> = {
    '0': rem,
    '1': exped,
    '2': receb,
    '3': dest,
    '4': participante(extrairElemento(ide, 'toma4'), 'enderToma')
  };

  const vPrest = extrairElemento(infCte, 'vPrest') ?? '';
  const infCarga = extrairElemento(infCte, 'infCarga') ?? '';
  const icmsXml = extrairElemento(infCte, 'ICMS') ?? '';
  const grupoIcms = icmsXml.match(/<(ICMS\w+)>/)?.[1] ?? '';
  const qrCode = texto(xml, 'qrCodCTe');

  return {
    chave: infCte.match(/Id="CTe(\d{44})"/)?.[1] ?? '',
    numero: texto(ide, 'nCT') ?? '',
    serie: texto(ide, 'serie') ?? '',
    dataEmissao: dataHora(texto(ide, 'dhEmi')) ?? '',
    tpAmb: texto(ide, 'tpAmb') === '1' ? '1' : '2',
    protocolo: prot ? texto(prot, 'nProt') : undefined,
    dataAutorizacao: prot ? dataHora(texto(prot, 'dhRecbto')) : undefined,
    qrCode,
    cfop: texto(ide, 'CFOP') ?? '',
    naturezaOperacao: texto(ide, 'natOp') ?? '',
    inicio: `${texto(ide, 'xMunIni') ?? ''} - ${texto(ide, 'UFIni') ?? ''}`,
    fim: `${texto(ide, 'xMunFim') ?? ''} - ${texto(ide, 'UFFim') ?? ''}`,
    emitente: participante(emit, 'enderEmit') ?? {
      nome: '',
      documento: '',
      endereco: '',
      municipio: '',
      uf: ''
    },
    remetente: rem,
    expedidor: exped,
    recebedor: receb,
    destinatario: dest,
    tomador: {
      papel: PAPEL_TOMADOR[codigoToma] ?? '',
      participante: tomadorPorPapel[codigoToma]
    },
    produtoPredominante: texto(infCarga, 'proPred') ?? '',
    outrasCaracteristicas: texto(infCarga, 'xOutCat'),
    valorCarga: numeroBR(texto(infCarga, 'vCarga')),
    quantidades: extrairTodos(infCarga, 'infQ').map((q) => ({
      unidade: UNIDADES[texto(q, 'cUnid') ?? ''] ?? '',
      tipo: texto(q, 'tpMed') ?? '',
      quantidade: numeroBR(texto(q, 'qCarga'), 4) ?? ''
    })),
    componentes: extrairTodos(vPrest, 'Comp').map((c) => ({
      nome: texto(c, 'xNome') ?? '',
      valor: numeroBR(texto(c, 'vComp')) ?? ''
    })),
    valorTotal: numeroBR(texto(vPrest, 'vTPrest')) ?? '',
    valorReceber: numeroBR(texto(vPrest, 'vRec')) ?? '',
    icms: {
      situacao: `${texto(icmsXml, 'CST') ?? ''} - ${SITUACAO_ICMS[grupoIcms] ?? ''}`,
      baseCalculo: numeroBR(
        texto(icmsXml, 'vBC') ?? texto(icmsXml, 'vBCOutraUF') ?? texto(icmsXml, 'vBCSTRet')
      ),
      aliquota: numeroBR(
        texto(icmsXml, 'pICMS') ?? texto(icmsXml, 'pICMSOutraUF') ?? texto(icmsXml, 'pICMSSTRet')
      ),
      valor: numeroBR(
        texto(icmsXml, 'vICMS') ?? texto(icmsXml, 'vICMSOutraUF') ?? texto(icmsXml, 'vICMSSTRet')
      ),
      reducao: numeroBR(texto(icmsXml, 'pRedBC') ?? texto(icmsXml, 'pRedBCOutraUF'))
    },
    documentos: documentos(infCte),
    rntrc: texto(infCte, 'RNTRC') ?? '',
    observacoes: texto(infCte, 'xObs')
  };
}
```

- [ ] **Step 5: Implementar o gerador e o caso de uso**

`src/infra/dacte/DacteGenerator.ts`:

```typescript
import type { DacteData, DacteParticipante } from './dacte-parser';
import { formatarChave } from './dacte-parser';
import { encodeCode128C, getBarcodeWidth } from './barcode128';
import { CTeError } from '@cte/shared/errors/CTeError';

interface PdfDoc {
  on(event: string, handler: (...args: unknown[]) => void): PdfDoc;
  end(): void;
  fontSize(size: number): PdfDoc;
  font(name: string): PdfDoc;
  fillColor(color: string): PdfDoc;
  lineWidth(width: number): PdfDoc;
  text(text: string, x: number, y: number, options?: Record<string, unknown>): PdfDoc;
  rect(x: number, y: number, w: number, h: number): PdfDoc;
  stroke(color?: string): PdfDoc;
  fill(color?: string): PdfDoc;
  image(src: Buffer, x: number, y: number, options?: Record<string, unknown>): PdfDoc;
}

type PdfCtor = new (options: Record<string, unknown>) => PdfDoc;

const M = 20;
const W = 595.28 - M * 2;
const F = 7;
const FS = 5.5;
const P = 3;
const LC = '#555555';
const MAX_DOCUMENTOS = 20;

async function loadPdfKit(): Promise<PdfCtor> {
  try {
    const mod = await import('pdfkit');
    return (mod.default ?? mod) as unknown as PdfCtor;
  } catch {
    throw new CTeError('pdfkit nao esta instalado. Instale com: npm install pdfkit');
  }
}

async function gerarQrPng(url: string): Promise<Buffer> {
  let mod: typeof import('qrcode');
  try {
    mod = await import('qrcode');
  } catch {
    throw new CTeError('qrcode nao esta instalado. Instale com: npm install qrcode');
  }
  return mod.toBuffer(url, { type: 'png', width: 200, margin: 0, errorCorrectionLevel: 'M' });
}

function fmtCep(cep: string): string {
  return /^\d{8}$/.test(cep) ? cep.replace(/^(\d{5})(\d{3})$/, '$1-$2') : cep;
}

/** DACTE retrato A4 (Anexo II do MOC 4.00), uma pagina. */
export class DacteGenerator {
  async generate(d: DacteData): Promise<Buffer> {
    const PDFDocument = await loadPdfKit();
    const qr = d.qrCode ? await gerarQrPng(d.qrCode) : undefined;

    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: M });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: unknown) => chunks.push(chunk as Buffer));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      try {
        this.render(doc, d, qr);
        doc.end();
      } catch (err) {
        reject(err);
      }
    });
  }

  private render(doc: PdfDoc, d: DacteData, qr: Buffer | undefined): void {
    this.marcaDagua(doc, d);
    let y = M;
    y = this.cabecalho(doc, d, qr, y);
    y = this.identificacao(doc, d, y);
    y = this.participantes(doc, d, y);
    y = this.carga(doc, d, y);
    y = this.valores(doc, d, y);
    y = this.icms(doc, d, y);
    y = this.documentos(doc, d, y);
    y = this.rodoviario(doc, d, y);
    this.observacoes(doc, d, y);
  }

  private marcaDagua(doc: PdfDoc, d: DacteData): void {
    const texto = !d.protocolo ? 'CT-e NAO AUTORIZADO' : d.tpAmb === '2' ? 'SEM VALOR FISCAL' : '';
    if (!texto) return;
    doc.fontSize(40).font('Helvetica-Bold').fillColor('#E6E6E6');
    doc.text(texto, M, 420, { width: W, align: 'center' });
    doc.fillColor('#000000');
  }

  private cabecalho(doc: PdfDoc, d: DacteData, qr: Buffer | undefined, y: number): number {
    const h = 84;
    const w1 = W * 0.42;
    const w2 = W * 0.2;
    const w3 = W - w1 - w2;
    const e = d.emitente;

    this.box(doc, M, y, w1, h);
    doc.fontSize(9).font('Helvetica-Bold').fillColor('#000000');
    doc.text(e.nome, M + P, y + P + 2, { width: w1 - 2 * P, height: 24 });
    doc.fontSize(F).font('Helvetica');
    doc.text(e.endereco, M + P, y + 30, { width: w1 - 2 * P, lineBreak: false });
    doc.text(`${e.municipio} - ${e.uf}${e.cep ? '  CEP ' + fmtCep(e.cep) : ''}`, M + P, y + 42, {
      width: w1 - 2 * P,
      lineBreak: false
    });
    doc.text(`CNPJ/CPF ${e.documento}   IE ${e.ie ?? ''}`, M + P, y + 54, {
      width: w1 - 2 * P,
      lineBreak: false
    });
    if (e.telefone) {
      doc.text(`FONE ${e.telefone}`, M + P, y + 66, { width: w1 - 2 * P, lineBreak: false });
    }

    const x2 = M + w1;
    this.box(doc, x2, y, w2, h);
    doc.fontSize(14).font('Helvetica-Bold');
    doc.text('DACTE', x2, y + 10, { width: w2, align: 'center' });
    doc.fontSize(FS).font('Helvetica');
    doc.text('Documento Auxiliar do Conhecimento de Transporte Eletronico', x2 + P, y + 30, {
      width: w2 - 2 * P,
      align: 'center'
    });
    doc.fontSize(F).font('Helvetica-Bold');
    doc.text('MODAL RODOVIARIO', x2, y + 62, { width: w2, align: 'center' });

    const x3 = x2 + w2;
    this.box(doc, x3, y, w3, h);
    const lado = h - 2 * P;
    if (qr) {
      doc.image(qr, x3 + w3 - lado - P, y + P, { width: lado, height: lado });
    }
    const wt = w3 - (qr ? lado + P : 0) - 2 * P;
    this.label(doc, 'MODELO / SERIE / NUMERO', x3 + P, y + P);
    this.val(doc, `57 / ${d.serie} / ${d.numero}`, x3 + P, y + P + 8, wt, true);
    this.label(doc, 'DATA E HORA DE EMISSAO', x3 + P, y + 30);
    this.val(doc, d.dataEmissao, x3 + P, y + 38, wt);
    this.label(doc, 'FOLHA', x3 + P, y + 58);
    this.val(doc, '1/1', x3 + P, y + 66, wt);
    return y + h;
  }

  private identificacao(doc: PdfDoc, d: DacteData, y: number): number {
    const h = 44;
    const xInfo = M + W * 0.58;
    const wInfo = W * 0.42 - P;
    this.box(doc, M, y, W, h);
    this.renderBarcode(doc, d.chave, M + P, y + P, W * 0.55, h - 2 * P);
    this.label(doc, 'CHAVE DE ACESSO', xInfo, y + P);
    this.val(doc, formatarChave(d.chave), xInfo, y + 11, wInfo, true);
    this.label(doc, 'PROTOCOLO DE AUTORIZACAO DE USO', xInfo, y + 23);
    this.val(
      doc,
      d.protocolo ? `${d.protocolo}  ${d.dataAutorizacao ?? ''}` : 'NAO AUTORIZADO',
      xInfo,
      y + 31,
      wInfo
    );
    return this.campos(
      doc,
      [
        ['CFOP - NATUREZA DA PRESTACAO', `${d.cfop} - ${d.naturezaOperacao}`],
        ['INICIO DA PRESTACAO', d.inicio],
        ['TERMINO DA PRESTACAO', d.fim]
      ],
      y + h
    );
  }

  private participantes(doc: PdfDoc, d: DacteData, y: number): number {
    const h = 50;
    const w = W / 2;
    const blocos: [string, DacteParticipante | undefined][] = [
      ['REMETENTE', d.remetente],
      ['DESTINATARIO', d.destinatario],
      ['EXPEDIDOR', d.expedidor],
      ['RECEBEDOR', d.recebedor]
    ];
    blocos.forEach(([titulo, p], i) => {
      this.participante(doc, titulo, p, M + w * (i % 2), y + h * Math.floor(i / 2), w, h);
    });
    const yTomador = y + h * 2;
    this.participante(
      doc,
      `TOMADOR DO SERVICO (${d.tomador.papel})`,
      d.tomador.participante,
      M,
      yTomador,
      W,
      h
    );
    return yTomador + h;
  }

  private participante(
    doc: PdfDoc,
    titulo: string,
    p: DacteParticipante | undefined,
    x: number,
    y: number,
    w: number,
    h: number
  ): void {
    this.box(doc, x, y, w, h);
    this.label(doc, titulo, x + P, y + P);
    if (!p) return;
    const opcoes = { width: w - 2 * P, lineBreak: false };
    doc.fontSize(F).font('Helvetica-Bold').fillColor('#000000');
    doc.text(p.nome, x + P, y + 11, opcoes);
    doc.font('Helvetica');
    doc.text(p.endereco, x + P, y + 20, opcoes);
    doc.text(`${p.municipio} - ${p.uf}${p.cep ? '  CEP ' + fmtCep(p.cep) : ''}`, x + P, y + 29, opcoes);
    doc.text(
      `CNPJ/CPF ${p.documento}${p.ie ? '   IE ' + p.ie : ''}${p.telefone ? '   FONE ' + p.telefone : ''}`,
      x + P,
      y + 38,
      opcoes
    );
  }

  private carga(doc: PdfDoc, d: DacteData, y: number): number {
    y = this.secao(doc, 'INFORMACOES DA CARGA', y);
    y = this.campos(
      doc,
      [
        ['PRODUTO PREDOMINANTE', d.produtoPredominante],
        ['OUTRAS CARACTERISTICAS', d.outrasCaracteristicas ?? ''],
        ['VALOR TOTAL DA CARGA', d.valorCarga ?? '']
      ],
      y
    );
    const quantidades = d.quantidades.map(
      (q): [string, string] => [`${q.tipo} (${q.unidade})`, q.quantidade]
    );
    for (let i = 0; i < quantidades.length; i += 4) {
      y = this.campos(doc, quantidades.slice(i, i + 4), y);
    }
    return y;
  }

  private valores(doc: PdfDoc, d: DacteData, y: number): number {
    y = this.secao(doc, 'COMPONENTES DO VALOR DA PRESTACAO DO SERVICO', y);
    const itens: [string, string][] = [
      ...d.componentes.map((c): [string, string] => [c.nome, c.valor]),
      ['VALOR TOTAL DO SERVICO', d.valorTotal],
      ['VALOR A RECEBER', d.valorReceber]
    ];
    for (let i = 0; i < itens.length; i += 4) {
      y = this.campos(doc, itens.slice(i, i + 4), y);
    }
    return y;
  }

  private icms(doc: PdfDoc, d: DacteData, y: number): number {
    y = this.secao(doc, 'INFORMACOES RELATIVAS AO IMPOSTO', y);
    return this.campos(
      doc,
      [
        ['SITUACAO TRIBUTARIA', d.icms.situacao],
        ['BASE DE CALCULO', d.icms.baseCalculo ?? ''],
        ['ALIQ. ICMS', d.icms.aliquota ?? ''],
        ['VALOR ICMS', d.icms.valor ?? ''],
        ['% RED. BC', d.icms.reducao ?? '']
      ],
      y
    );
  }

  private documentos(doc: PdfDoc, d: DacteData, y: number): number {
    y = this.secao(doc, 'DOCUMENTOS ORIGINARIOS', y);
    const linhas = d.documentos.slice(0, MAX_DOCUMENTOS);
    if (d.documentos.length > MAX_DOCUMENTOS) {
      linhas.push(`+ ${d.documentos.length - MAX_DOCUMENTOS} documento(s) no XML`);
    }
    const h = 10 * Math.max(1, Math.ceil(linhas.length / 2)) + 2 * P;
    this.box(doc, M, y, W, h);
    doc.fontSize(F).font('Helvetica').fillColor('#000000');
    linhas.forEach((linha, i) => {
      doc.text(linha, M + P + (i % 2) * (W / 2), y + P + 10 * Math.floor(i / 2), {
        width: W / 2 - 2 * P,
        lineBreak: false
      });
    });
    return y + h;
  }

  private rodoviario(doc: PdfDoc, d: DacteData, y: number): number {
    y = this.secao(doc, 'INFORMACOES ESPECIFICAS DO MODAL RODOVIARIO', y);
    return this.campos(doc, [['RNTRC DA EMPRESA', d.rntrc]], y);
  }

  private observacoes(doc: PdfDoc, d: DacteData, y: number): void {
    y = this.secao(doc, 'OBSERVACOES', y);
    const h = 60;
    this.box(doc, M, y, W, h);
    doc.fontSize(F).font('Helvetica').fillColor('#000000');
    doc.text(d.observacoes ?? '', M + P, y + P, { width: W - 2 * P, height: h - 2 * P });
  }

  // === primitivas ===

  private campos(doc: PdfDoc, campos: [string, string][], y: number, h = 20): number {
    const w = W / campos.length;
    campos.forEach(([rotulo, valor], i) => {
      const x = M + w * i;
      this.box(doc, x, y, w, h);
      this.label(doc, rotulo, x + P, y + P);
      this.val(doc, valor, x + P, y + P + 8, w - 2 * P);
    });
    return y + h;
  }

  private secao(doc: PdfDoc, titulo: string, y: number): number {
    doc.rect(M, y, W, 10).fill('#E0E0E0');
    doc.fontSize(FS).font('Helvetica-Bold').fillColor('#000000');
    doc.text(titulo, M + P, y + 2, { width: W, lineBreak: false });
    return y + 10;
  }

  private box(doc: PdfDoc, x: number, y: number, w: number, h: number): void {
    doc.lineWidth(0.5).rect(x, y, w, h).stroke('#000000');
  }

  private label(doc: PdfDoc, texto: string, x: number, y: number): void {
    doc.fontSize(FS).font('Helvetica').fillColor(LC);
    doc.text(texto, x, y, { lineBreak: false });
    doc.fillColor('#000000');
  }

  private val(doc: PdfDoc, texto: string, x: number, y: number, w: number, bold = false): void {
    doc.fontSize(F).font(bold ? 'Helvetica-Bold' : 'Helvetica').fillColor('#000000');
    doc.text(texto, x, y, { width: w, lineBreak: false });
  }

  private renderBarcode(doc: PdfDoc, chave: string, x: number, y: number, maxW: number, h: number): void {
    try {
      const barras = encodeCode128C(chave);
      const escala = maxW / getBarcodeWidth(barras);
      for (const barra of barras) {
        if (barra.isBar) doc.rect(x + barra.x * escala, y, barra.width * escala, h).fill('black');
      }
    } catch {
      doc.fontSize(FS).font('Helvetica');
      doc.text('CODIGO DE BARRAS INDISPONIVEL', x, y + h / 2, { width: maxW, align: 'center' });
    }
  }
}
```

`src/application/use-cases/GerarDacteUseCase.ts`:

```typescript
import { parseDacte } from '@cte/infra/dacte/dacte-parser';
import { DacteGenerator } from '@cte/infra/dacte/DacteGenerator';

/** PDF do DACTE a partir do cteProc (ou do CTe ainda sem protocolo, para conferencia). */
export class GerarDacteUseCase {
  private readonly generator = new DacteGenerator();

  async execute(xml: string): Promise<Buffer> {
    return this.generator.generate(parseDacte(xml));
  }
}
```

- [ ] **Step 6: Ver passar**

Run: `npx tsx --test 'tests/infra/dacte/*.spec.ts'`
Expected: 7 + 4 PASS.

Abrir um PDF para conferência visual (não é teste automatizado, mas vale olhar antes de seguir):

```bash
npx tsx -e "
import { writeFileSync } from 'node:fs';
import { prepararCTe } from './src/application/prepararCTe';
import { montarCteProc } from './src/infra/sefaz/proc';
import { GerarDacteUseCase } from './src/application/use-cases/GerarDacteUseCase';
import { cteValido } from './tests/fixtures/cte-props';
import { protCTe } from './tests/fixtures/retornos';
import { certificadoDeTeste, depsPreparo } from './tests/helpers/assinatura';
(async () => {
  const { chave, xml } = prepararCTe(cteValido(), await certificadoDeTeste(), depsPreparo());
  writeFileSync('/tmp/dacte-teste.pdf', await new GerarDacteUseCase().execute(montarCteProc(xml, protCTe(chave))));
})();
" && open /tmp/dacte-teste.pdf
```

Esperado: uma página, blocos sem sobreposição, código de barras e QR Code legíveis, marca "SEM VALOR FISCAL".

- [ ] **Step 7: Checkpoint (sem commit)** — suíte inteira verde; `npx tsc --noEmit -p tsconfig.json`; `git status --short` ao usuário.

---

### Task 11: Fachada `CTeCore` e API pública

**Files:**
- Modify: `src/core/CTeCore.ts` (substitui o provisório da Task 1), `src/index.ts`
- Test: `tests/core/CTeCore.spec.ts`, `tests/index.spec.ts`

**Interfaces:**
- Consumes: todos os casos de uso (Tasks 8, 9, 10); `CTE_SIGNABLE_ELEMENTS`, `CTeXmlBuilder`, `XsdSchemaValidator`, `getAutorizador`.
- Produces:
  - `type CTeCoreConfig = { pfx: Buffer; senha: string; ambiente: CTeAmbiente; uf: string; xmlSigner?; transport?; certificate?; schemaValidator? }`
  - `CTeCore.create(config): CTeCore` com `statusServico()`, `transmitir(cte)`, `consultarProtocolo(chave)`, `cancelar(input)`, `cartaCorrecao(input)`, `dacte(xml)`
  - `src/index.ts` exportando fachada, tipos de entrada e de resultado, erros, `XsdSchemaValidator` e reexports úteis do core

- [ ] **Step 1: Escrever os testes (falham)**

`tests/core/CTeCore.spec.ts`:

```typescript
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { SefazRequest } from '@brasil-fiscal/core';
import { gunzipSync } from 'node:zlib';
import { CTeCore } from '@cte/core/CTeCore';
import { CTeError } from '@cte/shared/errors';
import { cteValido } from '../fixtures/cte-props';
import {
  respostaSoap,
  retConsStatServ,
  retCTeAutorizado,
  retEvento
} from '../fixtures/retornos';
import { transportFake, dadosDoEnvelope } from '../helpers/transport-fake';
import { certificadoDeTeste } from '../helpers/assinatura';

/** Responde conforme o servico chamado, como faria a SEFAZ de MT em homologacao. */
function sefazFake(req: SefazRequest): string {
  if (req.url.endsWith('CTeStatusServicoV4')) return respostaSoap(retConsStatServ());
  if (req.url.endsWith('CTeRecepcaoSincV4')) {
    const cte = gunzipSync(Buffer.from(dadosDoEnvelope(req), 'base64')).toString('utf-8');
    const chave = cte.match(/Id="CTe(\d{44})"/)?.[1] ?? '';
    return respostaSoap(retCTeAutorizado(chave, cte.match(/<DigestValue>([^<]+)/)?.[1]));
  }
  if (req.url.endsWith('CTeRecepcaoEventoV4')) {
    const chave = dadosDoEnvelope(req).match(/<chCTe>(\d{44})<\/chCTe>/)?.[1] ?? '';
    return respostaSoap(retEvento(chave));
  }
  throw new Error(`servico inesperado: ${req.url}`);
}

function criarCore(): CTeCore {
  return CTeCore.create({
    pfx: Buffer.alloc(0),
    senha: '',
    ambiente: 'homologacao',
    uf: 'mt',
    certificate: { load: certificadoDeTeste },
    transport: transportFake(sefazFake)
  });
}

describe('CTeCore', () => {
  it('fluxo completo: status, emissao, cancelamento e DACTE', async () => {
    const cte = criarCore();

    const status = await cte.statusServico();
    assert.equal(status.online, true);

    const emitido = await cte.transmitir(cteValido());
    assert.equal(emitido.autorizada, true);

    const cancelado = await cte.cancelar({
      chaveAcesso: emitido.chaveAcesso,
      protocolo: emitido.protocolo,
      justificativa: 'FRETE EMITIDO EM DUPLICIDADE'
    });
    assert.equal(cancelado.codigoStatus, '135');

    const pdf = await cte.dacte(emitido.xmlProtocolado);
    assert.equal(pdf.subarray(0, 5).toString('latin1'), '%PDF-');
  });

  it('UF sem autorizador falha ja na criacao', () => {
    assert.throws(
      () => CTeCore.create({ pfx: Buffer.alloc(0), senha: '', ambiente: 'homologacao', uf: 'XX' }),
      CTeError
    );
  });
});
```

`tests/index.spec.ts`:

```typescript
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
```

- [ ] **Step 2: Ver falhar**

Run: `npx tsx --test tests/core/CTeCore.spec.ts tests/index.spec.ts`
Expected: FAIL (`CTeCore.create is not a function` / exports faltando).

- [ ] **Step 3: Implementar a fachada**

`src/core/CTeCore.ts`:

```typescript
import {
  A1CertificateProvider,
  DefaultXmlSigner,
  NodeHttpSefazTransport
} from '@brasil-fiscal/core';
import type { CertificateProvider, SefazTransport, XmlSigner } from '@brasil-fiscal/core';
import type { CTeDeps } from '@cte/application/deps';
import { StatusServicoUseCase } from '@cte/application/use-cases/StatusServicoUseCase';
import { TransmitCTeUseCase } from '@cte/application/use-cases/TransmitCTeUseCase';
import { ConsultaProtocoloUseCase } from '@cte/application/use-cases/ConsultaProtocoloUseCase';
import { CancelaCTeUseCase } from '@cte/application/use-cases/CancelaCTeUseCase';
import type { CancelaInput } from '@cte/application/use-cases/CancelaCTeUseCase';
import { CartaCorrecaoUseCase } from '@cte/application/use-cases/CartaCorrecaoUseCase';
import type { CartaCorrecaoInput } from '@cte/application/use-cases/CartaCorrecaoUseCase';
import { GerarDacteUseCase } from '@cte/application/use-cases/GerarDacteUseCase';
import type { CTeProps } from '@cte/domain/entities';
import { CTE_SIGNABLE_ELEMENTS } from '@cte/infra/xml/assinatura';
import { CTeXmlBuilder } from '@cte/infra/xml/CTeXmlBuilder';
import { XsdSchemaValidator } from '@cte/infra/schema/XsdSchemaValidator';
import { getAutorizador } from '@cte/shared/constants/cte-autorizadores';
import type { CTeAmbiente } from '@cte/shared/constants/cte-autorizadores';
import type {
  ConsultaResult,
  EventoResult,
  StatusServicoResult,
  TransmitResult
} from './types';

export type CTeCoreConfig = {
  readonly pfx: Buffer;
  readonly senha: string;
  readonly ambiente: CTeAmbiente;
  /** UF do emitente. */
  readonly uf: string;
  readonly xmlSigner?: XmlSigner;
  readonly transport?: SefazTransport;
  readonly certificate?: CertificateProvider;
  readonly schemaValidator?: XsdSchemaValidator;
};

export class CTeCore {
  private constructor(private readonly deps: CTeDeps) {}

  static create(config: CTeCoreConfig): CTeCore {
    getAutorizador(config.uf);
    return new CTeCore({
      certificate: config.certificate ?? new A1CertificateProvider(config.pfx, config.senha),
      transport: config.transport ?? new NodeHttpSefazTransport(),
      xmlSigner: config.xmlSigner ?? new DefaultXmlSigner(CTE_SIGNABLE_ELEMENTS),
      schemaValidator: config.schemaValidator ?? new XsdSchemaValidator(),
      xmlBuilder: new CTeXmlBuilder(),
      ambiente: config.ambiente,
      uf: config.uf.toUpperCase()
    });
  }

  statusServico(): Promise<StatusServicoResult> {
    return new StatusServicoUseCase(this.deps).execute();
  }

  transmitir(cte: CTeProps): Promise<TransmitResult> {
    return new TransmitCTeUseCase(this.deps).execute(cte);
  }

  consultarProtocolo(chaveAcesso: string): Promise<ConsultaResult> {
    return new ConsultaProtocoloUseCase(this.deps).execute(chaveAcesso);
  }

  cancelar(input: CancelaInput): Promise<EventoResult> {
    return new CancelaCTeUseCase(this.deps).execute(input);
  }

  cartaCorrecao(input: CartaCorrecaoInput): Promise<EventoResult> {
    return new CartaCorrecaoUseCase(this.deps).execute(input);
  }

  /** PDF do DACTE a partir do xmlProtocolado (ou do CTe sem protocolo, para conferencia). */
  dacte(xml: string): Promise<Buffer> {
    return new GerarDacteUseCase().execute(xml);
  }
}
```

- [ ] **Step 4: Implementar a API pública**

`src/index.ts`:

```typescript
// @brasil-fiscal/cte — CT-e modelo 57, modal rodoviario, leiaute 4.00

// Fachada
export { CTeCore } from './core/CTeCore';
export type { CTeCoreConfig } from './core/CTeCore';
export type {
  StatusServicoResult,
  TransmitResult,
  ConsultaResult,
  EventoResult
} from './core/types';

// Entrada
export type * from './domain/entities';
export type { CancelaInput } from './application/use-cases/CancelaCTeUseCase';
export type {
  CartaCorrecaoInput,
  CorrecaoProps
} from './application/use-cases/CartaCorrecaoUseCase';

// Erros
export {
  CTeError,
  CTeValidationError,
  CTeSchemaError,
  CTeTimeoutError,
  SefazRejectError,
  CertificateError
} from './shared/errors';
export type { CampoInvalido } from './shared/errors';

// Utilitarios
export { XsdSchemaValidator } from './infra/schema/XsdSchemaValidator';
export type { CTeSchemaDocument } from './infra/schema/XsdSchemaValidator';
export { getAutorizador, getCTeUrl } from './shared/constants/cte-autorizadores';
export type {
  CTeAmbiente,
  CTeAutorizador,
  CTeServico
} from './shared/constants/cte-autorizadores';

// Reexports do core
export {
  A1CertificateProvider,
  DefaultXmlSigner,
  NodeHttpSefazTransport,
  DFeError
} from '@brasil-fiscal/core';
export type {
  CertificateProvider,
  CertificateData,
  SefazTransport,
  XmlSigner
} from '@brasil-fiscal/core';
```

Se o `tsc` recusar `export type * from` (sintaxe do TS 5.0+, deve passar no TS 6), trocar pela lista explícita dos tipos de `src/domain/entities/index.ts`.

- [ ] **Step 5: Ver passar e compilar**

```bash
npx tsx --test tests/core/CTeCore.spec.ts tests/index.spec.ts
npm run build
ls dist/index.js dist/index.d.ts
```

Expected: 2 + 1 PASS; build sem erros; os dois arquivos existem.

- [ ] **Step 6: Checkpoint (sem commit)** — suíte inteira verde; `git status --short` ao usuário.

---

### Task 12: Roteiro de homologação, README, ROADMAP e verificação final

**Files:**
- Create: `examples/homologacao.ts`
- Modify: `README.md`, `package.json` (script `homologacao`, versão `0.2.0`)
- Create: `ROADMAP.md`

**Interfaces:**
- Consumes: API pública (Task 11).
- Produces: documentação alinhada ao que existe; roteiro para o dono do projeto rodar com o certificado dele.

- [ ] **Step 1: Escrever o roteiro de homologação**

`examples/homologacao.ts`:

```typescript
/**
 * Roteiro de homologacao real do CT-e. Usa o certificado de quem roda.
 *
 *   CTE_PFX=./certificado.pfx CTE_SENHA=... CTE_UF=MT \
 *   CTE_CNPJ=... CTE_IE=... CTE_RNTRC=... npm run homologacao
 *
 * Emite um CT-e de teste, consulta, faz uma CC-e, gera o DACTE e cancela.
 * Os XMLs e o PDF ficam em ./homologacao-saida/.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { CTeCore, SefazRejectError, CTeValidationError } from '../src';
import type { CTeProps } from '../src';

function env(nome: string): string {
  const valor = process.env[nome];
  if (!valor) throw new Error(`Defina a variavel ${nome}`);
  return valor;
}

const SAIDA = './homologacao-saida';

async function main(): Promise<void> {
  const uf = env('CTE_UF');
  const cte = CTeCore.create({
    pfx: readFileSync(env('CTE_PFX')),
    senha: env('CTE_SENHA'),
    ambiente: 'homologacao',
    uf
  });
  mkdirSync(SAIDA, { recursive: true });

  console.log('1) status do servico');
  console.log(await cte.statusServico());

  // Em homologacao o xNome do destinatario precisa ser este texto (regra da SEFAZ).
  const nomeHomologacao = 'CTE EMITIDO EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL';
  const endereco = {
    logradouro: 'RUA TESTE',
    numero: '1',
    bairro: 'CENTRO',
    codigoMunicipio: process.env.CTE_COD_MUNICIPIO ?? '5103403',
    municipio: process.env.CTE_MUNICIPIO ?? 'CUIABA',
    uf
  };
  const municipio = { codigo: endereco.codigoMunicipio, nome: endereco.municipio, uf };

  const dados: CTeProps = {
    identificacao: {
      cfop: '5353',
      naturezaOperacao: 'PRESTACAO DE SERVICO DE TRANSPORTE',
      serie: Number(process.env.CTE_SERIE ?? 1),
      numero: Number(process.env.CTE_NUMERO ?? Math.floor(Date.now() / 1000) % 999999999),
      municipioEnvio: municipio,
      municipioInicio: municipio,
      municipioFim: municipio
    },
    emitente: {
      cnpj: env('CTE_CNPJ'),
      inscricaoEstadual: env('CTE_IE'),
      razaoSocial: process.env.CTE_RAZAO ?? 'EMITENTE DE TESTE',
      endereco,
      crt: 3
    },
    tomador: { tipo: 'remetente', indicadorIE: 9 },
    remetente: { cpf: '12345678909', nome: nomeHomologacao, endereco },
    destinatario: { cpf: '12345678909', nome: nomeHomologacao, endereco },
    prestacao: { valorTotal: 100, valorReceber: 100 },
    imposto: { icms: { cst: '00', baseCalculo: 100, aliquota: 12, valor: 12 } },
    carga: {
      valor: 1000,
      produtoPredominante: 'MERCADORIA DE TESTE',
      quantidades: [{ unidade: '01', tipoMedida: 'PESO BRUTO', quantidade: 10 }]
    },
    documentos: {
      tipo: 'outros',
      itens: [{ tipo: '99', descricao: 'DECLARACAO DE TESTE', numero: '1', valor: 1000 }]
    },
    rodoviario: { rntrc: env('CTE_RNTRC') }
  };

  console.log('2) emissao');
  const emitido = await cte.transmitir(dados);
  console.log(emitido.codigoStatus, emitido.motivo, emitido.chaveAcesso, emitido.protocolo);
  writeFileSync(`${SAIDA}/${emitido.chaveAcesso}-cte.xml`, emitido.xmlProtocolado);

  console.log('3) consulta');
  console.log(await cte.consultarProtocolo(emitido.chaveAcesso));

  console.log('4) carta de correcao');
  const cce = await cte.cartaCorrecao({
    chaveAcesso: emitido.chaveAcesso,
    sequencia: 1,
    correcoes: [{ grupo: 'compl', campo: 'xObs', valor: 'CORRECAO DE TESTE' }]
  });
  writeFileSync(`${SAIDA}/${emitido.chaveAcesso}-cce.xml`, cce.xmlProtocolado);

  console.log('5) DACTE');
  writeFileSync(`${SAIDA}/${emitido.chaveAcesso}.pdf`, await cte.dacte(emitido.xmlProtocolado));

  console.log('6) cancelamento');
  const canc = await cte.cancelar({
    chaveAcesso: emitido.chaveAcesso,
    protocolo: emitido.protocolo,
    justificativa: 'TESTE DE HOMOLOGACAO DA LIB BRASIL-FISCAL'
  });
  writeFileSync(`${SAIDA}/${emitido.chaveAcesso}-canc.xml`, canc.xmlProtocolado);

  console.log(`ok. arquivos em ${SAIDA}/`);
}

main().catch((err: unknown) => {
  if (err instanceof SefazRejectError) console.error(`SEFAZ rejeitou: [${err.cStat}] ${err.xMotivo}`);
  else if (err instanceof CTeValidationError) console.error(err.campos);
  else console.error(err);
  process.exit(1);
});
```

Em `package.json`, dentro de `scripts`: `"homologacao": "tsx examples/homologacao.ts"`. Trocar `"version": "0.1.0"` por `"version": "0.2.0"`. Acrescentar `homologacao-saida` ao `.gitignore`.

- [ ] **Step 2: Reescrever o README**

Substituir o `README.md` inteiro por:

````markdown
# @brasil-fiscal/cte

Lib open-source em TypeScript para emissao de **CT-e (Conhecimento de Transporte Eletronico, modelo 57)** no Brasil. Parte do ecossistema [`@brasil-fiscal`](https://github.com/brasil-fiscal).

> **Status: 0.x.** Emissao, consulta, cancelamento, carta de correcao e DACTE do CT-e normal rodoviario, com testes automatizados contra os XSDs oficiais. Vira 1.0 depois da homologacao real na SEFAZ.

## O que cobre

- CT-e **normal** (`tpCTe` 0), servico **normal** (`tpServ` 0), modal **rodoviario**, leiaute **4.00**
- Status do servico, emissao (recepcao sincrona), consulta pela chave
- Cancelamento (110111) e carta de correcao (110110), com `procEventoCTe` montado
- DACTE em PDF, retrato A4, com codigo de barras e QR Code
- Tomador remetente, expedidor, recebedor, destinatario ou terceiro
- ICMS 00, 20, 40/41/51, 60, 90, outra UF e Simples Nacional; partilha com a UF de fim
- IBS/CBS (reforma tributaria) com tributacao integral, opcional
- Documentos transportados: NF-e (chave), NF modelo 01/04 e outros
- Todos os autorizadores: MG, MS, MT, PR, RS, SP, SVRS e SVSP

Ainda nao cobre: CT-e complementar/anulacao/substituicao, subcontratacao e redespacho, outros modais, CT-e OS, contingencia (EPEC/SVC) e outros eventos. Veja o [ROADMAP](ROADMAP.md).

## Instalacao

```bash
npm install @brasil-fiscal/cte
npm install pdfkit qrcode   # so para gerar o DACTE
```

Requer Node.js 18+ e o `xmllint` (libxml2) no sistema: todo XML passa pelo XSD oficial antes de ir para a SEFAZ. No macOS ja vem instalado; no Debian/Ubuntu, `apt install libxml2-utils`.

## Uso

```typescript
import { CTeCore } from '@brasil-fiscal/cte';
import { readFileSync } from 'node:fs';

const cte = CTeCore.create({
  pfx: readFileSync('./certificado.pfx'),
  senha: 'senha-do-certificado',
  ambiente: 'homologacao', // ou 'producao'
  uf: 'MT'                 // UF do emitente
});

await cte.statusServico(); // { online: true, codigoStatus: '107', ... }
```

### Emitir

```typescript
const cidade = { codigo: '5103403', nome: 'CUIABA', uf: 'MT' };
const endereco = {
  logradouro: 'RUA DAS FLORES', numero: '100', bairro: 'CENTRO',
  codigoMunicipio: '5103403', municipio: 'CUIABA', cep: '78005000', uf: 'MT'
};

const r = await cte.transmitir({
  identificacao: {
    cfop: '5353',
    naturezaOperacao: 'PRESTACAO DE SERVICO DE TRANSPORTE',
    serie: 1,
    numero: 123,
    municipioEnvio: cidade,
    municipioInicio: cidade,
    municipioFim: cidade
  },
  emitente: {
    cnpj: '11222333000181', inscricaoEstadual: '131234567',
    razaoSocial: 'TRANSPORTADORA LTDA', endereco, crt: 3
  },
  tomador: { tipo: 'remetente', indicadorIE: 1 },
  remetente: { cnpj: '44555666000109', inscricaoEstadual: '132000000', nome: 'LOJA LTDA', endereco },
  destinatario: { cpf: '12345678909', nome: 'JOAO DA SILVA', endereco },
  prestacao: { valorTotal: 1500, valorReceber: 1500, componentes: [{ nome: 'FRETE PESO', valor: 1500 }] },
  imposto: { icms: { cst: '00', baseCalculo: 1500, aliquota: 12, valor: 180 } },
  carga: {
    valor: 25000,
    produtoPredominante: 'ELETRONICOS',
    quantidades: [{ unidade: '01', tipoMedida: 'PESO BRUTO', quantidade: 1250 }]
  },
  documentos: { tipo: 'nfe', itens: [{ chave: '5126...' }] },
  rodoviario: { rntrc: '12345678' }
});

r.chaveAcesso;     // 44 digitos
r.protocolo;       // nProt
r.xmlProtocolado;  // cteProc: guarde este XML
```

A chave de acesso, o digito verificador, o QR Code e o autorizador sao calculados pela lib.

### Erros

| Erro | Quando | O que fazer |
|---|---|---|
| `CTeValidationError` | Entrada invalida (antes de montar o XML) | `err.campos` lista campo e motivo |
| `CTeSchemaError` | XML nao passou no XSD oficial | `err.erros` traz o elemento e a regra |
| `SefazRejectError` | A SEFAZ rejeitou | `err.cStat` e `err.xMotivo` |
| `CTeTimeoutError` | O envio passou do tempo limite | **Nao reenvie**: consulte `err.chaveAcesso` primeiro |

```typescript
try {
  await cte.transmitir(dados);
} catch (err) {
  if (err instanceof CTeTimeoutError) {
    const situacao = await cte.consultarProtocolo(err.chaveAcesso);
    // situacao.autorizado === true → ja foi autorizado, nao reenvie
  }
}
```

### Consultar, cancelar, corrigir e imprimir

```typescript
await cte.consultarProtocolo(chave); // { autorizado, cancelado, protocolo, ... }

await cte.cancelar({ chaveAcesso: chave, protocolo, justificativa: 'FRETE EMITIDO EM DUPLICIDADE' });

await cte.cartaCorrecao({
  chaveAcesso: chave,
  sequencia: 1, // 2 na segunda CC-e, e assim por diante
  correcoes: [{ grupo: 'compl', campo: 'xObs', valor: 'NOVA OBSERVACAO' }]
});

const pdf = await cte.dacte(r.xmlProtocolado);
```

## Homologacao

`npm run homologacao` roda o roteiro completo (status, emissao, consulta, CC-e, DACTE e cancelamento) com o seu certificado. Veja as variaveis no topo de `examples/homologacao.ts`.

## Desenvolvimento

```bash
npm install
npm test
npm run build
```

## Ecossistema @brasil-fiscal

| Pacote | Status | Descricao |
|--------|--------|-----------|
| [@brasil-fiscal/core](https://github.com/brasil-fiscal/core) | Estavel | Infraestrutura compartilhada |
| [@brasil-fiscal/nfe](https://github.com/brasil-fiscal/nfe) | Estavel | NF-e e NFC-e |
| **@brasil-fiscal/cte** | 0.x | CT-e (este pacote) |
| [@brasil-fiscal/mdfe](https://github.com/brasil-fiscal/mdfe) | Em desenvolvimento | MDF-e |

## Licenca

[MIT](LICENSE)
````

- [ ] **Step 3: Escrever o ROADMAP**

`ROADMAP.md`:

```markdown
# Roadmap — @brasil-fiscal/cte

## v0.2 — CT-e normal rodoviario

**Status:** Implementado; falta homologacao real.

- [x] Leiaute 4.00 do CT-e normal, servico normal, modal rodoviario
- [x] Validacao da entrada (zod) e do XML (XSD oficial PL_CTe_400_RTC)
- [x] Chave de acesso, QR Code e roteamento por autorizador (8 autorizadores)
- [x] Recepcao sincrona (gzip + base64), consulta, status do servico
- [x] Cancelamento e carta de correcao, com procEventoCTe
- [x] IBS/CBS com tributacao integral (opcional)
- [x] DACTE retrato A4
- [ ] Homologacao real (`npm run homologacao`) — criterio para a 1.0

## Proximas fases

- CT-e complementar, de anulacao e de substituicao (`tpCTe` 1, 2 e 3)
- Subcontratacao e redespacho (`tpServ` 1 a 4, `docAnt`)
- Rodoviario completo: ocorrencias (`occ`), veiculos, vale-pedagio
- Contingencia: EPEC, SVC-RS e SVC-SP
- Eventos: prestacao em desacordo, comprovante e insucesso de entrega, GTV
- Outros modais e multimodal; CT-e OS (modelo 67) e CT-e Simplificado
- DACTE paisagem
- CNPJ alfanumerico (depende do calculo de DV no @brasil-fiscal/core)
```

- [ ] **Step 4: Verificação final**

```bash
npx tsx --test 'tests/**/*.spec.ts'
npx tsc --noEmit -p tsconfig.json
npm run lint
npm run build
npm pack --dry-run | grep -E "schemas/cte_v4.00.xsd|dist/index.js"
```

Expected: todos os testes PASS (sem nenhum `skip`); `tsc` e `lint` sem erros; build ok; o `npm pack` lista `schemas/cte_v4.00.xsd` e `dist/index.js` (os XSDs precisam ir no pacote publicado, senão a validação quebra em quem instalar).

Se o `lint` acusar `explicit-function-return-type` em algum arrow function de teste, acrescentar o tipo de retorno (a regra vale para todo `.ts`).

- [ ] **Step 5: Checkpoint final (sem commit)** — mostrar ao usuário o `git status --short` completo e o resumo: o que foi implementado, quantos testes, e o próximo passo dele (rodar `npm run homologacao` com o certificado e, se passar, commitar e publicar).
