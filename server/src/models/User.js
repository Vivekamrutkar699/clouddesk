import mongoose from 'mongoose';

export const ROLES = ['employee', 'agent'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },
    // select: false means queries leave the hash out unless they explicitly ask for it.
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'employee', required: true },
  },
  { timestamps: true },
);

// Applied whenever a user is turned into JSON for a response.
userSchema.set('toJSON', {
  transform(doc, ret) {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
    delete ret.passwordHash;
    return ret;
  },
});

export const User = mongoose.model('User', userSchema);
