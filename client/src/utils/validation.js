import { LIMITS } from './constants.js';

// Quick feedback in the browser. The server validates everything again.
const compact = (errors) => Object.fromEntries(Object.entries(errors).filter(([, v]) => v));
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const tooLongForBcrypt = (value) => new TextEncoder().encode(value).length > 72;

const emailError = (email) => {
  if (!email.trim()) return 'Email is required';
  return EMAIL.test(email.trim()) ? '' : 'Enter a valid email address';
};

export const validateLogin = ({ email, password }) =>
  compact({ email: emailError(email), password: password ? '' : 'Password is required' });

export function validateRegistration({ name, email, password }) {
  let passwordError = '';
  if (password.length < 8) passwordError = 'Password must be at least 8 characters';
  else if (tooLongForBcrypt(password)) passwordError = 'Password is too long';

  return compact({
    name:
      name.trim().length < 2
        ? 'Name must be at least 2 characters'
        : name.trim().length > 100
          ? 'Name must be at most 100 characters'
          : '',
    email: emailError(email),
    password: passwordError,
  });
}

export function validateTicket({ title, description, type, category }) {
  let titleError = '';
  if (title.trim().length < 3) titleError = 'Title must be at least 3 characters';
  else if (title.trim().length > LIMITS.title)
    titleError = `Title must be at most ${LIMITS.title} characters`;

  return compact({
    title: titleError,
    description: !description.trim()
      ? 'Description is required'
      : description.trim().length > LIMITS.description
        ? `Description must be at most ${LIMITS.description} characters`
        : '',
    type: type ? '' : 'Choose a type',
    category: category ? '' : 'Choose a category',
  });
}
