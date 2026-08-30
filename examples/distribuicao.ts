/**
 * Smoke-test manual: lista CT-e's e demais documentos de interesse do CNPJ
 * via o Ambiente Nacional (CTeDistribuicaoDFe), paginando por NSU.
 *
 * Nao toca em nenhum documento real — e' seguro rodar em produção ou
 * homologacao. Diferente de statusServico/consultarCTe (que sao por UF), a
 * Distribuicao de DF-e e' um servico nacional unico por ambiente.
 *
 * Uso:
 *   cp .env.example .env
 *   # preencher CTE_PFX_PATH, CTE_PFX_SENHA, CTE_UF, CTE_AMBIENTE
 *   # e a variavel CTE_CNPJ_TOMADOR (CNPJ que vai receber os documentos)
 *   npx tsx --env-file=.env examples/distribuicao.ts
 *
 * NUNCA commite o .env nem o .pfx. Nunca cole o conteudo do certificado,
 * a senha ou dados de clientes reais em um chat, issue ou log publico.
 */
import { readFileSync } from 'node:fs';
import { CTeCore, CTeAmbiente } from '../src';

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Variavel de ambiente ${name} nao definida (ver .env.example)`);
  }
  return value;
}

async function main(): Promise<void> {
  const pfxPath = requireEnv('CTE_PFX_PATH');
  const senha = requireEnv('CTE_PFX_SENHA');
  const uf = requireEnv('CTE_UF').toUpperCase();
  const cnpj = requireEnv('CTE_CNPJ_TOMADOR');
  const ambiente = (process.env.CTE_AMBIENTE ?? 'homologacao') as CTeAmbiente;
  const ultNSU = process.env.CTE_ULT_NSU ?? '0';

  if (ambiente === 'producao') {
    console.warn('ATENCAO: rodando contra AMBIENTE DE PRODUCAO da SEFAZ.');
  }

  const cte = CTeCore.create({
    pfx: readFileSync(pfxPath),
    senha,
    ambiente,
    uf
  });

  console.log(`Consultando documentos de interesse do CNPJ ${cnpj} a partir do NSU ${ultNSU} (${ambiente})...`);
  const result = await cte.distribuicaoPorNSU(cnpj, ultNSU);

  console.log('cStat:', result.cStat, '-', result.xMotivo);
  console.log('ultNSU:', result.ultNSU, '| maxNSU:', result.maxNSU);
  console.log(`Documentos retornados: ${result.documentos.length}`);

  for (const doc of result.documentos) {
    console.log(`- NSU ${doc.nsu} (${doc.schema}): ${doc.xml.slice(0, 120)}...`);
  }

  if (result.ultNSU !== result.maxNSU) {
    console.log(
      `\nHa mais documentos disponiveis. Rode de novo com CTE_ULT_NSU=${result.ultNSU} para paginar.`
    );
  }
}

main().catch((err) => {
  console.error('Falha ao consultar distribuicao:', err.message);
  process.exitCode = 1;
});
