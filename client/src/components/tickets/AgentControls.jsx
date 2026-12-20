import { RefreshCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getErrorMessage, getFieldErrors } from '../../api/errors.js';
import { deleteTicket, getTicket, listAgents, updateTicket } from '../../api/tickets.js';
import { useLoad } from '../../hooks/useLoad.js';
import { useToast } from '../../hooks/useToast.js';
import { LIMITS, PRIORITIES, STATUSES } from '../../utils/constants.js';
import { Alert } from '../common/Alert.jsx';
import { Button } from '../common/Button.jsx';
import { ConfirmationDialog } from '../common/ConfirmationDialog.jsx';
import { FormField } from '../common/FormField.jsx';
import { Options } from '../common/Options.jsx';

const editable = (ticket) => ({
  status: ticket.status,
  priority: ticket.priority,
  assignedTo: ticket.assignedTo?.id ?? '',
  resolution: ticket.resolution ?? '',
});

// Comments do not count: only the fields this form can overwrite.
const fingerprint = (ticket) => JSON.stringify(editable(ticket));

// Only the fields that really changed are sent.
function changesBetween(ticket, form) {
  const current = editable(ticket);
  const changes = {};
  for (const field of ['status', 'priority']) {
    if (form[field] !== current[field]) changes[field] = form[field];
  }
  if (form.assignedTo !== current.assignedTo) changes.assignedTo = form.assignedTo || null;
  const resolution = form.resolution.trim();
  if (form.status === 'resolved' && resolution && resolution !== current.resolution) {
    changes.resolution = resolution;
  }
  return changes;
}

function EditForm({ ticket, agents, onUpdated, onReload, onMissing }) {
  const toast = useToast();
  const [form, setForm] = useState(() => editable(ticket));
  const [errors, setErrors] = useState({});
  const [problem, setProblem] = useState('');
  const [stale, setStale] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (name) => (event) => setForm({ ...form, [name]: event.target.value });
  const changes = changesBetween(ticket, form);

  async function save(event) {
    event.preventDefault();
    const resolving = changes.status === 'resolved';
    if (resolving && !form.resolution.trim()) {
      return setErrors({ resolution: 'A resolution is required to resolve a ticket' });
    }
    setBusy(true);
    setErrors({});
    setProblem('');
    try {
      // The API cannot tell that this page is out of date, so look before saving.
      const latest = await getTicket(ticket.id);
      if (fingerprint(latest) !== fingerprint(ticket)) {
        setStale('Someone else updated this ticket while you were viewing it. Nothing was saved.');
        return;
      }
      onUpdated(await updateTicket(ticket.id, changes));
      toast.success('Ticket updated');
    } catch (failure) {
      const status = failure.response?.status;
      if (status === 404) onMissing();
      else if (status === 409) setStale(getErrorMessage(failure));
      else {
        setErrors(getFieldErrors(failure));
        setProblem(getErrorMessage(failure));
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={save} noValidate className="space-y-3">
      {stale && (
        <Alert tone="warning">
          <p>{stale}</p>
          <Button variant="secondary" className="mt-2" onClick={onReload}>
            <RefreshCw aria-hidden="true" className="size-4" /> Reload latest version
          </Button>
        </Alert>
      )}
      {problem && <Alert>{problem}</Alert>}
      <FormField as="select" label="Status" value={form.status} error={errors.status} onChange={set('status')}>
        <Options values={STATUSES} />
      </FormField>
      <FormField as="select" label="Priority" value={form.priority} error={errors.priority} onChange={set('priority')}>
        <Options values={PRIORITIES} />
      </FormField>
      <FormField as="select" label="Assignee" value={form.assignedTo} error={errors.assignedTo} onChange={set('assignedTo')}>
        <option value="">Unassigned</option>
        {agents.map((agent) => (
          <option key={agent.id} value={agent.id}>
            {agent.name}
          </option>
        ))}
      </FormField>
      {form.status === 'resolved' && (
        <FormField
          as="textarea"
          label="Resolution"
          rows={4}
          maxLength={LIMITS.resolution}
          value={form.resolution}
          error={errors.resolution}
          onChange={set('resolution')}
        />
      )}
      {ticket.status === 'resolved' && form.status !== 'resolved' && (
        <p className="text-xs text-muted">
          Reopening clears the resolution. The old text stays in the activity history.
        </p>
      )}
      <Button
        type="submit"
        className="w-full"
        loading={busy}
        disabled={Object.keys(changes).length === 0 || Boolean(stale)}
      >
        Save changes
      </Button>
    </form>
  );
}

export function AgentControls({ ticket, onUpdated, onReload, onMissing }) {
  const toast = useToast();
  const navigate = useNavigate();
  const agents = useLoad(listAgents, 'agents');
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function remove() {
    setDeleting(true);
    try {
      await deleteTicket(ticket.id);
      toast.success(`${ticket.reference} deleted`);
      navigate('/tickets', { replace: true });
    } catch (failure) {
      setDeleting(false);
      setConfirming(false);
      if (failure.response?.status === 404) onMissing();
      else toast.error(getErrorMessage(failure));
    }
  }

  return (
    <section aria-labelledby="manage-heading" className="card p-5">
      <h2 id="manage-heading" className="mb-4 font-semibold">
        Manage ticket
      </h2>
      {agents.loading && <p role="status" className="text-sm text-muted">Loading agents…</p>}
      {agents.error && (
        <Alert>
          <p>{getErrorMessage(agents.error)}</p>
          <Button variant="secondary" className="mt-2" onClick={agents.reload}>
            Try again
          </Button>
        </Alert>
      )}
      {agents.data && (
        // A new key resets the form when the saved values change.
        <EditForm
          key={fingerprint(ticket)}
          ticket={ticket}
          agents={agents.data}
          onUpdated={onUpdated}
          onReload={onReload}
          onMissing={onMissing}
        />
      )}
      <Button variant="secondary" className="mt-3 w-full text-red-700" onClick={() => setConfirming(true)}>
        <Trash2 aria-hidden="true" className="size-4" /> Delete ticket
      </Button>
      {confirming && (
        <ConfirmationDialog
          title={`Delete ${ticket.reference}?`}
          message="The ticket will disappear from all lists and statistics. It cannot be restored from this application."
          confirmLabel="Delete ticket"
          busy={deleting}
          onConfirm={remove}
          onCancel={() => setConfirming(false)}
        />
      )}
    </section>
  );
}
