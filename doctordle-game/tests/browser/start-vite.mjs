import { mkdir, appendFile } from 'node:fs/promises'
import { spawn } from 'node:child_process'

await mkdir('test-results', { recursive: true })
const logPath = 'test-results/vite-server.log'
await appendFile(logPath, `\n--- Vite start ${new Date().toISOString()} ---\n`)

const vite = spawn(process.platform === 'win32' ? 'cmd.exe' : 'npx', process.platform === 'win32'
  ? ['/d', '/s', '/c', 'vite --config tests/browser/vite.config.mjs --host 127.0.0.1']
  : ['vite', '--config', 'tests/browser/vite.config.mjs', '--host', '127.0.0.1'], {
  stdio: ['ignore', 'pipe', 'pipe'],
  env: {
    ...process.env,
    // Keep local browser fixtures isolated from developer/production auth.
    VITE_CLERK_JWT_AUDIENCE: process.env.VITE_CLERK_JWT_AUDIENCE ?? 'wardle',
  },
  shell: false,
})

const write = (chunk) => appendFile(logPath, chunk).catch(() => {})
vite.stdout.on('data', write)
vite.stderr.on('data', write)
vite.on('error', (error) => { void write(`\n[startup error] ${error.stack ?? error}\n`) })
vite.on('exit', (code, signal) => {
  void write(`\n[exit] code=${code ?? 'null'} signal=${signal ?? 'null'}\n`)
  process.exit(code ?? 1)
})

const stop = () => { if (!vite.killed) vite.kill('SIGTERM') }
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
process.on('exit', stop)
