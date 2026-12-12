# Roadmap — @brasil-fiscal/cte

## v0.3 — CT-e normal rodoviario

**Status:** Beta (0.3.0); falta homologacao real.

- [x] Leiaute 4.00 do CT-e normal, servico normal, modal rodoviario
- [x] Validacao da entrada (zod) e do XML (XSD oficial PL_CTe_400_RTC)
- [x] Chave de acesso, QR Code e roteamento por autorizador (8 autorizadores)
- [x] Recepcao sincrona (gzip + base64), consulta, status do servico
- [x] Cancelamento e carta de correcao, com procEventoCTe
- [x] IBS/CBS com tributacao integral (opcional)
- [x] DACTE retrato A4
- [x] CNPJ alfanumerico em todos os participantes, inclusive o emitente (chave e codigo de barras Code 128A)
- [x] Prestacao do servico em desacordo (610110/610111) e distribuicao de DF-e por NSU
- [ ] Homologacao real (`npm run homologacao`) — criterio para a 1.0

## Proximas fases

- CT-e complementar, de anulacao e de substituicao (`tpCTe` 1, 2 e 3)
- Subcontratacao e redespacho (`tpServ` 1 a 4, `docAnt`)
- Rodoviario completo: ocorrencias (`occ`), veiculos, vale-pedagio
- Contingencia: EPEC, SVC-RS e SVC-SP
- Eventos: comprovante e insucesso de entrega, GTV
- Outros modais e multimodal; CT-e OS (modelo 67) e CT-e Simplificado
- DACTE paisagem
