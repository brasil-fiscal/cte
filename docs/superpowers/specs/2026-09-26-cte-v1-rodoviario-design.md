# @brasil-fiscal/cte v1 — CT-e normal, modal rodoviário

**Data:** 2026-09-26
**Status:** Aprovado em conversa; aguardando revisão da spec escrita

## Objetivo

Transformar o esqueleto atual do `@brasil-fiscal/cte` (entidades básicas e um
`CTeCore` vazio) em uma lib que emite, consulta, cancela, corrige e imprime um
**CT-e normal (modelo 57) do modal rodoviário**, o caso mais comum do mercado.

**Público:** usuários gerais da lib, não um cliente específico.

**Critério de sucesso:** um CT-e normal de uma transportadora rodoviária típica
é autorizado em homologação, sem que o usuário precise mexer no XML, e o DACTE
sai em PDF a partir do XML autorizado.

## Referências

- `nfephp-org/sped-cte` (PHP, atualizado em 2026-09-11), usado como fonte de:
  - `storage/wscte_4.00_mod57.xml`, com as URLs dos webservices por autorizador
  - `storage/autorizadores.json`, com o mapa UF → autorizador
  - `schemes/PL_CTe_400_RTC`, com os XSDs oficiais 4.00 e os grupos IBS/CBS
  - `storage/MOC_CTe_Anexo I_Leiaute e Regras de Validação_v4.00.pdf`
  - `storage/MOC_CTe_Anexo II_DACTE_v4.00.pdf`
- NT 2025.001 do CT-e (Reforma Tributária) e Ato Técnico Conjunto RFB/CGIBS
  nº 1/2026, que suspendeu a rejeição por ausência de IBS/CBS para
  "implementação futura".
- O pacote `@brasil-fiscal/nfe` como molde de arquitetura, convenções, builder,
  validação XSD e gerador de PDF.

## Escopo

### Entra na v1

| Operação | Webservice |
|---|---|
| Status do serviço | `CTeStatusServicoV4` |
| Emissão (autorização síncrona) | `CTeRecepcaoSincV4` |
| Consulta de protocolo pela chave | `CTeConsultaV4` |
| Cancelamento (evento 110111) | `CTeRecepcaoEventoV4` |
| Carta de correção (evento 110110) | `CTeRecepcaoEventoV4` |
| DACTE em PDF, retrato A4 | local |
| Validação XSD antes de todo envio | local (`xmllint`) |

### Fica fora da v1

- **Inutilização:** o serviço não existe no CT-e 4.00.
- **Tipos de CT-e:** complementar, anulação e substituição (`tpCTe` 1, 2 e 3).
- **Tipos de serviço:** subcontratação, redespacho e redespacho intermediário
  (`tpServ` 1 a 4), que trazem documentos anteriores (`docAnt`).
- **Rodoviário:** ocorrência (`occ`), veículos e vale-pedágio.
- **Modais e outros modelos:** aéreo, aquaviário, ferroviário, dutoviário,
  multimodal, CT-e Simplificado, CT-e OS (modelo 67) e GTV-e.
- **Contingência:** EPEC, SVC-RS e SVC-SP.
- **Outros eventos:** prestação em desacordo, comprovante e insucesso de
  entrega, e os demais.
- **DACTE:** paisagem, simplificado e comprovante de entrega destacável.

## Arquitetura

Abordagem escolhida: **CT-e sobre o `core`, sem mudar o `core`**. O validador XSD, o Code128 e a base do PDF são copiados do `nfe` e
adaptados. Não se extrai nada do `nfe` agora.

**Motivo:** o `nfe` é estável (1,9 mil downloads/mês), o `core` é symlink no
`nfe` e 7 testes do `nfe` já falham. Extrair infraestrutura agora mexeria em
pacote estável antes de entregar o CT-e.

**Regra para depois:** quando o MDF-e for feito e o validador XSD e o Code128
existirem em três cópias, aí se extrai o que for comum para o `core`.

### Estrutura

```
cte/
  schemas/                   XSDs PL_CTe_400_RTC (copiados do sped-cte)
  examples/homologacao.ts    script para emissão real em homologação
  src/
    core/CTeCore.ts          fachada
    domain/entities/         CTe, Emitente, Tomador, Remetente, Expedidor,
                             Recebedor, Destinatario, Prestacao, Imposto,
                             Carga, DocumentoTransportado, ModalRodoviario
    domain/schemas/          validação de entrada (zod v4, import 'zod/v4')
    application/use-cases/   TransmitCTeUseCase, ConsultaProtocoloUseCase,
                             StatusServicoUseCase, CancelaCTeUseCase,
                             CartaCorrecaoUseCase, GerarDacteUseCase
    infra/xml/               builder do XML, dividido por grupo
    infra/schema/            XsdSchemaValidator (cópia adaptada do nfe)
    infra/sefaz/             envelopes SOAP, gzip+base64 da recepção síncrona,
                             parsers de retorno
    infra/dacte/             DacteGenerator (pdfkit), Code128, QR Code
    shared/constants/        URLs por autorizador, mapa UF → autorizador
    shared/errors/           CTeError e subclasses
```

As entidades atuais do esqueleto (`CTe`, `Emitente`, `Remetente`,
`Destinatario`, `Carga`) são **substituídas**: não cobrem tomador, expedidor,
recebedor nem imposto.

Convenções iguais às do `nfe`: TypeScript strict, return types explícitos, use
case com método único `execute()` e testes em `tests/` espelhando `src/`.

### O `core` não muda

Correção feita ao escrever o plano: o `DefaultXmlSigner` do `core` **já aceita**
a lista de elementos assináveis pelo construtor, e isso já está publicado na
1.6.0 (conferido no tarball do npm). O padrão já inclui `infCte`/`CTe`.

- O `cte` instancia o signer com `{ elementName: 'infCte', parentElement: 'CTe' }`
  e `{ elementName: 'infEvento', parentElement: 'eventoCTe' }`.
- Nenhuma mudança e nenhuma versão nova do `core`; o `nfe` não é tocado.

### Dependências

- **Runtime:** `@brasil-fiscal/core` (^1.6.0) e `zod` (^4, alinhado com o `nfe`;
  o esqueleto hoje não usa zod).
- **peerDependencies opcionais:** `pdfkit` e `qrcode`, para o DACTE (igual ao `nfe`).
- **Sistema:** `xmllint`, exigido só para a validação XSD (igual ao `nfe`).

## API pública

```typescript
const cte = CTeCore.create({
  pfx, senha,
  ambiente: 'homologacao',   // ou 'producao'
  uf: 'MT'
  // opcionais: xmlSigner, transport, certificate, schemaValidator
});

await cte.statusServico();
// → { online, codigoStatus, motivo, tempoMedio? }

const r = await cte.transmitir({
  identificacao, emitente, tomador, remetente, expedidor?, recebedor?,
  destinatario, prestacao, imposto, carga, documentos, rodoviario,
  observacoes?, autorizadosXml?, responsavelTecnico?
});
// → { autorizada, protocolo?, chaveAcesso, codigoStatus, motivo,
//     xmlProtocolado?, dataAutorizacao? }

await cte.consultarProtocolo(chaveAcesso);
await cte.cancelar({ chaveAcesso, protocolo, justificativa });
await cte.cartaCorrecao({
  chaveAcesso, sequencia,
  correcoes: [{ grupo, campo, valor, numeroItem? }]
});
// eventos → { sucesso, codigoStatus, motivo, protocolo?, xmlProtocolado? }

const pdf: Buffer = await cte.dacte(r.xmlProtocolado!);
```

A fachada calcula a chave de acesso, o dígito verificador, o QR Code e a URL do
autorizador. Nenhum desses detalhes é exposto a quem usa.

Os tipos de resultado seguem a forma dos tipos do `nfe` (`TransmitResult`,
`EventoResult`). A diferença é que `xmlProtocolado` nos eventos já traz o
`procEventoCTe` montado.

## Cobertura do XML (leiaute 4.00)

| Grupo | O que entra |
|---|---|
| `ide` | `tpEmis=1`, `tpCTe=0`, `tpServ=0`, `modal=01`, CFOP, `natOp`, municípios de envio/início/fim, `indIEToma`, `toma3` (remetente/expedidor/recebedor/destinatário) **ou** `toma4` (terceiro, com endereço) |
| `compl` | `xObs`, `ObsCont`, `ObsFisco` |
| `emit` | CNPJ/CPF, IE, nomes, endereço, `CRT` |
| `rem`, `exped`, `receb`, `dest` | CNPJ ou CPF, IE, nome, endereço, e-mail e telefone opcionais |
| `vPrest` | `vTPrest`, `vRec`, `Comp[]` (`xNome`, `vComp`) |
| `imp` | ICMS **00, 20, 45, 60, 90, OutraUF, SN**; `vTotTrib`; `infAdFisco`; `ICMSUFFim` |
| `imp/IBSCBS` | Opcional. Tributação integral, com o formato de entrada igual ao do `nfe`; `vTotDFe` preenchido quando o grupo existir |
| `infCTeNorm/infCarga` | `vCarga`, `proPred`, `xOutCat`, `infQ[]` (`cUnid`, `tpMed`, `qCarga`) |
| `infCTeNorm/infDoc` | `infNFe[]` (chave), `infNF[]` (modelo 01/04), `infOutros[]` |
| `infCTeNorm/infModal` | `rodo` com `RNTRC` |
| `autXML` | Até 10 (CNPJ ou CPF) |
| `infRespTec` | Com `hashCSRT`, igual ao `nfe` |
| `infCTeSupl` | `qrCodCTe`, gerado automaticamente |

**Decisão sobre IBS/CBS:** o grupo entra **opcional** e a validação é contra o
schema RTC. Hoje ele não é obrigatório, porque a rejeição foi suspensa pelo Ato
Técnico Conjunto RFB/CGIBS nº 1/2026, mas está previsto que volte a ser
exigido. Quem não precisa simplesmente não preenche.

## Fluxo de emissão

1. **Validação da entrada (zod).** Um campo faltando ou num formato errado gera
   `CTeValidationError`, que lista os campos com problema. Nada é enviado.
2. **Chave de acesso.** São 44 dígitos: cUF, AAMM, CNPJ/CPF, modelo 57, série,
   número, `tpEmis`, `cCT` aleatório de 8 dígitos e DV módulo 11. O
   `Id="CTe{chave}"` vai no `infCte`.
3. **Montagem do XML** do `infCte`.
4. **Assinatura** do `infCte` com o signer do `core`.
5. **QR Code.** Insere o `infCTeSupl`, com a URL base vinda da tabela do
   autorizador (serviço `QRCode` do `wscte_4.00_mod57.xml`). O formato exato
   dos parâmetros é conferido no MOC antes da implementação.
6. **Validação XSD** com `xmllint`. Se falhar, gera `CTeSchemaError` com as
   mensagens do `xmllint`. Nada é enviado.
7. **Envio.** O XML do `CTe` vai compactado (**gzip + base64**) no
   `cteDadosMsg` da `CTeRecepcaoSincV4` do autorizador da UF do emitente.
8. **Retorno.** Faz o parse do `retCTe`. Com `cStat` 100, junta o XML assinado e
   o `protCTe` no `cteProc` e devolve em `xmlProtocolado`.

### Autorizadores

Mapa UF → autorizador copiado do `autorizadores.json`:

- **Autorizador próprio:** MG, MS, MT, PR, RS e SP.
- **SVSP:** AP, PE e RR.
- **SVRS:** os demais.

As URLs de homologação e produção de cada um vêm do `wscte_4.00_mod57.xml`.

### Erros

- **Rejeição da SEFAZ lança `SefazRejectError`** (do `core`), com `cStat`,
  `xMotivo` e `uf`. Correção feita ao escrever o plano: a spec dizia "igual ao
  `nfe`, rejeição volta como resultado", mas o `nfe` na verdade **lança**
  `SefazRejectError` na emissão e nos eventos. Vale a consistência do
  ecossistema: quem já usa o `nfe` trata a rejeição do CT-e do mesmo jeito.
- **Exceção só para falha de entrada, schema, rede, TLS ou certificado.** Todas
  estendem `CTeError`; as de transporte e certificado vêm do `core`.
- **Timeout no envio:** a lib **não reenvia sozinha**. Lança
  `CTeTimeoutError`, que informa a chave de acesso, e quem chama decide se
  consulta pela `consultarProtocolo(chave)` antes de reemitir. O README orienta
  isso, porque reenviar às cegas pode gerar CT-e duplicado (cStat 204).

### Eventos

Cancelamento (110111) e CC-e (110110):

1. monta o `eventoCTe` com `infEvento` e `Id="ID{tpEvento}{chave}{nSeqEvento}"`;
2. assina o `infEvento`;
3. valida contra o XSD do evento;
4. envia para `CTeRecepcaoEventoV4`;
5. faz o parse do `retEventoCTe`;
6. monta o `procEventoCTe`.

A CC-e do CT-e corrige por **grupo e campo** (`infCorrecao`: `grupoAlterado`,
`campoAlterado`, `valorAlterado`, `nroItemAlterado`). Não é texto livre como na
NF-e.

**Status e consulta** não são assinados: a lib só monta o XML e faz a chamada
SOAP.

## DACTE

`cte.dacte(xml)` devolve o PDF num `Buffer`, em **retrato A4**, seguindo o
Anexo II do MOC 4.00. O layout usa o `DanfeGenerator` do `nfe` como molde para
pdfkit.

**Blocos:**
- emitente, modal, número, série, data e chave com **Code128**
- **QR Code** e protocolo de autorização
- CFOP e natureza, início e fim da prestação
- remetente, destinatário, expedidor, recebedor e tomador
- produto predominante, valor da carga e quantidades
- componentes do valor da prestação e ICMS
- documentos transportados (chaves)
- dados do rodoviário (RNTRC)
- observações

**Marcas d'água:** em homologação, "SEM VALOR FISCAL". Se o XML não tiver
protocolo, "CT-e NÃO AUTORIZADO", e o PDF é gerado mesmo assim, para
pré-visualização.

**Dependências:** `pdfkit` e `qrcode` são peerDependencies opcionais. Se
faltarem, a lib lança um `CTeError` com a instrução de instalação.

## Testes

Usam `node:test` via `tsx`, igual ao `nfe`.

**Unitários:**
- chave de acesso e DV
- QR Code
- gzip/base64
- mapa UF → autorizador e URLs
- cada grupo do builder: `toma3`, `toma4`, cada CST de ICMS, `ICMSUFFim`,
  IBS/CBS, cada tipo de documento, `autXML`, `infRespTec`
- validação zod da entrada

**Contra o XSD:** todo XML gerado nos testes do builder e dos eventos passa pelo
`xmllint` com o schema oficial. É o teste que garante que a SEFAZ não vai
rejeitar por estrutura.

**Transporte:** usa um `SefazTransport` falso, injetado. Os parsers de retorno
são testados com fixtures de XML real da SEFAZ, anonimizados, para
autorização, rejeição, consulta, status e evento. Nenhum teste chama a SEFAZ.

**DACTE:** gera o PDF a partir de um `cteProc` de exemplo e confere que o
cabeçalho é `%PDF` e que o texto extraído contém a chave, os participantes e o
valor da prestação.

**Homologação real:** é o critério de conclusão, mas não é automatizada. O
`examples/homologacao.ts` emite, consulta, faz CC-e, cancela e gera o DACTE com
o certificado de quem roda. O dono do projeto roda com o próprio certificado.

## Publicação e documentação

- **Versão do `cte`:** sai como `0.x` até passar em homologação real, e vira
  `1.0.0` depois disso.
- **README e ROADMAP do `cte`:** reescritos para dizer só o que existe. O
  roadmap lista as fases seguintes (tipos de CT-e, `tpServ`, contingência,
  outros eventos, outros modais, CT-e OS).
- **README de perfil da org e tabela do ecossistema:** o CT-e passa de "Em
  desenvolvimento" para o status real quando publicado.
- **Commits:** ficam com o dono do projeto, que revisa antes de subir.

## Riscos

- **Formato do QR Code e do `cteDadosMsg` compactado:** conferir no MOC e no
  sped-cte antes de implementar; é o tipo de detalhe que só a homologação
  confirma.
- **`xmllint` com os XSDs RTC:** se algum `include`/`import` do pacote não
  resolver localmente, ajustar os caminhos na cópia dos schemas.
- **Diferenças entre autorizadores:** SOAP 1.2 é comum a todos, mas MG e PR
  historicamente têm particularidades. Fica registrado como risco a validar na
  homologação.
