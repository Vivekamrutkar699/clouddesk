import { useState } from 'react';
import { getErrorMessage, getFieldErrors } from '../../api/errors.js';
import { addComment } from '../../api/tickets.js';
import { useToast } from '../../hooks/useToast.js';
import { LIMITS, ROLES } from '../../utils/constants.js';
import { formatDate } from '../../utils/format.js';
import { Button } from '../common/Button.jsx';
import { FormField } from '../common/FormField.jsx';

export function CommentSection({ ticketId, comments, onUpdated, onMissing }) {
  const toast = useToast();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    if (!message.trim()) return setError('Write a comment first');
    setBusy(true);
    setError('');
    try {
      onUpdated(await addComment(ticketId, message.trim()));
      setMessage('');
      toast.success('Comment added');
    } catch (failure) {
      if (failure.response?.status === 404) return onMissing();
      // The text stays in the box, so nothing is lost.
      setError(getFieldErrors(failure).message ?? getErrorMessage(failure));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="comments-heading" className="card p-5">
      <h2 id="comments-heading" className="font-semibold">
        Comments ({comments.length})
      </h2>
      {comments.length === 0 ? (
        <p className="mt-3 text-sm text-muted">No comments yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-200">
          {comments.map((comment) => (
            <li key={comment.id} className="py-3 text-sm">
              <p>
                <span className="font-medium">{comment.author?.name ?? 'Unknown user'}</span>{' '}
                <span className="text-xs text-muted">
                  {ROLES[comment.author?.role]} · {formatDate(comment.createdAt)}
                </span>
              </p>
              <p className="mt-1 break-words whitespace-pre-wrap">{comment.message}</p>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={submit} noValidate className="mt-3 space-y-3">
        <FormField
          as="textarea"
          label="Add a comment"
          rows={3}
          maxLength={LIMITS.comment}
          value={message}
          error={error}
          onChange={(event) => setMessage(event.target.value)}
        />
        <Button type="submit" loading={busy}>
          Post comment
        </Button>
      </form>
    </section>
  );
}
