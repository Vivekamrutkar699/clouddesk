import { AppError } from '../utils/AppError.js';

// Replaces req.body with the parsed result, so later code only sees allowed fields.
export function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body ?? {});

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      throw new AppError(400, 'VALIDATION_ERROR', 'Please check the submitted fields', details);
    }

    req.body = result.data;
    next();
  };
}
