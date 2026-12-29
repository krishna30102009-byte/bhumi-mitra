import express from 'express';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import healthRouter from './routes/health.js';

const currentFile = fileURLToPath(import.meta.url);
const currentDirectory = path.dirname(currentFile);
const frontendDirectory = path.resolve(currentDirectory, '../frontend');

export const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '100kb' }));
app.use('/api', healthRouter);
app.use(express.static(frontendDirectory));
app.get('*', (_request, response) => response.sendFile(path.join(frontendDirectory, 'index.html')));

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isDirectRun) {
  const port = Number(process.env.PORT || 3000);
  app.listen(port, () => {
    console.log(`Smart Krishi is available at http://localhost:${port}`);
    console.log('Prototype mode: no weather, market, AI, or Supabase service is connected.');
  });
}
