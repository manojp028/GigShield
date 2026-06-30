import mongoose from 'mongoose';

const voteSchema = new mongoose.Schema(
  {
    disputeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Dispute',
      required: [true, 'Vote must belong to a dispute'],
      index: true,
    },
    jurorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Vote must identify the casting juror'],
      index: true,
    },
    vote: {
      type: String,
      enum: ['client', 'freelancer'],
      required: [true, 'Juror must vote either for client or freelancer'],
    },
    comments: {
      type: String,
      trim: true,
      maxlength: [500, 'Comments cannot exceed 500 characters'],
    },
    votedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Enforce unique combination: a juror can only cast one vote per dispute
voteSchema.index({ disputeId: 1, jurorId: 1 }, { unique: true });

const Vote = mongoose.model('Vote', voteSchema);

export default Vote;
