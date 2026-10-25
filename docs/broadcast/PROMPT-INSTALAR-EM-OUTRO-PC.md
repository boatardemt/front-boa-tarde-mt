# Prompt para colar no Codex da outra máquina

Copie o texto entre INÍCIO e FIM. Se possível, extraia primeiro o pacote `Boa-Tarde-MT-Live-Completa.zip` em uma pasta permanente e abra essa pasta no Codex.

---

INÍCIO DO PROMPT

Instale e configure neste computador a live automática de apuração do segundo turno do Boa Tarde MT. Faça a instalação e os testes, não entregue apenas instruções.

## Projeto e material disponível

- Repositório privado: https://github.com/boatardemt/front-boa-tarde-mt
- Branch: `main`.
- Referência já implementada e testada: commit `462b3adfdb1989cb7177cd21869e15ea86eaf55c`, contendo telas, controlador, sons e ensaio. Aceite commits posteriores; não faça reset para uma versão antiga.
- Se o pacote completo estiver nesta pasta, ele contém `projeto/` com os fontes, lockfile e `dist/` pronto, `OBS/` com cenas e perfil, `MCP-OBS/` com a integração do assistente, além do guia e do relatório de verificação.
- Leia `GUIA-LIVE-SEGUNDO-TURNO.md` ou `projeto/BROADCAST.md` e `LEIA-PRIMEIRO.md` antes de configurar.
- Se o pacote não estiver disponível, clone o repositório com uma conta que tenha acesso. No computador original, Pmmvito tinha permissão e o plugin GitHub também acessava como boatardemt. Não presuma que essas sessões existem neste PC.

## Resultado esperado

Quero dez cenas dedicadas no OBS, na coleção e no perfil **Boa Tarde MT - Segundo turno**, em 1920×1080, 30 FPS, YouTube via RTMPS:

1. Placar nacional Lula × Flávio.
2. Mapa dos estados do Brasil: azul para Flávio e vermelho para Lula; cinza sem votos ou empate.
3. Apuração presidencial por estado, sem mapa.
4. Últimas atualizações dos arquivos eleitorais do TSE.
5. Resultados nas capitais brasileiras.
6. Mato Grosso, Cuiabá, Várzea Grande, Rondonópolis e Sinop.
7. Resultados por região.
8. Estados com disputas mais apertadas.
9. Governadores no segundo turno.
10. Evolução da apuração presidencial.

Preserve os estilos e o CSS já implementados. Não redesenhe as telas, não invente votos, não misture dados de primeiro e segundo turno e não use o feed de notícias do portal para as interrupções.

A rotação normal dura 30 s por cena. Novas atualizações do TSE entram por 20 s, no máximo uma vez por minuto; depois, a cena anterior retoma o tempo restante. Antes dos primeiros votos presidenciais oficiais do segundo turno, ficar em “Últimas atualizações” é o comportamento previsto. Os primeiros votos iniciam automaticamente a rotação. Verifique os dados atuais: não assuma que continuam zerados como no ensaio do computador original.

Cada troca tem um efeito original de 0,45 s, discreto, sem locução ou música contínua. A fonte compartilhada chama-se `BTMT - Som de transição`, usa a faixa 1 e deve estar nas dez cenas. O monitor de áudio fica desligado por padrão, mas o som deve ir para a transmissão. O arquivo é `public/audio/transicao.wav` e está incluído na compilação e na exportação.

## Instalação neste PC

1. Identifique o sistema operacional, caminhos, programas instalados e portas em uso. Este pacote foi preparado para Windows. Não reutilize o nome de usuário, caminhos absolutos nem credenciais do computador original. Se não for Windows, identifique e adapte explicitamente a leitura da configuração do OBS antes de prosseguir.
2. Verifique Git, Node.js 20+ e OBS Studio com WebSocket v5; o original foi testado com OBS 32.1.2. Instale os componentes ausentes por fontes oficiais, usando os meios disponíveis neste ambiente.
3. Mantenha os arquivos em uma pasta permanente. Preserve as outras coleções e perfis do OBS; não apague nem sobrescreva configurações pessoais.
4. Se usar o pacote, entre em `projeto` e execute `npm ci`, incluindo as dependências de desenvolvimento, pois o controlador usa `tsx`. O `dist` já está pronto. Se clonar ou precisar recompilar, execute `npm run build`; para os recursos de imagem, use `VITE_IMAGE_HOST=https://images.boatardemt.com` no ambiente do build. Não configure por engano um backend em localhost:8080: o controlador já consulta `https://api.boatardemt.com/api`.
5. Abra o OBS e habilite seu servidor WebSocket, normalmente na porta 4455, com autenticação e senha próprias deste PC. O controlador lê a configuração local de `%APPDATA%/obs-studio/plugin_config/obs-websocket/config.json`. Não peça para colar senhas ou chave de transmissão no chat.
6. Escolha uma forma de criar as cenas:
   - Com o pacote: importe `OBS/Boa-Tarde-MT-Segundo-Turno.json` pelo menu Coleção de cenas → Importar e importe a pasta `OBS/Perfil-YouTube` pelo menu Perfil → Importar. Selecione a coleção e o perfil da live.
   - Pelo código: com o OBS aberto e sem transmissão/gravação, execute `npm run broadcast:setup`. Ele cria ou atualiza o perfil, as cenas e as fontes e continua rodando o controlador. Não abra uma segunda instância.
7. Depois da importação, execute `INICIAR-CONTROLE.cmd` do pacote, ou `scripts/broadcast/start.ps1` dentro do projeto. O controlador deve rodar em segundo plano, sem depender desta conversa. O painel é http://127.0.0.1:4466/controle. Não exponha as portas locais na internet.
8. Confirme que as fontes de navegador e a fonte de som apontam para o próprio PC, em `127.0.0.1:4466`. O JSON das cenas sozinho não substitui a instalação do controlador. Não copie caminhos de arquivos locais do PC original.
9. O perfil portátil usa x264 para não depender de uma GPU NVIDIA. Confirme capacidade de renderização e codificação no computador de destino; mantenha 1080p/30 e o perfil já definido, salvo necessidade técnica demonstrada.

## Integração MCP do OBS com o Codex

Configure também a integração local do OBS para que você possa operá-lo nesta máquina. Se estiver usando somente a live, o controlador funciona sem MCP; ele serve para o assistente configurar e consultar o OBS.

- Se houver `MCP-OBS/` no pacote, use esses arquivos como uma instalação local permanente. Ao clonar o repositório, os mesmos arquivos estão em `scripts/broadcast/mcp/`. Execute `npm ci` nessa pasta. O lockfile fixa a instalação já testada de `obs-mcp@1.0.1`.
- O arquivo `start.mjs` lê a senha do OBS deste computador, mantém a descoberta MCP disponível e tenta reconectar ao OBS. Não copie a senha antiga nem coloque uma senha literal no código.
- Inspecione os MCPs existentes antes de alterar a configuração. Reutilize uma integração `obs` funcional. Se precisar registrá-la, use a CLI/configuração MCP documentada do Codex, com o caminho real do `node.exe` deste PC e o caminho absoluto do novo `start.mjs`: `codex mcp add obs -- <node.exe> <start.mjs>`.
- Preserve as outras entradas MCP. Se o cliente precisar recarregar a integração para disponibilizar as ferramentas, informe isso claramente; não declare uma conexão sem verificá-la.
- Valide descoberta das ferramentas e consultas de versão, cenas e estado do OBS. Não inicie uma live para testar a integração.

## Validação e entrega

- Execute `npm run test:broadcast`, `npm run lint` e, quando necessário, `npm run build`.
- Confirme dez cenas, uma fonte de navegador por cena e o som compartilhado nas dez, com áudio na faixa 1 e sem microfone/desktop/câmera entrando na live.
- Se a apuração ainda não começou e não houver transmissão/gravação, execute `npm run broadcast:verify`. É um ensaio real de aproximadamente cinco minutos: precisa percorrer as dez cenas, retornar ao placar e detectar áudio do efeito. Os dados continuam reais e a tela indica ensaio.
- O ensaio não deve ser forçado durante live, gravação ou apuração já iniciada. Nesse caso, valide o modo automático e os estados reais sem falsificar votos nem publicar um teste.
- Confirme que o ensaio terminou, o controlador voltou ao automático e a pausa manual pode ser retomada pelo painel. Os primeiros votos devem sair da espera automaticamente; há teste específico dessa condição.
- Confirme que fechar esta conversa não encerra o controlador. Mostre o iniciador e o painel para uso diário.
- Registre neste PC a pasta de instalação, a versão instalada, o modo de iniciar, os testes realizados e qualquer pendência real.
- Não inicie nem encerre transmissão/gravação sem meu pedido expresso. A chave do YouTube deve ser configurada por mim diretamente no OBS. Se faltar uma credencial, conclua primeiro as demais etapas e informe exatamente o que depende de mim.

FIM DO PROMPT
