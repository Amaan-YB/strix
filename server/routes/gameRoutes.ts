/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Router } from 'express';
import { IntegrationController } from '../controllers/integrationController';
import { requireAuth } from '../middleware/auth';

const router = Router();

// ==========================================
// Imported Games Library Endpoints (/api/games/...)
// ==========================================

// GET /api/games/imported - List user's imported games with filtering and pagination
router.get('/imported', requireAuth, IntegrationController.getImportedGames);

// GET /api/games/imported/:id - Get single game details
router.get('/imported/:id', requireAuth, IntegrationController.getImportedGameById);

// GET /api/games/imported/:id/analysis - Get saved Stockfish analysis for a game
router.get('/imported/:id/analysis', requireAuth, IntegrationController.getImportedGameAnalysis);

// DELETE /api/games/imported/:id - Delete an imported game
router.delete('/imported/:id', requireAuth, IntegrationController.deleteImportedGame);

// POST /api/games/imported/:id/analyze - Dispatches game to Stockfish analysis
router.post('/imported/:id/analyze', requireAuth, IntegrationController.analyzeImportedGame);

// POST /api/games/save-bot-game - Saves a completed Play vs Bot game to Game Library
router.post('/save-bot-game', requireAuth, IntegrationController.saveBotGame);

export default router;

