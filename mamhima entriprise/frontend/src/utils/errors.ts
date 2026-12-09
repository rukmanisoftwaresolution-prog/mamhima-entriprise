import { isAxiosError } from 'axios';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import type { ApiErrorBody } from '../types/api';

function bodyOf(err: unknown): ApiErrorBody {
  if (isAxiosError(err) && err.response && typeof err.response.data === 'object' && err.response.data !== null) {
    return err.response.data as ApiErrorBody;
  }
  return {};
}

export function getErrorMessage(err: unknown): string {
  const body = bodyOf(err);
  if (body.message) return body.message;
  if (isAxiosError(err)) {
    const status = err.response?.status;
    if (!err.response) return 'Unable to reach the server. Please check your connection and try again.';
    if (status === 403) return 'You do not have permission to perform this action.';
    if (status === 404) return 'The requested item was not found.';
    if (status === 429) return 'Too many attempts. Please wait a moment and try again.';
    if (status && status >= 500) return 'The server ran into a problem. Please try again later.';
  }
  if (err instanceof Error && err.message) return err.message;
  return 'Something went wrong. Please try again.';
}

export function getFieldErrors(err: unknown): Record<string, string> {
  return bodyOf(err).fieldErrors ?? {};
}

/** Maps server `fieldErrors` onto react-hook-form fields ("items[0].rate" -> "items.0.rate"). Returns true if any were applied. */
export function applyFieldErrors<T extends FieldValues>(err: unknown, setError: UseFormSetError<T>): boolean {
  const entries = Object.entries(getFieldErrors(err));
  entries.forEach(([field, message]) => {
    const path = field.replace(/\[(\d+)\]/g, '.$1');
    setError(path as Path<T>, { type: 'server', message });
  });
  return entries.length > 0;
}

export const isForbidden = (err: unknown): boolean => isAxiosError(err) && err.response?.status === 403;
