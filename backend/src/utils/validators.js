export function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

export function validateRegistrationInput({ name, email, password }) {
  const normalizedName = typeof name === 'string' ? name.trim() : '';
  const normalizedEmail = normalizeEmail(email);

  if (!normalizedName || normalizedName.length > 100) {
    throw Object.assign(new Error('Name is required and must be 100 characters or fewer'), {
      statusCode: 400
    });
  }
  if (!normalizedEmail || normalizedEmail.length > 254) {
    throw Object.assign(new Error('A valid email is required'), { statusCode: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw Object.assign(new Error('A valid email is required'), { statusCode: 400 });
  }
  if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
    throw Object.assign(
      new Error('Password must be between 8 and 72 characters'),
      { statusCode: 400 }
    );
  }

  return { name: normalizedName, email: normalizedEmail, password };
}
