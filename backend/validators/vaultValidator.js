import mongoose from 'mongoose';

/**
 * Validates that the :id parameter is a valid MongoDB ObjectId
 */
export const validateObjectId = (req, res, next) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({
      success: false,
      error: `Invalid vault identifier format: ${req.params.id}`,
    });
  }
  next();
};
