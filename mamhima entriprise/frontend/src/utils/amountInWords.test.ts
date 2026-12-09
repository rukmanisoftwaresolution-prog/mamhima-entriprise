import { describe, expect, it } from 'vitest';
import { amountInWords } from './amountInWords';

describe('amountInWords', () => {
  it('writes Indian-system words', () => {
    expect(amountInWords(45775)).toBe('Forty Five Thousand Seven Hundred Seventy Five Only');
    expect(amountInWords(47775)).toBe('Forty Seven Thousand Seven Hundred Seventy Five Only');
  });

  it('handles zero', () => {
    expect(amountInWords(0)).toBe('Zero Only');
  });

  it('handles lakh and crore', () => {
    expect(amountInWords(100000)).toBe('One Lakh Only');
    expect(amountInWords(10000000)).toBe('One Crore Only');
    expect(amountInWords(12345678)).toBe(
      'One Crore Twenty Three Lakh Forty Five Thousand Six Hundred Seventy Eight Only',
    );
  });

  it('adds paise', () => {
    expect(amountInWords(1250.5)).toBe('One Thousand Two Hundred Fifty and Fifty Paise Only');
    expect(amountInWords(0.75)).toBe('Seventy Five Paise Only');
  });
});
