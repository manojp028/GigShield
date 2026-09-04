import express from 'express';
import {
  createDispute,
  getDisputes,
  getDisputeById,
  getAssignedDisputes,
  voteDispute,
} from '../controllers/disputeController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

// Apply protect middleware to all routes below
router.use(protect);

router.post('/', createDispute);
router.get('/', getDisputes);
router.get('/juror/assigned', getAssignedDisputes);
router.get('/juror/disputes', getAssignedDisputes);
router.get('/juror', getAssignedDisputes);
router.get('/:id', getDisputeById);
router.post('/:id/vote', voteDispute);

export default router;
