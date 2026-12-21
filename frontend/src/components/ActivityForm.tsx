import { useState } from 'react';
import type { FormEvent } from 'react';
import { api } from '../lib/api';
import { CATEGORY_LABEL } from '../lib/format';
import { SPENDING_CATEGORIES } from '../lib/types';
import type { Pricing, SpendingCategory, SpendingPlan, TripPlan } from '../lib/types';
import { useAction } from '../lib/useAction';
import { Field, SelectField, TextAreaField } from './Field';
import { PlanForm } from './PlanForm';

const CATEGORY_OPTIONS = SPENDING_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }));

/** "" → null, so clearing an optional field clears it in the API too. */
const orNull = (value: string) => value.trim() || null;

/**
 * Adds a planned meal, activity, souvenir or other cost, or edits `item` when one is given.
 * With a day it is also on the itinerary; the time and place are optional (AR-29).
 * Used by both the Planning and the Itinerary tab: they edit the same thing.
 */
export function ActivityForm({
  id,
  tripId,
  item,
  defaultDate = '',
  title,
  submitLabel = 'Add to plan',
  onSaved,
  onCancel,
}: {
  id?: string;
  tripId: string;
  item: SpendingPlan | null;
  /** Day to start with for a new item, e.g. the day whose "Add" button was pressed. */
  defaultDate?: string;
  title?: string;
  submitLabel?: string;
  onSaved: (plan: TripPlan) => void;
  onCancel: () => void;
}) {
  const [category, setCategory] = useState<SpendingCategory>(item?.category ?? 'ACTIVITY');
  const [name, setName] = useState(item?.title ?? '');
  const [date, setDate] = useState(item ? (item.date ?? '') : defaultDate);
  const [startTime, setStartTime] = useState(item?.startTime ?? '');
  const [endTime, setEndTime] = useState(item?.endTime ?? '');
  const [place, setPlace] = useState(item?.place ?? '');
  const [price, setPrice] = useState(item ? String(item.price) : '');
  const [pricing, setPricing] = useState<Pricing>(item?.pricing ?? 'PER_PERSON');
  const [notes, setNotes] = useState(item?.notes ?? '');
  const action = useAction();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    // Times only make sense on a day: clearing the day clears them too.
    const start = date ? orNull(startTime) : null;
    const body = {
      category,
      title: name,
      date: orNull(date),
      startTime: start,
      endTime: start ? orNull(endTime) : null,
      place: orNull(place),
      price: Number(price || 0),
      pricing,
      notes: orNull(notes),
    };
    await action.run(async () => {
      const plan = item
        ? await api<TripPlan>(`/trips/${tripId}/plan/spending/${item.id}`, { method: 'PATCH', body })
        : await api<TripPlan>(`/trips/${tripId}/plan/spending`, { method: 'POST', body });
      onSaved(plan);
    });
  }

  return (
    <PlanForm
      id={id}
      title={title ?? (item ? 'Edit plan' : 'Add food, activity or more')}
      error={action.error}
      busy={action.busy}
      editing={Boolean(item)}
      submitLabel={submitLabel}
      onSubmit={handleSubmit}
      onCancel={onCancel}
    >
      <SelectField
        label="Category"
        value={category}
        onChange={(e) => setCategory(e.target.value as SpendingCategory)}
        options={CATEGORY_OPTIONS}
      />
      <Field
        label="What"
        required
        maxLength={120}
        placeholder="Snorkelling at Gili Trawangan"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <Field label="Day (optional)" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <Field label="Place (optional)" maxLength={200} placeholder="Gili Trawangan" value={place} onChange={(e) => setPlace(e.target.value)} />
      <Field
        label="From (optional)"
        type="time"
        disabled={!date}
        hint={date ? undefined : 'Pick a day first'}
        value={startTime}
        onChange={(e) => setStartTime(e.target.value)}
      />
      <Field
        label="Until (optional)"
        type="time"
        disabled={!date || !startTime}
        min={startTime || undefined}
        value={endTime}
        onChange={(e) => setEndTime(e.target.value)}
      />
      <Field
        label="Estimated price (Rp)"
        type="number"
        min={0}
        step={1}
        placeholder="0 if free"
        value={price}
        onChange={(e) => setPrice(e.target.value)}
      />
      <SelectField
        label="Price is"
        value={pricing}
        onChange={(e) => setPricing(e.target.value as Pricing)}
        options={[
          { value: 'PER_PERSON', label: 'Per person (a meal, a ticket)' },
          { value: 'PER_GROUP', label: 'For the group (a boat), split equally' },
        ]}
      />
      <div className="full">
        <TextAreaField
          label="Description (optional)"
          rows={2}
          maxLength={1000}
          placeholder="What to bring, opening hours, booking details…"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
    </PlanForm>
  );
}
