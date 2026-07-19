import mongoose from 'mongoose';

const milestoneSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Please provide a milestone title'],
      trim: true,
      maxlength: [100, 'Milestone title cannot exceed 100 characters'],
    },
    description: {
      type: String,
      required: [true, 'Please provide a milestone description'],
      trim: true,
    },
    amount: {
      type: Number,
      required: [true, 'Please provide a milestone amount'],
      min: [0, 'Milestone amount cannot be negative'],
    },
    dueDate: {
      type: Date,
      required: [true, 'Please provide a milestone due date'],
    },
    status: {
      type: String,
      enum: ['pending', 'submitted', 'approved', 'rejected', 'disputed'],
      default: 'pending',
    },
    submittedAt: {
      type: Date,
    },
    approvedAt: {
      type: Date,
    },
    rejectedAt: {
      type: Date,
    },
    submissionNotes: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

const contractSchema = new mongoose.Schema(
  {
    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Please associate a client with this contract'],
      index: true,
    },
    freelancer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Please associate a freelancer with this contract'],
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Please provide a contract title'],
      trim: true,
      minlength: [3, 'Contract title must be at least 3 characters long'],
      maxlength: [100, 'Contract title cannot exceed 100 characters'],
    },
    description: {
      type: String,
      required: [true, 'Please provide a contract description'],
      trim: true,
    },
    totalAmount: {
      type: Number,
      required: [true, 'Please provide the total contract amount'],
      min: [0, 'Total contract amount cannot be negative'],
    },
    status: {
      type: String,
      enum: [
        'draft', 'proposed', 'active', 'completed', 'cancelled', 'rejected', 'disputed',
        'DRAFT', 'PROPOSED', 'ACCEPTED', 'FUNDED', 'SUBMITTED', 'APPROVED', 'COMPLETED', 'DISPUTED', 'REJECTED'
      ],
      default: 'draft',
      index: true,
    },
    milestones: [milestoneSchema],
  },
  {
    timestamps: true,
  }
);

// Pre-save validation hook
contractSchema.pre('save', function (next) {
  // 1. Ensure client and freelancer are not the same user
  if (this.client && this.freelancer && this.client.toString() === this.freelancer.toString()) {
    return next(new Error('A client cannot create a contract with themselves.'));
  }

  // 2. Validate milestone amounts sum equals contract totalAmount when moving past draft stage
  const statusLower = (this.status || '').toLowerCase();
  if (statusLower !== 'draft' && statusLower !== 'cancelled' && statusLower !== 'rejected') {
    if (!this.milestones || this.milestones.length === 0) {
      return next(new Error('A contract must have at least one milestone before being proposed or activated.'));
    }
    const milestonesSum = this.milestones.reduce((sum, ms) => sum + ms.amount, 0);
    // Use epsilon comparison to avoid float inaccuracies
    const tolerance = 0.001;
    if (Math.abs(milestonesSum - this.totalAmount) > tolerance) {
      return next(
        new Error(
          `The sum of milestone amounts (${milestonesSum}) must match the total contract amount (${this.totalAmount}).`
        )
      );
    }
  }

  next();
});

const Contract = mongoose.model('Contract', contractSchema);

export default Contract;
