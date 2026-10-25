# Live automática do segundo turno

O OBS usa a coleção e o perfil **Boa Tarde MT - Segundo turno**. São dez cenas com fontes de navegador em 1920×1080, 30 FPS, transição Fade de 300 ms e sem captura de câmera, desktop, microfone ou som dos aplicativos. O perfil está preparado para YouTube via RTMPS; a chave deve ser informada somente no OBS.

## Uso diário

1. Abra o OBS e selecione a coleção e o perfil da live.
2. Execute `scripts/broadcast/start.ps1` no PowerShell, ou use o atalho entregue junto com o projeto. O controlador roda em segundo plano, independentemente desta conversa.
3. Abra <http://127.0.0.1:4466/controle>. Use **Retomar rotação** se a sessão tiver sido pausada.
4. No perfil da live, configure a chave do YouTube em **Configurações → Transmissão** e inicie a transmissão pelo próprio OBS. Início e encerramento da transmissão são manuais.

Trocar uma cena manualmente pausa a rotação. **Retomar rotação** retorna à cena que o controlador estava exibindo. Se trocar para outra coleção, o controlador não muda as cenas dela; volte à coleção da live antes de retomar.

Até existirem votos oficiais do segundo turno, permanece a tela de espera/atualizações. Depois, as cenas duram 30 segundos. Uma atualização nova do TSE interrompe por 20 segundos, no máximo uma vez por minuto; a tela anterior retoma o tempo restante. O feed de notícias do portal não é consultado.

## Instalação em outro computador

Requisitos: Node.js 20+, OBS Studio com WebSocket v5 habilitado e autenticado. No Windows, a conexão usa a configuração local de `%APPDATA%/obs-studio/plugin_config/obs-websocket/config.json`. A senha nunca é enviada ao frontend.

```powershell
npm ci
npm run build
npm run broadcast:setup
```

O comando de setup cria/atualiza as dez cenas e continua executando o controlador. Execute-o sem transmissão nem gravação em andamento. Para execução posterior, use `npm run broadcast` ou `scripts/broadcast/start.ps1`. Não abra duas instâncias. O backup com os nomes da coleção/perfil anteriores está em `.broadcast/previous-obs.json`; para voltar ao uso pessoal, selecione esses nomes no OBS.

Variáveis opcionais do controlador:

- `BROADCAST_PORT`: porta local; padrão `4466`. Se alterar, execute novamente o setup para atualizar as URLs das fontes. O atalho entregue usa a porta padrão.
- `BROADCAST_API`: base da API existente, incluindo `/api`; padrão `https://api.boatardemt.com/api`.

O servidor escuta somente em `127.0.0.1`. Não é necessário expor o WebSocket do OBS nem a porta do controlador na internet. Não coloque tokens, senhas ou chave de transmissão no repositório.

## Telas

As dez rotas começam com `/eleicoes-2026/segundo-turno/obs/`:

| Final da URL | Conteúdo |
|---|---|
| `placar` | Placar nacional, diferença de votos e seções totalizadas |
| `mapa` | Mapa estadual com cores originais dos candidatos; empate/zero em cinza |
| `estados` | Resultado presidencial de uma UF, sem mapa |
| `atualizacoes` | Últimas atualizações dos arquivos eleitorais do TSE |
| `capitais` | Uma capital por passagem, em ordem alfabética |
| `mato-grosso` | MT, Cuiabá, Várzea Grande, Rondonópolis e Sinop |
| `regioes` | Uma região por passagem; percentuais calculados pela soma dos votos |
| `disputas` | Oito estados com menor diferença, sem projeção de vencedor |
| `governadores` | Disputas estaduais com dados válidos de segundo turno |
| `evolucao` | Histórico presidencial coletado pelo controlador |

As URLs públicas aceitam `uf`, `municipality`, `municipalityName` e `regiao`, conforme o recorte. O turno é fixo em 2 nas fontes de OBS. Os códigos de município são os da API eleitoral, não os códigos do IBGE.

No OBS, as páginas são servidas pela cópia local da compilação. O controlador centraliza as consultas e distribui os snapshots, para que cada fonte não consulte o backend separadamente. Resultados e recortes ativos atualizam a cada 30 s; mapas nacionais a cada 60 s. Em falha, preserva os dados válidos, sinaliza a desatualização e retenta com recuo até 120 s. Telas sem dados úteis são puladas. O gráfico entra na rotação após haver pelo menos dois pontos.

O histórico começa quando o controlador passa a coletar. Arquivos repetidos, respostas do primeiro turno e a hora de consulta não são notícias novas. Correções oficiais continuam válidas. A fila, os cursores e o histórico ficam em `.broadcast/state-2026-round2.json`, com escrita atômica. Essa pasta é ignorada pelo Git. Logs: `.broadcast/director.log` e `.broadcast/director.err.log`.

## Validação

```powershell
npm run test:broadcast
npm run lint
npm run build
```

O trabalho também foi conferido em navegador em 1920×1080, com dados simulados identificados, e no OBS real sem iniciar transmissão ou gravação. A apuração real ainda estava em espera no momento da implementação; as transições com votos foram verificadas com cenários de teste.

As alterações da home e dos redirecionamentos estão no código local. Elas entram no site público somente após deploy.


## Exportar para outro PC

Execute `npm run broadcast:export -- C:\caminho\para\pacote-novo` depois de compilar o projeto. Use uma pasta nova, fora da pasta do projeto. O pacote contém a coleção nativa do OBS, o perfil YouTube sem chave, o código do controlador, o lockfile, a compilação pronta e um iniciador com caminhos relativos.

No PC de destino, importe a coleção pelo menu **Coleção de cenas → Importar**, e o perfil pelo menu **Perfil → Importar**, escolhendo a pasta `OBS/Perfil-YouTube`. Ative o WebSocket do OBS com uma senha própria desse computador. Dentro da pasta `projeto`, execute `npm ci`; depois abra `INICIAR-CONTROLE.cmd`. Configure a chave do YouTube somente no OBS. O arquivo `LEIA-PRIMEIRO.md` do pacote traz a sequência completa.

As fontes de navegador usam `127.0.0.1:4466`, por isso o controlador também precisa rodar no novo PC. Exportar somente o JSON das cenas não transfere a aplicação. A versão portátil usa x264, evitando depender da GPU do computador original. O histórico e as credenciais locais não são exportados.


## Som das transições e ensaio antes da apuração

Cada troca de cena usa um efeito original de 0,45 segundo, em volume discreto. A fonte compartilhada `BTMT - Som de transição` está nas dez cenas, usa a faixa de áudio 1 e vai para a saída da transmissão. Não há locução, música contínua nem captura do áudio do desktop. O monitor de áudio fica desligado para evitar retorno; para ouvir no PC, use o WAV de prévia ou configure a monitoração do OBS conforme seu dispositivo.

O arquivo é `public/audio/transicao.wav`, servido localmente em `/audio/transicao.wav`. Para regenerar o efeito, execute `npm run broadcast:sound` e depois `npm run build`. O setup/conexão do controlador instala e atualiza a fonte de áudio. Ela também está incluída na exportação portátil.

O painel de controle informa o modo atual, o contador de sons e o tempo restante. **Aguardando** significa que o TSE ainda não publicou votos presidenciais de segundo turno: nesse estado, ficar na tela de atualizações é o comportamento previsto. Com os primeiros votos, a rotação começa automaticamente.

Para conferir as cenas antes desse momento, clique **Ensaiar as 10 cenas**. O ensaio usa os dados reais disponíveis, inclusive os estados de espera, sem inventar votos. A tela recebe uma indicação de ensaio; todas as cenas passam a cada 30 segundos. Clique **Encerrar ensaio** para restaurar o estado automático anterior. O ensaio não é iniciado com transmissão/gravação ativa e é encerrado automaticamente se uma saída do OBS ou a apuração começar. Ele não é retomado automaticamente após reiniciar o controlador.

Para verificar um ciclo real de aproximadamente cinco minutos, com o OBS aberto e sem live/gravação, execute `npm run broadcast:verify`. O comando verifica a ordem das dez cenas, o retorno ao início, os disparos do som e o nível de áudio medido pelo próprio OBS. Ao final, restaura o modo automático e salva `.broadcast/verification.json`. Os testes rápidos continuam em `npm run test:broadcast` e não controlam o OBS.


## Prompt e contexto para outra máquina

O prompt de instalação está em [docs/broadcast/PROMPT-INSTALAR-EM-OUTRO-PC.md](docs/broadcast/PROMPT-INSTALAR-EM-OUTRO-PC.md), e as decisões e verificações históricas estão em [docs/broadcast/REGISTRO-COMPLETO-DA-LIVE.md](docs/broadcast/REGISTRO-COMPLETO-DA-LIVE.md).

A integração MCP opcional também está versionada em `scripts/broadcast/mcp/`, com inicializador e lockfile próprios. Execute `npm ci` nessa pasta e registre `start.mjs` no cliente MCP com o caminho do Node desta máquina. O inicializador usa a configuração e a senha locais do OBS; nenhuma credencial do computador original é transferida. O controlador da live funciona sem essa integração.
