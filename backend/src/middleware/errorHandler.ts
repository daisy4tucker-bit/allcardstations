import { Request, Response, NextFunction } from 'express';
import { AppError, maskServerErrorMessage } from '../utils/errors.js';

export function errorHandler(
  err: Error | AppError,
  req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  next: NextFunction
): void {
  // Handle malformed JSON request bodies cleanly
  if (err instanceof SyntaxError && 'status' in err && (err as any).status === 400) {
    res.status(400).json({
      success: false,
      error: {
        message: 'Invalid request format. Please check your submission and try again.',
        statusCode: 400,
      },
    });
    return;
  }

  // Handle oversized request payload cleanly
  if ((err as any)?.type === 'entity.too.large' || (err as any)?.status === 413) {
    res.status(413).json({
      success: false,
      error: {
        message: 'Uploaded files are too large. Please use smaller images and try again.',
        statusCode: 413,
      },
    });
    return;
  }

  const isOperational = err instanceof AppError && err.isOperational;
  const rawStatus = 'statusCode' in err && typeof err.statusCode === 'number' ? err.statusCode : 500;
  const statusCode = rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;

  // Log full technical details strictly on the server
  if (statusCode >= 500 || !isOperational) {
    console.error(`[API Error] ${req.method} ${req.path} -> ${statusCode}:`, err?.message || err);
  }

  const defaultFallback =
    statusCode >= 500
      ? 'We are unable to complete your request right now. Please try again shortly.'
      : 'Unable to process your request. Please check your input and try again.';

  const safeMessage =
    statusCode >= 500 || !isOperational
      ? defaultFallback
      : maskServerErrorMessage(err, defaultFallback);

  res.status(statusCode).json({
    success: false,
    error: {
      message: safeMessage,
      statusCode,
    },
  });
}
