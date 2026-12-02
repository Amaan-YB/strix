/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Router } from 'express';
import { DashboardController } from '../controllers/dashboardController';
import { requireAuth } from '../middleware/auth';

const router = Router();

// All dashboard routes require authentication
router.get('/overview', requireAuth, DashboardController.getOverview);
router.post('/tasks/:id/toggle', requireAuth, DashboardController.toggleTask);

export default router;

