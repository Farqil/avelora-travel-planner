import { CalendarPlus, Clock, CalendarRange, Moon, Plus, Printer, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ActivityForm } from '../components/ActivityForm';
import { EditToggle } from '../components/EditToggle';
import { ErrorAlert } from '../components/ErrorAlert';
import { TripPage } from '../components/TripPage';
import { api, apiDownload } from '../lib/api';
import { CATEGORY_LABEL, formatDay, rupiah } from '../lib/format';
import { entryIcon, entryKind, entryLine, entryTime, entryTitle } from '../lib/itinerary';
import type { Itinerary, ItineraryDay, ItineraryEntry, SpendingPlan, TripDetail, TripMember, TripPlan } from '../lib/types';
import { useConfirm } from '../lib/feedback';
import { useAction } from '../lib/useAction';
import { useEditMode } from '../lib/useEditMode';
import { useApi } from '../lib/useApi';
import { Loading } from '../components/Loading';

const FORM_ID = 'activity-form';

// itinerary tab: the trip day by day, printable and exportable to a calendar
export function TripItineraryPage() {
  return <TripPage>{(trip, me) => <ItineraryBody trip={trip} me={me} />}</TripPage>;
}

// the itinerary once the trip is loaded
function ItineraryBody({ trip, me }: { trip: TripDetail; me: TripMember }) {
  const itinerary = useApi<Itinerary>(`/trips/${trip.id}/itinerary`);
  const plan = useApi<TripPlan>(`/trips/${trip.id}/plan`);
  const canEdit = me.role !== 'VIEWER';
  const [editing, setEditing] = useState<SpendingPlan | null>(null);
  const [newDate, setNewDate] = useState('');
  // a new key after each save or "add" press gives a fresh form.
  const [formVersion, setFormVersion] = useState(0);
  const action = useAction();
  const download = useAction();
  const confirm = useConfirm();
  // view by default; the pencil turns on adding, editing and hotel times
  const edit = useEditMode<HTMLDivElement>(() => {
    setEditing(null);
    setNewDate('');
  });

  const error = itinerary.error ?? plan.error;
  if (error) return <ErrorAlert error={error} />;
  if (!itinerary.data || !plan.data) return <Loading />;
  const { days, unscheduled } = itinerary.data;
  const spending = plan.data.spending;
  const activityCount = spending.length;

  // scrolls the activity form into view
  function showForm() {
    requestAnimationFrame(() => document.getElementById(FORM_ID)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  }
  // opens an empty form for the given day
  function startAdd(date: string) {
    setEditing(null);
    setNewDate(date);
    setFormVersion((v) => v + 1);
    showForm();
  }
  // opens the form with an activity to edit
  function startEdit(sourceId: string) {
    setEditing(spending.find((item) => item.id === sourceId) ?? null);
    showForm();
  }
  // takes the new plan and reloads the days
  function saved(next: TripPlan) {
    plan.setData(next);
    itinerary.reload();
    setEditing(null);
    setNewDate('');
    setFormVersion((v) => v + 1);
  }
  // removes an activity from the plan
  async function remove(entry: ItineraryEntry) {
    const sure = await confirm({
      title: `Remove "${entry.title}"?`,
      message: 'It leaves the itinerary and the plan.',
      confirmLabel: 'Remove',
      danger: true,
    });
    if (!sure) return;
    await action.run(async () => {
      saved(await api<TripPlan>(`/trips/${trip.id}/plan/spending/${entry.sourceId}`, { method: 'DELETE' }));
    },
      'Removed from the itinerary',
    );
  }
  // saves a hotel check-in or check-out time
  async function setStayTime(entry: ItineraryEntry, time: string) {
    const field = entry.kind === 'check-in' ? 'checkInTime' : 'checkOutTime';
    await action.run(async () => {
      plan.setData(
        await api<TripPlan>(`/trips/${trip.id}/plan/stays/${entry.sourceId}`, {
          method: 'PATCH',
          body: { [field]: time || null },
        }),
      );
      itinerary.reload();
    }, `${entryKind(entry)} time saved`);
  }

  // downloads the .ics file through a temporary link
  async function downloadCalendar() {
    await download.run(async () => {
      const { blob, fileName } = await apiDownload(`/trips/${trip.id}/itinerary/calendar`);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName ?? 'itinerary.ics';
      link.click();
      URL.revokeObjectURL(url);
    },
      'Calendar file downloaded',
    );
  }

  return (
    <div className="stack-lg" ref={edit.ref}>
      <div className="itinerary-bar">
        <div className="stats">
          <Stat value={String(days.filter((d) => !d.outsideTrip).length)} label="Days" />
          <Stat value={String(activityCount)} label="Activities & meals" />
          <Stat
            value={rupiah(itinerary.data.spendingPerPerson)}
            label={`Scheduled / person, of ${rupiah(plan.data.spendingPerPerson.total)} budget`}
          />
        </div>
        <div className="row">
          {canEdit && <EditToggle on={edit.on} onToggle={edit.toggle} />}
          <button className="btn btn-ghost" type="button" disabled={download.busy} onClick={downloadCalendar}>
            <CalendarPlus size={18} aria-hidden="true" />
            {download.busy ? 'Preparing…' : 'Add to calendar'}
          </button>
          <Link className="btn" to={`/trips/${trip.id}/itinerary/print`}>
            <Printer size={18} aria-hidden="true" /> Print / PDF
          </Link>
        </div>
      </div>
      <ErrorAlert error={download.error ?? action.error} />

      {(!trip.startDate || !trip.endDate) && (
        <div className="alert">
          Set the trip's start and end dates to get every day on the schedule, even the empty ones.{' '}
          {me.role === 'OWNER' || me.role === 'EDITOR' ? <Link to={`/trips/${trip.id}/edit`}>Edit the trip</Link> : null}
        </div>
      )}

      <div className="workspace">
        <div className="stack">
          {days.length === 0 ? (
            <div className="empty">
              <span className="empty-icon" aria-hidden="true">
                <CalendarRange size={26} />
              </span>
              <h3>No days yet</h3>
              <p className="muted">Set the trip dates, or give a planned activity a day, to start the itinerary.</p>
            </div>
          ) : (
            days.map((day) => (
              <DayCard
                key={day.date}
                tripId={trip.id}
                day={day}
                canEdit={canEdit && edit.on}
                busy={action.busy}
                onAdd={startAdd}
                onEdit={startEdit}
                onRemove={remove}
                onStayTime={setStayTime}
              />
            ))
          )}
        </div>

        <div className="stack">
          {canEdit && edit.on ? (
            <ActivityForm
              key={editing?.id ?? `new-${formVersion}`}
              id={FORM_ID}
              tripId={trip.id}
              item={editing}
              defaultDate={newDate}
              title={editing ? 'Edit activity' : newDate ? `Add to ${formatDay(newDate)}` : 'Add an activity'}
              submitLabel="Add to itinerary"
              onSaved={saved}
              onCancel={() => setEditing(null)}
            />
          ) : (
            <section className="card">
              <p className="muted">
                {canEdit
                  ? 'Press the pencil to add activities or change hotel times.'
                  : 'The owner and editors build the itinerary. You can print it or add it to your calendar.'}
              </p>
            </section>
          )}
          {unscheduled.length > 0 && (
            <section className="card">
              <div className="card-title">
                <h3>Not scheduled yet</h3>
              </div>
              <p className="muted" style={{ fontSize: '0.9rem' }}>
                These don't have a date yet.
              </p>
              <ul className="member-list">
                {unscheduled.map((entry) => (
                  <li key={entry.sourceId}>
                    <span className="who">
                      <strong>{entry.title}</strong>
                      <span className="muted">
                        {CATEGORY_LABEL[entry.category]}
                        {entry.perPerson > 0 && ` · ${rupiah(entry.perPerson)} / person`}
                      </span>
                    </span>
                    {canEdit && edit.on && (
                      <button className="btn btn-ghost btn-small" type="button" onClick={() => startEdit(entry.sourceId)}>
                        Schedule
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section className="card card-open">
            <p className="muted" style={{ fontSize: '0.9rem' }}>
              Flights, other transport and check-ins come from the{' '}
              <Link to={`/trips/${trip.id}/planning`}>Planning</Link> tab. Activities here are part of the plan too,
              so their cost counts toward the budget per person.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

// one number in the stats row
function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="stat">
      <span className="value" style={{ fontSize: '1.35rem' }}>
        {value}
      </span>
      <span className="label">{label}</span>
    </div>
  );
}

// one day: its timeline, spending and where the group sleeps
function DayCard({
  tripId,
  day,
  canEdit,
  busy,
  onAdd,
  onEdit,
  onRemove,
  onStayTime,
}: {
  tripId: string;
  day: ItineraryDay;
  canEdit: boolean;
  busy: boolean;
  onAdd: (date: string) => void;
  onEdit: (sourceId: string) => void;
  onRemove: (entry: ItineraryEntry) => void;
  onStayTime: (entry: ItineraryEntry, time: string) => void;
}) {
  return (
    <section className={`card day-card${day.outsideTrip ? ' day-outside' : ''}`} aria-label={formatDay(day.date)}>
      <div className="day-head">
        <div>
          <p className="eyebrow">{day.dayNumber ? `Day ${day.dayNumber}` : 'Outside the trip dates'}</p>
          <h3>{formatDay(day.date)}</h3>
        </div>
        <div className="row" style={{ gap: 10 }}>
          {day.spendingPerPerson > 0 && <span className="muted amount">{rupiah(day.spendingPerPerson)} / person</span>}
          {canEdit && (
            <button className="btn btn-ghost btn-small" type="button" onClick={() => onAdd(day.date)}>
              <Plus size={16} aria-hidden="true" /> Add
            </button>
          )}
        </div>
      </div>

      {day.entries.length === 0 ? (
        <p className="muted day-empty">Nothing planned yet{canEdit ? '. Add an activity, a meal or some free time.' : '.'}</p>
      ) : (
        <ol className="timeline">
          {day.entries.map((entry) => {
            const Icon = entryIcon(entry);
            return (
            <li key={`${entry.kind}-${entry.sourceId}-${entry.returnLeg}`} className={`entry entry-${entry.kind}${entry.overlaps ? ' entry-clash' : ''}`}>
              <span className={entry.startTime ? 'time' : 'time anytime'}>{entryTime(entry)}</span>
              {/* the dot on the timeline, with the kind's icon */}
              <span className="node" aria-hidden="true">
                <Icon size={16} strokeWidth={1.8} />
              </span>
              <div className="what">
                <span className="entry-kind">{entryKind(entry)}</span>
                <strong>{entryTitle(entry)}</strong>
                {entryLine(entry) && <span className="muted">{entryLine(entry)}</span>}
                {entry.notes && <span className="muted entry-notes">{entry.notes}</span>}
                {entry.overlaps && (
                  <span className="entry-warning">
                    <TriangleAlert size={14} aria-hidden="true" /> Overlaps another plan on this day
                  </span>
                )}
              </div>
              <div className="entry-side">
                {entry.perPerson > 0 && (
                  <span className="amount">
                    {rupiah(entry.perPerson)}
                    <small className="muted"> / person{entry.kind === 'transport' ? ', fixed' : ''}</small>
                  </span>
                )}
                {entry.kind === 'activity' ? (
                  canEdit && (
                    <span className="row" style={{ gap: 6 }}>
                      <button className="btn btn-ghost btn-small" type="button" onClick={() => onEdit(entry.sourceId)}>
                        Edit
                      </button>
                      <button className="btn btn-ghost btn-small" type="button" disabled={busy} onClick={() => onRemove(entry)}>
                        Remove
                      </button>
                    </span>
                  )
                ) : entry.kind !== 'transport' && canEdit ? (
                  // hotel check-in/out time, saved when it changes
                  <label className="time-edit">
                    <Clock size={14} aria-hidden="true" />
                    <input
                      type="time"
                      aria-label={`${entryKind(entry)} time`}
                      defaultValue={entry.startTime ?? ''}
                      onBlur={(e) => e.target.value !== (entry.startTime ?? '') && onStayTime(entry, e.target.value)}
                    />
                  </label>
                ) : (
                  <Link className="entry-source" to={`/trips/${tripId}/planning`}>
                    From Planning
                  </Link>
                )}
              </div>
            </li>
            );
          })}
        </ol>
      )}

      {day.stayTonight && (
        <p className="day-foot">
          <Moon size={15} aria-hidden="true" />
          <span className="muted">Tonight</span> {day.stayTonight.name}
          {day.stayTonight.location && <span className="muted"> · {day.stayTonight.location}</span>}
        </p>
      )}
    </section>
  );
}
