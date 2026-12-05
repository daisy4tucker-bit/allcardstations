export class AppError extends Error {
  statusCode: number;
  isOperational: boolean;

  constructor(message: string, statusCode = 500, isOperational = true) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class BadRequestError extends AppError {
  constructor(message = 'Invalid request. Please check your details and try again.') {
    super(message, 400);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Authentication required. Please sign in.') {
    super(message, 401);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to perform this action.') {
    super(message, 403);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Requested item was not found.') {
    super(message, 404);
  }
}

export class ConflictError extends AppError {
  constructor(message = 'This record already exists.') {
    super(message, 409);
  }
}

const TECHNICAL_ERROR_PATTERNS = [
  /prisma/i,
  /sqlite/i,
  /libsql/i,
  /postgres/i,
  /pg_/i,
  /supabase/i,
  /econnrefused/i,
  /enotfound/i,
  /etimedout/i,
  /econnreset/i,
  /fetch failed/i,
  /network\s*error/i,
  /unexpected token/i,
  /syntaxerror/i,
  /typeerror/i,
  /referenceerror/i,
  /cannot read propert/i,
  /cannot destructure/i,
  /undefined is not/i,
  /null is not/i,
  /node_modules/i,
  /\/app\/applet/i,
  /\.ts:\d+/i,
  /\.js:\d+/i,
  /at\s+[A-Za-z0-9_$.]+\s*\(/,
  /\bselect\b[\s\S]+\bfrom\b/i,
  /\binsert\s+into\b/i,
  /\bupdate\b[\s\S]+\bset\b/i,
  /\bdelete\s+from\b/i,
  /constraint failed/i,
  /unique constraint/i,
  /foreign key/i,
  /jwt\s*(malformed|secret|signature)/i,
  /bot\d{6,}:/i,
  /api\.telegram\.org/i,
  /process\.env/i,
  /service_role/i,
  /database_url/i,
  /smtp_pass/i,
];

export function isTechnicalErrorText(message: string): boolean {
  if (!message) return false;
  return TECHNICAL_ERROR_PATTERNS.some((pattern) => pattern.test(message));
}

export function maskServerErrorMessage(
  err: unknown,
  fallback = 'Something went wrong while processing your request. Please try again.'
): string {
  const raw =
    typeof err === 'string'
      ? err
      : err && typeof err === 'object' && 'message' in err && typeof (err as any).message === 'string'
      ? (err as any).message
      : '';

  const trimmed = raw.trim();
  if (!trimmed) return fallback;
  if (trimmed.length > 260) return fallback;
  if (isTechnicalErrorText(trimmed)) return fallback;

  return trimmed;
}
