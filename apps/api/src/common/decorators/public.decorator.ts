import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** Lets a route skip JwtAuthGuard (register, login, refresh). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
