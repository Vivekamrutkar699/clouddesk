import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '../common/Button.jsx';

export function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-4 flex items-center justify-between gap-3">
      <Button variant="secondary" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft aria-hidden="true" className="size-4" /> Previous
      </Button>
      <p className="text-sm text-muted">
        Page {page} of {totalPages}
      </p>
      <Button variant="secondary" disabled={page >= totalPages} onClick={() => onChange(page + 1)}>
        Next <ChevronRight aria-hidden="true" className="size-4" />
      </Button>
    </nav>
  );
}
