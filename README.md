# @brasil-fiscal/cte

Lib open-source em TypeScript para emissao de **CTe (Conhecimento de Transporte Eletronico)** no Brasil. Parte do ecossistema [`@brasil-fiscal`](https://github.com/brasil-fiscal).

> **Status: Em desenvolvimento.** Implementados: `statusServico()`, `consultar()`, `desacordo.registrar/cancelar()` e `distribuicaoPorNSU()`. **Validados contra a SEFAZ real** (homologacao e/ou producao): `statusServico`, `consultar` e `distribuicaoPorNSU`. `desacordo` ainda nao foi testado contra a SEFAZ real (tem efeito colateral — registra um evento de verdade). Transmissao, cancelamento do CT-e e carta de correcao ainda nao implementados — ver [PLANO.md](PLANO.md).

## Instalacao

```bash
npm install @brasil-fiscal/cte
```

## O que eh o CTe?

O CTe (modelo 57) eh o documento fiscal eletronico que registra prestacoes de servicos de transporte. Ele substitui diversos documentos em papel (CTRC, Nota Fiscal de Servico de Transporte, etc.) e eh obrigatorio para transportadoras no Brasil.

## Estrutura planejada

```typescript
import { CTeCore } from '@brasil-fiscal/cte';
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
```

A tabela de UFs/URLs em `src/shared/constants/cte-urls.ts` ainda e' parcial
(ver PLANO.md) — rode `status-servico.ts` primeiro pra validar UF, certificado
e webservice antes de qualquer coisa que dependa de uma chave de CT-e real.

**Nunca** commite `.env` nem o `.pfx`, e nunca cole conteudo de certificado,
senha ou dados de clientes reais em chat, issue ou log — ja cobertos pelo
`.gitignore`.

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
