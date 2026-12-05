import { maskErrorMessage } from '../utils/errorMasker';

const API_BASE_URL = '/api';

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  error?: {
    message: string;
    statusCode: number;
  };
}

export async function apiRequest<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const token =
    localStorage.getItem('allcardstatus_token') ||
    localStorage.getItem('allcardvault_token') ||
    localStorage.getItem('allcardstation_token');

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error('Connection interrupted. Please check your internet connection and try again.');
  }

  const data: ApiResponse<T> = await response.json().catch(() => ({
    success: false,
    error: {
      message: 'Service temporarily unavailable. Please try again in a moment.',
      statusCode: response.status,
    },
  }));

  if (!response.ok || data.success === false) {
    const rawMsg =
      typeof data.error === 'string'
        ? data.error
        : data.error?.message || data.message || '';
    const fallback =
      response.status >= 500
        ? 'Service temporarily unavailable. Please try again in a moment.'
        : 'Unable to complete your request. Please check your details and try again.';
    throw new Error(maskErrorMessage(rawMsg, fallback));
  }

  return (data.data !== undefined ? data.data : data) as T;
}
