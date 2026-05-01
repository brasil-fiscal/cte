# @brasil-fiscal/cte

Lib open-source em TypeScript para emissao de **CTe (Conhecimento de Transporte Eletronico)** no Brasil. Parte do ecossistema [`@brasil-fiscal`](https://github.com/brasil-fiscal).

> **Status: Em desenvolvimento.** Entidades base e estrutura criadas. Use cases e transmissao ainda nao implementados.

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

// TODO: Em desenvolvimento
// await cte.transmitir({ ... });
// await cte.consultar('chave-44-digitos');
// await cte.cancelar({ ... });
```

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
