import { defineConfig } from 'vite';
import laravel from 'laravel-vite-plugin';
import { bunny } from 'laravel-vite-plugin/fonts';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
    plugins: [
        laravel({
            input: [
                'resources/css/app.css',
                'resources/js/app.js',
                'resources/js/pages/editor.js',
                'resources/js/pages/viewer.js',
                'resources/js/pages/dashboard.js',
            ],
            refresh: true,
            fonts: [
                bunny('Instrument Sans', { weights: [400, 500, 600, 700] }),
                bunny('Newsreader', { weights: [400, 500, 600] }),
                bunny('Caveat', { weights: [500, 700] }),
            ],
        }),
        tailwindcss(),
    ],
    server: {
        watch: {
            ignored: ['**/storage/framework/views/**'],
        },
    },
});
