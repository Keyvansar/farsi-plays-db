import React, { useState, useRef, useEffect, useId } from 'react';
import { X } from 'lucide-react';
import { formatPersianNumber } from '../../utils/bilingual';
import { normalizeFarsi } from '../../utils/textUtils';

export interface AutocompleteOption {
  value: string;
  label: string;
}

export interface AutocompleteSelectProps {
  label?: string;
  selectedValues?: string[];
  onChange: (newValues: string[]) => void;
  searchFn: (searchTerm: string) => Promise<AutocompleteOption[]>;
  resolveValuesFn?: ((values: string[]) => Promise<AutocompleteOption[]>) | null;
  placeholder?: string;
  emptyText?: string;
  loadingText?: string;
  maxSelected?: number | null;
}

export default function AutocompleteSelect({
  label,
  selectedValues = [],
  onChange,
  searchFn,
  resolveValuesFn = null,
  placeholder = 'جست‌وجو...',
  emptyText = 'نتیجه‌ای یافت نشد',
  loadingText = 'در حال جست‌وجو...',
  maxSelected = null,
}: AutocompleteSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [options, setOptions] = useState<AutocompleteOption[]>([]);
  const [resolvedLabels, setResolvedLabels] = useState<Map<string, string>>(() => new Map());
  const [loading, setLoading] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchFnRef = useRef(searchFn);
  const resolveFnRef = useRef(resolveValuesFn);
  const requestIdRef = useRef(0);
  const inputId = useId();
  const listboxId = `${inputId}-listbox`;

  useEffect(() => {
    searchFnRef.current = searchFn;
    resolveFnRef.current = resolveValuesFn;
  }, [searchFn, resolveValuesFn]);

  // Close dropdown on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && e.target instanceof Node && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
        setHighlightIndex(-1);
      }
    };
    const handleDocumentKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        setHighlightIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    if (isOpen) {
      document.addEventListener('keydown', handleDocumentKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleDocumentKeyDown);
    };
  }, [isOpen]);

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

  // Debounced search (uses searchFnRef & request counter so stale responses never overwrite newer ones)
  useEffect(() => {
    if (!isOpen) return;

    if (debounceRef.current) clearTimeout(debounceRef.current);
    let cancelled = false;

    debounceRef.current = setTimeout(async () => {
      const reqId = ++requestIdRef.current;
      setLoading(true);
      try {
        const results = (await searchFnRef.current?.(normalizeFarsi(searchTerm))) || [];
        if (cancelled || reqId !== requestIdRef.current) return;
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
        if (cancelled || reqId !== requestIdRef.current) return;
        console.error('Autocomplete search error:', err);
        setOptions([]);
      } finally {
        if (!cancelled && reqId === requestIdRef.current) {
          setLoading(false);
        }
      }
    }, 300);

    return () => {
      cancelled = true;
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [searchTerm, isOpen]);

  // Filter out already-selected options from dropdown BEFORE keyboard indexing
  const availableOptions = options.filter((opt) => !selectedValues.includes(opt.value));

  const handleFocus = () => {
    setIsOpen(true);
  };

  const handleContainerBlur = (e: React.FocusEvent<HTMLDivElement>) => {
    const nextTarget = e.relatedTarget as Node | null;
    if (!nextTarget || !e.currentTarget.contains(nextTarget)) {
      setIsOpen(false);
      setHighlightIndex(-1);
    }
  };

  const toggleSelect = (optionValue: string) => {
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

  const removeChip = (optionValue: string) => {
    onChange(selectedValues.filter((v) => v !== optionValue));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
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
      if (isOpen) {
        e.preventDefault();
        e.stopPropagation();
        e.nativeEvent.stopImmediatePropagation();
        setIsOpen(false);
        setHighlightIndex(-1);
      }
    } else if (e.key === 'Tab') {
      setIsOpen(false);
      setHighlightIndex(-1);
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
              ({formatPersianNumber(selectedValues.length)})
            </span>
          )}
        </label>
      )}

      <div ref={containerRef} className="relative" onBlur={handleContainerBlur}>
        {/* Selected Chips + Input Container */}
        <div
          role="presentation"
          className={`min-h-[44px] w-full px-3 py-1.5 border rounded-lg bg-surface focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/30 transition-colors duration-150 cursor-text ${
            isOpen ? 'border-accent' : 'border-border-strong'
          }`}
          onClick={() => {
            inputRef.current?.focus();
            setIsOpen(true);
          }}
        >
          <div className="flex flex-wrap gap-1.5 items-center">
            {selectedValues.map((val) => {
              const option = options.find((o) => o.value === val);
              const displayLabel = option?.label || resolvedLabels.get(val) || val;
              return (
                <span
                  key={val}
                  className="inline-flex items-center gap-1 max-w-full min-w-0 ps-2.5 pe-1 py-0.5 bg-accent-soft text-accent rounded-full text-xs font-medium"
                >
                  <bdi className="truncate" title={displayLabel}>
                    {displayLabel}
                  </bdi>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      removeChip(val);
                    }}
                    className="w-8 h-8 sm:w-7 sm:h-7 shrink-0 rounded-full text-accent hover:bg-accent/15 inline-flex items-center justify-center cursor-pointer transition-colors"
                    aria-label={`حذف ${displayLabel}`}
                  >
                    <X className="w-3.5 h-3.5" strokeWidth={2.25} aria-hidden="true" />
                  </button>
                </span>
              );
            })}
            <input
              id={inputId}
              ref={inputRef}
              type="text"
              role="combobox"
              aria-expanded={isOpen}
              aria-controls={listboxId}
              aria-autocomplete="list"
              aria-activedescendant={
                isOpen && highlightIndex >= 0 && availableOptions[highlightIndex]
                  ? `${listboxId}-opt-${highlightIndex}`
                  : undefined
              }
              dir="rtl"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                if (!isOpen) setIsOpen(true);
              }}
              onFocus={handleFocus}
              onKeyDown={handleKeyDown}
              placeholder={selectedValues.length === 0 ? placeholder : ''}
              className="flex-1 min-w-[80px] min-h-[38px] sm:min-h-[36px] outline-none focus:outline-none focus-visible:outline-none bg-transparent text-sm text-ink text-start placeholder:text-ink-muted py-1"
              aria-label={label}
              autoComplete="off"
            />
          </div>
        </div>

        {/* Dropdown */}
        {isOpen && (
          <div
            id={listboxId}
            role="listbox"
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
            className="absolute z-30 mt-1 w-full bg-overlay border border-border rounded-xl shadow-lg max-h-64 overflow-y-auto"
          >
            {loading ? (
              <div role="status" className="p-3 text-sm text-ink-muted text-center">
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
                  id={`${listboxId}-opt-${index}`}
                  role="option"
                  aria-selected={index === highlightIndex}
                  type="button"
                  tabIndex={-1}
                  onMouseDown={(e) => e.preventDefault()}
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
