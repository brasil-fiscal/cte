# Plano de implementação — `@brasil-fiscal/cte`

Escopo desta entrega: **consulta de status do serviço** (`CTeStatusServico`), **consulta de CT-e por chave de acesso** (`CTeConsultaProtocolo`), **manifestação de desacordo do tomador do serviço** (evento `Prestação do Serviço em Desacordo`, via `CTeRecepcaoEvento`) e, adicionado depois da validação inicial, **distribuição de DF-e por NSU** (`CTeDistribuicaoDFe`, Ambiente Nacional). Nada de emissão/transmissão do CT-e em si, nem cancelamento do CT-e, nesta entrega.

Padrão arquitetural seguido: `lib-nfe`, porque CT-e usa o mesmo modelo de webservices SEFAZ estaduais/SVRS/SVSP (SOAP, mTLS por UF), diferente do modelo ADN centralizado (REST) do `lib-nfse`.

## Tomador pessoa física (CPF) no Desacordo

`RegistrarDesacordoInput`/`CancelarDesacordoInput` agora aceitam `cnpjTomador` **ou** `cpfTomador` (exatamente um dos dois) — a SEFAZ permite pessoa física não-contribuinte como tomadora do serviço e autora do evento de Desacordo, não só CNPJ. `DocumentoTomador` (em `evento-soap.ts`) decide se o XML emite `<CNPJ>` ou `<CPF>`. Testes cobrem: sucesso com CPF, CPF inválido, nenhum documento informado, os dois informados juntos.

## Status pós-implementação (validação com dados reais)

Implementação inicial revisada por `code-reviewer` (0 crítico/alto, 1 médio corrigido — `StatusServicoUseCase` tratava `cStat` 108/109, que são estados válidos do serviço, como rejeição; agora retorna normalmente com um campo `emOperacao: boolean`).

Ao tentar buscar o WSDL real do SVRS para fechar os pontos abertos na seção 3, os webservices de CT-e recusaram a conexão sem certificado cliente (mTLS obrigatório até para introspecção do WSDL) — não dá pra confirmar SOAPAction/URLs sem um certificado A1 real rodando contra o ambiente. Isso empurra a validação final para quem tiver certificado, via os scripts em `examples/` (ver README.md).

## ✅ Validado contra a SEFAZ real (SVRS, homologação, UF=AL)

Rodou `status-servico.ts` com certificado A1 real e a chamada **funcionou de ponta a ponta** — `cStat 107 "Servico em Operacao"`. No processo, descobri que a URL/namespace/SOAPAction do SVRS que eu tinha (de pesquisa) estavam **errados**, mesmo o que eu havia marcado como "confirmado por fonte direta":

- URL antiga (errada, 404): `.../ws/ctestatusservico/CteStatusServico.asmx`
- URL real (confirmada via `?wsdl` autenticado): `.../ws/CTeStatusServicoV4/CTeStatusServicoV4.asmx`
- Padrão real do SVRS: `ws/{Servico}V4/{Servico}V4.asmx` (pasta e arquivo iguais, com sufixo `V4`, `CTe` maiúsculo) — nenhuma das duas fontes de pesquisa anteriores tinha esse padrão certo.
- Mesma correção de namespace/SOAPAction aplicada a `CTeConsultaProtocolo` (era `CTeConsultaProtocolo/CTeConsultaCT`, correto é `CTeConsultaV4/cteConsultaCT`) e `CTeRecepcaoEvento` (faltava o sufixo `V4`).
- **Confirmado que não existe cabeçalho SOAP separado** (`cteCabecMsg`) — o WSDL real só define a mensagem `cteDadosMsg` no corpo, como já estava implementado.
- URLs de produção do SVRS também atualizadas, confirmadas contra a documentação oficial (`dfe-portal.svrs.rs.gov.br/Cte/Servicos`), não mais só inferidas.

**Licao pra próxima vez**: pesquisa via busca textual (mesmo com fontes que pareciam diretas) não é confiável pra URL/namespace de webservice — só o teste real (ou o WSDL buscado com o certificado de verdade) confirma. Os outros autorizadores (MG, MS, MT, PR, SP, SVSP) ainda não foram validados dessa forma — tratar com a mesma desconfiança até serem testados com certificado real de cada UF.

**Ainda não testado**: `consultar-cte.ts` (precisa de uma chave de CT-e real) e `desacordo.ts` (efeito colateral real, testar por último).

## ✅ Distribuição de DF-e (`distribuicaoPorNSU`) — implementada e validada em produção

Fora do escopo original desta entrega, mas pedida depois: listar documentos (CT-e's e eventos) de interesse de um CNPJ por NSU, sem precisar saber cada chave — equivalente ao `DistribuicaoDFeUseCase` que o `lib-nfe` já tem pronto pra NF-e.

**Diferenças descobertas em relação à NF-e (não são bug, são a spec real do CT-e):**
- Serviço nacional próprio: `CTeDistribuicaoDFe` (não reaproveita o `NFeDistribuicaoDFe`) — confirmado por WSDL real (`www1.cte.fazenda.gov.br` / `hom1.cte.fazenda.gov.br`, mesmo padrão de subdomínio da NF-e).
- Envelope externo `<cteDistDFeInteresse>` (não `<nfeDistDFeInteresse>`), mas o payload de negócio interno (`<distDFeInt>`, `cUFAutor`, `CNPJ`, `distNSU`/`ultNSU`) é o mesmo schema compartilhado do NT 2015.002 usado por NFe/CTe/MDFe.
- **Versão do XML de negócio é `1.00` pro CT-e, não `1.01` como na NF-e** — usar `1.01` causa rejeição `cStat 239` (confirmado no teste real antes de eu descobrir o valor certo).
- `consChCTe` (consulta por chave específica dentro da Distribuição, equivalente ao `consChNFe` da NF-e) **testado e rejeitado** com `cStat 215 "Falha no esquema xml"` — não implementado nesta entrega. Não é uma perda real: `ConsultarCTeUseCase` já cobre consulta por chave via outro webservice, que funciona.

**Validado com dados reais**: `distribuicaoPorNSU` contra produção retornou **40 documentos reais** (mix de `procCTe_v4.00.xsd` e `procEventoCTe_v4.00.xsd`), com a descompactação GZip+base64 (`docZip`) funcionando corretamente em dados de verdade — não só em mock. `ultNSU == maxNSU` confirma que a paginação está completa (sem mais páginas pendentes).

Exposto em `CTeCore.distribuicaoPorNSU(cnpj, ultNSU?)` e via uso direto de `DistribuicaoDFeUseCase`. Smoke-test em `examples/distribuicao.ts`. 6 testes novos cobrindo sucesso com documento, sucesso vazio, rejeição, CNPJ/UF inválidos e resolução da URL do Ambiente Nacional.

Nesse processo, corrigi um gap real: **`AL` (Alagoas) não estava na tabela `UF_AUTORIZADOR`** — foi confirmado via pesquisa adicional que também pertence ao grupo SVRS, junto com AC, PA, PB e PI (não cobertos na primeira pesquisa). Adicionados.

## Cobertura de UFs expandida (pedido: "aceitar todos os estados")

Depois da primeira entrega (só SVRS parcial + SVSP vazio), fui atrás de fontes diretas (fetch das páginas oficiais das SEFAZ, não só busca) para fechar o máximo de UFs possível. Resultado — **24 de 27 UFs cobertas**:

| Autorizador | UFs | Confiança |
|---|---|---|
| SVRS | AC, AL, AM, BA, CE, DF, ES, GO, MA, PA, PB, PI, RJ, RN, RO, **RS**, SC, SE, TO | Alta (Status/Consulta confirmados por fonte direta; RecepcaoEvento confirmado nesta rodada; produção inferida por padrão de host) |
| MG | MG | Alta — confirmado via fetch direto de `portalsped.fazenda.mg.gov.br` |
| SP | SP | Alta — confirmado via fetch direto de `portal.fazenda.sp.gov.br` |
| PR | PR | Alta — confirmado via fetch direto de `sped.fazenda.pr.gov.br` |
| MS | MS | Média-alta — confirmado por busca (não fetch direto, a página oficial redireciona pra uma landing page sem detalhe técnico); `CTeRecepcaoEvento` de produção foi inferido por simetria |
| MT | MT | **Baixa** — a página oficial retornou URLs sem sufixo de versão (`ctews/services/...`), mas uma busca separada achou `ctews2/services/CteRecepcaoEvento` pro mesmo autorizador. O "2" sugere que a página oficial pode estar desatualizada (ainda na v3, desativada em fev/2024). Não deu pra confirmar isso nesta entrega — **validar contra o WSDL real antes de usar em produção** |
| SVSP | AP, PE, RR | **Sem URL** — a única fonte encontrada confundia SVSP (ambiente virtual primário) com SVC-SP (contingência federal, serviço diferente). Preferi deixar essas 3 UFs lançando `CTeError` explícito a arriscar uma URL errada apresentada como confiável |

**RS não tem host próprio de CT-e** (diferente da NF-e, onde RS tem `sefazrs.rs.gov.br` separado do `svrs.rs.gov.br`) — múltiplas buscas não encontraram nenhum host de CT-e fora do SVRS pra RS, então foi mapeado para o próprio SVRS.

Testes cobrem resolução de URL para todos os autorizadores com URL configurada (MG, MS, MT, PR, SP, SVRS) e o caso de erro explícito pro SVSP.

**Pendências que só dá para fechar com certificado real (nenhuma delas bloqueia uso em homologação SVRS/MG/SP/PR, exceto onde marcado):**
- Confirmar SOAPAction/namespace exatos de `CTeStatusServico` e `CTeRecepcaoEvento` contra o WSDL do SVRS (hoje inferidos por padrão).
- Confirmar se o cabeçalho SOAP separado (`cteCabecMsg`) existe ou não nesse webservice — o envelope atual assume corpo único (`cteDadosMsg`), sem cabeçalho.
- Confirmar path de MT (v3 `ctews` vs v4 `ctews2`) antes de qualquer uso em produção.
- Confirmar `CTeRecepcaoEvento` de produção do MS (inferido por simetria).
- Encontrar o host real do SVSP (AP, PE, RR) — não confirmado nesta entrega.
- Validar o XML do evento de Desacordo contra o schema oficial (`evPrestDesacordo_v4.00.xsd`) — a estrutura foi montada por documentação/pesquisa, nunca validada contra o XSD real.

Recomendação de ordem de teste manual: `status-servico.ts` primeiro (não tem efeito colateral) → `consultar-cte.ts` com uma chave real → `desacordo.ts` só depois dos dois anteriores funcionarem, e só em homologação. Seu certificado é de AL — cai no grupo SVRS, que é o de maior confiança da tabela.

## ⚠️ Nota importante sobre "Manifestação do Destinatário"

O pedido original mencionava replicar a "Manifestação do Destinatário" da NF-e (confirmação/ciência/desconhecimento/operação não realizada) para o CT-e. **Pesquisei a spec oficial (schemas SVRS/Portal do CT-e) e esse conjunto de 4 eventos não existe para CT-e.** O que existe de fato:

- **`Prestação do Serviço em Desacordo`** — `tpEvento 610110`, schema `evPrestDesacordo_v4.00.xsd`. Evento único (não 4 estados), registrado pelo **tomador do serviço** (quem paga o frete — pode ou não ser o `destinatario` da entidade `CTe`, depende do `toma` em `CTeIdentificacao`), via webservice `CTeRecepcaoEvento`.
- **`Cancelamento da Prestação do Serviço em Desacordo`** — `tpEvento 610111`, schema `evCancPrestDesacordo_v4.00.xsd`. Permite desfazer o evento acima.
- Prazo: 45 dias da emissão do CT-e. Só pode ser feito uma vez por CT-e (não é revisável como a manifestação de NF-e, que aceita substituição da última manifestação).
- Não há evidência confiável de eventos separados de "confirmação" ou "ciência" para CT-e na spec oficial — o CT-e não exige manifestação para ser considerado válido/aceito (diferente da NF-e, onde ausência de manifestação após prazo tem consequência fiscal). O CT-e é dado por aceito tacitamente pelo tomador; o Desacordo é a única forma de contestação.

**Decisão registrada (aprovada pelo usuário)**: implementar o evento real (`Desacordo` + seu cancelamento), não uma adaptação fictícia do modelo de 4 estados da NF-e.

---

## 1. Mapeamento use case NF-e → CT-e

| lib-nfe | lib-cte (esta entrega) | Observação |
|---|---|---|
| `ConsultProtocolUseCase` (`consultarProtocolo`) | `ConsultarCTeUseCase` (`consultar`) | Mesmo fluxo: validar chave de 44 dígitos → extrair UF → resolver URL → montar envelope → enviar → parsear `cStat`/`xMotivo` → sucesso ou `SefazRejectError`. Tag de negócio muda de `consSitNFe`/`retConsSitNFe` para `consSitCTe`/`retConsSitCTe`. |
| *(não existe em lib-nfe — só a URL mapeada)* | `StatusServicoUseCase` (`statusServico`) | Sem exemplo direto para copiar. Desenhado do zero seguindo o padrão estrutural do `ConsultProtocolUseCase` + o padrão de `infra/sefaz/soap.ts`. Tags de negócio: `consStatServCTe`/`retConsStatServCTe`. |
| `ManifestacaoUseCase` (`manifestar.confirmar/darCiencia/desconhecer/naoRealizada`) | `DesacordoCTeUseCase` (`desacordo.registrar` / `desacordo.cancelar`) | Adaptado, não copiado 1:1 — CT-e tem 1 evento (Desacordo) + seu cancelamento, não 4 estados. Reaproveita o mesmo mecanismo de infraestrutura (evento assinado via `XmlSigner`, enviado por `CTeRecepcaoEvento`), mas a superfície pública reflete a spec real do CT-e, não a da NF-e. `tpEvento 610110` (registrar) / `610111` (cancelar). |
| `TransmitNFeUseCase`, `CancelaNFeUseCase` (cancelamento do próprio documento), `CartaCorrecaoUseCase`, etc. | *(fora do escopo)* | Próxima entrega. |

`ConsultarCTeUseCase` e `StatusServicoUseCase` são "somente leitura" (não exigem assinatura XML). `DesacordoCTeUseCase` **exige assinatura** (é um evento, precisa de `XmlSigner` + `CertificateProvider`) — o `DefaultXmlSigner` do core já cobre `infEvento`/`evento` por padrão, então não é necessário estender a config de assinatura. Nenhum dos três precisa de `contracts/XmlBuilder.ts`/`DefaultXmlBuilder` (isso é para montar o CT-e completo na transmissão) — o XML do evento de Desacordo é pequeno o suficiente para montar com os helpers `tag`/`tagGroup` direto no `infra/sefaz/evento-soap.ts`, no mesmo espírito do `evento-soap.ts` do lib-nfe.

---

## 2. Estrutura de pastas a criar em `lib-cte/src`

Hoje só existem `core/` e `domain/entities/`. Faltam, seguindo 1:1 a convenção do `lib-nfe`:

```
src/
  application/use-cases/
    StatusServicoUseCase.ts
    ConsultarCTeUseCase.ts
    DesacordoCTeUseCase.ts
  contracts/
    index.ts                    # reexporta CertificateProvider/SefazTransport/XmlSigner do core
  infra/
    sefaz/
      status-servico-soap.ts    # SOAP_ACTIONS, buildStatusServicoEnvelope, parseStatusServicoResponse
      consulta-soap.ts          # SOAP_ACTIONS, buildConsultaEnvelope, parseConsultaResponse
      evento-soap.ts            # SOAP_ACTIONS, buildDesacordoXml/buildCancelDesacordoXml, buildEventoEnvelope, parseEventoResponse
  shared/
    constants/
      cte-urls.ts               # equivalente a sefaz-urls.ts, mas com hosts/paths de CT-e (inclui CTeRecepcaoEvento)
    errors/
      CTeError.ts               # paralelo a NFeError, extends DFeError
      index.ts
    helpers/
      evento-id.ts              # monta o Id do evento (ID + chave CTe + tpEvento + nSeqEvento), mesmo padrão do lib-nfe/lib-nfse
tests/
  application/use-cases/
    StatusServicoUseCase.spec.ts
    ConsultarCTeUseCase.spec.ts
    DesacordoCTeUseCase.spec.ts
```

`core/CTeCore.ts` ganha os métodos públicos `statusServico(...)`, `consultar(chaveAcesso)` e a propriedade `readonly desacordo` (objeto com `registrar(...)`/`cancelar(...)`, instanciado uma vez no construtor — mesmo padrão do `manifestar` do `NFeCore`, já que ambos exigem `XmlSigner`+`CertificateProvider` fixos). Mantém o TODO dos demais métodos (`transmitir`, `cancelar` do CT-e, `cartaCorrecao`, `inutilizar`) para a próxima entrega.

`src/index.ts` ganha os reexports dos três use cases, `CTeError`, e os tipos de resultado (`StatusServicoResult`, `ConsultarCTeResult`, `DesacordoResult`).

---

## 3. `shared/constants/cte-urls.ts` — divergência justificada em relação ao `lib-nfe`

O CT-e **não compartilha exatamente os mesmos hosts/paths SOAP** que a NF-e, mesmo dentro do mesmo SVRS/SVSP (ex.: SVRS-CTe usa `.../ws/ctestatusservico/CteStatusServico.asmx` e `.../ws/cteconsulta/CteConsulta.asmx`, distintos dos endpoints de NFe). Portanto **não dá para reaproveitar `sefaz-urls.ts` do lib-nfe** — é preciso uma tabela própria `CTE_AUTORIZADOR_URLS` por UF/autorizador/ambiente/serviço, com a mesma forma (`Record<Autorizador, {status Servico, consultaProtocolo} por ambiente>`) para manter a convenção.

Distribuição de autorizadores (a validar contra o Portal do CT-e/SVRS no momento da implementação, pode ter mudado):
- **SVRS** (SEFAZ Virtual RS) atende, entre outras: AM, BA, CE, DF, ES, GO, MA, RJ, RN, RO, SC, SE, TO.
- **SVSP** (SEFAZ Virtual SP) atende: AP, PE, RR.
- Demais UFs mantêm webservice próprio.

Namespace/SOAPAction confirmados: `http://www.portalfiscal.inf.br/cte/wsdl/CteStatusServico` e `http://www.portalfiscal.inf.br/cte/wsdl/CTeConsultaProtocolo/CTeConsultaCT`. Versão de schema vigente: **CT-e 4.00** (3.00 desativada desde fev/2024) — todo `versao` de envelope/tag deve ser `"4.00"`.

Serviço adicional para o evento de Desacordo: **`CTeRecepcaoEvento`** (ex.: SVRS `https://{ambiente}.cte.sefaz.rs.gov.br/ws/CteRecepcaoEvento/CteRecepcaoEvento.asmx`). Namespace/SOAPAction exatos e o nome do elemento raiz de resposta (`retEventoCTe` ou similar) **precisam ser confirmados no WSDL real antes de implementar** — não encontrei fonte 100% confiável para citar aqui sem risco de erro.

O cabeçalho SOAP (`cteCabecMsg` com `cUF`/`versaoDados`) foi eliminado nas versões mais recentes do webservice (corpo único `cteDadosMsg`) — confirmar isso durante a implementação lendo um WSDL real antes de fixar o formato do envelope, para não herdar cegamente a estrutura de cabeçalho separado do `lib-nfe`.

---

## 4. Gaps nas entidades atuais (`domain/entities`)

Nenhum dos três use cases desta entrega precisa de campos novos nas entidades: `consultar` recebe só a chave de acesso; `statusServico` recebe só UF/ambiente; `desacordo.registrar/cancelar` recebem parâmetros soltos (chave do CT-e, CNPJ/CPF do tomador, protocolo de autorização, justificativa) que não pertencem à entidade `CTe` — são dados do evento, não do documento. Os gaps abaixo **não bloqueiam esta entrega**, mas ficam registrados para a próxima (transmissão), porque a comparação com a spec oficial do CT-e 4.00 mostrou lacunas relevantes em `CTe.ts` e afins:

- **Grupo do modal de transporte** (`rodo`/`aereo`/`aquav`/`ferrov`/`duto`/`multimodal`) — hoje `CTeIdentificacao.modal` é só um código numérico (1–6), sem o grupo de dados específico do modal (ex. RNTRC, placa de veículo no rodoviário). Necessário para montar o XML de transmissão.
- **Tomador do serviço (grupo `toma3`/`toma4`)** — `CTeIdentificacao.tomador` hoje só guarda o código (0–4: Remetente/Expedidor/Recebedor/Destinatário/Outros). Falta o grupo `toma4` completo (dados de um tomador que não é nenhum dos 4 papéis padrão) quando `tomador === 4`.
- **Componentes do valor da prestação (`Comp`)** — `valorServico` hoje só tem `valorTotalServico`/`valorReceber`, sem a lista de componentes (frete peso, seguro, pedágio etc.) exigida pelo grupo `vPrest`.
- **Chave de acesso** — não é calculada/armazenada na entidade `CTe` (mesmo padrão do NFe, ok manter assim; será responsabilidade de um futuro `DefaultXmlBuilder`, não da entidade).
- **`infCTeNorm`/documentos vinculados (NF-e referenciadas na carga)** — sem representação em `CargaProps` hoje.

Nenhuma mudança em entidades será feita nesta entrega — os gaps ficam documentados aqui para não serem esquecidos.

---

## 5. Ordem de implementação sugerida

1. `shared/errors/CTeError.ts` (trivial, sem dependências).
2. `shared/constants/cte-urls.ts` — validar contra WSDL real de pelo menos um autorizador (SVRS) antes de fixar a tabela completa (incluindo `CTeRecepcaoEvento`).
3. `infra/sefaz/status-servico-soap.ts` + `StatusServicoUseCase.ts` (mais simples: não recebe chave, só UF/ambiente).
4. `infra/sefaz/consulta-soap.ts` + `ConsultarCTeUseCase.ts` (reaproveita `validateChave`/`ibgeToUf`, adaptar para mod 57).
5. `shared/helpers/evento-id.ts` + `infra/sefaz/evento-soap.ts` (`buildDesacordoXml`, `buildCancelDesacordoXml`, `buildEventoEnvelope`, `parseEventoResponse`) + `DesacordoCTeUseCase.ts` — exige assinatura (`XmlSigner`) antes do envio, diferente dos dois anteriores.
6. Expor `statusServico`, `consultar` e `desacordo.{registrar,cancelar}` em `CTeCore.ts`.
7. Reexports em `src/index.ts`.
8. Testes (`node:test`, mocks manuais de `CertificateProvider`/`SefazTransport`/`XmlSigner`, seguindo `ConsultProtocolUseCase.spec.ts` e o teste de `ManifestacaoUseCase` como modelo) para os três use cases, cobrindo: sucesso, rejeição SEFAZ (`cStat` de erro), chave inválida (regex), UF/autorizador não configurado, prazo/regras de negócio do Desacordo quando aplicável na validação local (a validação de prazo de 45 dias é feita pela SEFAZ, não precisa ser replicada no cliente).

---

## 6. Fora desta entrega

- **Emissão/transmissão do CT-e** (`TransmitirCTeUseCase`) — confirmado explicitamente pelo usuário como fora do escopo inicial.
- **Cancelamento do CT-e** (documento inteiro, `tpEvento` de cancelamento do CT-e — diferente do cancelamento do evento de Desacordo, que está dentro do escopo).
- Carta de correção, inutilização.
- `contracts/XmlBuilder.ts` / `DefaultXmlBuilder` (só necessário para transmissão).
- Preenchimento dos gaps de entidades listados na seção 4.
- Geração de DACTE.
- CT-e OS (Outros Serviços) e CT-e multimodal — variantes de modelo separadas, tratadas em entrega futura própria.
- Comprovante de Entrega Eletrônico (evento diferente, registrado pelo transportador — não confundir com o Desacordo do tomador desta entrega).
