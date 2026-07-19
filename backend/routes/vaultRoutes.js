import express from 'express';
import {
  proposeVaultHandler,
  acceptVaultHandler,
  rejectVaultHandler,
  depositVaultHandler,
} from '../controllers/vaultController.js';
import { protect, authorize } from '../middleware/auth.js';
import { validateObjectId } from '../validators/vaultValidator.js';

const router = express.Router();

// Apply protect middleware to all routes below
router.use(protect);

// Workflow state transition routes with validation
router.patch('/:id/propose', validateObjectId, authorize('client'), proposeVaultHandler);
router.patch('/:id/accept', validateObjectId, authorize('freelancer'), acceptVaultHandler);
router.patch('/:id/reject', validateObjectId, authorize('freelancer'), rejectVaultHandler);
router.patch('/:id/deposit', validateObjectId, authorize('client'), depositVaultHandler);

export default router;
