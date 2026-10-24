import express from 'express';
import { readFile, writeFile, mkdir, rename, open, unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OBSWebSocket } from 'obs-websocket-js';
import { Rotation, type RotationState } from './rotation';
import { ElectionData } from './data';
import { connectOBS, setupOBS, ensureTransitionSound, playTransitionSound, COLLECTION, sceneName } from './obs';
import { ROTATION, SCREENS, hasVotes, appendHistory, type BroadcastSnapshot, type Screen } from '../../src/lib/electionBroadcast';

const root = resolve(fileURLToPath(new URL('../..', import.meta.url)));
const runtime = join(root, '.broadcast');
await mkdir(runtime, { recursive: true });
const port = Number(process.env.BROADCAST_PORT || 4466);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Porta de transmissão inválida');
const baseURL = `http://127.0.0.1:${port}`;
const statePath = join(runtime, 'state-2026-round2.json');
const lockPath = join(runtime, 'director.lock');
let saved: { rotation?: RotationState; history?: BroadcastSnapshot['history'] } = {};
try { saved = JSON.parse(await readFile(statePath, 'utf8')); } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') console.error('Estado anterior não pôde ser lido; iniciando uma sessão nova.'); }
// A stale lock can remain after power loss; never stop another process to acquire it.
try { const pid = Number(await readFile(lockPath, 'utf8')); let alive = true; try { process.kill(pid, 0); } catch (e) { alive = (e as NodeJS.ErrnoException).code !== 'ESRCH'; } if (alive) throw new Error('Outro controlador já está em execução'); await unlink(lockPath); }
catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
const lock = await open(lockPath, 'wx'); await lock.writeFile(String(process.pid));
const rotation = new Rotation(saved.rotation);
// Expired interrupted batches must not be replayed after restarting the PC.
if (Date.now() - rotation.state.lastInterrupt > 300_000) { rotation.state.pending = {}; rotation.state.updates = []; if (rotation.state.resume) { Object.assign(rotation.state, rotation.state.resume); rotation.state.resume = undefined; } }
const data = new ElectionData((process.env.BROADCAST_API || 'https://api.boatardemt.com/api').replace(/\/$/, ''));
let history = saved.history || [];
let connected = false;
let connecting = false;
let inCollection = false;
let expectedScene = '';
let selectedScreen: Screen | undefined;
let preserveSelection = false;
let stopping = false;
let rehearsalState: RotationState | undefined;
let observedScene = '';
let soundReady = false;
let soundCount = 0;
let lastSoundAt: string | undefined;
let lastSceneAt: string | undefined;
function endRehearsal() {
  if (!rehearsalState) return;
  rotation.state = rehearsalState; rehearsalState = undefined;
  selectedScreen = undefined; preserveSelection = true;
}
const obs = new OBSWebSocket();
obs.on('ConnectionClosed', () => { connected = false; inCollection = false; expectedScene = ''; soundReady = false; });
obs.on('ConnectionError', () => {});
obs.on('CurrentSceneCollectionChanged', ({ sceneCollectionName }) => { inCollection = sceneCollectionName === COLLECTION; if (!inCollection) rotation.state.paused = true; });
obs.on('CurrentProgramSceneChanged', ({ sceneName: next }) => {
  if (expectedScene && next !== expectedScene) rotation.state.paused = true;
  if (next !== observedScene) {
    observedScene = next; lastSceneAt = new Date().toISOString();
    if (soundReady && inCollection && next.startsWith('BTMT - ')) void playTransitionSound(obs).then(() => { soundCount++; lastSoundAt = new Date().toISOString(); }).catch(error => console.error('Som: ' + (error as Error).message));
  }
});
obs.on('StreamStateChanged', ({ outputActive }) => { if (outputActive) endRehearsal(); });
obs.on('RecordStateChanged', ({ outputActive }) => { if (outputActive) endRehearsal(); });

const snapshot = (): BroadcastSnapshot => ({ local: true, rehearsal: Boolean(rehearsalState), collectedAt: data.collectedAt, error: data.error,
  paused: rotation.state.paused, current: rotation.state.current, selections: data.selections,
  national: data.national, map: data.map, governors: data.governors, results: data.results, history, updates: rotation.state.updates });
const app = express();
app.disable('x-powered-by');
app.use((req, res, next) => {
  if (req.headers.host !== `127.0.0.1:${port}` && req.headers.host !== `localhost:${port}`) return res.sendStatus(403);
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET' && req.headers.origin !== baseURL) return res.sendStatus(403);
  next();
});
app.get('/broadcast/snapshot', (_req, res) => res.json(snapshot()));
app.get('/broadcast/status', (_req, res) => res.json({ connected, inCollection, paused: rotation.state.paused, screen: rotation.state.current, remaining: Math.max(0, rotation.state.remaining), phase: rehearsalState ? 'ensaio' : hasVotes(data.national) ? 'apuracao' : 'aguardando', soundCount, lastSoundAt, lastSceneAt, error: data.error }));
app.post('/broadcast/control/:action', async (req, res) => {
  try {
  if (!['pause', 'resume', 'rehearsal', 'end-rehearsal'].includes(req.params.action)) return res.sendStatus(400);
  if (req.params.action === 'rehearsal') {
    if (!connected || !inCollection) return res.status(409).send('Conecte o OBS e selecione a coleção da live.');
    const [stream, record] = await Promise.all([obs.call('GetStreamStatus'), obs.call('GetRecordStatus')]);
    if (stream.outputActive || record.outputActive) return res.status(409).send('O ensaio só pode começar sem transmissão ou gravação em andamento.');
    if (hasVotes(data.national)) return res.status(409).send('A apuração já começou. Use a rotação automática.');
    if (!rehearsalState) rehearsalState = structuredClone(rotation.state);
    rotation.state.current = 'placar'; rotation.state.remaining = 30_000; rotation.state.resume = undefined; rotation.state.paused = false;
    selectedScreen = undefined;
    return res.json({ rehearsal: true });
  }
  if (req.params.action === 'end-rehearsal') { endRehearsal(); await persist(); return res.json({ rehearsal: false }); }
  if (req.params.action === 'resume' && (!connected || !inCollection)) return res.status(409).send('Selecione a coleção Boa Tarde MT - Segundo turno no OBS.');
  rotation.state.paused = req.params.action === 'pause';
  if (!rotation.state.paused) { selectedScreen = undefined; preserveSelection = true; }
  await persist(); res.json({ paused: rotation.state.paused });
  } catch { res.status(500).send('Não foi possível aplicar o comando. Confira a conexão com o OBS.'); }
});
app.get('/controle', (_req, res) => res.type('html').send(`<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Controle da live · Boa Tarde MT</title><body style="background:#10100f;color:white;font:20px system-ui;padding:40px"><h1>Live · Boa Tarde MT</h1><p>A transmissão é iniciada e encerrada no OBS.</p><p id="status">Conectando…</p><button onclick="act('pause')">Pausar rotação</button> <button onclick="act('resume')">Retomar rotação</button> <button onclick="act('rehearsal')">Ensaiar as 10 cenas</button> <button onclick="act('end-rehearsal')">Encerrar ensaio</button><p id="error"></p><script>async function act(a){const r=await fetch('/broadcast/control/'+a,{method:'POST'});if(!r.ok)document.querySelector('#error').textContent=await r.text();else document.querySelector('#error').textContent='';}async function status(){try{const s=await(await fetch('/broadcast/status')).json();document.querySelector('#status').textContent=(s.connected?'OBS conectado':'OBS desconectado')+' · '+(s.paused?'Pausado':'Automático')+' · '+s.screen+' · '+(s.phase==='aguardando'?'Aguardando os primeiros votos do 2º turno':s.phase==='ensaio'?'ENSAIO DE CENAS':'Apuração em andamento')+' · próxima troca: '+(s.phase==='aguardando'?'após os primeiros votos':Math.ceil(s.remaining/1000)+' s')+' · sons: '+s.soundCount; }catch{document.querySelector('#status').textContent='Controlador desconectado';}}setInterval(status,1000);status();</script></body></html>`));
app.get('/eleicoes-2026', (_req, res) => res.redirect(308, '/eleicoes-2026/segundo-turno?round=2'));
app.use(express.static(join(root, 'dist'), { index: false }));
app.get('*', async (req, res) => {
  if (!req.path.startsWith('/eleicoes-2026/segundo-turno/obs/')) return res.redirect('/controle');
  try { const html = await readFile(join(root, 'dist/index.html'), 'utf8'); res.type('html').send(html.replace('<head>', '<head><script>window.__BROADCAST_LOCAL__=true;</script>')); }
  catch { res.status(503).send('Execute npm run build antes de abrir as telas.'); }
});

let writeQueue = Promise.resolve();
function persist() {
  const body = JSON.stringify({ rotation: rehearsalState || rotation.state, history });
  writeQueue = writeQueue.catch(() => {}).then(async () => { const temp = statePath + '.tmp'; await writeFile(temp, body); await rename(temp, statePath); });
  return writeQueue;
}
const server = app.listen(port, '127.0.0.1', () => console.log(`Controle da live: ${baseURL}/controle`));
server.on('error', error => { console.error(error.message); void stop(1); });
async function ensureOBS() {
  if (connected || connecting) return;
  connecting = true;
  try {
    await connectOBS(obs); connected = true;
    if (process.argv.includes('--setup-obs')) { await setupOBS(obs, baseURL, join(runtime, 'previous-obs.json')); process.argv = process.argv.filter(a => a !== '--setup-obs'); }
    const collection = await obs.call('GetSceneCollectionList');
    inCollection = collection.currentSceneCollectionName === COLLECTION;
    if (!inCollection) rotation.state.paused = true;
    if (inCollection) {
      await ensureTransitionSound(obs, baseURL); soundReady = true;
      observedScene = (await obs.call('GetCurrentProgramScene')).currentProgramSceneName;
    }
    selectedScreen = undefined;
  } catch (error) { console.error('OBS: ' + (error as Error).message); await obs.disconnect(); connected = false; }
  finally { connecting = false; }
}
async function updateScene() {
  if (!connected || !inCollection || rotation.state.paused) return;
  const screen = rotation.state.current;
  if (selectedScreen !== screen) {
    const restored = preserveSelection || (rotation.state.updates.length && screen !== 'atualizacoes' && selectedScreen === 'atualizacoes');
    if (!restored || !data.selections[screen]) {
      const selected = await data.select(screen, rotation, Boolean(rehearsalState));
      if (!selected) { rotation.state.remaining = 0; return; }
    }
    expectedScene = sceneName(screen);
    await obs.call('SetCurrentProgramScene', { sceneName: expectedScene });
    selectedScreen = screen;
    preserveSelection = false;
  }
  const selection = data.selections[screen];
  if (selection && ['estados', 'capitais', 'mato-grosso', 'governadores'].includes(screen)) void data.result(selection);
}
let busy = false;
let collecting = false;
let lastSaved = 0;
let lastConnect = 0;
async function collect() {
  if (collecting || stopping) return;
  collecting = true;
  try {
    await data.refresh();
    history = appendHistory(history, data.national);
    rotation.ingest(data.map);
  } finally { collecting = false; }
}
async function tick() {
  if (busy || stopping) return;
  busy = true;
  try {
    if (!connected && Date.now() - lastConnect > 5000) { lastConnect = Date.now(); await ensureOBS(); }
    void collect().catch(error => console.error('Coleta: ' + (error as Error).message));
    if (rehearsalState && hasVotes(data.national)) endRehearsal();
    const eligible = rehearsalState ? Object.keys(SCREENS) as Screen[] : ROTATION.filter(s => s !== 'evolucao' || history.length >= 2).filter(s => s !== 'governadores' || data.governors?.areas.some(a => a.available && a.candidates.length >= 2));
    rotation.tick(Date.now(), data.national, eligible, Boolean(rehearsalState));
    await updateScene();
    if (Date.now() - lastSaved > 5000) { await persist(); lastSaved = Date.now(); }
  } catch (error) { console.error('Controlador: ' + (error as Error).message); }
  finally { busy = false; }
}
const interval = setInterval(() => { void tick(); }, 1000);
async function stop(code = 0) {
  if (stopping) return;
  stopping = true; clearInterval(interval);
  await persist(); await obs.disconnect(); server.close(); await lock.close(); await unlink(lockPath);
  process.exit(code);
}
for (const signal of ['SIGINT', 'SIGTERM'] as const) process.on(signal, () => { void stop(); });
if (!existsSync(join(root, 'dist/index.html'))) console.error('Build ausente: execute npm run build.');
await tick();
