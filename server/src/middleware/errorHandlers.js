export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: { code: 'NOT_FOUND', message: 'Resource not found' },
  });
}

// Express recognises an error handler by its four arguments, so `next` must stay.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const status = err.status ?? 500;

  if (status >= 500) console.error(err);

  res.status(status).json({
    success: false,
    error:
      status >= 500
        ? { code: 'INTERNAL_ERROR', message: 'Something went wrong' }
        : { code: 'BAD_REQUEST', message: 'The request could not be processed' },
  });
}
