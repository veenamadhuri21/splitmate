export function validateGroupInput(input = {}) {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const description =
    typeof input.description === 'string' ? input.description.trim() : '';

  if (!name || name.length > 100) {
    throw Object.assign(new Error('Group name is required and must be 100 characters or fewer'), {
      statusCode: 400
    });
  }
  if (description.length > 500) {
    throw Object.assign(new Error('Description must be 500 characters or fewer'), {
      statusCode: 400
    });
  }

  return { name, description };
}

export function validateEmail(email) {
  const normalized =
    typeof email === 'string' ? email.trim().toLowerCase() : '';
  if (!normalized || normalized.length > 254) {
    throw Object.assign(new Error('A valid email is required'), { statusCode: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw Object.assign(new Error('A valid email is required'), { statusCode: 400 });
  }
  return normalized;
}

export function validateGroupUpdate(input = {}) {
  const hasName = Object.prototype.hasOwnProperty.call(input, 'name');
  const hasDescription = Object.prototype.hasOwnProperty.call(input, 'description');

  if (!hasName && !hasDescription) {
    throw Object.assign(new Error('At least one of name or description is required'), {
      statusCode: 400
    });
  }

  const updates = {};
  if (hasName) {
    const name = typeof input.name === 'string' ? input.name.trim() : '';
    if (!name || name.length > 100) {
      throw Object.assign(new Error('Group name is required and must be 100 characters or fewer'), {
        statusCode: 400
      });
    }
    updates.name = name;
  }

  if (hasDescription) {
    const description =
      typeof input.description === 'string' ? input.description.trim() : '';
    if (description.length > 500) {
      throw Object.assign(new Error('Description must be 500 characters or fewer'), {
        statusCode: 400
      });
    }
    updates.description = description;
  }

  return updates;
}
