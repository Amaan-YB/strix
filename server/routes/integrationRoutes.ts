/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Router } from 'express';
import { IntegrationController } from '../controllers/integrationController';
import { requireAuth, optionalAuth } from '../middleware/auth';

const router = Router();

// ==========================================
// Account Overview & Batch Sync Routes
// ==========================================
router.get('/accounts', requireAuth, IntegrationController.getConnectedAccounts);
router.post('/sync-all', requireAuth, IntegrationController.syncAll);

// ==========================================
// Lichess Routes (/api/integrations/lichess/...)
// ==========================================
router.get('/lichess/connect', optionalAuth, IntegrationController.connectLichess);
router.get('/lichess/callback', IntegrationController.lichessCallback);
router.post('/lichess/disconnect', requireAuth, IntegrationController.disconnectLichess);
router.get('/lichess/status', requireAuth, IntegrationController.getLichessStatus);
router.post('/lichess/sync', requireAuth, IntegrationController.syncLichess);

// ==========================================
// Chess.com Routes (/api/integrations/chesscom/...)
// ==========================================
router.post('/chesscom/connect', requireAuth, IntegrationController.connectChessCom);
router.post('/chesscom/disconnect', requireAuth, IntegrationController.disconnectChessCom);
router.get('/chesscom/status', requireAuth, IntegrationController.getChessComStatus);
router.post('/chesscom/sync', requireAuth, IntegrationController.syncChessCom);

// ==========================================
// Sync Progress (/api/integrations/sync-progress)
// ==========================================
router.get('/sync-progress', requireAuth, IntegrationController.getSyncProgress);

export default router;
