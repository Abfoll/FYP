import { API_CONFIG } from '../config';

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface ApiResponse<T> {
  data: T;
}

async function request<T>(path: string, method: HttpMethod, body?: unknown): Promise<ApiResponse<T>> {
  const response = await fetch(`${API_CONFIG.BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json'
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });

  const text = await response.text();
  const data = text ? JSON.parse(text) : null;

  if (!response.ok) {
    throw {
      response: {
        data,
        status: response.status
      }
    };
  }

  return { data };
}

const api = {
  get<T>(path: string) {
    return request<T>(path, 'GET');
  },
  post<T>(path: string, body?: unknown) {
    return request<T>(path, 'POST', body);
  },
  put<T>(path: string, body?: unknown) {
    return request<T>(path, 'PUT', body);
  },
  patch<T>(path: string, body?: unknown) {
    return request<T>(path, 'PATCH', body);
  },
  delete<T>(path: string) {
    return request<T>(path, 'DELETE');
  }
};

export default api;