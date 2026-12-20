import { AppError } from '../utils/AppError.js';
import { objectId } from '../validators/ticket.validators.js';

function parse(schema, input) {
  const result = schema.safeParse(input);

  if (!result.success) {
    const details = result.error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    throw new AppError(400, 'VALIDATION_ERROR', 'Please check the submitted fields', details);
  }
  return result.data;
}

// Replaces req.body with the parsed result, so later code only sees allowed fields.
export function validateBody(schema) {
  return (req, res, next) => {
    req.body = parse(schema, req.body ?? {});
    next();
  };
}

// req.query is read-only in Express 5, so the parsed result gets its own property.
export function validateQuery(schema) {
  return (req, res, next) => {
    req.validatedQuery = parse(schema, req.query);
    next();
  };
}

// For router.param: stops a malformed id before it reaches MongoDB.
export function validateId(req, res, next, id) {
  if (!objectId.safeParse(id).success) throw new AppError(400, 'INVALID_ID', 'Not a valid id');
  next();
}
