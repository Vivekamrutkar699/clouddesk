// Only messages written by our API are shown; anything else gets a generic text.
export function getErrorMessage(error) {
  const message = error.response?.data?.error?.message;
  if (message) return message;
  if (!error.response) return 'Cannot reach the server. Check your connection and try again.';
  return 'Something went wrong. Please try again.';
}

// Turns the API's validation details into { fieldName: message }.
export function getFieldErrors(error) {
  const details = error.response?.data?.error?.details ?? [];
  return Object.fromEntries(details.map(({ field, message }) => [field, message]));
}
