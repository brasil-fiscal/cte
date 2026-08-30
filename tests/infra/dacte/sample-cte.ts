/**
 * Fixture sintetica (dados fictícios) de um CT-e modal rodoviario, com a
 * mesma estrutura de um DACTE real usado para validar o layout do
 * `DacteGenerator` durante o desenvolvimento — nomes, CNPJs, enderecos e
 * telefones sao inventados, so' a forma dos grupos XML (ide/emit/rem/dest/
 * vPrest/imp/infCarga/rodo/protCTe) reflete um documento real.
 */
export const SAMPLE_CTE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<cteProc versao="4.00" xmlns="http://www.portalfiscal.inf.br/cte">
<CTe xmlns="http://www.portalfiscal.inf.br/cte">
<infCte versao="4.00" Id="CTe26240412345678000195570010000000011234567890">
<ide>
<cUF>26</cUF>
<cCT>00000001</cCT>
<CFOP>6353</CFOP>
<natOp>prest. serv trans.p a estab. comercial</natOp>
<mod>57</mod>
<serie>1</serie>
<nCT>1</nCT>
<dhEmi>2024-04-29T10:00:00-03:00</dhEmi>
<tpImp>1</tpImp>
<tpEmis>1</tpEmis>
<cDV>0</cDV>
<tpAmb>2</tpAmb>
<tpCTe>0</tpCTe>
<procEmi>0</procEmi>
<verProc>4.00</verProc>
<cMunEnv>2611606</cMunEnv>
<xMunEnv>RECIFE</xMunEnv>
<UFEnv>PE</UFEnv>
<modal>01</modal>
<tpServ>0</tpServ>
<cMunIni>2611606</cMunIni>
<xMunIni>RECIFE</xMunIni>
<UFIni>PE</UFIni>
<cMunFim>2507507</cMunFim>
<xMunFim>JOAO PESSOA</xMunFim>
<UFFim>PB</UFFim>
<retira>1</retira>
<indIEToma>1</indIEToma>
<toma03>
<toma>0</toma>
</toma03>
</ide>
<emit>
<CNPJ>12345678000195</CNPJ>
<IE>111111111</IE>
<xNome>EMPRESA TESTE TRANSPORTES LTDA</xNome>
<enderEmit>
<xLgr>RUA TESTE EMITENTE</xLgr>
<nro>100</nro>
<xBairro>CENTRO</xBairro>
<cMun>2611606</cMun>
<xMun>RECIFE</xMun>
<CEP>50000000</CEP>
<UF>PE</UF>
<fone>8130000000</fone>
</enderEmit>
</emit>
<rem>
<CNPJ>98765432000198</CNPJ>
<IE>222222222</IE>
<xNome>EMPRESA TESTE REMETENTE ME</xNome>
<fone>8140000000</fone>
<enderReme>
<xLgr>AVENIDA TESTE REMETENTE</xLgr>
<nro>200</nro>
<xBairro>BAIRRO TESTE</xBairro>
<cMun>2611606</cMun>
<xMun>RECIFE</xMun>
<CEP>50000100</CEP>
<UF>PE</UF>
<cPais>1058</cPais>
<xPais>Brasil</xPais>
</enderReme>
</rem>
<dest>
<CNPJ>11222333000181</CNPJ>
<IE>333333333</IE>
<xNome>EMPRESA TESTE DESTINATARIO SA</xNome>
<fone>8399990000</fone>
<enderDest>
<xLgr>AVENIDA TESTE DESTINATARIO</xLgr>
<nro>300</nro>
<xBairro>BAIRRO DESTINO</xBairro>
<cMun>2507507</cMun>
<xMun>JOAO PESSOA</xMun>
<CEP>58000000</CEP>
<UF>PB</UF>
<cPais>1058</cPais>
<xPais>Brasil</xPais>
</enderDest>
</dest>
<vPrest>
<vTPrest>64.00</vTPrest>
<vRec>64.00</vRec>
<Comp>
<xNome>VALOR FRETE</xNome>
<vComp>64.00</vComp>
</Comp>
<Comp>
<xNome>VALOR PEDAGIO</xNome>
<vComp>0.00</vComp>
</Comp>
</vPrest>
<imp>
<ICMS>
<ICMSSN>
<indSN>1</indSN>
</ICMSSN>
</ICMS>
<vTotTrib>0.00</vTotTrib>
</imp>
<infCTeNorm>
<infCarga>
<vCarga>2909.30</vCarga>
<proPred>PRODUTO TESTE PREDOMINANTE</proPred>
<infQ>
<cUnid>01</cUnid>
<tpMed>PESO BRUTO</tpMed>
<qCarga>1.0000</qCarga>
</infQ>
<infQ>
<cUnid>00</cUnid>
<tpMed>QTDE</tpMed>
<qCarga>1.000</qCarga>
</infQ>
</infCarga>
<infDoc>
<infNFe>
<chave>26240498765432000198550010000000011234567890</chave>
</infNFe>
</infDoc>
<infModal versaoModal="4.00">
<rodo>
<RNTRC>00000000</RNTRC>
</rodo>
</infModal>
</infCTeNorm>
</infCte>
</CTe>
<protCTe versao="4.00">
<infProt>
<tpAmb>2</tpAmb>
<verAplic>SVRS-CTE-1.0.0</verAplic>
<chCTe>26240412345678000195570010000000011234567890</chCTe>
<dhRecbto>2024-04-29T10:01:00-03:00</dhRecbto>
<nProt>151240000012345</nProt>
<cStat>100</cStat>
<xMotivo>Autorizado o uso do CT-e</xMotivo>
</infProt>
</protCTe>
</cteProc>`;
