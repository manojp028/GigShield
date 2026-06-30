import mongoose from 'mongoose';

const disputeSchema = new mongoose.Schema(
  {
    contractId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Contract',
      required: [true, 'Dispute must be associated with a contract'],
      index: true,
    },
    milestoneId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, 'Dispute must be linked to a specific milestone'],
      index: true,
    },
    raisedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Dispute must record who raised it'],
    },
    reason: {
      type: String,
      required: [true, 'Please provide a brief reason/title for the dispute'],
      trim: true,
      maxlength: [100, 'Dispute reason cannot exceed 100 characters'],
    },
    description: {
      type: String,
      required: [true, 'Please provide a detailed description of the dispute evidence/arguments'],
      trim: true,
    },
    evidenceUrl: {
      type: String,
      trim: true,
    },
    assignedJurors: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        index: true,
      },
    ],
    status: {
      type: String,
      enum: ['raised', 'voting', 'resolved', 'cancelled'],
      default: 'raised',
      index: true,
    },
    finalDecision: {
      type: String,
      enum: ['client', 'freelancer', 'draw'],
      default: null,
    },
    resolvedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

const Dispute = mongoose.model('Dispute', disputeSchema);

export default Dispute;
