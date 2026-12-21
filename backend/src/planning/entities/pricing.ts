/** how a planned price is shared between travellers */
export enum Pricing {
  // each traveller pays this, e.g. a ticket or a meal
  PER_PERSON = 'PER_PERSON',
  // one price for everyone, split equally, e.g. a rental car or a boat
  PER_GROUP = 'PER_GROUP',
}
