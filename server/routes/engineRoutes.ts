/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Router } from 'express';
import { EngineController } from '../controllers/engineController';

const router = Router();

// POST /api/engine/analyze
router.post('/analyze', EngineController.analyzePosition);

// POST /api/engine/best-move
router.post('/best-move', EngineController.getBestMove);

// POST /api/engine/analyze-game
router.post('/analyze-game', EngineController.analyzeGame);

export default router;
