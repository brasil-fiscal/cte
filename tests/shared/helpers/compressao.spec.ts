import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { gzipBase64 } from '@cte/shared/helpers/compressao';

describe('gzipBase64', () => {
  it('compacta em gzip e codifica em base64, preservando UTF-8', () => {
    const xml = '<CTe><xNome>São João & Cia</xNome></CTe>';
    const b64 = gzipBase64(xml);
    assert.match(b64, /^[A-Za-z0-9+/]+=*$/);
    assert.equal(gunzipSync(Buffer.from(b64, 'base64')).toString('utf-8'), xml);
  });
});
