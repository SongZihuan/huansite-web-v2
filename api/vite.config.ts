import { defineConfig } from 'vite';
import { contentModulesPlugin } from '../content-modules/vite-plugin.ts';

export default defineConfig({
  plugins: [contentModulesPlugin()],
  ssr: {
    noExternal: true,
    resolve: {
      conditions: ['workerd', 'worker', 'module', 'import', 'default'],
      externalConditions: ['workerd', 'worker'],
    },
  },
  build: {
    ssr: true,
    outDir: 'dist',
    emptyOutDir: true,
    copyPublicDir: false,
    target: 'es2023',
    minify: true,
    sourcemap: false,
    rolldownOptions: {
      input: { index: 'src/worker.ts' },
      output: {
        format: 'es',
        entryFileNames: '[name].js',
        codeSplitting: false,
      },
    },
  },
});
