import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createConnection } from 'node:net';

const settingsPath = join(process.env.APPDATA, 'obs-studio', 'plugin_config', 'obs-websocket', 'config.json');
const settings = JSON.parse(await readFile(settingsPath, 'utf8'));
process.env.OBS_WEBSOCKET_URL = `ws://127.0.0.1:${settings.server_port || 4455}`;
process.env.OBS_WEBSOCKET_PASSWORD = settings.auth_required ? settings.server_password : '';
if (settings.auth_required && !settings.server_password) throw new Error('OBS WebSocket password is missing.');

// Keep MCP discovery available even when OBS has not been opened yet.
const { server, obsClient } = await import('./node_modules/obs-mcp/build/server.js');
const { StdioServerTransport } = await import('@modelcontextprotocol/sdk/server/stdio.js');
const { initialize } = await import('./node_modules/obs-mcp/build/tools/index.js');
await initialize(server, obsClient);
await server.connect(new StdioServerTransport());

let connecting = false;
async function connectOBS() {
  if (connecting || obsClient.identified) return;
  connecting = true;
  try {
    await new Promise((resolve, reject) => {
      const socket = createConnection({ host: '127.0.0.1', port: settings.server_port || 4455 });
      socket.setTimeout(1500);
      socket.once('connect', () => { socket.destroy(); resolve(); });
      socket.once('error', reject);
      socket.once('timeout', () => { socket.destroy(); reject(new Error('OBS connection timeout')); });
    });
    await obsClient.connect();
  } catch {
    obsClient.disconnect();
  } finally {
    connecting = false;
  }
}
const retryTimer = setInterval(connectOBS, 3000);
await connectOBS();
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => {
  clearInterval(retryTimer);
  obsClient.disconnect();
  process.exit(0);
});
