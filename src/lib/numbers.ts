/**
 * Numbers people read. A desktop computer that worked without the internet
 * counts its own orders and shifts and writes them with its letter — «A-12» —
 * so two computers that do not see each other never print the same number.
 * In the data it is one integer (the API's src/common/utils/order-number.ts
 * and device-ids.ts; change them together).
 */
const DEVICE_NUMBER_STEP = 10_000;
const FIRST_DEVICE_ID = 50_000_000;
const DEVICE_ID_BLOCK = 5_000_000;

/** A, B, … Z, AA, AB … for computer 1, 2, … */
function deviceLetter(deviceNo: number): string {
  let letters = '';
  for (let rest = deviceNo; rest > 0; rest = Math.floor(rest / 26)) {
    rest -= 1;
    letters = String.fromCharCode(65 + (rest % 26)) + letters;
  }
  return letters;
}

/** 417, or «A-12» for an order taken without the internet. */
export function formatOrderNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) return '';
  if (value <= DEVICE_NUMBER_STEP) return String(value);
  return `${deviceLetter(Math.floor(value / DEVICE_NUMBER_STEP))}-${value % DEVICE_NUMBER_STEP}`;
}

/** The number of a shift, a receipt or a payout: 41, or «A-3» made without the internet. */
export function formatId(id: number | null | undefined): string {
  if (id === null || id === undefined) return '';
  if (id < FIRST_DEVICE_ID) return String(id);
  const block = Math.floor((id - FIRST_DEVICE_ID) / DEVICE_ID_BLOCK);
  return `${deviceLetter(block + 1)}-${id - FIRST_DEVICE_ID - block * DEVICE_ID_BLOCK}`;
}
