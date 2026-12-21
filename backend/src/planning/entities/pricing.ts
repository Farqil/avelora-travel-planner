/** How a planned price is shared between the travellers. */
export enum Pricing {
  /** Each traveller pays this, e.g. a plane ticket or a meal. */
  PER_PERSON = 'PER_PERSON',
  /** One price for everyone, split equally, e.g. a rental car or a boat trip. */
  PER_GROUP = 'PER_GROUP',
}
