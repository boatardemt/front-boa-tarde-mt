# Apuração das Eleições 2026 na home

Implantar primeiro a alteração correspondente do backend (`electionConfig`, `/api/elections/results` e `/api/elections/municipalities`). O proxy existente de `/api` já encaminha esses endpoints; não são necessários tokens do TSE.

## Ativação

No painel ADM, abrir **Layout da Home → Apuração das Eleições 2026**, marcar **Exibir apuração na página inicial** e clicar em **Salvar apuração eleitoral**. A seção começa desativada quando não existe configuração.

O ADM pode escolher título, posição acima/abaixo das notícias em destaque e abrangência, cargo e turno iniciais. **Visualizar quadro** mostra uma prévia com dados oficiais antes de salvar. A configuração eleitoral é salva separadamente de `homeLayout`, preservando as seções de notícias.

## Experiência do visitante

Filtros de Brasil, 27 UFs, cargos, turno e municípios; busca por candidato/número/partido; fotos, votos, percentuais, situação oficial e progresso da totalização. Brasil mostra presidente. Os demais cargos são disputados por estado, incluindo deputado distrital no DF. No segundo turno ficam disponíveis presidente e governador.

Resultados são consultados a cada 30s enquanto a aba está ativa, com nova consulta ao voltar à aba/reconectar e botão Atualizar. A atualização efetiva depende da publicação do TSE e do cache do backend. O horário exibido é convertido para Cuiabá. Falha de foto mostra um avatar; resultados pendentes, indisponíveis e respostas antigas têm mensagens próprias. A ordem dos candidatos não determina os eleitos proporcionais; o indicador de eleito vem do TSE.

A home verifica a configuração a cada minuto e ao receber alteração de versão por SSE. Navegadores e proxies podem manter a configuração por até 60s, conforme o endpoint existente. A seção continua disponível se o feed de notícias falhar.

## Verificação

`npm ci` e `npm run build`. Testes de navegação local cobriram desktop/celular, BR/DF, cargos, turnos, município, busca, dados pendentes/antigos/indisponíveis, ativação/desativação pelo ADM e preservação de `homeLayout`. A consulta ao TSE foi verificada pelo teste de integração do backend; fotos públicas também foram carregadas no navegador. O painel não foi ativado em produção durante esses testes.

Fonte: [divulgação oficial do TSE](https://resultados.tse.jus.br/oficial/app/index.html) e [informações técnicas](https://www.tse.jus.br/eleicoes/informacoes-tecnicas-sobre-a-divulgacao-de-resultados).
