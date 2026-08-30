/**
 * Exemplo: gera o PDF do DACTE a partir de um XML de CT-e autorizado
 * (o mesmo XML retornado por `consultar()` ou pelos documentos de
 * `distribuicaoPorNSU()`).
 *
 * Requer `pdfkit` instalado: npm install pdfkit
 *
 * Uso:
 *   npx tsx examples/gerar-dacte.ts caminho/para/cte-autorizado.xml
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { CTeCore } from '../src';

async function main(): Promise<void> {
  const xmlPath = process.argv[2];
  if (!xmlPath) {
    throw new Error('Uso: npx tsx examples/gerar-dacte.ts caminho/para/cte-autorizado.xml');
  }

  const xml = readFileSync(xmlPath, 'utf-8');

  // dacte() nao depende de certificado/SEFAZ — so' precisa do XML autorizado.
  // Passamos um Buffer vazio pra satisfazer CTeCoreConfig; nenhum use case de
  // rede e' chamado neste exemplo.
  const cte = CTeCore.create({
    pfx: Buffer.alloc(0),
    senha: '',
    ambiente: 'homologacao',
    uf: 'PE'
  });

  const pdf = await cte.dacte(xml);
  const outPath = xmlPath.replace(/\.xml$/i, '.pdf');
  writeFileSync(outPath, pdf);
  console.log(`DACTE gerado em: ${outPath}`);
}

main().catch((err) => {
  console.error('Falha ao gerar DACTE:', err.message);
  process.exitCode = 1;
});
