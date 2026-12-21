import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { ErrorAlert } from '../components/ErrorAlert';
import { Field, SelectField, TextAreaField } from '../components/Field';
import { PlaceInput } from '../components/PlaceInput';
import { TripPage } from '../components/TripPage';
import { api } from '../lib/api';
import { CATEGORY_LABEL, formatDate, PRICE_LABEL, rupiah, TRANSPORT_MODE_LABEL } from '../lib/format';
import { SPENDING_CATEGORIES, TRANSPORT_MODES } from '../lib/types';
import type {
  PriceSource,
  Pricing,
  SpendingCategory,
  SpendingPlan,
  StayPlan,
  TransportMode,
  TransportPlan,
  TripDetail,
  TripMember,
  TripPlan,
} from '../lib/types';
import { useAction } from '../lib/useAction';
import { useApi } from '../lib/useApi';

const MODE_OPTIONS = TRANSPORT_MODES.map((m) => ({ value: m, label: TRANSPORT_MODE_LABEL[m] }));
const SPENDING_OPTIONS = SPENDING_CATEGORIES.map((c) => ({ value: c, label: CATEGORY_LABEL[c] }));

/** "" → null, so clearing an optional field clears it in the API too. */
const orNull = (value: string) => value.trim() || null;
/** "Mataram, West Nusa Tenggara, Indonesia" → "Mataram", to keep list titles short. */
const city = (label: string) => label.split(',')[0]!.trim();
/** "Mataram, West Nusa Tenggara, Indonesia" → "Indonesia"; null for typed text without a comma. */
const country = (label: string) => (label.includes(',') ? label.split(',').at(-1)!.trim() : null);

/**
 * Planning tab (AR-20 to AR-25, AR-32 to AR-34). Transport legs and accommodation are the fixed
 * cost per person; food, activities, souvenirs and the rest are planned spending. Owners and
 * editors set one budget per person that must cover the whole plan. Only what is left after the
 * fixed cost is spendable.
 */
export function TripPlanningPage() {
  return <TripPage>{(trip, me, reloadTrip) => <PlanningBody trip={trip} me={me} onBudgetSaved={reloadTrip} />}</TripPage>;
}

function PlanningBody({ trip, me, onBudgetSaved }: { trip: TripDetail; me: TripMember; onBudgetSaved: () => void }) {
  const { data: plan, error, setData } = useApi<TripPlan>(`/trips/${trip.id}/plan`);
  const canEdit = me.role !== 'VIEWER';

  if (error) return <ErrorAlert error={error} />;
  if (!plan) return <p className="muted">Loading…</p>;

  return (
    <div className="workspace">
      <div className="stack">
        <TransportSection tripId={trip.id} plan={plan} canEdit={canEdit} onChange={setData} />
        <StaySection tripId={trip.id} plan={plan} canEdit={canEdit} onChange={setData} />
        <SpendingSection tripId={trip.id} plan={plan} canEdit={canEdit} onChange={setData} />
      </div>

      <div className="stack">
        <CostCard plan={plan} />
        <BudgetCard
          tripId={trip.id}
          plan={plan}
          canEdit={canEdit}
          onSaved={(next) => {
            setData(next);
            onBudgetSaved();
          }}
        />
      </div>
    </div>
  );
}

interface SectionProps {
  tripId: string;
  plan: TripPlan;
  canEdit: boolean;
  onChange: (plan: TripPlan) => void;
}

// ---------- Transport ----------

/** "Indonesia" for a domestic leg, "Indonesia → Japan" for an international one. */
function countryRoute(origin: string, destination: string): string | null {
  const from = country(origin);
  const to = country(destination);
  if (!from || !to) return from ?? to;
  return from === to ? from : `${from} → ${to}`;
}

function TransportSection({ tripId, plan, canEdit, onChange }: SectionProps) {
  const [editing, setEditing] = useState<TransportPlan | null>(null);
  // A new key after each save gives an empty form for the next one.
  const [saved, setSaved] = useState(0);
  const action = useAction();

  async function remove(leg: TransportPlan) {
    if (!window.confirm(`Remove ${city(leg.origin)} → ${city(leg.destination)} from the plan?`)) return;
    await action.run(async () =>
      onChange(await api<TripPlan>(`/trips/${tripId}/plan/transports/${leg.id}`, { method: 'DELETE' })),
    );
  }

  return (
    <section className="card">
      <div className="card-title">
        <h3>Transport</h3>
        <span className="muted amount">{rupiah(plan.fixedPerPerson.transport)} / person</span>
      </div>
      <ErrorAlert error={action.error} />
      {plan.transports.length === 0 ? (
        <p className="muted">
          {canEdit
            ? 'How do you get there and back? Add every leg: flight, train, ferry, rental car…'
            : 'No transport planned yet.'}
        </p>
      ) : (
        <ul className="member-list">
          {plan.transports.map((leg) => (
            <PlanRow
              key={leg.id}
              title={`${TRANSPORT_MODE_LABEL[leg.mode]} · ${city(leg.origin)} → ${city(leg.destination)}`}
              details={[
                countryRoute(leg.origin, leg.destination),
                leg.departureDate &&
                  `${formatDate(leg.departureDate)}${leg.departureTime ? `, ${leg.departureTime}` : ''}`,
                leg.operator,
              ]}
              notes={leg.notes}
              source={leg}
              price={rupiah(leg.price)}
              priceNote={leg.pricing === 'PER_PERSON' ? 'per person' : `for the group · ${rupiah(leg.perPerson)} each`}
              canEdit={canEdit}
              busy={action.busy}
              onEdit={() => setEditing(leg)}
              onRemove={() => remove(leg)}
            />
          ))}
        </ul>
      )}
      {canEdit && (
        <TransportForm
          key={editing?.id ?? `new-${saved}`}
          tripId={tripId}
          leg={editing}
          onSaved={(next) => {
            onChange(next);
            setEditing(null);
            setSaved((n) => n + 1);
          }}
          onCancel={() => setEditing(null)}
        />
      )}
    </section>
  );
}

function TransportForm({
  tripId,
  leg,
  onSaved,
  onCancel,
}: {
  tripId: string;
  leg: TransportPlan | null;
  onSaved: (plan: TripPlan) => void;
  onCancel: () => void;
}) {
  const [mode, setMode] = useState<TransportMode>(leg?.mode ?? 'PLANE');
  const [origin, setOrigin] = useState(leg?.origin ?? '');
  const [destination, setDestination] = useState(leg?.destination ?? '');
  const [departureDate, setDepartureDate] = useState(leg?.departureDate ?? '');
  const [departureTime, setDepartureTime] = useState(leg?.departureTime ?? '');
  const [operator, setOperator] = useState(leg?.operator ?? '');
  const [price, setPrice] = useState(leg ? String(leg.price) : '');
  const [pricing, setPricing] = useState<Pricing>(leg?.pricing ?? 'PER_PERSON');
  const [bookingUrl, setBookingUrl] = useState(leg?.bookingUrl ?? '');
  const [notes, setNotes] = useState(leg?.notes ?? '');
  const action = useAction();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const body = {
      mode,
      origin,
      destination,
      departureDate: orNull(departureDate),
      departureTime: orNull(departureTime),
      operator: orNull(operator),
      price: Number(price),
      pricing,
      bookingUrl: orNull(bookingUrl),
      notes: orNull(notes),
    };
    await action.run(async () => {
      const plan = leg
        ? await api<TripPlan>(`/trips/${tripId}/plan/transports/${leg.id}`, { method: 'PATCH', body })
        : await api<TripPlan>(`/trips/${tripId}/plan/transports`, { method: 'POST', body });
      onSaved(plan);
    });
  }

  return (
    <PlanForm
      title={leg ? 'Edit transport' : 'Add transport'}
      error={action.error}
      busy={action.busy}
      editing={Boolean(leg)}
      submitLabel="Add transport"
      onSubmit={handleSubmit}
      onCancel={onCancel}
    >
      <SelectField label="By" value={mode} onChange={(e) => setMode(e.target.value as TransportMode)} options={MODE_OPTIONS} />
      <Field
        label="Operator / number (optional)"
        maxLength={100}
        placeholder="Lion Air JT-123"
        value={operator}
        onChange={(e) => setOperator(e.target.value)}
      />
      <PlaceInput label="From" required maxLength={120} placeholder="Search a city: Surabaya" value={origin} onChange={setOrigin} />
      <PlaceInput label="To" required maxLength={120} placeholder="Search a city: Mataram" value={destination} onChange={setDestination} />
      <Field label="Date (optional)" type="date" value={departureDate} onChange={(e) => setDepartureDate(e.target.value)} />
      <Field label="Departure time (optional)" type="time" value={departureTime} onChange={(e) => setDepartureTime(e.target.value)} />
      <Field
        label="Price (Rp)"
        type="number"
        required
        min={0}
        step={1}
        placeholder="800000"
        value={price}
        onChange={(e) => setPrice(e.target.value)}
      />
      <SelectField
        label="Price is"
        value={pricing}
        onChange={(e) => setPricing(e.target.value as Pricing)}
        options={[
          { value: 'PER_PERSON', label: 'Per person (a ticket)' },
          { value: 'PER_GROUP', label: 'For the group (a rental car), split equally' },
        ]}
      />
      <div className="full">
        <Field
          label="Booking link (optional)"
          type="url"
          maxLength={500}
          placeholder="https://…"
          value={bookingUrl}
          onChange={(e) => setBookingUrl(e.target.value)}
        />
      </div>
      <div className="full">
        <TextAreaField
          label="Notes (optional)"
          rows={2}
          maxLength={1000}
          placeholder="Baggage, meeting point…"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
    </PlanForm>
  );
}

// ---------- Accommodation ----------

function StaySection({ tripId, plan, canEdit, onChange }: SectionProps) {
  const [editing, setEditing] = useState<StayPlan | null>(null);
  // A new key after each save gives an empty form for the next one.
  const [saved, setSaved] = useState(0);
  const action = useAction();

  async function remove(stay: StayPlan) {
    if (!window.confirm(`Remove ${stay.name} from the plan?`)) return;
    await action.run(async () =>
      onChange(await api<TripPlan>(`/trips/${tripId}/plan/stays/${stay.id}`, { method: 'DELETE' })),
    );
  }

  return (
    <section className="card">
      <div className="card-title">
        <h3>Accommodation</h3>
        <span className="muted amount">{rupiah(plan.fixedPerPerson.accommodation)} / person</span>
      </div>
      <ErrorAlert error={action.error} />
      {plan.stays.length === 0 ? (
        <p className="muted">
          {canEdit ? 'Where do you sleep? Add each hotel, villa or homestay.' : 'No accommodation planned yet.'}
        </p>
      ) : (
        <ul className="member-list">
          {plan.stays.map((stay) => (
            <PlanRow
              key={stay.id}
              title={stay.name}
              details={[
                stay.location,
                `${formatDate(stay.checkIn)} → ${formatDate(stay.checkOut)}`,
                `${stay.nights} ${stay.nights === 1 ? 'night' : 'nights'}`,
                `${stay.rooms} ${stay.rooms === 1 ? 'room' : 'rooms'}`,
              ]}
              notes={stay.notes}
              source={stay}
              price={rupiah(stay.total)}
              priceNote={`${rupiah(stay.pricePerNight)} / room / night · ${rupiah(stay.perPerson)} each`}
              canEdit={canEdit}
              busy={action.busy}
              onEdit={() => setEditing(stay)}
              onRemove={() => remove(stay)}
            />
          ))}
        </ul>
      )}
      {canEdit && (
        <StayForm
          key={editing?.id ?? `new-${saved}`}
          tripId={tripId}
          stay={editing}
          onSaved={(next) => {
            onChange(next);
            setEditing(null);
            setSaved((n) => n + 1);
          }}
          onCancel={() => setEditing(null)}
        />
      )}
    </section>
  );
}

function StayForm({
  tripId,
  stay,
  onSaved,
  onCancel,
}: {
  tripId: string;
  stay: StayPlan | null;
  onSaved: (plan: TripPlan) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(stay?.name ?? '');
  const [location, setLocation] = useState(stay?.location ?? '');
  const [checkIn, setCheckIn] = useState(stay?.checkIn ?? '');
  const [checkOut, setCheckOut] = useState(stay?.checkOut ?? '');
  const [rooms, setRooms] = useState(String(stay?.rooms ?? 1));
  const [pricePerNight, setPricePerNight] = useState(stay ? String(stay.pricePerNight) : '');
  const [bookingUrl, setBookingUrl] = useState(stay?.bookingUrl ?? '');
  const [notes, setNotes] = useState(stay?.notes ?? '');
  const action = useAction();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const body = {
      name,
      location: orNull(location),
      checkIn,
      checkOut,
      rooms: Number(rooms),
      pricePerNight: Number(pricePerNight),
      bookingUrl: orNull(bookingUrl),
      notes: orNull(notes),
    };
    await action.run(async () => {
      const plan = stay
        ? await api<TripPlan>(`/trips/${tripId}/plan/stays/${stay.id}`, { method: 'PATCH', body })
        : await api<TripPlan>(`/trips/${tripId}/plan/stays`, { method: 'POST', body });
      onSaved(plan);
    });
  }

  return (
    <PlanForm
      title={stay ? 'Edit accommodation' : 'Add accommodation'}
      error={action.error}
      busy={action.busy}
      editing={Boolean(stay)}
      submitLabel="Add accommodation"
      onSubmit={handleSubmit}
      onCancel={onCancel}
    >
      <Field label="Name" required maxLength={120} placeholder="Villa Senggigi" value={name} onChange={(e) => setName(e.target.value)} />
      <PlaceInput
        label="City (optional)"
        maxLength={200}
        placeholder="Search a city: Senggigi"
        value={location}
        onChange={setLocation}
      />
      <Field label="Check-in" type="date" required value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
      <Field
        label="Check-out"
        type="date"
        required
        min={checkIn || undefined}
        value={checkOut}
        onChange={(e) => setCheckOut(e.target.value)}
      />
      <Field
        label="Price per room per night (Rp)"
        type="number"
        required
        min={0}
        step={1}
        placeholder="1000000"
        value={pricePerNight}
        onChange={(e) => setPricePerNight(e.target.value)}
      />
      <Field label="Rooms" type="number" required min={1} max={50} step={1} value={rooms} onChange={(e) => setRooms(e.target.value)} />
      <div className="full">
        <Field
          label="Booking link (optional)"
          type="url"
          maxLength={500}
          placeholder="https://…"
          value={bookingUrl}
          onChange={(e) => setBookingUrl(e.target.value)}
        />
      </div>
      <div className="full">
        <TextAreaField
          label="Notes (optional)"
          rows={2}
          maxLength={1000}
          placeholder="Breakfast included, pool…"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
    </PlanForm>
  );
}

// ---------- Food, activities, souvenirs and more ----------

function SpendingSection({ tripId, plan, canEdit, onChange }: SectionProps) {
  const [editing, setEditing] = useState<SpendingPlan | null>(null);
  const [saved, setSaved] = useState(0);
  const action = useAction();

  async function remove(item: SpendingPlan) {
    if (!window.confirm(`Remove "${item.title}" from the plan?`)) return;
    await action.run(async () =>
      onChange(await api<TripPlan>(`/trips/${tripId}/plan/spending/${item.id}`, { method: 'DELETE' })),
    );
  }

  return (
    <section className="card">
      <div className="card-title">
        <h3>Food, activities &amp; more</h3>
        <span className="muted amount">{rupiah(plan.spendingPerPerson.total)} / person</span>
      </div>
      <p className="muted" style={{ marginBottom: 8, fontSize: '0.9rem' }}>
        Paid from the spendable part of the budget, unlike transport and accommodation.
      </p>
      <ErrorAlert error={action.error} />
      {plan.spending.length === 0 ? (
        <p className="muted">
          {canEdit ? 'Meals, tours, entrance tickets, souvenirs, SIM cards… add what you expect to spend.' : 'Nothing planned yet.'}
        </p>
      ) : (
        <ul className="member-list">
          {plan.spending.map((item) => (
            <PlanRow
              key={item.id}
              title={item.title}
              details={[CATEGORY_LABEL[item.category], item.date && formatDate(item.date)]}
              notes={item.notes}
              price={rupiah(item.price)}
              priceNote={item.pricing === 'PER_PERSON' ? 'per person' : `for the group · ${rupiah(item.perPerson)} each`}
              canEdit={canEdit}
              busy={action.busy}
              onEdit={() => setEditing(item)}
              onRemove={() => remove(item)}
            />
          ))}
        </ul>
      )}
      {canEdit && (
        <SpendingForm
          key={editing?.id ?? `new-${saved}`}
          tripId={tripId}
          item={editing}
          onSaved={(next) => {
            onChange(next);
            setEditing(null);
            setSaved((n) => n + 1);
          }}
          onCancel={() => setEditing(null)}
        />
      )}
    </section>
  );
}

function SpendingForm({
  tripId,
  item,
  onSaved,
  onCancel,
}: {
  tripId: string;
  item: SpendingPlan | null;
  onSaved: (plan: TripPlan) => void;
  onCancel: () => void;
}) {
  const [category, setCategory] = useState<SpendingCategory>(item?.category ?? 'FOOD');
  const [title, setTitle] = useState(item?.title ?? '');
  const [date, setDate] = useState(item?.date ?? '');
  const [price, setPrice] = useState(item ? String(item.price) : '');
  const [pricing, setPricing] = useState<Pricing>(item?.pricing ?? 'PER_PERSON');
  const [notes, setNotes] = useState(item?.notes ?? '');
  const action = useAction();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const body = { category, title, date: orNull(date), price: Number(price), pricing, notes: orNull(notes) };
    await action.run(async () => {
      const plan = item
        ? await api<TripPlan>(`/trips/${tripId}/plan/spending/${item.id}`, { method: 'PATCH', body })
        : await api<TripPlan>(`/trips/${tripId}/plan/spending`, { method: 'POST', body });
      onSaved(plan);
    });
  }

  return (
    <PlanForm
      title={item ? 'Edit plan' : 'Add food, activity or more'}
      error={action.error}
      busy={action.busy}
      editing={Boolean(item)}
      submitLabel="Add to plan"
      onSubmit={handleSubmit}
      onCancel={onCancel}
    >
      <SelectField
        label="Category"
        value={category}
        onChange={(e) => setCategory(e.target.value as SpendingCategory)}
        options={SPENDING_OPTIONS}
      />
      <Field label="What" required maxLength={120} placeholder="Seafood dinner in Jimbaran" value={title} onChange={(e) => setTitle(e.target.value)} />
      <Field label="Day (optional)" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <Field
        label="Estimated price (Rp)"
        type="number"
        required
        min={0}
        step={1}
        placeholder="150000"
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
          label="Notes (optional)"
          rows={2}
          maxLength={1000}
          placeholder="Place, opening hours, what to bring…"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>
    </PlanForm>
  );
}

// ---------- Shared pieces ----------

/** One transport leg or stay in a list. */
function PlanRow({
  title,
  details,
  notes,
  source,
  price,
  priceNote,
  canEdit,
  busy,
  onEdit,
  onRemove,
}: {
  title: string;
  details: (string | null | false)[];
  notes: string | null;
  /** Where the price came from: transport and accommodation only. */
  source?: PriceSource;
  price: string;
  priceNote: string;
  canEdit: boolean;
  busy: boolean;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const line = details.filter(Boolean).join(' · ');
  return (
    <li style={{ alignItems: 'flex-start' }}>
      <span className="who">
        <strong style={{ whiteSpace: 'normal' }}>{title}</strong>
        {line && <span className="muted">{line}</span>}
        {notes && (
          <span className="muted" style={{ display: 'block', whiteSpace: 'pre-line' }}>
            {notes}
          </span>
        )}
        {source && (
          <span className="row" style={{ gap: 8, marginTop: 6 }}>
            <span className="badge badge-plain" title={priceSourceTitle(source)}>
              {PRICE_LABEL[source.priceLabel]}
            </span>
            {source.bookingUrl && (
              <a href={source.bookingUrl} target="_blank" rel="noreferrer" style={{ fontSize: '0.85rem' }}>
                Booking link
              </a>
            )}
          </span>
        )}
      </span>
      <span className="amount" style={{ textAlign: 'right' }}>
        <strong>{price}</strong>
        <div className="muted" style={{ fontSize: '0.82rem' }}>
          {priceNote}
        </div>
      </span>
      {canEdit && (
        <span className="row" style={{ gap: 6 }}>
          <button className="btn btn-ghost btn-small" type="button" onClick={onEdit}>
            Edit
          </button>
          <button className="btn btn-ghost btn-small" type="button" disabled={busy} onClick={onRemove}>
            Remove
          </button>
        </span>
      )}
    </li>
  );
}

/** Where a price came from, for the badge tooltip. Indicative prices must show when they were fetched. */
function priceSourceTitle(source: PriceSource): string {
  if (source.priceLabel === 'OWN_QUOTE') return 'Typed in by a traveller';
  const fetched = source.priceFetchedAt && `checked ${new Date(source.priceFetchedAt).toLocaleString('en-GB')}`;
  return [source.provider, fetched].filter(Boolean).join(', ');
}

function PlanForm({
  title,
  error,
  busy,
  editing,
  submitLabel,
  onSubmit,
  onCancel,
  children,
}: {
  title: string;
  error: unknown;
  busy: boolean;
  editing: boolean;
  submitLabel: string;
  onSubmit: (event: FormEvent) => void;
  onCancel: () => void;
  children: ReactNode;
}) {
  return (
    <div className="card card-stone" style={{ marginTop: 16 }}>
      <p className="eyebrow">{title}</p>
      <form className="form-grid" style={{ gap: 12 }} onSubmit={onSubmit}>
        {Boolean(error) && (
          <div className="full">
            <ErrorAlert error={error} />
          </div>
        )}
        {children}
        <div className="full row">
          <button className="btn" type="submit" disabled={busy}>
            {busy ? 'Saving…' : editing ? 'Save changes' : submitLabel}
          </button>
          {editing && (
            <button className="btn btn-ghost" type="button" onClick={onCancel}>
              Cancel
            </button>
          )}
        </div>
      </form>
    </div>
  );
}

/** The plan per person by category (AR-33, AR-34), and what the budget leaves to spend. */
function CostCard({ plan }: { plan: TripPlan }) {
  const { fixedPerPerson: fixed, spendingPerPerson: spending } = plan;
  const light = { color: 'var(--mist)' };
  const dim = { ...light, opacity: 0.85, fontSize: '0.9rem' };
  const row = (label: string, amount: number, note?: string) => (
    <li key={label} style={{ padding: '6px 0', borderColor: 'rgb(230 229 223 / 0.15)' }}>
      <span className="who" style={light}>
        {label}
        {note && <span style={{ opacity: 0.65 }}> · {note}</span>}
      </span>
      <span className="amount" style={light}>
        {rupiah(amount)}
      </span>
    </li>
  );
  return (
    <section className="card card-strong">
      <p className="eyebrow">Planned cost per person</p>
      <h2 style={{ margin: '4px 0 8px' }}>{rupiah(plan.plannedPerPerson)}</h2>
      <ul className="member-list">
        {row('Transport', fixed.transport, 'fixed')}
        {row('Accommodation', fixed.accommodation, 'fixed')}
        {SPENDING_CATEGORIES.map((category) => row(CATEGORY_LABEL[category], spending[category]))}
      </ul>
      <p style={{ ...dim, marginTop: 10 }}>
        For {plan.travellers} {plan.travellers === 1 ? 'traveller' : 'travellers'}. Group prices are split between
        everyone.
      </p>
      {plan.flexiblePerPerson !== null && plan.unplannedPerPerson !== null && (
        <>
          <p className="eyebrow" style={{ marginTop: 18 }}>
            Spendable per person
          </p>
          <h2 style={{ margin: '4px 0 6px' }}>{rupiah(plan.flexiblePerPerson)}</h2>
          <p style={dim}>
            Budget minus transport and accommodation, which are fixed. {rupiah(spending.total)} of it is planned;{' '}
            {plan.unplannedPerPerson >= 0
              ? `${rupiah(plan.unplannedPerPerson)} is still free.`
              : `that is ${rupiah(-plan.unplannedPerPerson)} more than there is.`}
          </p>
        </>
      )}
    </section>
  );
}

/** One budget per person for everyone (AR-32). The API refuses a budget below the planned cost. */
function BudgetCard({
  tripId,
  plan,
  canEdit,
  onSaved,
}: {
  tripId: string;
  plan: TripPlan;
  canEdit: boolean;
  onSaved: (plan: TripPlan) => void;
}) {
  const [amount, setAmount] = useState(plan.budgetPerPerson ? String(plan.budgetPerPerson) : '');
  const action = useAction();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    await action.run(async () =>
      onSaved(
        await api<TripPlan>(`/trips/${tripId}/budget`, { method: 'PATCH', body: { budgetPerPerson: Number(amount) } }),
      ),
    );
  }

  return (
    <section className="card">
      <p className="eyebrow">Budget per person</p>
      <h3 style={{ marginBottom: 6 }}>{plan.budgetPerPerson ? rupiah(plan.budgetPerPerson) : 'Not set yet'}</h3>
      <p className="muted" style={{ marginBottom: 12 }}>
        Every traveller gets the same budget, and it must cover the whole plan. Transport and accommodation are
        fixed; only the rest is spent on food, activities, souvenirs and more.
      </p>
      {plan.budgetBelowPlan && (
        <div className="alert alert-error" style={{ marginBottom: 12 }}>
          The plan now costs {rupiah(plan.plannedPerPerson)} per person, more than the budget. Raise the budget or
          trim the plan.
        </div>
      )}
      {canEdit ? (
        <form className="stack" style={{ gap: 12 }} onSubmit={handleSubmit}>
          <ErrorAlert error={action.error} />
          <Field
            label="Budget per person (Rp)"
            type="number"
            required
            min={0}
            step={1}
            hint={`At least ${rupiah(plan.plannedPerPerson)}, the planned cost`}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <button className="btn" type="submit" disabled={action.busy}>
            {action.busy ? 'Saving…' : 'Save budget'}
          </button>
        </form>
      ) : (
        <p className="muted">The owner and editors set the budget.</p>
      )}
    </section>
  );
}
