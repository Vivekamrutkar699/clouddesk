import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { CATEGORIES, PRIORITIES, SORTS, STATUSES, TYPES } from '../../utils/constants.js';
import { Options } from '../common/Options.jsx';

const FILTERS = [
  ['status', 'Status', 'All statuses', STATUSES],
  ['priority', 'Priority', 'All priorities', PRIORITIES],
  ['category', 'Category', 'All categories', CATEGORIES],
  ['type', 'Type', 'All types', TYPES],
];

export function SearchAndFilters({ values, onChange }) {
  const applied = values.search ?? '';
  const [text, setText] = useState(applied);
  const [previous, setPrevious] = useState(applied);

  // Keep the box in step when the URL changes (Back button, "Clear filters").
  if (applied !== previous) {
    setPrevious(applied);
    if (applied !== text.trim()) setText(applied);
  }

  // Wait until typing pauses before searching.
  useEffect(() => {
    if (text.trim() === applied) return undefined;
    const timer = setTimeout(() => onChange('search', text.trim()), 300);
    return () => clearTimeout(timer);
  }, [text, applied, onChange]);

  return (
    <div className="card mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
      <div className="relative sm:col-span-2 lg:col-span-5">
        <Search aria-hidden="true" className="absolute top-2.5 left-3 size-4 text-muted" />
        <input
          type="search"
          aria-label="Search tickets"
          placeholder="Search title or description"
          className="input pl-9"
          maxLength={100}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      {FILTERS.map(([name, label, all, options]) => (
        <select
          key={name}
          aria-label={label}
          className="input"
          value={values[name] ?? ''}
          onChange={(event) => onChange(name, event.target.value)}
        >
          <option value="">{all}</option>
          <Options values={options} />
        </select>
      ))}
      <select
        aria-label="Sort by"
        className="input"
        value={values.sort ?? '-createdAt'}
        onChange={(event) => onChange('sort', event.target.value)}
      >
        <Options values={SORTS} />
      </select>
    </div>
  );
}
