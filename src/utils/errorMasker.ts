const TECHNICAL_CLIENT_PATTERNS = [
  /failed to fetch/i,
  /networkerror/i,
  /load failed/i,
  /aborterror/i,
  /timed?\s*out/i,
  /request failed with status/i,
  /failed to parse server response/i,
  /unexpected token/i,
  /json\.parse/i,
  /syntaxerror/i,
  /typeerror/i,
  /referenceerror/i,
  /cannot read propert/i,
  /cannot destructure/i,
  /undefined is not/i,
  /null is not/i,
  /prisma/i,
  /sqlite/i,
  /libsql/i,
  /postgres/i,
  /supabase/i,
  /econn/i,
  /internal server error/i,
  /502 bad gateway/i,
  /503 service/i,
  /504 gateway/i,
  /\/api\//i,
  /\.tsx?:\d+/i,
  /\.jsx?:\d+/i,
  /at\s+[A-Za-z0-9_$.]+\s*\(/,
  /<html/i,
  /<!doctype/i,
];

export function maskErrorMessage(
  err: unknown,
  fallback = 'Something went wrong. Please try again in a moment.'
): string {
  const raw =
    typeof err === 'string'
      ? err
      : err && typeof err === 'object' && 'message' in err && typeof (err as any).message === 'string'
      ? (err as any).message
      : '';

  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (trimmed.length > 220) return fallback;
  if (TECHNICAL_CLIENT_PATTERNS.some((pattern) => pattern.test(trimmed))) {
    return fallback;
  }

  return trimmed;
}
