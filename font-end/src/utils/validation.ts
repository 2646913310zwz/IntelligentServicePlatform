import { EMAIL_REGEX, URL_REGEX, PHONE_REGEX } from '../constants/regex';

export function isEmail(value: string): boolean {
  return EMAIL_REGEX.test(value);
}

export function isUrl(value: string): boolean {
  return URL_REGEX.test(value);
}

export function isPhone(value: string): boolean {
  return PHONE_REGEX.test(value);
}

export function isNonEmpty(value: string): boolean {
  return value.trim().length > 0;
}

export function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}

export function isInRange(value: number, min: number, max: number): boolean {
  return value >= min && value <= max;
}
