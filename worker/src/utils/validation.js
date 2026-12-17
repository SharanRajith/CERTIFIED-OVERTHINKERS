/** Build a JSON error Response. */
export function errorResponse(status, error, message) {
  return new Response(
    JSON.stringify({ success: false, error, message }),
    { status, headers: { 'Content-Type': 'application/json' } },
  );
}

/** Build a JSON success Response. */
export function jsonResponse(data, status = 200) {
  return new Response(
    JSON.stringify(data),
    { status, headers: { 'Content-Type': 'application/json' } },
  );
}

/**
 * Safely parse the request body as a JSON object.
 * Returns { body } on success or { parseError } on failure.
 */
export async function parseBody(request) {
  try {
    const body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return { parseError: 'Request body must be a JSON object' };
    }
    return { body };
  } catch {
    return { parseError: 'Request body must be valid JSON' };
  }
}

/** Check that a value is a non-empty trimmed string. */
export function isNonEmptyString(value, maxLength = 8000) {
  return (
    typeof value === 'string' &&
    value.trim().length > 0 &&
    value.trim().length <= maxLength
  );
}

/**
 * Validate a transcript array entry.
 * Returns true if the segment has the required non-empty fields.
 */
export function isValidSegment(segment) {
  return (
    Boolean(segment) &&
    typeof segment === 'object' &&
    !Array.isArray(segment) &&
    isNonEmptyString(segment.timestamp, 64) &&
    isNonEmptyString(segment.speaker, 120) &&
    isNonEmptyString(segment.text, 4000)
  );
}

/**
 * Validate a missedInterval object.
 * Returns true if both start and end are present non-empty strings.
 */
export function isValidInterval(interval) {
  return (
    Boolean(interval) &&
    typeof interval === 'object' &&
    !Array.isArray(interval) &&
    isNonEmptyString(interval.start, 64) &&
    isNonEmptyString(interval.end, 64)
  );
}
