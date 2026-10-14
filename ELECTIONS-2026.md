# Apuração das Eleições 2026 na home

Implantar primeiro a alteração correspondente do backend (`electionConfig`, `/api/elections/results` e `/api/elections/municipalities`). O proxy existente de `/api` já encaminha esses endpoints; não são necessários tokens do TSE.

## Ativação

No painel ADM, abrir **Layout da Home → Apuração das Eleições 2026**, marcar **Exibir apuração na página inicial** e clicar em **Salvar apuração eleitoral**. A seção começa desativada quando não existe configuração.

O ADM escolhe título e posição da faixa na home, além da única abrangência, cargo e turno exibidos nela. **Visualizar quadro** mostra a prévia dessa faixa com dados oficiais antes de salvar. A configuração eleitoral é salva separadamente de `homeLayout`, preservando as seções de notícias.

## Experiência do visitante

A home usa uma faixa horizontal compacta com fotos, percentuais, número de votos e situação oficial dos seis candidatos mais votados na disputa escolhida no ADM. A indicação de eleito aparece quando confirmada pelo TSE. A passagem dos resultados pode ser pausada e respeita a preferência por movimento reduzido. Não há filtros na faixa. O botão **Apuração completa** abre `/eleicoes-2026` na seleção configurada, sem mudar as preferências do ADM.

A página completa tem filtros de Brasil, 27 UFs, cargos, turno e municípios; busca por candidato/número/partido; fotos, votos, percentuais, situação oficial e progresso da totalização. A seleção fica na URL para recarregar ou compartilhar. Brasil mostra presidente. Os demais cargos são disputados por estado, incluindo deputado distrital no DF. No segundo turno ficam disponíveis presidente e governador. A página pode ser acessada diretamente mesmo quando a faixa da home está desativada.

## Página adicional do segundo turno

`/eleicoes-2026/segundo-turno` é uma página separada e não substitui `/eleicoes-2026`. Ela abre na disputa presidencial do segundo turno e permite alternar entre primeiro e segundo turno. As abas incluem Presidente, Governadores, Senado e Deputados no primeiro turno; Senado e Deputados retornam ao primeiro turno ao serem escolhidos. O painel usa layout de mapa em tela cheia, sem gráfico de pizza, com abas para liderança, vantagem, totalização e candidato. Um contador anônimo mostra as sessões que enviaram heartbeat recente ao backend. A contagem de espectadores é temporária e considera apenas o processo do backend que recebeu as sessões.

A malha de municípios é obtida em qualidade mínima pela API oficial de malhas do IBGE e vem acompanhada de atribuição. Na visão Brasil, as UFs pequenas têm etiquetas laterais no desktop e atalhos com nome completo no celular. Ao selecionar uma UF, o mapa amplia a área municipal; ao selecionar um município, enquadra o polígono exato, destaca seu contorno e mantém as áreas vizinhas visíveis. Os controles +/− e Ctrl+roda ajustam o zoom; **Brasil inteiro** restaura a visão nacional. Fotos dos candidatos do município aparecem também numa faixa horizontal no celular. O backend coleta arquivos EA20 municipais em segundo plano e devolve progresso; a primeira cobertura pode levar alguns minutos e municípios sem arquivo divulgado ficam neutros. O cliente do TSE continua limitado a 10 requisições/s no servidor, abaixo do máximo oficial publicado para 2026. Os dados da página atual e da nova página continuam separados.

As duas telas usam as cores do tema e Work Sans, a fonte padrão do site. O arquivo WOFF2 variável latin é servido localmente, com a licença OFL em `public/fonts`.

Resultados são consultados a cada 30s enquanto a aba está ativa, com nova consulta ao voltar à aba/reconectar e botão Atualizar. A atualização efetiva depende da publicação do TSE e do cache do backend. O horário exibido é convertido para Cuiabá. Falha de foto mostra um avatar; resultados pendentes, indisponíveis e respostas antigas têm mensagens próprias. A ordem dos candidatos não determina os eleitos proporcionais; o indicador de eleito vem do TSE.

A home verifica a configuração a cada minuto e ao receber alteração de versão por SSE. Navegadores e proxies podem manter a configuração por até 60s, conforme o endpoint existente. A seção continua disponível se o feed de notícias falhar.

## Verificação

`npm ci` e `npm run build`. Testes de navegação local cobriram desktop/celular, BR/DF, cargos, turnos, município, busca, dados pendentes/antigos/indisponíveis, ativação/desativação pelo ADM e preservação de `homeLayout`. A consulta ao TSE foi verificada pelo teste de integração do backend; fotos públicas também foram carregadas no navegador. O painel não foi ativado em produção durante esses testes.

Fonte: [divulgação oficial do TSE](https://resultados.tse.jus.br/oficial/app/index.html) e [informações técnicas](https://www.tse.jus.br/eleicoes/informacoes-tecnicas-sobre-a-divulgacao-de-resultados).
