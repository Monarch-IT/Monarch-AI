import { defineConfig } from 'vite'
import electron from 'vite-plugin-electron'

// Configuration for web mirror version
export default defineConfig({
    plugins: [
        electron([
            {
                // Main-Process entry file for web mirror
                entry: 'electron/main-web.ts',
            },
            {
                entry: 'electron/preload.ts',
                onstart(options) {
                    options.reload()
                },
            },
        ]),
    ],
})
