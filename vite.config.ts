import { defineConfig } from 'vite';
import electron from 'vite-plugin-electron';
import { resolve } from 'path';

export default defineConfig(({ command, mode }) => {
  const enableElectron = mode === 'electron' || command === 'build';

  return {
    plugins: [
      ...(enableElectron
        ? [
            electron([
              {
                entry: resolve(__dirname, 'electron/main/index.ts'),
                vite: {
                  build: {
                    outDir: resolve(__dirname, 'dist-electron/main'),
                    rollupOptions: {
                      external: ['electron'],
                    },
                  },
                },
              },
              {
                entry: resolve(__dirname, 'electron/preload/index.ts'),
                onstart(options) {
                  options.reload();
                },
                vite: {
                  build: {
                    outDir: resolve(__dirname, 'dist-electron/preload'),
                    rollupOptions: {
                      external: ['electron'],
                      output: {
                        format: 'cjs',
                        entryFileNames: '[name].cjs',
                      },
                    },
                  },
                },
              },
            ]),
          ]
        : []),
    ],
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src'),
      },
    },
    build: {
      outDir: resolve(__dirname, 'dist'),
      emptyOutDir: true,
    },
  };
});
