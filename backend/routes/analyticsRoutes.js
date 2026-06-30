import express from 'express';
import {
  getDashboardAnalytics,
  getAdminAnalytics,
} from '../controllers/analyticsController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

// Protect all routes below
router.use(protect);

router.get('/dashboard', getDashboardAnalytics);
router.get('/admin', authorize('admin'), getAdminAnalytics);

export default router;
