import { QueryFailedError } from 'typeorm';

/** true for a postgres unique-constraint error (code 23505), e.g. two inserts racing */
export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof QueryFailedError &&
    (error.driverError as { code?: string }).code === '23505'
  );
}

/** drops undefined fields, so a patch only changes what was sent */
export function definedOnly<T extends object>(dto: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(dto).filter(([, value]) => value !== undefined),
  ) as Partial<T>;
}
