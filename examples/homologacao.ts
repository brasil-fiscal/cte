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
