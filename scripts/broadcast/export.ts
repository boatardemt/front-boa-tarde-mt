import { readFile, writeFile, mkdir, readdir, cp, stat } from 'node:fs/promises';
import { resolve, join, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { COLLECTION, TRANSITION_SOUND, sceneName } from './obs';
import { SCREENS, BROADCAST_PATH, type Screen } from '../../src/lib/electionBroadcast';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const output = resolve(process.argv[2] || join(root, '.broadcast', 'export-' + Date.now()));
const insideProject = relative(root, output);
if (!insideProject.startsWith('..') && !isAbsolute(insideProject) && !insideProject.startsWith('.broadcast\\') && !insideProject.startsWith('.broadcast/')) throw new Error('Escolha uma pasta fora do projeto.');
try { await stat(output); throw new Error('A pasta de exportação já existe. Escolha uma pasta nova.'); }
catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
const obsRoot = join(process.env.APPDATA || '', 'obs-studio');
const sceneDir = join(obsRoot, 'basic', 'scenes');
let collection: Record<string, any> | undefined;
for (const file of await readdir(sceneDir)) {
  if (!file.endsWith('.json')) continue;
  const data = JSON.parse(await readFile(join(sceneDir, file), 'utf8'));
  if (data.name === COLLECTION) { collection = data; break; }
}
if (!collection) throw new Error('A coleção da live não foi encontrada no OBS. Execute o setup primeiro.');
const names = new Set(Object.keys(SCREENS).map(key => sceneName(key as Screen)));
const originals = collection.sources.filter((source: any) => source.name === TRANSITION_SOUND || names.has(source.name) || [...names].some(name => source.name === `${name} - Navegador`));
if (originals.filter((source: any) => source.id === 'scene').length !== 10 || originals.filter((source: any) => source.id === 'browser_source').length !== 10) throw new Error('A coleção precisa conter as dez cenas e as dez fontes de navegador.');
if (!originals.some((source: any) => source.name === TRANSITION_SOUND && source.id === 'ffmpeg_source')) throw new Error('Inicie o controlador atualizado para configurar o som antes de exportar.');
const sources = originals.map((source: any) => {
  const allowed = ['prev_ver', 'name', 'uuid', 'id', 'versioned_id', 'mixers', 'sync', 'flags', 'volume', 'balance', 'enabled', 'muted', 'deinterlace_mode', 'deinterlace_field_order', 'monitoring_type'];
  const clean = Object.fromEntries(allowed.filter(key => key in source).map(key => [key, source[key]]));
  if (source.id === 'browser_source') {
    const screen = (Object.keys(SCREENS) as Screen[]).find(key => source.name === `${sceneName(key)} - Navegador`)!;
    clean.settings = { width: 1920, height: 1080, fps: 30, shutdown: true, restart_when_active: false, reroute_audio: true, url: `http://127.0.0.1:4466${BROADCAST_PATH}${screen}` };
    clean.muted = true;
  } else if (source.id === 'ffmpeg_source' && source.name === TRANSITION_SOUND) {
    clean.settings = { is_local_file: false, input: 'http://127.0.0.1:4466/audio/transicao.wav', input_format: 'wav', looping: false, restart_on_activate: false, close_when_inactive: false, clear_on_media_end: true };
    clean.muted = false; clean.volume = 0.35; clean.mixers = 1;
  } else if (source.id === 'scene') {
    const items = source.settings.items.filter((item: any) => originals.some((s: any) => ['browser_source', 'ffmpeg_source'].includes(s.id) && (s.name === item.name || s.uuid === item.source_uuid)));
    if (items.length !== 2) throw new Error(`A cena ${source.name} precisa da fonte de navegador e do som de transição.`);
    clean.settings = { id_counter: source.settings.id_counter, custom_size: false, items: items.map((item: any) => ({ ...item, private_settings: {} })) };
  } else throw new Error('Tipo de fonte não portátil: ' + source.id);
  clean.hotkeys = {}; clean.private_settings = {};
  return clean;
});
const cleanCollection = {
  name: COLLECTION, version: collection.version, canvases: collection.canvases,
  sources, groups: [], scene_order: collection.scene_order.filter((s: any) => names.has(s.name)),
  current_scene: sceneName('atualizacoes'), current_program_scene: sceneName('atualizacoes'),
  current_transition: 'Fade', transition_duration: 300, transitions: [], quick_transitions: [],
};
await mkdir(output, { recursive: true });
const obsOutput = join(output, 'OBS');
const profileOutput = join(obsOutput, 'Perfil-YouTube');
await mkdir(profileOutput, { recursive: true });
await writeFile(join(obsOutput, 'Boa-Tarde-MT-Segundo-Turno.json'), JSON.stringify(cleanCollection, null, 2));
await writeFile(join(profileOutput, 'basic.ini'), `[General]\nName=${COLLECTION}\n\n[Video]\nBaseCX=1920\nBaseCY=1080\nOutputCX=1920\nOutputCY=1080\nFPSType=2\nFPSCommon=30\nFPSInt=30\nFPSNum=30\nFPSDen=1\n\n[Output]\nMode=Simple\n\n[SimpleOutput]\nVBitrate=6000\nABitrate=128\nStreamEncoder=x264\nPreset=veryfast\n\n[Audio]\nSampleRate=48000\nChannelSetup=Stereo\n`);
await writeFile(join(profileOutput, 'service.json'), JSON.stringify({ type: 'rtmp_common', settings: { service: 'YouTube - RTMPS', server: 'rtmps://a.rtmps.youtube.com:443/live2', key: '', use_auth: false } }, null, 2));

// Include the application and lockfile, never the local runtime, secrets or node_modules.
const project = join(output, 'projeto');
const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { cwd: root }).toString('utf8').split('\0').filter(Boolean);
for (const file of new Set(files)) {
  if (file.startsWith('.env') && file !== '.env.example') continue;
  if (file === '.mcp.json' || file.startsWith('.codex/') || file.startsWith('.agents/')) continue;
  if (file.startsWith('.broadcast/') || file.startsWith('node_modules/') || file.startsWith('.git/')) continue;
  const source = resolve(root, file);
  const rel = relative(root, source);
  if (rel.startsWith('..') || isAbsolute(rel)) throw new Error('Arquivo fora do projeto');
  try { if (!(await stat(source)).isFile()) continue; } catch { continue; }
  const target = join(project, file); await mkdir(resolve(target, '..'), { recursive: true }); await cp(source, target);
}
if (!(await stat(join(root, 'dist', 'index.html'))).isFile()) throw new Error('Execute npm run build antes de exportar.');
await cp(join(root, 'dist'), join(project, 'dist'), { recursive: true });
await writeFile(join(output, 'INICIAR-CONTROLE.cmd'), '@echo off\r\npowershell.exe -NoProfile -File "%~dp0projeto\\scripts\\broadcast\\start.ps1"\r\nif errorlevel 1 pause\r\n');
await writeFile(join(output, 'LEIA-PRIMEIRO.md'), `# Migrar a live para outro PC\n\n1. Instale OBS Studio e Node.js 20+ no PC de destino.\n2. Extraia todo o pacote em uma pasta permanente, sem separar a pasta projeto.\n3. No OBS: Coleção de cenas → Importar → selecione OBS/Boa-Tarde-MT-Segundo-Turno.json.\n4. No OBS: Perfil → Importar → selecione a pasta OBS/Perfil-YouTube. Selecione o perfil e a coleção **${COLLECTION}**.\n5. No OBS: Ferramentas → Configurações do servidor WebSocket → habilite o servidor, porta 4455, com autenticação e senha próprias desse PC.\n6. Na pasta projeto, abra um terminal e execute **npm ci**. A compilação dist já está incluída; não é necessário recompilar para usar este pacote.\n7. Execute INICIAR-CONTROLE.cmd e confira http://127.0.0.1:4466/controle. Se a sessão estiver pausada, clique Retomar rotação.\n8. Configure sua chave do YouTube apenas no OBS e inicie a transmissão manualmente.\n\nA exportação das cenas sozinha não transfere o controlador: mantenha a pasta projeto e execute o iniciador no PC de destino. As fontes usam 127.0.0.1; portanto apontam para o próprio computador novo, sem depender dos caminhos do PC original.\n\nO perfil portátil usa x264 para não depender de uma GPU NVIDIA. Se desejar, escolha o encoder da placa do PC de destino nas configurações de saída. O perfil preserva 1080p, 30 FPS, 6000 kbps e áudio 128 kbps.\n\nEste pacote não contém a chave do YouTube, senha do WebSocket, credenciais do GitHub, tokens OAuth, arquivos .env locais, node_modules ou o histórico da apuração deste PC. O histórico começa a ser coletado no novo computador. O MCP é opcional para operação: a live funciona com o controlador sem o Codex aberto.\n\nDetalhes de implementação, operação e reconstrução: projeto/BROADCAST.md e projeto/scripts/broadcast/. Para recriar as cenas em vez de importar, abra o OBS com WebSocket habilitado e execute npm run broadcast:setup dentro da pasta projeto.\n`);
console.log(JSON.stringify({ output, scenes: 10, browserSources: 10, profile: 'YouTube RTMPS, sem chave', application: 'projeto', buildIncluded: true }));
