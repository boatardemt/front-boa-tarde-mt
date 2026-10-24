import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Original, deterministic soft sweep. No downloaded samples or licensed audio.
const rate = 48_000;
const duration = 0.45;
const count = Math.round(rate * duration);
const wav = Buffer.alloc(44 + count * 2);
wav.write('RIFF', 0); wav.writeUInt32LE(wav.length - 8, 4); wav.write('WAVEfmt ', 8);
wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
wav.writeUInt32LE(rate, 24); wav.writeUInt32LE(rate * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
wav.write('data', 36); wav.writeUInt32LE(count * 2, 40);
let seed = 7011, filtered = 0, previous = 0;
for (let i = 0; i < count; i++) {
  const t = i / rate, progress = i / (count - 1);
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  const noise = seed / 0xffffffff * 2 - 1;
  const cutoff = 800 + 3500 * Math.sin(Math.PI * progress);
  const alpha = 1 - Math.exp(-2 * Math.PI * cutoff / rate);
  filtered += alpha * (noise - filtered);
  const high = filtered - previous; previous += 0.025 * high;
  const envelope = Math.sin(Math.PI * progress) ** 2;
  const tone = Math.sin(2 * Math.PI * (750 * t + 350 * t * t)) * 0.06;
  const sample = Math.max(-1, Math.min(1, (high * 0.65 + tone) * envelope * 0.55));
  wav.writeInt16LE(Math.round(sample * 32767), 44 + i * 2);
}
const directory = fileURLToPath(new URL('../../public/audio/', import.meta.url));
await mkdir(directory, { recursive: true });
await writeFile(directory + 'transicao.wav', wav);
console.log('Som original de transição: public/audio/transicao.wav (0,45 s)');
