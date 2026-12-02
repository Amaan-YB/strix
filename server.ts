/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import engineRoutes from './server/routes/engineRoutes';
import integrationRoutes from './server/routes/integrationRoutes';
import gameRoutes from './server/routes/gameRoutes';
import dashboardRoutes from './server/routes/dashboardRoutes';
import coachRoutes from './server/routes/coachRoutes';

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const isProduction = process.env.NODE_ENV === 'production';

// 1. CORS Configuration
app.use(
  cors({
    origin: true,
    credentials: true,
  })
);

app.use(express.json());

// 2. Request Logging Middleware
app.use((req: Request, _res: Response, next: NextFunction) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.url}`);
  next();
});

// 3. Health Check Endpoint
app.get('/api/health', (_req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
    service: 'Grandmaster AI Backend',
    environment: isProduction ? 'production' : 'development',
  });
});

// 4. Stockfish Chess Engine API
app.use('/api/engine', engineRoutes);

// 5. Lichess & Chess.com Integrations API
app.use('/api/integrations', integrationRoutes);

// 6. Imported Chess Games API
app.use('/api/games', gameRoutes);

// 7. Dashboard Overview & Training Tasks API
app.use('/api/dashboard', dashboardRoutes);

// 8. AI Coach (Mikhail Tal & Gemini) API
app.use('/api/coach', coachRoutes);

// 9. API 404 Guard: Ensure all unmatched /api/* requests return JSON 404, NEVER fall through to HTML!
app.all('/api/*', (req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

// 8. Mount Vite Middleware (Dev) or Static Assets (Prod)
async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });

    app.use(vite.middlewares);
  } else {
    // Serve static frontend build in production
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  // 9. Centralized Error Handling Middleware
  app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
    console.error('[Server Error]:', err);
    res.status(err.status || 500).json({
      error: err.message || 'Internal Server Error',
      status: err.status || 500,
    });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Server] Grandmaster AI running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[Server Startup Failure]:', err);
  process.exit(1);
});
