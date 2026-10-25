# Registro da configuração da live — Boa Tarde MT

Registro salvo em 25/10/2026. Descreve o trabalho já concluído; o estado da apuração deve ser consultado novamente na máquina de destino.

## Código salvo

- Repositório privado: https://github.com/boatardemt/front-boa-tarde-mt
- Branch: `main`.
- Commit da implementação das telas, controlador e exportação: `00ede11795ff483814792d9460e28610574fd71a`.
- Commit dos sons e ensaio: `462b3adfdb1989cb7177cd21869e15ea86eaf55c`.
- Ambos enviados ao GitHub. O diretório de trabalho foi conferido sem alterações pendentes ao salvar este registro.

## Configuração acordada

Dez telas: placar, mapa, estados, atualizações do TSE, capitais, Mato Grosso, regiões, disputas apertadas, governadores e evolução. Visual e arquivos CSS preservados. Página antiga substituída por redirecionamento e card da home apontando para o segundo turno.

No OBS, coleção e perfil `Boa Tarde MT - Segundo turno`, 1920×1080/30 FPS, YouTube RTMPS, Fade de 300 ms. Sem locução, câmera, captura do desktop ou microfone na transmissão. Som original de 0,45 s nas trocas, volume 0,35 na fonte, faixa de áudio 1, monitoração desligada.

Rotação de 30 s. Atualizações novas do TSE interrompem por 20 s, no máximo uma vez por minuto, retomando o tempo restante. Não usar notícias do portal como gatilho. Antes dos primeiros votos oficiais do segundo turno, permanecer na espera; com os votos, iniciar automaticamente. Mudança manual de cena pausa o automático; o painel permite retomá-lo.

## Como funciona

O controlador Node hospeda a compilação local e compartilha as consultas à API entre as fontes do OBS. Roda independentemente do chat. O painel usa `http://127.0.0.1:4466/controle`; o OBS usa WebSocket v5 na porta 4455. Cada computador precisa de sua própria instalação do controlador, dependências e senha local do OBS.

Rotação, histórico e cursores são persistidos em `.broadcast/`, ignorada pelo Git. Histórico antigo, senhas, chave do YouTube, tokens, arquivos `.env` locais e `node_modules` não fazem parte do pacote portátil. A chave de transmissão continua sendo informada somente no OBS.

A integração MCP local usa `obs-mcp@1.0.1` e um inicializador que lê a configuração do OBS e tenta reconexão. Ela foi testada com 125 ferramentas e consultas reais ao OBS. É opcional para operar a live sem o assistente.

## Verificações já feitas

- Onze testes automatizados passaram, incluindo os primeiros votos iniciando a rotação, interrupções, deduplicação, pausa, retomada e ciclo de ensaio.
- Type-check e build de produção passaram.
- Dez telas verificadas no navegador em 1920×1080, sem cortes nem erros de JavaScript.
- Redirecionamento antigo e link do card da home verificados.
- Ciclo real observado no OBS em 24/10/2026: placar → mapa → estados → atualizações → capitais → Mato Grosso → regiões → disputas → governadores → evolução → placar, em aproximadamente 300 s.
- Onze disparos de som detectados nesse ciclo, com sinal de áudio nos medidores do OBS. Sem transmissão, gravação ou votos simulados.
- Ao final do ensaio, o controlador voltou ao automático de espera. Isso é histórico, não uma declaração sobre o estado atual do TSE.

## Arquivos para levar

Use `Boa-Tarde-MT-Live-Completa.zip`: aplicação e compilação, coleção e perfil do OBS, som, MCP opcional, guia, prompt e relatório. Na outra máquina, extraia em pasta permanente, abra o prompt e siga sua sequência. A pasta `projeto/` contém `BROADCAST.md` e todos os scripts para reproduzir a configuração.

O pacote é voltado a Windows. O perfil portátil usa x264 para não depender da GPU do PC original. A instalação pode precisar de acesso à internet para `npm ci`, dados eleitorais, fotos e autenticação do repositório privado.
