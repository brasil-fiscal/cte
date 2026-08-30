# @brasil-fiscal/cte

Lib open-source em TypeScript para emissao de **CTe (Conhecimento de Transporte Eletronico)** no Brasil. Parte do ecossistema [`@brasil-fiscal`](https://github.com/brasil-fiscal).

> **Status: Em desenvolvimento.** Implementados: `statusServico()`, `consultar()`, `desacordo.registrar/cancelar()`, `distribuicaoPorNSU()` e `dacte()` (geracao de PDF). **Validados contra a SEFAZ real** (homologacao e/ou producao): `statusServico`, `consultar` e `distribuicaoPorNSU`. `desacordo` ainda nao foi testado contra a SEFAZ real (tem efeito colateral — registra um evento de verdade). Transmissao, cancelamento do CT-e e carta de correcao ainda nao implementados — ver [PLANO.md](PLANO.md).
>
> Publicado como [`@autohubs/lib-cte`](https://www.npmjs.com/package/@autohubs/lib-cte) — fork deste repositorio com os use cases de consulta implementados, ja' que `@brasil-fiscal/cte` (pacote oficial) ainda nao os publica.

## Instalacao

```bash
npm install @autohubs/lib-cte
```

## O que eh o CTe?

O CTe (modelo 57) eh o documento fiscal eletronico que registra prestacoes de servicos de transporte. Ele substitui diversos documentos em papel (CTRC, Nota Fiscal de Servico de Transporte, etc.) e eh obrigatorio para transportadoras no Brasil.

## Estrutura planejada

```typescript
import { CTeCore } from '@autohubs/lib-cte';
import { readFileSync } from 'node:fs';

const cte = CTeCore.create({
  pfx: readFileSync('./certificado.pfx'),
  senha: 'senha-do-certificado',
  ambiente: 'homologacao',
  uf: 'MT'
});

await cte.statusServico();
await cte.consultar('chave-44-digitos');
await cte.desacordo.registrar({ chaveAcesso, cnpjTomador, justificativa });
await cte.distribuicaoPorNSU(cnpj); // lista documentos de interesse do CNPJ, paginando por NSU

// Gera o PDF do DACTE a partir do XML autorizado (requer `npm install pdfkit`).
// `consultar()` retorna so' status/protocolo, nao o XML completo — o XML vem
// de `distribuicaoPorNSU()` (documentos[].xml) ou do seu proprio armazenamento.
const dist = await cte.distribuicaoPorNSU(cnpj);
const xmlAutorizado = dist.documentos[0].xml;
const pdfBuffer = await cte.dacte(xmlAutorizado);

// TODO: Em desenvolvimento
// await cte.transmitir({ ... });
// await cte.cancelar({ ... }); // cancelamento do CT-e (documento)
```

## Validando contra a SEFAZ real

Os scripts em [`examples/`](examples/) sao smoke-tests manuais para rodar com um
certificado A1 de verdade contra a SEFAZ (recomendado: ambiente de
homologacao). Copie `.env.example` para `.env`, preencha os dados e rode:

```bash
npx tsx --env-file=.env examples/status-servico.ts   # mais seguro, nao toca em documento real
npx tsx --env-file=.env examples/consultar-cte.ts    # precisa de uma chave real
npx tsx --env-file=.env examples/distribuicao.ts     # lista documentos do CNPJ por NSU, so' leitura
npx tsx --env-file=.env examples/desacordo.ts --confirmar  # registra evento REAL — ver avisos no arquivo
npx tsx examples/gerar-dacte.ts caminho/para/cte.xml # gera PDF a partir de um XML ja' salvo, sem SEFAZ
```

A tabela de UFs/URLs em `src/shared/constants/cte-urls.ts` ainda e' parcial
(ver PLANO.md) — rode `status-servico.ts` primeiro pra validar UF, certificado
e webservice antes de qualquer coisa que dependa de uma chave de CT-e real.

**Nunca** commite `.env` nem o `.pfx`, e nunca cole conteudo de certificado,
senha ou dados de clientes reais em chat, issue ou log — ja cobertos pelo
`.gitignore`.

## Geracao de DACTE (PDF)

`cte.dacte(xmlAutorizado)` gera o PDF do DACTE (Documento Auxiliar do CT-e) a
partir do XML ja' autorizado — nao faz nenhuma chamada de rede. Requer
`pdfkit` instalado como dependencia opcional (`npm install pdfkit`), igual ao
padrao do `@brasil-fiscal/nfe` para o DANFE.

**Cobertura atual**: layout completo pro **modal rodoviario** (o mais comum
no Brasil) — emitente, remetente/destinatario, expedidor/recebedor, tomador
do servico, carga, componentes do valor da prestacao, informacoes do
imposto (ICMS00/20/45/60/90/OutraUF/Simples Nacional), documentos
originarios e dados especificos do modal rodoviario (RNTRC, veiculo,
motorista). Os demais modais (aereo, aquaviario, ferroviario, dutoviario,
multimodal) tem os campos gerais mas nao a secao especifica de cada modal —
contribuicoes bem-vindas.

O layout foi desenhado a partir do Manual de Orientacao do DACTE (v1.01) e
validado visualmente contra um DACTE real — nao e' pixel-perfect da imagem
oficial (que so' existe como grafico no PDF do manual, sem estar em nenhum
formato consumivel por texto), mas contem e organiza todos os campos
obrigatorios do modal rodoviario.

## Entidades disponiveis

| Entidade | Descricao |
|----------|-----------|
| `CTe` | Documento principal com identificacao, emitente, remetente, destinatario, carga |
| `EmitenteProps` | Dados da transportadora emitente |
| `RemetenteProps` | Dados de quem envia a carga |
| `DestinatarioProps` | Dados de quem recebe a carga |
| `CargaProps` | Informacoes da carga (valor, peso, volumes) |

## Dependencias

- [`@brasil-fiscal/core`](https://github.com/brasil-fiscal/core) — certificado digital, assinatura XML, transporte mTLS

## Ecossistema @brasil-fiscal

| Pacote | Status | Descricao |
|--------|--------|-----------|
| [@brasil-fiscal/core](https://github.com/brasil-fiscal/core) | Estavel | Infraestrutura compartilhada |
| [@brasil-fiscal/nfe](https://github.com/brasil-fiscal/nfe) | Estavel | NFe e NFC-e |
| **@brasil-fiscal/cte** | Em desenvolvimento | CTe (este pacote) |
| [@brasil-fiscal/mdfe](https://github.com/brasil-fiscal/mdfe) | Em desenvolvimento | MDFe |

## Requisitos

- Node.js >= 18
- Certificado digital A1 (.pfx ou .p12)
- OpenSSL instalado

## Contribuindo

Contribuicoes sao muito bem-vindas, especialmente para implementar os use cases de transmissao, consulta e cancelamento.

## Licenca

[MIT](LICENSE)
