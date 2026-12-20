import mongoose from 'mongoose';

export const TICKET_TYPES = ['incident', 'service_request'];
export const CATEGORIES = ['hardware', 'software', 'network', 'access', 'other'];
// Ordered from least to most urgent: the position is used for sorting.
export const PRIORITIES = ['low', 'medium', 'high', 'critical'];
export const STATUSES = ['open', 'in_progress', 'resolved'];
export const ACTIVITY_ACTIONS = [
  'created',
  'status_changed',
  'priority_changed',
  'assignment_changed',
  'resolution_changed',
  'deleted',
];
export const LIMITS = {
  title: 150,
  description: 5000,
  comment: 2000,
  resolution: 5000,
  // Comments are stored inside the ticket, and a MongoDB document cannot exceed 16 MB.
  commentsPerTicket: 500,
};

const { ObjectId } = mongoose.Schema.Types;

function exposeId(doc, ret) {
  ret.id = ret._id.toString();
  delete ret._id;
  return ret;
}

const commentSchema = new mongoose.Schema({
  author: { type: ObjectId, ref: 'User', required: true },
  message: { type: String, required: true, trim: true, maxlength: LIMITS.comment },
  createdAt: { type: Date, default: Date.now },
});
commentSchema.set('toJSON', { transform: exposeId });

const activitySchema = new mongoose.Schema({
  actor: { type: ObjectId, ref: 'User', required: true },
  action: { type: String, enum: ACTIVITY_ACTIONS, required: true },
  previousValue: { type: String, default: null },
  newValue: { type: String, default: null },
  timestamp: { type: Date, default: Date.now },
});
activitySchema.set('toJSON', { transform: exposeId });

const ticketSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: LIMITS.title },
    description: { type: String, required: true, trim: true, maxlength: LIMITS.description },
    type: { type: String, enum: TICKET_TYPES, required: true },
    category: { type: String, enum: CATEGORIES, required: true },
    priority: { type: String, enum: PRIORITIES, default: 'medium', required: true },
    // Kept in step with priority, because sorting the words would be alphabetical.
    priorityRank: { type: Number },
    status: { type: String, enum: STATUSES, default: 'open', required: true },
    createdBy: { type: ObjectId, ref: 'User', required: true },
    assignedTo: { type: ObjectId, ref: 'User', default: null },
    resolution: { type: String, trim: true, maxlength: LIMITS.resolution, default: null },
    resolvedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
    comments: [commentSchema],
    activity: [activitySchema],
  },
  // optimisticConcurrency: save() fails if the ticket changed since it was loaded.
  { timestamps: true, optimisticConcurrency: true },
);

ticketSchema.pre('validate', function setPriorityRank() {
  if (this.isNew || this.isModified('priority')) {
    this.priorityRank = PRIORITIES.indexOf(this.priority);
  }
});

// Every list query filters on deletedAt; employees also filter on createdBy.
ticketSchema.index({ createdBy: 1, deletedAt: 1, createdAt: -1 });
ticketSchema.index({ deletedAt: 1, createdAt: -1 });
ticketSchema.index({ deletedAt: 1, status: 1, createdAt: -1 });
ticketSchema.index({ deletedAt: 1, priorityRank: -1, createdAt: -1 });

ticketSchema.set('toJSON', {
  transform(doc, ret) {
    exposeId(doc, ret);
    // A short label for people. Lookups always use the full id.
    ret.reference = `CD-${ret.id.slice(-6).toUpperCase()}`;
    delete ret.__v;
    delete ret.priorityRank;
    delete ret.deletedAt;
    return ret;
  },
});

export const Ticket = mongoose.model('Ticket', ticketSchema);
