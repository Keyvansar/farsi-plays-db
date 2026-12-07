import React, { useState, useRef, useEffect, useId } from 'react';

export default function AutocompleteSelect({
  label,
  selectedValues = [],         // Array of currently selected values
  onChange,                     // (newValuesArray) => void
  searchFn,                     // async (searchTerm) => [{ value, label }, ...]
  resolveValuesFn = null,       // optional async (values[]) => [{ value, label }, ...] for initial/URL values
  placeholder = 'جستجو...',
  emptyText = 'نتیجه‌ای یافت نشد',
  loadingText = 'در حال جستجو...',
  maxSelected = null,           // Optional limit
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [options, setOptions] = useState([]);
  const [resolvedLabels, setResolvedLabels] = useState(() => new Map());
  const [loading, setLoading] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const debounceRef = useRef(null);
  const searchFnRef = useRef(searchFn);
  const resolveFnRef = useRef(resolveValuesFn);
  const inputId = useId();

  useEffect(() => {
    searchFnRef.current = searchFn;
    resolveFnRef.current = resolveValuesFn;
  }, [searchFn, resolveValuesFn]);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Resolve any selected values whose labels aren't cached yet (e.g., tags loaded from URL UUIDs)
  useEffect(() => {
    const resolver = resolveFnRef.current;
    if (!resolver || selectedValues.length === 0) return;
    const missing = selectedValues.filter((val) => !resolvedLabels.has(val));
    if (missing.length === 0) return;

    let cancelled = false;
    resolver(missing)
      .then((resolved) => {
        if (cancelled || !Array.isArray(resolved) || resolved.length === 0) return;
        setResolvedLabels((prev) => {
          const next = new Map(prev);
          for (const item of resolved) {
            if (item?.value && item?.label) next.set(item.value, item.label);
          }
          return next;
        });
      })
      .catch((err) => {
        console.error('Autocomplete resolve error:', err);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedValues, resolvedLabels]);

  // Debounced search (uses searchFnRef so parent re-renders never re-trigger queries)
  useEffect(() => {
    if (!isOpen) return;

    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const results = (await searchFnRef.current?.(searchTerm)) || [];
        setOptions(results);
        setHighlightIndex(-1);
        if (results.length > 0) {
          setResolvedLabels((prev) => {
            const next = new Map(prev);
            let changed = false;
            for (const opt of results) {
              if (opt?.value && opt?.label && next.get(opt.value) !== opt.label) {
                next.set(opt.value, opt.label);
                changed = true;
              }
            }
            return changed ? next : prev;
          });
        }
      } catch (err) {
        console.error('Autocomplete search error:', err);
        setOptions([]);
      } finally {
        setLoading(false);
      }
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchTerm, isOpen]);

  // Filter out already-selected options from dropdown BEFORE keyboard indexing
  const availableOptions = options.filter((opt) => !selectedValues.includes(opt.value));

  const handleFocus = () => {
    setIsOpen(true);
  };

  const toggleSelect = (optionValue) => {
    const isSelected = selectedValues.includes(optionValue);
    if (isSelected) {
      onChange(selectedValues.filter((v) => v !== optionValue));
    } else {
      if (maxSelected && selectedValues.length >= maxSelected) return;
      onChange([...selectedValues, optionValue]);
    }
    setSearchTerm('');
    setHighlightIndex(-1);
    inputRef.current?.focus();
  };

  const removeChip = (optionValue) => {
    onChange(selectedValues.filter((v) => v !== optionValue));
  };

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) setIsOpen(true);
      setHighlightIndex((i) => (availableOptions.length === 0 ? -1 : Math.min(i + 1, availableOptions.length - 1)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      if (!isOpen) return;
      e.preventDefault();
      if (highlightIndex >= 0 && availableOptions[highlightIndex]) {
        toggleSelect(availableOptions[highlightIndex].value);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    } else if (e.key === 'Backspace' && searchTerm === '' && selectedValues.length > 0) {
      removeChip(selectedValues[selectedValues.length - 1]);
    }
  };

  return (
    <div className="mb-4">
      {label && (
        <label htmlFor={inputId} className="block text-sm font-semibold text-ink mb-1.5">
          {label}
          {selectedValues.length > 0 && (
            <span className="ms-1 text-xs text-accent font-normal tabular-nums">
              ({selectedValues.length})
            </span>
          )}
        </label>
      )}

      <div ref={containerRef} className="relative">
        {/* Selected Chips + Input Container */}
        <div
          className={`min-h-[44px] w-full px-3 py-1.5 border rounded-lg bg-surface focus-within:border-accent transition-colors duration-150 cursor-text ${
            isOpen ? 'border-accent' : 'border-border-strong'
          }`}
          onClick={() => inputRef.current?.focus()}
        >
          <div className="flex flex-wrap gap-1.5 items-center">
            {selectedValues.map((val) => {
              const option = options.find((o) => o.value === val);
              const displayLabel = option?.label || resolvedLabels.get(val) || val;
              return (
                <span
                  key={val}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-accent-soft text-accent rounded-full text-xs font-medium"
                >
                  <bdi>{displayLabel}</bdi>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeChip(val);
                    }}
                    className="text-accent hover:opacity-75 font-bold leading-none cursor-pointer"
                    aria-label={`حذف ${displayLabel}`}
                  >
                    ×
                  </button>
                </span>
              );
            })}
            <input
              id={inputId}
              ref={inputRef}
              type="text"
              dir="rtl"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              onFocus={handleFocus}
              onKeyDown={handleKeyDown}
              placeholder={selectedValues.length === 0 ? placeholder : ''}
              className="flex-1 min-w-[80px] outline-none bg-transparent text-sm text-ink text-start placeholder:text-ink-muted py-1"
              aria-label={label}
              autoComplete="off"
            />
          </div>
        </div>

        {/* Dropdown */}
        {isOpen && (
          <div className="absolute z-20 mt-1 w-full bg-overlay border border-border rounded-xl shadow-lg max-h-64 overflow-y-auto">
            {loading ? (
              <div className="p-3 text-sm text-ink-muted text-center">
                {loadingText}
              </div>
            ) : availableOptions.length === 0 ? (
              <div className="p-3 text-sm text-ink-muted text-center">
                {emptyText}
              </div>
            ) : (
              availableOptions.map((opt, index) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => toggleSelect(opt.value)}
                  onMouseEnter={() => setHighlightIndex(index)}
                  className={`w-full text-start px-3 py-2 text-sm transition-colors duration-150 cursor-pointer ${
                    index === highlightIndex
                      ? 'bg-accent-soft text-accent font-medium'
                      : 'hover:bg-subtle text-ink'
                  }`}
                >
                  <bdi>{opt.label}</bdi>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
