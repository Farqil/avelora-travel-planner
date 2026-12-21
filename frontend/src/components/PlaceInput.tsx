import { useEffect, useId, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { api } from '../lib/api';
import type { Place } from '../lib/types';

interface PlaceInputProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  maxLength?: number;
  hint?: string;
  /** Also suggest whole countries, e.g. for a trip's destination. */
  countries?: boolean;
}

/**
 * A text field that suggests cities of the whole world, with their province and country (AR-20).
 * Picking a suggestion fills in "Mataram, West Nusa Tenggara, Indonesia". Typing something that is
 * not in the list (an island, an airport) is still allowed.
 */
export function PlaceInput({ label, value, onChange, placeholder, required, maxLength, hint, countries = false }: PlaceInputProps) {
  const id = useId();
  const listId = `${id}-list`;
  const [open, setOpen] = useState(false);
  const [found, setFound] = useState<{ query: string; places: Place[] } | null>(null);
  const [active, setActive] = useState(-1);
  const query = value.trim();

  // Search 250 ms after the last keystroke.
  useEffect(() => {
    if (!open || query.length < 2) return;
    let current = true;
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ q: query, limit: '8', countries: String(countries) });
      api<Place[]>(`/places?${params}`)
        .then((places) => {
          if (!current) return;
          setFound({ query, places });
          setActive(-1);
        })
        .catch(() => current && setFound({ query, places: [] }));
    }, 250);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [open, query, countries]);

  // Only show results that belong to what is in the box now.
  const places = found?.query === query ? found.places : null;
  const showList = open && query.length >= 2 && places !== null;

  function choose(place: Place) {
    onChange(place.label);
    setOpen(false);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (!showList || places.length === 0) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((i) => (i + 1) % places.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((i) => (i <= 0 ? places.length - 1 : i - 1));
    } else if (event.key === 'Enter' && active >= 0) {
      // Pick the suggestion instead of submitting the form.
      event.preventDefault();
      choose(places[active]!);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className="place-input">
        <input
          id={id}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && active >= 0 ? `${id}-${active}` : undefined}
          aria-describedby={hint ? `${id}-hint` : undefined}
          autoComplete="off"
          placeholder={placeholder}
          required={required}
          maxLength={maxLength}
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onKeyDown={handleKeyDown}
        />
        {showList && (
          <ul className="place-list" id={listId} role="listbox" aria-label={`${label} suggestions`}>
            {places.length === 0 ? (
              <li className="place-empty">No city found. You can keep what you typed.</li>
            ) : (
              places.map((place, i) => (
                <li
                  key={place.id}
                  id={`${id}-${i}`}
                  role="option"
                  aria-selected={i === active}
                  // Keep focus in the input so the list doesn't close before the click lands.
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(place)}
                >
                  <strong>{place.name}</strong>
                  <span className="muted">
                    {place.kind === 'country' ? 'Country' : [place.region, place.country].filter(Boolean).join(', ')}
                  </span>
                </li>
              ))
            )}
          </ul>
        )}
      </div>
      {hint && (
        <span id={`${id}-hint`} className="field-hint">
          {hint}
        </span>
      )}
    </div>
  );
}
