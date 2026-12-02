/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Router } from 'express';
import { CoachController } from '../controllers/coachController';
import { requireAuth } from '../middleware/auth';

const router = Router();

// All AI Coach routes require authentication (or demo token fallback)
router.get('/history', requireAuth, CoachController.getHistory);
router.post('/chat', requireAuth, CoachController.sendMessage);
router.delete('/history', requireAuth, CoachController.clearHistory);

export default router;

