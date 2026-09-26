import { gzipSync } from 'node:zlib';

/** A recepcao sincrona do CT-e 4.00 recebe o XML compactado em gzip e codificado em base64. */
export function gzipBase64(xml: string): string {
  return gzipSync(Buffer.from(xml, 'utf-8'), { level: 9 }).toString('base64');
}
