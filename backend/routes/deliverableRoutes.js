import express from 'express';
import {
  uploadDeliverable,
  getDeliverableFile,
  getSubmissionHistory,
  approveDeliverable,
  rejectDeliverable,
  getDeliverables,
  getDeliverableById,
  deleteDeliverable,
} from '../controllers/deliverableController.js';
import { protect, authorize } from '../middleware/auth.js';
import upload from '../middleware/upload.js';

const router = express.Router();

// Apply protect middleware to all routes below (authentication required)
router.use(protect);

// Base resource routes
router.get('/', getDeliverables);
router.get('/:id', getDeliverableById);
router.delete('/:id', deleteDeliverable);

// Upload endpoints: only freelancers can submit files (support both / and /upload paths)
router.post('/', authorize('freelancer'), upload.single('file'), uploadDeliverable);
router.post('/upload', authorize('freelancer'), upload.single('file'), uploadDeliverable);

// Download / stream file endpoint: accessed by client or freelancer
router.get('/:id/download', getDeliverableFile);

// History timeline: retrieve versions for a milestone
router.get('/history/:contractId/:milestoneId', getSubmissionHistory);

// Review actions: only client who owns the contract can approve or reject
router.put('/:id/approve', authorize('client'), approveDeliverable);
router.put('/:id/reject', authorize('client'), rejectDeliverable);

export default router;
