export function decimalToUnits(value) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value)) {
    throw new Error('Enter a non-negative number with at most two decimal places');
  }
  const [whole, fraction = ''] = value.split('.');
  const units = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  if (units > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error('Value is too large');
  }
  return Number(units);
}

export function formatUnits(value) {
  const units = BigInt(value);
  return `${units / 100n}.${String(units % 100n).padStart(2, '0')}`;
}

export function userId(user) {
  return typeof user === 'string' ? user : user?._id || user?.id;
}
