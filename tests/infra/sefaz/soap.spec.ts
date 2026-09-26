import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildEnvelope, soapAction } from '@cte/infra/sefaz/soap';

describe('SOAP do CT-e', () => {
  it('SOAPAction = namespace do WSDL + metodo', () => {
    assert.equal(
      soapAction('CTeRecepcaoSincV4'),
      'http://www.portalfiscal.inf.br/cte/wsdl/CTeRecepcaoSincV4/cteRecepcao'
    );
    assert.equal(
      soapAction('CTeConsultaV4'),
      'http://www.portalfiscal.inf.br/cte/wsdl/CTeConsultaV4/cteConsultaCT'
    );
    assert.equal(
      soapAction('CTeStatusServicoV4'),
      'http://www.portalfiscal.inf.br/cte/wsdl/CTeStatusServicoV4/cteStatusServicoCT'
    );
    assert.equal(
      soapAction('CTeRecepcaoEventoV4'),
      'http://www.portalfiscal.inf.br/cte/wsdl/CTeRecepcaoEventoV4/cteRecepcaoEvento'
    );
  });

  it('envelope SOAP 1.2 com cteCabecMsg e cteDadosMsg', () => {
    const ns = 'http://www.portalfiscal.inf.br/cte/wsdl/CTeStatusServicoV4';
    assert.equal(
      buildEnvelope('CTeStatusServicoV4', '51', '<x/>'),
      '<soap:Envelope xmlns:soap="http://www.w3.org/2003/05/soap-envelope" ' +
        'xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" ' +
        'xmlns:xsd="http://www.w3.org/2001/XMLSchema">' +
        `<soap:Header><cteCabecMsg xmlns="${ns}"><cUF>51</cUF><versaoDados>4.00</versaoDados>` +
        '</cteCabecMsg></soap:Header>' +
        `<soap:Body><cteDadosMsg xmlns="${ns}"><x/></cteDadosMsg></soap:Body></soap:Envelope>`
    );
  });
});
