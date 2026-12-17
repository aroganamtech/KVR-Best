import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Loader2, Search, X } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
  sub?: string;
}

interface Props {
  name?: string;
  label?: string;
  required?: boolean;
  value: string;
  options: SelectOption[];
  onChange: (value: string, option?: SelectOption) => void;
  placeholder?: string;
  disabled?: boolean;
  loading?: boolean;
  error?: string;
  hint?: string;
  emptyText?: string;
  /** Lets the user keep what they typed when it is not in the list (e.g. manual PIN entry). */
  allowCustom?: boolean;
}

/** Searchable single-select dropdown (type to filter, keyboard friendly, click-outside to close). */
export const SearchSelect: React.FC<Props> = ({
  name,
  label,
  required,
  value,
  options,
  onChange,
  placeholder = 'Select…',
  disabled,
  loading,
  error,
  hint,
  emptyText = 'No matches found',
  allowCustom,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (box.current && !box.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const selected = options.find((o) => o.value === value);
  const q = query.trim().toLowerCase();
  const filtered = useMemo(
    () => (q ? options.filter((o) => `${o.label} ${o.sub || ''}`.toLowerCase().includes(q)) : options),
    [options, q]
  );
  const showCustom = allowCustom && q && !options.some((o) => o.value.toLowerCase() === q);
  const rows: SelectOption[] = showCustom
    ? [{ value: query.trim(), label: `Use “${query.trim()}”`, sub: 'Enter manually' }, ...filtered]
    : filtered;

  useEffect(() => setActive(0), [q]);

  const pick = (o: SelectOption) => {
    onChange(o.value, o);
    setOpen(false);
    setQuery('');
  };

  const display = selected ? selected.label : value && allowCustom ? value : '';

  return (
    <div ref={box} data-field={name} className="relative">
      {label && (
        <label className="block text-[11px] font-bold text-slate-600 uppercase tracking-wider mb-1">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((o) => !o)}
        className={`w-full flex items-center justify-between px-3 py-2 text-sm text-left bg-white border rounded-lg outline-none transition ${
          error ? 'border-rose-400' : 'border-slate-300'
        } ${disabled ? 'bg-slate-50 text-slate-400 cursor-not-allowed' : 'hover:border-slate-400 focus:ring-2 focus:ring-[#1b357f]'}`}
      >
        <span className={`truncate ${display ? 'text-slate-900' : 'text-slate-400'}`}>{display || placeholder}</span>
        {loading ? (
          <Loader2 className="w-4 h-4 text-slate-400 animate-spin shrink-0" />
        ) : value && !disabled ? (
          <X
            className="w-4 h-4 text-slate-400 hover:text-slate-700 shrink-0"
            onClick={(e) => {
              e.stopPropagation();
              onChange('');
            }}
          />
        ) : (
          <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
        )}
      </button>

      {open && !disabled && (
        <div className="absolute z-50 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-xl overflow-hidden">
          <div className="p-2 border-b border-slate-100 relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setActive((a) => Math.min(a + 1, rows.length - 1));
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setActive((a) => Math.max(a - 1, 0));
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  if (rows[active]) pick(rows[active]);
                } else if (e.key === 'Escape') setOpen(false);
              }}
              placeholder="Type to search…"
              className="w-full pl-7 pr-2 py-1.5 text-xs border border-slate-200 rounded-md outline-none focus:ring-2 focus:ring-[#1b357f]"
            />
          </div>
          <ul className="max-h-56 overflow-y-auto py-1">
            {rows.length === 0 ? (
              <li className="px-3 py-3 text-xs text-slate-400 text-center">{emptyText}</li>
            ) : (
              rows.map((o, i) => (
                <li
                  key={`${o.value}-${i}`}
                  onMouseEnter={() => setActive(i)}
                  onClick={() => pick(o)}
                  className={`px-3 py-2 text-sm cursor-pointer ${
                    i === active ? 'bg-slate-100' : ''
                  } ${o.value === value ? 'font-bold text-[#1b357f]' : 'text-slate-800'}`}
                >
                  <div className="truncate">{o.label}</div>
                  {o.sub && <div className="text-[11px] text-slate-400 truncate">{o.sub}</div>}
                </li>
              ))
            )}
          </ul>
        </div>
      )}
      {error ? (
        <p className="mt-1 text-[11px] text-rose-600">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-[11px] text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
};
