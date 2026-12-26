import react from '@vitejs/plugin-react';

export default {
  root: 'nodename',
  base: './',
  plugins: [react()],
  server: { fs: { allow: ['..'] } }, // for countries
  build: { outDir: '../_site/nodename', emptyOutDir: true },
};
