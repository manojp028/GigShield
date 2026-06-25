import mongoose from 'mongoose';

const deliverableSchema = new mongoose.Schema(
  {
    contractId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Contract',
      required: [true, 'Deliverable must be associated with a contract'],
      index: true,
    },
    milestoneId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Deliverable must be linked to a specific milestone'],
      index: true,
    },
    freelancerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Deliverable must track the submitting freelancer'],
      index: true,
    },
    fileUrl: {
      type: String,
      required: [true, 'Please provide the file URL or storage path'],
    },
    fileName: {
      type: String,
      required: [true, 'Please provide the original name of the file'],
    },
    fileType: {
      type: String,
      required: [true, 'Please provide the file mime type or extension'],
    },
    fileSize: {
      type: Number, // in bytes
      required: [true, 'Please provide the file size'],
    },
    version: {
      type: Number,
      default: 1,
      required: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: [500, 'Notes cannot exceed 500 characters'],
    },
    status: {
      type: String,
      enum: ['uploaded', 'reviewed', 'approved', 'rejected'],
      default: 'uploaded',
      index: true,
    },
    feedback: {
      type: String,
      trim: true,
      maxlength: [1000, 'Rejection or review feedback cannot exceed 1000 characters'],
    },
    reviewedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Compound index to speed up retrieval of latest version during upload
deliverableSchema.index({ contractId: 1, milestoneId: 1, version: -1 });

const Deliverable = mongoose.model('Deliverable', deliverableSchema);

export default Deliverable;
