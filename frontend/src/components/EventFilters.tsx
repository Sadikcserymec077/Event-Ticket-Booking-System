import { RotateCcw, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { EventSearchParams } from '../types';

interface EventFiltersProps {
  onSearch: (params: EventSearchParams) => void;
  onReset: () => void;
  isLoading?: boolean;
}

const initialFilters: EventSearchParams = {
  name: '',
  venue: '',
  category: '',
  startDate: '',
  endDate: '',
  minPrice: '',
  maxPrice: '',
};

const SUGGESTED_CATEGORIES = [
  'Concert',
  'Conference',
  'Technology',
  'Sports',
  'Theater',
  'Workshop',
];

/**
 * Responsive multi-filter search bar supporting event name, venue, category,
 * inclusive date bounds, and inclusive price bounds.
 */
export function EventFilters({
  onSearch,
  onReset,
  isLoading = false,
}: EventFiltersProps) {
  const [filters, setFilters] = useState<EventSearchParams>(initialFilters);

  const handleChange = (field: keyof EventSearchParams, value: string) => {
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSearch(filters);
  };

  const handleReset = () => {
    setFilters(initialFilters);
    onReset();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="filter-name"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Event Name
          </label>
          <input
            id="filter-name"
            type="text"
            value={filters.name ?? ''}
            onChange={(e) => handleChange('name', e.target.value)}
            placeholder="Search by title..."
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label
            htmlFor="filter-venue"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Venue
          </label>
          <input
            id="filter-venue"
            type="text"
            value={filters.venue ?? ''}
            onChange={(e) => handleChange('venue', e.target.value)}
            placeholder="Search venue..."
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label
            htmlFor="filter-category"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Category
          </label>
          <input
            id="filter-category"
            type="text"
            list="event-categories"
            value={filters.category ?? ''}
            onChange={(e) => handleChange('category', e.target.value)}
            placeholder="Concert, Conference..."
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
          <datalist id="event-categories">
            {SUGGESTED_CATEGORIES.map((category) => (
              <option key={category} value={category} />
            ))}
          </datalist>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label
              htmlFor="filter-min-price"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Min Price
            </label>
            <input
              id="filter-min-price"
              type="number"
              min="0"
              step="0.01"
              value={filters.minPrice ?? ''}
              onChange={(e) => handleChange('minPrice', e.target.value)}
              placeholder="0"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <div>
            <label
              htmlFor="filter-max-price"
              className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
            >
              Max Price
            </label>
            <input
              id="filter-max-price"
              type="number"
              min="0"
              step="0.01"
              value={filters.maxPrice ?? ''}
              onChange={(e) => handleChange('maxPrice', e.target.value)}
              placeholder="500"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="filter-start-date"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            Start Date
          </label>
          <input
            id="filter-start-date"
            type="date"
            value={filters.startDate ?? ''}
            onChange={(e) => handleChange('startDate', e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div>
          <label
            htmlFor="filter-end-date"
            className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600"
          >
            End Date
          </label>
          <input
            id="filter-end-date"
            type="date"
            value={filters.endDate ?? ''}
            onChange={(e) => handleChange('endDate', e.target.value)}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex items-end gap-2 sm:col-span-2">
          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
          >
            <Search className="h-4 w-4" />
            <span>Search</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </form>
  );
}
