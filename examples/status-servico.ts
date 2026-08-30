/**
 * Smoke-test manual: consulta status do servico da SEFAZ (CT-e).
 *
 * Nao toca em nenhum documento real — e' o exemplo mais seguro pra validar
 * certificado, URL/UF configurada e SOAPAction contra a SEFAZ de verdade.
 *
 * Uso:
 *   cp .env.example .env   # preencher CTE_PFX_PATH, CTE_PFX_SENHA, CTE_UF
 *   npx tsx --env-file=.env examples/status-servico.ts
 *
 * (requer Node 20.6+ para --env-file; em versoes mais antigas, exporte as
 * variaveis manualmente antes de rodar o script)
 *
 * NUNCA commite o .env nem o .pfx (ja cobertos pelo .gitignore). Nunca cole
 * o conteudo do certificado ou a senha em um chat, issue ou log.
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

  console.log(`Consultando status do servico de CT-e (${uf}, ${ambiente})...`);
  const result = await cte.statusServico();

  console.log('Resultado:', {
    codigoStatus: result.codigoStatus,
    motivo: result.motivo,
    emOperacao: result.emOperacao,
    tempoMedioResposta: result.tempoMedioResposta
  });
}

main().catch((err) => {
  console.error('Falha ao consultar status do servico:', err.message);
  process.exitCode = 1;
});
