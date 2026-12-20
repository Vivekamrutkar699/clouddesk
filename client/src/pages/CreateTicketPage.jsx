import { useNavigate } from 'react-router-dom';
import { createTicket } from '../api/tickets.js';
import { Alert } from '../components/common/Alert.jsx';
import { Button } from '../components/common/Button.jsx';
import { FormField } from '../components/common/FormField.jsx';
import { Options } from '../components/common/Options.jsx';
import { PageHeader } from '../components/common/PageHeader.jsx';
import { useForm } from '../hooks/useForm.js';
import { useToast } from '../hooks/useToast.js';
import { CATEGORIES, LIMITS, PRIORITIES, TYPES } from '../utils/constants.js';
import { validateTicket } from '../utils/validation.js';

const EMPTY = { title: '', description: '', type: '', category: '', priority: 'medium' };

export function CreateTicketPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const form = useForm(EMPTY, validateTicket, async (values) => {
    const ticket = await createTicket({
      ...values,
      title: values.title.trim(),
      description: values.description.trim(),
    });
    toast.success(`${ticket.reference} created`);
    navigate(`/tickets/${ticket.id}`);
  });

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Create Ticket" description="All fields are required." />
      <form onSubmit={form.submit} noValidate className="card space-y-4 p-5">
        {form.problem && <Alert>{form.problem}</Alert>}
        <FormField label="Title" maxLength={LIMITS.title} required {...form.field('title')} />
        <FormField
          as="textarea"
          label="Description"
          rows={6}
          required
          maxLength={LIMITS.description}
          hint="What happened, when, and what you have already tried."
          {...form.field('description')}
        />
        <div className="grid gap-4 sm:grid-cols-3">
          <FormField as="select" label="Type" required {...form.field('type')}>
            <option value="">Choose a type</option>
            <Options values={TYPES} />
          </FormField>
          <FormField as="select" label="Category" required {...form.field('category')}>
            <option value="">Choose a category</option>
            <Options values={CATEGORIES} />
          </FormField>
          <FormField as="select" label="Priority" required {...form.field('priority')}>
            <Options values={PRIORITIES} />
          </FormField>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="secondary" to="/tickets">
            Cancel
          </Button>
          <Button type="submit" loading={form.busy}>
            Create ticket
          </Button>
        </div>
      </form>
    </div>
  );
}
