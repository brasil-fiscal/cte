import type { SefazRequest, SefazResponse, SefazTransport } from '@brasil-fiscal/core';

export type TransportFake = SefazTransport & { readonly enviados: SefazRequest[] };

/** Transporte que nao sai da maquina: registra o pedido e devolve o que o responder mandar. */
export function transportFake(
  responder: string | Error | ((req: SefazRequest) => string)
): TransportFake {
  const enviados: SefazRequest[] = [];
  return {
    enviados,
    async send(req: SefazRequest): Promise<SefazResponse> {
      enviados.push(req);
      if (responder instanceof Error) throw responder;
      const xml = typeof responder === 'function' ? responder(req) : responder;
      return { xml, statusCode: 200 };
    }
  };
}

/** Conteudo do <cteDadosMsg> do envelope enviado. */
export function dadosDoEnvelope(req: SefazRequest): string {
  const m = req.xml.match(/<cteDadosMsg[^>]*>([\s\S]*)<\/cteDadosMsg>/);
  if (!m) throw new Error('envelope sem cteDadosMsg');
  return m[1];
}
