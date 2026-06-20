import express from 'express';
import {
  createContract,
  getContracts,
  getContractById,
  proposeContract,
  acceptContract,
  rejectContract,
  cancelContract,
  submitMilestone,
  approveMilestone,
  rejectMilestone,
} from '../controllers/contractController.js';
import { protect, authorize } from '../middleware/auth.js';

const router = express.Router();

// Apply protect middleware to all routes below
router.use(protect);

// Base resource routes
router.post('/', authorize('client'), createContract);
router.get('/', getContracts);
router.get('/:id', getContractById);

// Workflow state transition routes
router.put('/:id/propose', authorize('client'), proposeContract);
router.put('/:id/accept', authorize('freelancer'), acceptContract);
router.put('/:id/reject', authorize('freelancer'), rejectContract);
router.put('/:id/cancel', cancelContract); // Fine-grained role checks handled in controller

// Milestone management routes
router.put('/:id/milestones/:milestoneId/submit', authorize('freelancer'), submitMilestone);
router.put('/:id/milestones/:milestoneId/approve', authorize('client'), approveMilestone);
router.put('/:id/milestones/:milestoneId/reject', authorize('client'), rejectMilestone);

export default router;
