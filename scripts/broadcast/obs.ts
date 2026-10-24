import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { OBSWebSocket } from 'obs-websocket-js';
import { SCREENS, BROADCAST_PATH, type Screen } from '../../src/lib/electionBroadcast';

export const COLLECTION = 'Boa Tarde MT - Segundo turno';
export const sceneName = (screen: Screen) => `BTMT - ${SCREENS[screen]}`;
export async function connectOBS(obs: OBSWebSocket) {
  const path = join(process.env.APPDATA || '', 'obs-studio', 'plugin_config', 'obs-websocket', 'config.json');
  const config = JSON.parse(await readFile(path, 'utf8'));
  await obs.connect(`ws://127.0.0.1:${config.server_port || 4455}`, config.auth_required ? config.server_password : undefined, { rpcVersion: 1 });
}
export async function setupOBS(obs: OBSWebSocket, baseURL: string, backupPath: string) {
  const stream = await obs.call('GetStreamStatus');
  const recording = await obs.call('GetRecordStatus');
  if (stream.outputActive || recording.outputActive) throw new Error('Pare a transmissão e a gravação antes de configurar as cenas.');
  const collections = await obs.call('GetSceneCollectionList');
  const profiles = await obs.call('GetProfileList');
  try { await writeFile(backupPath, JSON.stringify({ collection: collections.currentSceneCollectionName, profile: profiles.currentProfileName }, null, 2), { flag: 'wx' }); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error; }
  if (!profiles.profiles.includes(COLLECTION)) await obs.call('CreateProfile', { profileName: COLLECTION });
  await obs.call('SetCurrentProfile', { profileName: COLLECTION });
  await obs.call('SetVideoSettings', { baseWidth: 1920, baseHeight: 1080, outputWidth: 1920, outputHeight: 1080, fpsNumerator: 30, fpsDenominator: 1 });
  const service = await obs.call('GetStreamServiceSettings');
  const existing = service.streamServiceSettings as Record<string, unknown>;
  await obs.call('SetStreamServiceSettings', { streamServiceType: 'rtmp_common', streamServiceSettings: {
    service: 'YouTube - RTMPS', server: 'rtmps://a.rtmps.youtube.com:443/live2',
    key: String(existing.service || '').includes('YouTube') ? String(existing.key || '') : '',
    use_auth: false,
  } });
  await obs.call('SetProfileParameter', { parameterCategory: 'SimpleOutput', parameterName: 'VBitrate', parameterValue: '6000' });
  await obs.call('SetProfileParameter', { parameterCategory: 'SimpleOutput', parameterName: 'ABitrate', parameterValue: '128' });
  if (!collections.sceneCollections.includes(COLLECTION)) await obs.call('CreateSceneCollection', { sceneCollectionName: COLLECTION });
  await obs.call('SetCurrentSceneCollection', { sceneCollectionName: COLLECTION });
  // Global devices also belong to scene collections; disable them only in this dedicated collection.
  const special = await obs.call('GetSpecialInputs');
  for (const name of Object.values(special)) if (typeof name === 'string' && name) await obs.call('SetInputMute', { inputName: name, inputMuted: true });
  const scenes = await obs.call('GetSceneList');
  const inputs = await obs.call('GetInputList');
  for (const key of Object.keys(SCREENS) as Screen[]) {
    const name = sceneName(key);
    if (!scenes.scenes.some(s => s.sceneName === name)) await obs.call('CreateScene', { sceneName: name });
    const inputName = `${name} - Navegador`;
    const inputSettings = { url: `${baseURL}${BROADCAST_PATH}${key}?build=${Date.now()}`, width: 1920, height: 1080, fps: 30, shutdown: true, restart_when_active: false, reroute_audio: true };
    if (!inputs.inputs.some(i => i.inputName === inputName)) await obs.call('CreateInput', { sceneName: name, inputName, inputKind: 'browser_source', inputSettings, sceneItemEnabled: true });
    else await obs.call('SetInputSettings', { inputName, inputSettings, overlay: true });
    const item = await obs.call('GetSceneItemId', { sceneName: name, sourceName: inputName });
    await obs.call('SetSceneItemTransform', { sceneName: name, sceneItemId: item.sceneItemId, sceneItemTransform: { positionX: 0, positionY: 0, scaleX: 1, scaleY: 1, boundsType: 'OBS_BOUNDS_NONE', alignment: 5, cropLeft: 0, cropRight: 0, cropTop: 0, cropBottom: 0 } });
    await obs.call('SetSceneItemLocked', { sceneName: name, sceneItemId: item.sceneItemId, sceneItemLocked: true });
    await obs.call('SetInputMute', { inputName, inputMuted: true });
  }
  await obs.call('SetCurrentSceneTransition', { transitionName: 'Fade' });
  await obs.call('SetCurrentSceneTransitionDuration', { transitionDuration: 300 });
  await obs.call('SetCurrentProgramScene', { sceneName: sceneName('atualizacoes') });
}
