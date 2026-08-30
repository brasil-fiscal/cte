/**
 * Smoke-test manual: consulta um CT-e por chave de acesso.
 *
 * Uso:
 *   cp .env.example .env
 *   # preencher CTE_PFX_PATH, CTE_PFX_SENHA, CTE_UF, CTE_CHAVE_ACESSO
 *   # (a chave precisa ser de um CT-e real emitido no mesmo ambiente/UF)
 *   npx tsx --env-file=.env examples/consultar-cte.ts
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
  const chaveAcesso = requireEnv('CTE_CHAVE_ACESSO');
  const ambiente = (process.env.CTE_AMBIENTE ?? 'homologacao') as CTeAmbiente;

  if (ambiente === 'producao') {
    console.warn('ATENCAO: rodando contra AMBIENTE DE PRODUCAO da SEFAZ.');
  }

  const cte = CTeCore.create({
    pfx: readFileSync(pfxPath),
    senha,
    ambiente,
    uf
  });

  console.log(`Consultando CT-e ${chaveAcesso} (${ambiente})...`);
  const result = await cte.consultar(chaveAcesso);

  console.log('Resultado:', result);
}

main().catch((err) => {
  console.error('Falha ao consultar CT-e:', err.message);
  process.exitCode = 1;
});
