import express from 'express';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import healthRouter from './routes/health.js';
import authRouter from './routes/auth.js';
import profileRouter from './routes/profile.js';
import soilRouter from './routes/soil.js';
import cropRouter from './routes/crop.js';
import marketRouter from './routes/market.js';
import weatherRouter from './routes/weather.js';
import notificationsRouter, { startNotificationScheduler } from './routes/notifications.js';
import updatesRouter from './routes/updates.js';
import adminRouter from './routes/admin.js';
import assistantRouter from './routes/assistant.js';

const currentFile = fileURLToPath(import.meta.url);
const currentDirectory = path.dirname(currentFile);
const frontendDirectory = path.resolve(currentDirectory, '../frontend');
const uploadsDirectory = path.resolve(currentDirectory, './uploads');

const allowedOrigins = new Set(
  (process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost,capacitor://localhost')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
);

export const app = express();
app.disable('x-powered-by');
app.use((request, response, next) => {
  const origin = request.headers.origin;
  if (origin && allowedOrigins.has(origin)) {
    response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    response.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  }
  if (request.method === 'OPTIONS') return response.sendStatus(204);
  return next();
});
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(uploadsDirectory));
app.use('/api', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/profile', profileRouter);
app.use('/api/soil', soilRouter);
app.use('/api/crop', cropRouter);
app.use('/api/market', marketRouter);
app.use('/api/weather', weatherRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/updates', updatesRouter);
app.use('/api/admin', adminRouter);
app.use('/api/assistant', assistantRouter);
app.use(express.static(frontendDirectory));
app.get('*', (_request, response) => response.sendFile(path.join(frontendDirectory, 'index.html')));

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;
if (isDirectRun) {
  const port = Number(process.env.PORT || 3000);
  app.listen(port, () => {
    console.log(`Bhumi Mitra is available at http://localhost:${port}`);
    console.log('Phase 2A active: SQLite database and farmer auth endpoints are enabled.');
    startNotificationScheduler();
  });
}
