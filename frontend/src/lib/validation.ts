// form checks that mirror the api's rules (the api still checks everything)

/** a required, well-formed email */
export function validateEmail(email: string): string | null {
  if (!email.trim()) return 'Email is required';
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? null : 'Enter a valid email address';
}

/** 8-72 characters with an upper, a lower and a digit */
export function validatePassword(password: string): string | null {
  if (password.length < 8) return 'At least 8 characters';
  if (password.length > 72) return 'At most 72 characters';
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    return 'Use an upper-case letter, a lower-case letter and a digit';
  }
  return null;
}

/** 2-100 characters */
export function validateName(name: string): string | null {
  const length = name.trim().length;
  if (length < 2) return 'At least 2 characters';
  if (length > 100) return 'At most 100 characters';
  return null;
}

/** optional; digits, spaces, dashes and a leading + */
export function validatePhone(phone: string): string | null {
  if (!phone) return null;
  return /^\+?[0-9 -]{6,20}$/.test(phone) ? null : 'Digits, spaces, "-" and an optional leading "+"';
}

// image types the api accepts for avatars and covers
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

/** jpg, png or webp up to maxMb megabytes */
export function validateImage(file: File, maxMb: number): string | null {
  if (!IMAGE_TYPES.includes(file.type)) return 'Use a JPG, PNG or WEBP image';
  if (file.size > maxMb * 1024 * 1024) return `The image must be ${maxMb} MB or smaller`;
  return null;
}

/** avatars: up to 2 mb */
export function validateAvatar(file: File): string | null {
  return validateImage(file, 2);
}
