const NS = 'http://www.portalfiscal.inf.br/cte';

/** Envelope SOAP 1.2 como a SEFAZ devolve (prefixo configuravel). */
export function respostaSoap(corpo: string, prefixo = 'soap'): string {
  return (
    '<?xml version="1.0" encoding="utf-8"?>' +
    `<${prefixo}:Envelope xmlns:${prefixo}="http://www.w3.org/2003/05/soap-envelope">` +
    `<${prefixo}:Body><cteResult xmlns="${NS}/wsdl">${corpo}</cteResult>` +
    `</${prefixo}:Body></${prefixo}:Envelope>`
  );
}

export function protCTe(chave: string, digVal = 'AAAAAAAAAAAAAAAAAAAAAAAAAAA='): string {
  return (
    '<protCTe versao="4.00"><infProt Id="CTe151260000000001"><tpAmb>2</tpAmb>' +
    `<verAplic>MT-4.00</verAplic><chCTe>${chave}</chCTe>` +
    '<dhRecbto>2026-09-26T11:00:05-03:00</dhRecbto><nProt>151260000000001</nProt>' +
    `<digVal>${digVal}</digVal><cStat>100</cStat><xMotivo>Autorizado o uso do CT-e</xMotivo>` +
    '</infProt></protCTe>'
  );
}

export function retCTeAutorizado(chave: string, digVal?: string): string {
  return (
    `<retCTe xmlns="${NS}" versao="4.00"><tpAmb>2</tpAmb><cUF>51</cUF>` +
    '<verAplic>MT-4.00</verAplic><cStat>100</cStat><xMotivo>Autorizado o uso do CT-e</xMotivo>' +
    `${protCTe(chave, digVal)}</retCTe>`
  );
}

export function retCTeRejeitado(
  cStat = '539',
  xMotivo = 'Rejeicao: Duplicidade de CT-e com diferenca na Chave de Acesso'
): string {
  return (
    `<retCTe xmlns="${NS}" versao="4.00"><tpAmb>2</tpAmb><cUF>51</cUF>` +
    `<verAplic>MT-4.00</verAplic><cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo></retCTe>`
  );
}

export function retConsStatServ(cStat = '107', xMotivo = 'Servico em Operacao'): string {
  return (
    `<retConsStatServCTe xmlns="${NS}" versao="4.00"><tpAmb>2</tpAmb>` +
    `<verAplic>MT-4.00</verAplic><cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo>` +
    '<cUF>51</cUF><dhRecbto>2026-09-26T11:00:00-03:00</dhRecbto><tMed>1</tMed>' +
    '</retConsStatServCTe>'
  );
}

export function retConsSit(
  chave: string,
  cStat = '100',
  xMotivo = 'Autorizado o uso do CT-e'
): string {
  const prot = cStat === '100' || cStat === '101' ? protCTe(chave) : '';
  return (
    `<retConsSitCTe xmlns="${NS}" versao="4.00"><tpAmb>2</tpAmb><verAplic>MT-4.00</verAplic>` +
    `<cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo><cUF>51</cUF>${prot}</retConsSitCTe>`
  );
}

export function retEvento(
  chave: string,
  tpEvento = '110111',
  cStat = '135',
  xMotivo = 'Evento registrado e vinculado a CT-e'
): string {
  return (
    `<retEventoCTe xmlns="${NS}" versao="4.00"><infEvento Id="ID151260000000002">` +
    '<tpAmb>2</tpAmb><verAplic>MT-4.00</verAplic><cOrgao>51</cOrgao>' +
    `<cStat>${cStat}</cStat><xMotivo>${xMotivo}</xMotivo><chCTe>${chave}</chCTe>` +
    `<tpEvento>${tpEvento}</tpEvento><xEvento>Registrado</xEvento><nSeqEvento>1</nSeqEvento>` +
    '<dhRegEvento>2026-09-26T12:00:00-03:00</dhRegEvento><nProt>151260000000002</nProt>' +
    '</infEvento></retEventoCTe>'
  );
}
