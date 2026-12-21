import { Column } from 'typeorm';

/**
 * Where a planned price comes from (docs/DATA_SOURCES.md):
 * - OWN_QUOTE:  typed in by a traveller (everything today)
 * - INDICATIVE: cached or typical price from a provider API; must show when it was fetched
 * - SAMPLE:     demo data
 * - REALTIME:   live price from a provider integration
 */
export enum PriceLabel {
  OWN_QUOTE = 'OWN_QUOTE',
  INDICATIVE = 'INDICATIVE',
  SAMPLE = 'SAMPLE',
  REALTIME = 'REALTIME',
}

/**
 * Price-origin columns shared by transport and accommodation plans, so a provider API can
 * fill the same rows later. Manual entries keep the defaults (OWN_QUOTE, no provider).
 */
export abstract class PriceSource {
  @Column({ type: 'enum', enum: PriceLabel, default: PriceLabel.OWN_QUOTE })
  priceLabel: PriceLabel;

  /** E.g. "Travelpayouts". Null for manual entries. */
  @Column({ type: 'varchar', length: 60, nullable: true })
  provider: string | null;

  /** The provider's id for this offer, to refresh or book it later. */
  @Column({ type: 'varchar', length: 200, nullable: true })
  externalRef: string | null;

  /** When the provider price was fetched (required for INDICATIVE prices). */
  @Column({ type: 'timestamptz', nullable: true })
  priceFetchedAt: Date | null;

  /** Link to the offer or booking page. */
  @Column({ type: 'varchar', length: 500, nullable: true })
  bookingUrl: string | null;
}
