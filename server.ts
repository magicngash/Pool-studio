import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createCueMasterApp } from './src/server/app.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_FILE = process.env.CUEMASTER_DATA_FILE
  ? path.resolve(process.env.CUEMASTER_DATA_FILE)
  : path.resolve(__dirname, 'data', 'tournament.json');

const isProd = process.env.NODE_ENV === 'production' || process.argv.includes('--prod');

async function startServer() {
  const { app } = createCueMasterApp({
    dataFilePath: DATA_FILE,
    port: PORT,
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (!fs.existsSync(distDir)) {
      console.error(
        `[CueMaster] Production build directory not found at ${distDir}. Run "npm run build" first.`
      );
      process.exit(1);
    }
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log('');
    console.log('======================================================');
    console.log('  CueMaster Lite Server Running');
    console.log('======================================================');
    console.log(`  Operator Dashboard : http://localhost:${PORT}`);
    console.log(`  TV / HDMI Display  : http://localhost:${PORT}/tv`);
    console.log(`  Data File          : ${DATA_FILE}`);
    console.log('  Listening on 0.0.0.0 (LAN accessible)');
    console.log('  Keep this window open during the tournament.');
    console.log('======================================================');
    console.log('');
  });
}

startServer().catch((err) => {
  console.error('[CueMaster] Fatal startup error:', err);
  process.exit(1);
});
