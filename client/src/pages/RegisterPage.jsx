import { Link, useLocation } from 'react-router-dom';
import { Alert } from '../components/common/Alert.jsx';
import { Button } from '../components/common/Button.jsx';
import { FormField } from '../components/common/FormField.jsx';
import { useAuth } from '../hooks/useAuth.js';
import { useForm } from '../hooks/useForm.js';
import { validateRegistration } from '../utils/validation.js';
import { AuthCard } from './AuthCard.jsx';

export function RegisterPage() {
  const { register } = useAuth();
  const { state } = useLocation();
  const form = useForm(
    { name: '', email: '', password: '' },
    validateRegistration,
    // Exactly these fields: the server rejects anything else, including a role.
    ({ name, email, password }) => register({ name: name.trim(), email: email.trim(), password }),
  );
  const footer = (
    <>
      Already registered?{' '}
      <Link to="/login" state={state} className="font-medium text-primary underline">
        Log in
      </Link>
    </>
  );

  return (
    <AuthCard
      title="Create your account"
      subtitle="For employees. Support agent accounts are set up by an administrator."
      footer={footer}
    >
      <form onSubmit={form.submit} noValidate className="space-y-4">
        {form.problem && <Alert>{form.problem}</Alert>}
        <FormField label="Full name" autoComplete="name" {...form.field('name')} />
        <FormField label="Email" type="email" autoComplete="email" {...form.field('email')} />
        <FormField label="Password" type="password" autoComplete="new-password" hint="At least 8 characters" {...form.field('password')} />
        <Button type="submit" className="w-full" loading={form.busy}>
          Create account
        </Button>
      </form>
    </AuthCard>
  );
}
