/**
 * Smoke-test manual: registra o evento "Prestacao do Servico em Desacordo"
 * (tpEvento 610110) para um CT-e real.
 *
 * ATENCAO — diferente de status-servico.ts e consultar-cte.ts, este script
 * TEM EFEITO COLATERAL REAL: registra um evento vinculado ao CT-e, visivel
 * pelo transportador e pela SEFAZ, e so' pode ser cancelado dentro do prazo
 * legal. So' rode isso:
 *   1. Em ambiente de homologacao (CTE_AMBIENTE=homologacao), nunca direto em
 *      producao sem ter validado antes;
 *   2. Contra uma chave de CT-e que voce' tem autorizacao para testar;
 *   3. Passando --confirmar explicitamente (guarda contra execucao acidental).
 *
 * Uso:
 *   cp .env.example .env
 *   # preencher CTE_PFX_PATH, CTE_PFX_SENHA, CTE_UF, CTE_CHAVE_ACESSO
 *   # e a variavel CTE_CNPJ_TOMADOR (CNPJ de quem esta' registrando o evento)
 *   npx tsx --env-file=.env examples/desacordo.ts --confirmar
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
  if (!process.argv.includes('--confirmar')) {
    throw new Error(
      'Este script registra um evento REAL vinculado a um CT-e. ' +
        'Rode novamente com --confirmar apos revisar os avisos no topo do arquivo.'
    );
  }

  const pfxPath = requireEnv('CTE_PFX_PATH');
  const senha = requireEnv('CTE_PFX_SENHA');
  const uf = requireEnv('CTE_UF').toUpperCase();
  const chaveAcesso = requireEnv('CTE_CHAVE_ACESSO');
  const cnpjTomador = requireEnv('CTE_CNPJ_TOMADOR');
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

  console.log(`Registrando Desacordo para o CT-e ${chaveAcesso} (${ambiente})...`);
  const result = await cte.desacordo.registrar({
    chaveAcesso,
    cnpjTomador,
    justificativa: 'Smoke-test manual de validacao da lib @brasil-fiscal/cte'
  });

  console.log('Resultado:', result);
}

main().catch((err) => {
  console.error('Falha ao registrar Desacordo:', err.message);
  process.exitCode = 1;
});
