import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appDirectory = path.dirname(fileURLToPath(import.meta.url));
const packagesDirectory = path.resolve(appDirectory, '../../packages');
const watchedPackages = ['game-core', 'server-shared', 'shared/consts', 'shared/exception', 'shared/protocol', 'shared/utils', 'shared/types'];
const watchPaths = [path.join(appDirectory, 'dist'), ...watchedPackages.map(name => path.join(packagesDirectory, name, 'dist'))];
const entry = path.join(appDirectory, 'dist', 'main.js');
const children = [];

function run(command, args) {
  const child = spawn(command, args, { cwd: appDirectory, stdio: 'inherit' });
  children.push(child);
  return child;
}

function stopAll(signal) {
  for (const child of children) child.kill(signal);
  process.exit(0);
}

process.on('SIGINT', () => stopAll('SIGINT'));
process.on('SIGTERM', () => stopAll('SIGTERM'));

const compiler = run('pnpm', ['exec', 'nest', 'build', '--watch', '--preserveWatchOutput']);
compiler.on('exit', code => stopAll(code === 0 ? 'SIGTERM' : 'SIGINT'));

const waitForEntry = setInterval(() => {
  if (!existsSync(entry)) return;
  clearInterval(waitForEntry);
  run(process.execPath, ['--enable-source-maps', ...watchPaths.map(watchPath => `--watch-path=${watchPath}`), entry]);
}, 300);
