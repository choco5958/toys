import react from '@vitejs/plugin-react';
import { readdirSync, existsSync } from 'fs';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';

const packagesRoot = path.resolve(__dirname, '../../packages');

function workspaceDistDirectories(): string[] {
  const directories: string[] = [];
  for (const group of [packagesRoot, path.join(packagesRoot, 'shared')]) {
    for (const entry of readdirSync(group, { withFileTypes: true })) {
      const dist = path.join(group, entry.name, 'dist');
      if (entry.isDirectory() && existsSync(path.join(group, entry.name, 'package.json'))) directories.push(dist);
    }
  }
  return directories;
}

function watchWorkspaceDist(): Plugin {
  return {
    name: 'watch-workspace-dist',
    configureServer(server) {
      server.watcher.add(workspaceDistDirectories());
    },
  };
}

export default defineConfig({
  plugins: [react(), watchWorkspaceDist()],
  envDir: path.resolve(__dirname, '../..'),
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 3300,
    host: true,
    watch: {
      ignored: [
        path.resolve(__dirname, '../api') + '/**',
        path.resolve(__dirname, '../../assets') + '/**',
        path.resolve(__dirname, '../../screenshots') + '/**',
        '**/.turbo/**',
        '**/dist/**/*.map',
      ],
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
});
