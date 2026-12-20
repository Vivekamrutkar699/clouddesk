import { Link, useLocation } from 'react-router-dom';
import { Alert } from '../components/common/Alert.jsx';
import { Button } from '../components/common/Button.jsx';
import { FormField } from '../components/common/FormField.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useForm } from '../hooks/useForm.js';
import { validateLogin } from '../utils/validation.js';
import { AuthCard } from './AuthCard.jsx';

export function LoginPage() {
  const { login, reason } = useAuth();
  const { state } = useLocation();
  const form = useForm({ email: '', password: '' }, validateLogin, ({ email, password }) =>
    login({ email: email.trim(), password }),
  );
  const footer = (
    <>
      New here?{' '}
      <Link to="/register" state={state} className="font-medium text-primary underline">
        Create an account
      </Link>
    </>
  );

  return (
    <AuthCard title="Log in" subtitle="Report and track IT incidents and requests." footer={footer}>
      <form onSubmit={form.submit} noValidate className="space-y-4">
        {reason === 'expired' && !form.problem && (
          <Alert tone="warning">Your session expired. Please log in again.</Alert>
        )}
        {form.problem && <Alert>{form.problem}</Alert>}
        <FormField label="Email" type="email" autoComplete="email" {...form.field('email')} />
        <FormField label="Password" type="password" autoComplete="current-password" {...form.field('password')} />
        <Button type="submit" className="w-full" loading={form.busy}>
          Log in
        </Button>
      </form>
    </AuthCard>
  );
}
