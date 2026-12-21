import { Column } from 'typeorm';

/** where a planned price comes from (docs/DATA_SOURCES.md) */
export enum PriceLabel {
  OWN_QUOTE = 'OWN_QUOTE',
  INDICATIVE = 'INDICATIVE',
  SAMPLE = 'SAMPLE',
  REALTIME = 'REALTIME',
}

/** price-origin columns shared by transport and stays, ready for a provider api */
export abstract class PriceSource {
  // manual entries keep the default
  @Column({ type: 'enum', enum: PriceLabel, default: PriceLabel.OWN_QUOTE })
  priceLabel: PriceLabel;

  // e.g. "Travelpayouts"; null when typed in
  @Column({ type: 'varchar', length: 60, nullable: true })
  provider: string | null;

  // the provider's id for the offer, to refresh or book it later
  @Column({ type: 'varchar', length: 200, nullable: true })
  externalRef: string | null;

  // when a provider price was fetched (required for indicative prices)
  @Column({ type: 'timestamptz', nullable: true })
  priceFetchedAt: Date | null;

  // link to the offer or booking page
  @Column({ type: 'varchar', length: 500, nullable: true })
  bookingUrl: string | null;
}
