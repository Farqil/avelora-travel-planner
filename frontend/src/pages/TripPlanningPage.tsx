import {
  ArrowLeftRight,
  Moon,
  ArrowRight,
  BedDouble,
  ExternalLink,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { ErrorAlert } from '../components/ErrorAlert';
import { Field, SelectField, TextAreaField } from '../components/Field';
import { PlaceInput } from '../components/PlaceInput';
import { EditToggle } from '../components/EditToggle';
import { PlanForm } from '../components/PlanForm';
import { Segmented } from '../components/Segmented';
import { TripPage } from '../components/TripPage';
import { api } from '../lib/api';
import { CATEGORY_LABEL, cityOf, formatDate, PRICE_LABEL, rupiah, TRANSPORT_MODE_LABEL } from '../lib/format';
import { CATEGORY_ICON, MODE_ICON } from '../lib/icons';
import { SPENDING_CATEGORIES, TRANSPORT_MODES } from '../lib/types';
import type {
  PriceSource,
  Pricing,
  SpendingCategory,
  StayPlan,
  TransportMode,
  TransportPlan,
  TripDetail,
  TripMember,
  TripPlan,
} from '../lib/types';
import { useConfirm } from '../lib/feedback';
import { useAction } from '../lib/useAction';
import { useEditMode } from '../lib/useEditMode';
import { useApi } from '../lib/useApi';
import { Loading } from '../components/Loading';

const MODE_OPTIONS = TRANSPORT_MODES.map((m) => ({ value: m, label: TRANSPORT_MODE_LABEL[m] }));

// "1500000" -> "1.500.000" for the allocation inputs
const rupiahDigits = (digits: string) => new Intl.NumberFormat('id-ID').format(Number(digits));

// "" → null, so clearing an optional field clears it in the api too.
const orNull = (value: string) => value.trim() || null;
const city = cityOf;
// "mataram, west nusa tenggara, indonesia" -> "indonesia"
const country = (label: string) => (label.includes(',') ? label.split(',').at(-1)!.trim() : null);

// planning tab: transport, stays, planned spending and the budget per person
export function TripPlanningPage() {
  return <TripPage>{(trip, me, reloadTrip) => <PlanningBody trip={trip} me={me} onBudgetSaved={reloadTrip} />}</TripPage>;
}

// the planning page once the trip is loaded
function PlanningBody({ trip, me, onBudgetSaved }: { trip: TripDetail; me: TripMember; onBudgetSaved: () => void }) {
  const { data: plan, error, setData } = useApi<TripPlan>(`/trips/${trip.id}/plan`);
  const canEdit = me.role !== 'VIEWER';

  if (error) return <ErrorAlert error={error} />;
  if (!plan) return <Loading />;

  return (
    <div className="workspace">
      <div className="stack">
        <TransportSection tripId={trip.id} plan={plan} canEdit={canEdit} onChange={setData} />
        <StaySection tripId={trip.id} plan={plan} canEdit={canEdit} onChange={setData} />
        <AllocationSection key={JSON.stringify(plan.spendingPerPerson)} tripId={trip.id} plan={plan} canEdit={canEdit} onChange={setData} />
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

// ---------- shared pieces ----------

// "indonesia" for a domestic leg, "indonesia → japan" for an international one
function countryRoute(origin: string, destination: string): string | null {
  const from = country(origin);
  const to = country(destination);
  if (!from || !to) return from ?? to;
  return from === to ? from : `${from} → ${to}`;
}

// "15 jan, 07:45", or "date not set"
function when(date: string | null, time: string | null): string {
  if (!date) return 'Date not set';
  return `${formatDate(date)}${time ? `, ${time}` : ''}`;
}

// badge tooltip: who gave the price and when
function priceSourceTitle(source: PriceSource): string {
  if (source.priceLabel === 'OWN_QUOTE') return 'Typed in by a traveller';
  const fetched = source.priceFetchedAt && `checked ${new Date(source.priceFetchedAt).toLocaleString('en-GB')}`;
  return [source.provider, fetched].filter(Boolean).join(', ');
}

// one row in a plan list: icon, details, price and edit/remove
function PlanItem({
  icon: Icon,
  title,
  meta,
  children,
  footer,
  notes,
  source,
  price,
  priceNotes,
  active,
  canEdit,
  busy,
  onEdit,
  onRemove,
}: {
  icon: LucideIcon;
  title: ReactNode;
  meta: (string | null | false | undefined)[];
  children?: ReactNode;
  // a full-width row under the item, e.g. the stay dates
  footer?: ReactNode;
  notes: string | null;
  source?: PriceSource;
  price: string;
  priceNotes: string[];
  active: boolean;
  canEdit: boolean;
  busy: boolean;
  onEdit: () => void;
  onRemove: () => void;
}) {
  const line = meta.filter(Boolean).join(' · ');
  return (
    <li className={`plan-item${active ? ' is-active' : ''}`}>
      <span className="plan-icon" aria-hidden="true">
        <Icon size={18} strokeWidth={1.8} />
      </span>
      <div className="plan-main">
        <div className="plan-title">{title}</div>
        {line && <div className="plan-meta">{line}</div>}
        {children}
        {notes && <p className="plan-notes">{notes}</p>}
        {source && (
          <div className="plan-tags">
            <span className="tag" title={priceSourceTitle(source)}>
              {PRICE_LABEL[source.priceLabel]}
            </span>
            {source.bookingUrl && (
              <a className="tag tag-link" href={source.bookingUrl} target="_blank" rel="noreferrer">
                Booking <ExternalLink size={12} aria-hidden="true" />
              </a>
            )}
          </div>
        )}
      </div>
      <div className="plan-price">
        <strong>{price}</strong>
        {priceNotes.map((note) => (
          <span key={note}>{note}</span>
        ))}
        {canEdit && (
          <div className="plan-actions">
            <button type="button" className="icon-button" aria-label="Edit" title="Edit" onClick={onEdit}>
              <Pencil size={16} />
            </button>
            <button
              type="button"
              className="icon-button danger"
              aria-label="Remove"
              title="Remove"
              disabled={busy}
              onClick={onRemove}
            >
              <Trash2 size={16} />
            </button>
          </div>
        )}
      </div>
      {footer && <div className="plan-footer">{footer}</div>}
    </li>
  );
}

// card header with the per-person total and an add button
function SectionHead({
  title,
  total,
  canEdit,
  editMode,
  onToggle,
  onAdd,
}: {
  title: string;
  total: number;
  canEdit: boolean;
  editMode: boolean;
  onToggle: () => void;
  onAdd?: () => void;
}) {
  return (
    <div className="card-title">
      <div>
        <h3>{title}</h3>
        <span className="muted">{rupiah(total)} per person</span>
      </div>
      {canEdit && (
        <div className="row" style={{ gap: 6 }}>
          {editMode && onAdd && (
            <button type="button" className="btn btn-ghost btn-small" onClick={onAdd}>
              <Plus size={16} aria-hidden="true" /> Add
            </button>
          )}
          <EditToggle on={editMode} onToggle={onToggle} />
        </div>
      )}
    </div>
  );
}


// add/edit state shared by the three sections
function useEditor<T>() {
  const [editing, setEditing] = useState<T | null>(null);
  const [adding, setAdding] = useState(false);
  return {
    editing,
    open: adding || editing !== null,
    add: () => {
      setEditing(null);
      setAdding(true);
    },
    edit: (item: T) => {
      setAdding(false);
      setEditing(item);
    },
    close: () => {
      setAdding(false);
      setEditing(null);
    },
  };
}

// ---------- transport ----------

// transport legs with their per-person cost
function TransportSection({ tripId, plan, canEdit, onChange }: SectionProps) {
  const editor = useEditor<TransportPlan>();
  // view by default; the pencil shows add, edit and remove
  const { ref, on: editMode, toggle } = useEditMode<HTMLElement>(editor.close);
  const action = useAction();
  const confirm = useConfirm();

  // removes a leg after confirming
  async function remove(leg: TransportPlan) {
    const title = `Remove ${city(leg.origin)} → ${city(leg.destination)}?`;
    if (!(await confirm({ title, confirmLabel: 'Remove', danger: true }))) return;
    await action.run(
      async () => onChange(await api<TripPlan>(`/trips/${tripId}/plan/transports/${leg.id}`, { method: 'DELETE' })),
      'Transport removed',
    );
  }

  return (
    <section className="card" ref={ref}>
      <SectionHead
        title="Transport"
        total={plan.fixedPerPerson.transport}
        canEdit={canEdit}
        editMode={editMode}
        onToggle={toggle}
        onAdd={editor.open ? undefined : editor.add}
      />
      <ErrorAlert error={action.error} />
      {plan.transports.length === 0 && !editor.open && (
        <p className="muted">No transport yet. Add flights, trains, ferries or a rental car.</p>
      )}
      {plan.transports.length > 0 && (
        <ul className="plan-list">
          {plan.transports.map((leg) => (
            <PlanItem
              key={leg.id}
              icon={MODE_ICON[leg.mode]}
              title={
                <>
                  {city(leg.origin)}
                  {leg.roundTrip ? <ArrowLeftRight size={15} /> : <ArrowRight size={15} />}
                  {city(leg.destination)}
                </>
              }
              meta={[TRANSPORT_MODE_LABEL[leg.mode], leg.operator, countryRoute(leg.origin, leg.destination)]}
              notes={leg.notes}
              source={leg}
              price={rupiah(leg.price)}
              priceNotes={[
                leg.pricing === 'PER_PERSON' ? 'per person' : `group · ${rupiah(leg.perPerson)} each`,
                ...(leg.roundTrip ? ['both ways'] : []),
              ]}
              active={editor.editing?.id === leg.id}
              canEdit={canEdit && editMode}
              busy={action.busy}
              onEdit={() => editor.edit(leg)}
              onRemove={() => remove(leg)}
            >
              <div className="plan-dates">
                <span className="date-pill">
                  <span>{leg.roundTrip ? 'Go' : 'Leaves'}</span>
                  {when(leg.departureDate, leg.departureTime)}
                </span>
                {leg.roundTrip && (
                  <span className="date-pill">
                    <span>Back</span>
                    {when(leg.returnDate, leg.returnTime)}
                  </span>
                )}
              </div>
            </PlanItem>
          ))}
        </ul>
      )}
      {canEdit && editMode && editor.open && (
        <TransportForm
          key={editor.editing?.id ?? 'new'}
          tripId={tripId}
          leg={editor.editing}
          onSaved={(next) => {
            onChange(next);
            editor.close();
          }}
          onCancel={editor.close}
        />
      )}
    </section>
  );
}

// add or edit a transport leg, one way or round trip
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
  const [trip, setTrip] = useState<'ONE_WAY' | 'ROUND_TRIP'>(leg?.roundTrip ? 'ROUND_TRIP' : 'ONE_WAY');
  const [origin, setOrigin] = useState(leg?.origin ?? '');
  const [destination, setDestination] = useState(leg?.destination ?? '');
  const [departureDate, setDepartureDate] = useState(leg?.departureDate ?? '');
  const [departureTime, setDepartureTime] = useState(leg?.departureTime ?? '');
  const [returnDate, setReturnDate] = useState(leg?.returnDate ?? '');
  const [returnTime, setReturnTime] = useState(leg?.returnTime ?? '');
  const [operator, setOperator] = useState(leg?.operator ?? '');
  const [price, setPrice] = useState(leg ? String(leg.price) : '');
  const [pricing, setPricing] = useState<Pricing>(leg?.pricing ?? 'PER_PERSON');
  const [bookingUrl, setBookingUrl] = useState(leg?.bookingUrl ?? '');
  const [notes, setNotes] = useState(leg?.notes ?? '');
  const action = useAction();
  const roundTrip = trip === 'ROUND_TRIP';

  // saves: post for new, patch for an edit
  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const back = roundTrip ? orNull(returnDate) : null;
    const body = {
      mode,
      roundTrip,
      origin,
      destination,
      departureDate: orNull(departureDate),
      departureTime: orNull(departureTime),
      returnDate: back,
      returnTime: back ? orNull(returnTime) : null,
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
    }, leg ? 'Transport updated' : 'Transport added');
  }

  return (
    <PlanForm
      title={leg ? 'Edit transport' : 'New transport'}
      error={action.error}
      busy={action.busy}
      editing={Boolean(leg)}
      showCancel
      submitLabel="Add transport"
      onSubmit={handleSubmit}
      onCancel={onCancel}
    >
      <Segmented
        label="Trip"
        value={trip}
        onChange={setTrip}
        options={[
          { value: 'ONE_WAY', label: 'One way' },
          { value: 'ROUND_TRIP', label: 'Round trip (PP)' },
        ]}
      />
      <SelectField label="By" value={mode} onChange={(e) => setMode(e.target.value as TransportMode)} options={MODE_OPTIONS} />
      <PlaceInput label="From" required maxLength={120} placeholder="Search a city: Surabaya" value={origin} onChange={setOrigin} />
      <PlaceInput label="To" required maxLength={120} placeholder="Search a city: Mataram" value={destination} onChange={setDestination} />
      <Field label={roundTrip ? 'Go: date' : 'Date'} type="date" value={departureDate} onChange={(e) => setDepartureDate(e.target.value)} />
      <Field label={roundTrip ? 'Go: time' : 'Time'} type="time" value={departureTime} onChange={(e) => setDepartureTime(e.target.value)} />
      {roundTrip && (
        <>
          <Field
            label="Back: date"
            type="date"
            min={departureDate || undefined}
            value={returnDate}
            onChange={(e) => setReturnDate(e.target.value)}
          />
          <Field
            label="Back: time"
            type="time"
            disabled={!returnDate}
            value={returnTime}
            onChange={(e) => setReturnTime(e.target.value)}
          />
        </>
      )}
      <Field
        label={roundTrip ? 'Price for both ways' : 'Price'}
        money
        required
        placeholder="800000"
        value={price}
        onChange={(e) => setPrice(e.target.value)}
      />
      <Segmented
        label="Price is"
        value={pricing}
        onChange={setPricing}
        options={[
          { value: 'PER_PERSON', label: 'Per person' },
          { value: 'PER_GROUP', label: 'For the group' },
        ]}
      />
      <Field label="Operator (optional)" maxLength={100} placeholder="Lion Air JT-123" value={operator} onChange={(e) => setOperator(e.target.value)} />
      <Field label="Booking link (optional)" type="url" maxLength={500} placeholder="https://…" value={bookingUrl} onChange={(e) => setBookingUrl(e.target.value)} />
      <div className="full">
        <TextAreaField label="Notes (optional)" rows={2} maxLength={1000} placeholder="Baggage, meeting point…" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
    </PlanForm>
  );
}

// ---------- accommodation ----------

// places to stay with nights and per-person cost
function StaySection({ tripId, plan, canEdit, onChange }: SectionProps) {
  const editor = useEditor<StayPlan>();
  // view by default; the pencil shows add, edit and remove
  const { ref, on: editMode, toggle } = useEditMode<HTMLElement>(editor.close);
  const action = useAction();
  const confirm = useConfirm();

  // removes a stay after confirming
  async function remove(stay: StayPlan) {
    if (!(await confirm({ title: `Remove ${stay.name}?`, confirmLabel: 'Remove', danger: true }))) return;
    await action.run(
      async () => onChange(await api<TripPlan>(`/trips/${tripId}/plan/stays/${stay.id}`, { method: 'DELETE' })),
      'Accommodation removed',
    );
  }

  return (
    <section className="card" ref={ref}>
      <SectionHead
        title="Accommodation"
        total={plan.fixedPerPerson.accommodation}
        canEdit={canEdit}
        editMode={editMode}
        onToggle={toggle}
        onAdd={editor.open ? undefined : editor.add}
      />
      <ErrorAlert error={action.error} />
      {plan.stays.length === 0 && !editor.open && <p className="muted">No place to stay yet.</p>}
      {plan.stays.length > 0 && (
        <ul className="plan-list">
          {plan.stays.map((stay) => (
            <PlanItem
              key={stay.id}
              icon={BedDouble}
              title={
                <>
                  {stay.name}
                  <span className="plan-title-sub">
                    {[stay.location && cityOf(stay.location), stayRooms(stay)].filter(Boolean).join(' · ')}
                  </span>
                </>
              }
              meta={[]}
              notes={stay.notes}
              source={stay}
              price={rupiah(stay.total)}
              priceNotes={[`${rupiah(stay.perPerson)} each`]}
              active={editor.editing?.id === stay.id}
              canEdit={canEdit && editMode}
              busy={action.busy}
              onEdit={() => editor.edit(stay)}
              onRemove={() => remove(stay)}
              footer={<StayRange stay={stay} />}
            />
          ))}
        </ul>
      )}
      {canEdit && editMode && editor.open && (
        <StayForm
          key={editor.editing?.id ?? 'new'}
          tripId={tripId}
          stay={editor.editing}
          travellers={plan.travellers}
          onSaved={(next) => {
            onChange(next);
            editor.close();
          }}
          onCancel={editor.close}
        />
      )}
    </section>
  );
}

// "15 jan" without the year, so the dates fit on one line
const dayMonth = (date: string) => formatDate(date).replace(/ \d{4}$/, '');

// check-in box → nights → check-out box, all on one line
function StayRange({ stay }: { stay: StayPlan }) {
  const nights = `${stay.nights} ${stay.nights === 1 ? 'night' : 'nights'}`;
  return (
    <div className="stay-range">
      <div className="stay-date">
        <span>Check-in</span>
        <strong>
          {dayMonth(stay.checkIn)}
          {stay.checkInTime && `, ${stay.checkInTime}`}
        </strong>
      </div>
      <span className="stay-nights">
        <Moon size={13} aria-hidden="true" /> {nights}
      </span>
      <div className="stay-date">
        <span>Check-out</span>
        <strong>
          {dayMonth(stay.checkOut)}
          {stay.checkOutTime && `, ${stay.checkOutTime}`}
        </strong>
      </div>
    </div>
  );
}

// "2 rooms × 2 people"
function stayRooms(stay: StayPlan): string {
  const rooms = `${stay.rooms} ${stay.rooms === 1 ? 'room' : 'rooms'}`;
  return stay.peoplePerRoom ? `${rooms} × ${stay.peoplePerRoom} people` : rooms;
}

// add or edit a place to stay, with a live total
function StayForm({
  tripId,
  stay,
  travellers,
  onSaved,
  onCancel,
}: {
  tripId: string;
  stay: StayPlan | null;
  travellers: number;
  onSaved: (plan: TripPlan) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState(stay?.name ?? '');
  const [location, setLocation] = useState(stay?.location ?? '');
  const [checkIn, setCheckIn] = useState(stay?.checkIn ?? '');
  const [checkOut, setCheckOut] = useState(stay?.checkOut ?? '');
  const [rooms, setRooms] = useState(String(stay?.rooms ?? 1));
  const [peoplePerRoom, setPeoplePerRoom] = useState(stay?.peoplePerRoom ? String(stay.peoplePerRoom) : '');
  const [checkInTime, setCheckInTime] = useState(stay?.checkInTime ?? '');
  const [checkOutTime, setCheckOutTime] = useState(stay?.checkOutTime ?? '');
  const [pricePerNight, setPricePerNight] = useState(stay ? String(stay.pricePerNight) : '');
  const [bookingUrl, setBookingUrl] = useState(stay?.bookingUrl ?? '');
  const [notes, setNotes] = useState(stay?.notes ?? '');
  const action = useAction();

  // the same sums the api makes, shown while typing
  const nights = checkIn && checkOut ? Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000) : 0;
  const total = nights > 0 ? Number(pricePerNight || 0) * nights * Number(rooms || 0) : 0;

  // saves: post for new, patch for an edit
  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const body = {
      name,
      location: orNull(location),
      checkIn,
      checkOut,
      rooms: Number(rooms),
      peoplePerRoom: peoplePerRoom ? Number(peoplePerRoom) : null,
      checkInTime: orNull(checkInTime),
      checkOutTime: orNull(checkOutTime),
      pricePerNight: Number(pricePerNight),
      bookingUrl: orNull(bookingUrl),
      notes: orNull(notes),
    };
    await action.run(async () => {
      const plan = stay
        ? await api<TripPlan>(`/trips/${tripId}/plan/stays/${stay.id}`, { method: 'PATCH', body })
        : await api<TripPlan>(`/trips/${tripId}/plan/stays`, { method: 'POST', body });
      onSaved(plan);
    }, stay ? 'Accommodation updated' : 'Accommodation added');
  }

  return (
    <PlanForm
      title={stay ? 'Edit accommodation' : 'New accommodation'}
      error={action.error}
      busy={action.busy}
      editing={Boolean(stay)}
      showCancel
      submitLabel="Add accommodation"
      onSubmit={handleSubmit}
      onCancel={onCancel}
    >
      <Field label="Name" required maxLength={120} placeholder="Villa Senggigi" value={name} onChange={(e) => setName(e.target.value)} />
      <PlaceInput label="City (optional)" maxLength={200} placeholder="Search a city: Senggigi" value={location} onChange={setLocation} />
      <Field label="Check-in" type="date" required value={checkIn} onChange={(e) => setCheckIn(e.target.value)} />
      <Field label="Check-out" type="date" required min={checkIn || undefined} value={checkOut} onChange={(e) => setCheckOut(e.target.value)} />
      <Field
        label="Price per room per night"
        money
        required
        placeholder="1000000"
        value={pricePerNight}
        onChange={(e) => setPricePerNight(e.target.value)}
      />
      <Field label="Rooms" type="number" required min={1} max={50} step={1} value={rooms} onChange={(e) => setRooms(e.target.value)} />
      <Field
        label="People per room (optional)"
        type="number"
        min={1}
        max={20}
        step={1}
        placeholder="2"
        hint={peoplePerRoom ? `Room for ${Number(rooms || 0) * Number(peoplePerRoom)} of ${travellers}` : undefined}
        value={peoplePerRoom}
        onChange={(e) => setPeoplePerRoom(e.target.value)}
      />
      <div className="form-grid full" style={{ gap: 16 }}>
        <Field label="Check-in time (optional)" type="time" value={checkInTime} onChange={(e) => setCheckInTime(e.target.value)} />
        <Field label="Check-out time (optional)" type="time" value={checkOutTime} onChange={(e) => setCheckOutTime(e.target.value)} />
      </div>
      {nights > 0 && (
        <div className="full form-summary">
          <span>
            {nights} {nights === 1 ? 'night' : 'nights'} × {rooms || 0} {rooms === '1' ? 'room' : 'rooms'}
          </span>
          <strong>{rupiah(total)}</strong>
          <span className="muted">{rupiah(Math.ceil(total / Math.max(travellers, 1)))} each</span>
        </div>
      )}
      <Field label="Booking link (optional)" type="url" maxLength={500} placeholder="https://…" value={bookingUrl} onChange={(e) => setBookingUrl(e.target.value)} />
      <Field label="Notes (optional)" maxLength={1000} placeholder="Breakfast included, pool…" value={notes} onChange={(e) => setNotes(e.target.value)} />
    </PlanForm>
  );
}

// ---------- budget allocation ----------

// budget per person per category; the itinerary's activities are tracked against it
function AllocationSection({ tripId, plan, canEdit, onChange }: SectionProps) {
  const [amounts, setAmounts] = useState<Record<SpendingCategory, string>>(() =>
    Object.fromEntries(SPENDING_CATEGORIES.map((c) => [c, String(plan.spendingPerPerson[c] || '')])) as Record<
      SpendingCategory,
      string
    >,
  );
  const action = useAction();
  const { ref, on: editMode, toggle, exit } = useEditMode<HTMLElement>();

  // saves every category at once
  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const body = Object.fromEntries(SPENDING_CATEGORIES.map((c) => [c, Number(amounts[c] || 0)]));
    await action.run(
      async () => onChange(await api<TripPlan>(`/trips/${tripId}/plan/allocations`, { method: 'PUT', body })),
      'Budget allocation saved',
    );
    exit();
  }

  return (
    <section className="card" ref={ref}>
      <div className="card-title">
        <div>
          <h3>Budget allocation</h3>
          <span className="muted">{rupiah(plan.spendingPerPerson.total)} per person</span>
        </div>
        {canEdit && <EditToggle on={editMode} onToggle={toggle} />}
      </div>
      <p className="muted" style={{ marginBottom: 12 }}>
        How much each person sets aside. Prices you add in the itinerary are tracked against it.
      </p>
      <ErrorAlert error={action.error} />
      <form onSubmit={handleSubmit}>
        <ul className="plan-list">
          {SPENDING_CATEGORIES.map((c) => {
            const Icon = CATEGORY_ICON[c];
            const allocated = plan.spendingPerPerson[c];
            const scheduled = plan.scheduledPerPerson[c];
            const used = allocated > 0 ? Math.min(100, (scheduled / allocated) * 100) : 0;
            return (
              <li key={c} className="alloc-row">
                <span className="plan-icon" aria-hidden="true">
                  <Icon size={18} strokeWidth={1.8} />
                </span>
                <div className="plan-main">
                  <div className="plan-title">{CATEGORY_LABEL[c]}</div>
                  <div className="plan-meta">{rupiah(scheduled)} in the itinerary</div>
                  {allocated > 0 && (
                    <div className={`meter${scheduled > allocated ? ' over' : ''}`} aria-hidden="true">
                      <span style={{ width: `${used}%` }} />
                    </div>
                  )}
                </div>
                {canEdit && editMode ? (
                  <div className="money alloc-input">
                    <span aria-hidden="true">Rp</span>
                    <input
                      className="input"
                      inputMode="numeric"
                      placeholder="0"
                      aria-label={`${CATEGORY_LABEL[c]} per person in rupiah`}
                      value={amounts[c] ? rupiahDigits(amounts[c]) : ''}
                      onChange={(e) => setAmounts({ ...amounts, [c]: e.target.value.replace(/\D/g, '') })}
                    />
                  </div>
                ) : (
                  <strong className="amount">{rupiah(allocated)}</strong>
                )}
              </li>
            );
          })}
        </ul>
        {canEdit && editMode && (
          <button className="btn" type="submit" disabled={action.busy} style={{ marginTop: 14 }}>
            {action.busy ? 'Saving…' : 'Save allocation'}
          </button>
        )}
      </form>
    </section>
  );
}

// the plan per person by category (ar-33, ar-34), and what the budget leaves to spend.
function CostCard({ plan }: { plan: TripPlan }) {
  const { fixedPerPerson: fixed, spendingPerPerson: spending } = plan;
  const light = { color: 'var(--mist)' };
  const dim = { ...light, opacity: 0.85, fontSize: '0.9rem' };
  // one category line of the cost card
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
        {plan.travellers} {plan.travellers === 1 ? 'traveller' : 'travellers'}, group prices split evenly.
      </p>
      {plan.flexiblePerPerson !== null && plan.unplannedPerPerson !== null && (
        <>
          <p className="eyebrow" style={{ marginTop: 18 }}>
            Left to spend per person
          </p>
          <h2 style={{ margin: '4px 0 6px' }}>{rupiah(plan.flexiblePerPerson)}</h2>
          <p style={dim}>
            {rupiah(spending.total)} planned,{' '}
            {plan.unplannedPerPerson >= 0
              ? `${rupiah(plan.unplannedPerPerson)} free.`
              : `${rupiah(-plan.unplannedPerPerson)} over.`}
          </p>
        </>
      )}
    </section>
  );
}

// one budget per person for everyone; must cover the plan (ar-32)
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
  const { ref, on: editMode, toggle, exit } = useEditMode<HTMLElement>();

  // saves the budget; the api refuses one below the plan
  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    await action.run(async () =>
      onSaved(
        await api<TripPlan>(`/trips/${tripId}/budget`, { method: 'PATCH', body: { budgetPerPerson: Number(amount) } }),
      ),
      'Budget saved',
    );
    exit();
  }

  return (
    <section className="card" ref={ref}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <p className="eyebrow" style={{ margin: 0 }}>
          Budget per person
        </p>
        {canEdit && <EditToggle on={editMode} onToggle={toggle} />}
      </div>
      <h3 style={{ marginBottom: 6 }}>{plan.budgetPerPerson ? rupiah(plan.budgetPerPerson) : 'Not set yet'}</h3>
      <p className="muted" style={{ marginBottom: 12 }}>
        The same for everyone, and at least the planned cost.
      </p>
      {plan.budgetBelowPlan && (
        <div className="alert alert-error" style={{ marginBottom: 12 }}>
          The plan now costs {rupiah(plan.plannedPerPerson)} per person, more than the budget. Raise the budget or
          trim the plan.
        </div>
      )}
      {canEdit && editMode ? (
        <form className="stack" style={{ gap: 12 }} onSubmit={handleSubmit}>
          <ErrorAlert error={action.error} />
          <Field
            label="Budget per person"
            money
            required
            hint={`At least ${rupiah(plan.plannedPerPerson)}, the planned cost`}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <button className="btn" type="submit" disabled={action.busy}>
            {action.busy ? 'Saving…' : 'Save budget'}
          </button>
        </form>
      ) : (
        !canEdit && <p className="muted">The owner and editors set the budget.</p>
      )}
    </section>
  );
}
