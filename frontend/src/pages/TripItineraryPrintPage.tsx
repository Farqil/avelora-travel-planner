import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { ErrorAlert } from '../components/ErrorAlert';
import { CATEGORY_LABEL, formatDate, formatDateRange, formatDay, rupiah, today } from '../lib/format';
import { entryHeading, entryLine, entryTime } from '../lib/itinerary';
import type { Itinerary } from '../lib/types';
import { useApi } from '../lib/useApi';

/**
 * The itinerary as a document (AR-31, UR-25): plain and printable, without the app around it.
 * "Print / Save as PDF" opens the browser's print dialog, where "Save as PDF" makes the file.
 */
export function TripItineraryPrintPage() {
  const { tripId } = useParams();
  const { data, error } = useApi<Itinerary>(`/trips/${tripId}/itinerary`);
  const [printedOn] = useState(today);

  if (error) {
    return (
      <div className="print-doc">
        <ErrorAlert error={error} />
      </div>
    );
  }
  if (!data) return <p className="print-doc muted">Loading…</p>;
  const { trip, days, unscheduled } = data;
  const subtitle = [
    trip.destination,
    formatDateRange(trip.startDate, trip.endDate),
    `${data.travellers} ${data.travellers === 1 ? 'traveller' : 'travellers'}`,
  ].filter(Boolean);

  return (
    <article className="print-doc">
      <div className="print-actions no-print">
        <Link className="back-link" to={`/trips/${trip.id}/itinerary`}>
          ← Back to the itinerary
        </Link>
        <button className="btn" type="button" onClick={() => window.print()}>
          Print / Save as PDF
        </button>
      </div>

      <header className="print-header">
        <p className="eyebrow">Avelora · Itinerary</p>
        <h1>{trip.title}</h1>
        <p>{subtitle.join(' · ')}</p>
        {data.spendingPerPerson > 0 && (
          <p className="muted">Planned spending on activities and meals: {rupiah(data.spendingPerPerson)} per person</p>
        )}
      </header>

      {days.length === 0 && <p className="muted">Nothing is scheduled yet.</p>}

      {days.map((day) => (
        <section key={day.date} className="print-day">
          <h2>
            {day.dayNumber ? `Day ${day.dayNumber} · ` : ''}
            {formatDay(day.date)}
          </h2>
          {day.entries.length === 0 ? (
            <p className="muted">Free day.</p>
          ) : (
            <table className="print-table">
              <tbody>
                {day.entries.map((entry) => (
                  <tr key={`${entry.kind}-${entry.sourceId}`}>
                    <td className="print-time">{entryTime(entry)}</td>
                    <td>
                      <strong>{entryHeading(entry)}</strong>
                      {entryLine(entry) && <div>{entryLine(entry)}</div>}
                      {entry.notes && <div className="muted print-notes">{entry.notes}</div>}
                    </td>
                    <td className="num">{entry.perPerson > 0 ? rupiah(entry.perPerson) : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p className="print-day-foot">
            {day.stayTonight && (
              <span>
                Tonight: <strong>{day.stayTonight.name}</strong>
                {day.stayTonight.location && `, ${day.stayTonight.location}`}
              </span>
            )}
            {day.spendingPerPerson > 0 && <span>Planned spending: {rupiah(day.spendingPerPerson)} per person</span>}
          </p>
        </section>
      ))}

      {unscheduled.length > 0 && (
        <section className="print-day">
          <h2>Not scheduled yet</h2>
          <ul>
            {unscheduled.map((entry) => (
              <li key={entry.sourceId}>
                {CATEGORY_LABEL[entry.category]}: {entry.title}
                {entry.perPerson > 0 && ` · ${rupiah(entry.perPerson)} per person`}
              </li>
            ))}
          </ul>
        </section>
      )}

      <footer className="print-footer muted">
        Amounts are per person. Made with Avelora on {formatDate(printedOn)}.
      </footer>
    </article>
  );
}
