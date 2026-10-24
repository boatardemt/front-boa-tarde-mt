import assert from 'node:assert/strict';
import { writeFile } from 'node:fs/promises';
import { OBSWebSocket, EventSubscription } from 'obs-websocket-js';
import { connectOBS, TRANSITION_SOUND, sceneName } from './obs';
import { SCREENS, type Screen } from '../../src/lib/electionBroadcast';

const baseURL = 'http://127.0.0.1:4466';
const output = process.argv[2] || '.broadcast/verification.json';
const obs = new OBSWebSocket();
const events: { scene: string; elapsedSeconds: number }[] = [];
let peak = 0;
let started = 0;
let running = false;
const expected = (Object.keys(SCREENS) as Screen[]).map(sceneName);
const command = async (action: string) => {
  const response = await fetch(`${baseURL}/broadcast/control/${action}`, { method: 'POST', headers: { Origin: baseURL } });
  if (!response.ok) throw new Error(await response.text());
};
obs.on('CurrentProgramSceneChanged', ({ sceneName: next }) => {
  if (running && expected.includes(next) && events.at(-1)?.scene !== next) {
    const event = { scene: next, elapsedSeconds: Math.round((Date.now() - started) / 100) / 10 };
    events.push(event); console.log(JSON.stringify(event));
  }
});
obs.on('InputVolumeMeters', ({ inputs }) => {
  // Column 1 is the post-fader peak; column 2 is the input peak before gain.
  for (const input of inputs) if (input.inputName === TRANSITION_SOUND) peak = Math.max(peak, ...(input.inputLevelsMul as number[][]).map(channel => channel[1] || 0));
});
try {
  await connectOBS(obs);
  await obs.reidentify({ eventSubscriptions: EventSubscription.All | EventSubscription.InputVolumeMeters });
  assert.equal((await obs.call('GetStreamStatus')).outputActive, false, 'O teste não pode rodar durante uma live.');
  assert.equal((await obs.call('GetRecordStatus')).outputActive, false, 'O teste não pode rodar durante gravação.');
  assert.equal((await obs.call('GetInputMute', { inputName: TRANSITION_SOUND })).inputMuted, false);
  const before = await (await fetch(baseURL + '/broadcast/status')).json();
  started = Date.now(); running = true;
  await command('rehearsal');
  while (Date.now() - started < 360_000) {
    await new Promise(resolve => setTimeout(resolve, 1000));
    const status = await (await fetch(baseURL + '/broadcast/status')).json();
    if (status.phase !== 'ensaio') throw new Error('O ensaio foi encerrado: a apuração ou uma saída do OBS pode ter começado.');
    if (events.length >= 11 && new Set(events.map(e => e.scene)).size === 10) break;
  }
  assert.deepEqual(events.slice(0, 10).map(event => event.scene), expected, 'As dez cenas precisam aparecer na ordem definida.');
  assert.equal(events[10]?.scene, expected[0], 'A rotação deve iniciar um novo ciclo.');
  assert.ok(peak > 0.0001, 'O OBS precisa produzir sinal de áudio real do efeito.');
  assert.ok(peak < 1, 'O efeito não pode saturar a saída de áudio.');
  const after = await (await fetch(baseURL + '/broadcast/status')).json();
  assert.ok(after.soundCount - before.soundCount >= 10, 'Cada troca precisa disparar o som.');
  const report = { verifiedAt: new Date().toISOString(), simulatedVotes: false, events, soundOutputPeakLinear: peak, soundsPlayed: after.soundCount - before.soundCount, status: 'passed' };
  await writeFile(output, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
} finally {
  running = false;
  try { await command('end-rehearsal'); } finally { await obs.disconnect(); }
}
