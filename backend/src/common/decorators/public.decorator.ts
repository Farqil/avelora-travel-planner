import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';

/** lets a route skip the jwt guard (register, login, refresh) */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
