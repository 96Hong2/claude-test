const BASE_URL = ''  // Vite proxy를 통해 /auth, /items, /cart 직접 사용

function getToken(): string | null {
  return localStorage.getItem('access_token')
}

function setToken(token: string): void {
  localStorage.setItem('access_token', token)
}

function clearToken(): void {
  localStorage.removeItem('access_token')
}

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = getToken()
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`
  }

  const res = await fetch(`${BASE_URL}${path}`, { ...options, headers })
  if (!res.ok) {
    const error = await res.json().catch(() => ({ detail: res.statusText }))
    throw new Error(error.detail ?? '요청 실패')
  }
  return res.json()
}

export const api = {
  // Auth
  login: async (email: string, password: string) => {
    const data = await request<{ access_token: string; token_type: string }>(
      '/auth/login',
      { method: 'POST', body: JSON.stringify({ email, password }) }
    )
    setToken(data.access_token)
    return data
  },
  logout: async () => {
    await request('/auth/logout', { method: 'POST' })
    clearToken()
  },
  me: () => request<{ email: string }>('/auth/me'),

  // Items
  getItems: () => request<Array<{ id: number; name: string; price: number; stock: number }>>('/items'),

  // Cart
  getCart: () =>
    request<Array<{ item_id: number; name: string; price: number; quantity: number }>>('/cart'),
  addToCart: (item_id: number, quantity: number) =>
    request<{ message: string }>('/cart', {
      method: 'POST',
      body: JSON.stringify({ item_id, quantity }),
    }),
  removeFromCart: (item_id: number) =>
    request<{ message: string }>(`/cart/${item_id}`, { method: 'DELETE' }),

  // Utils
  isLoggedIn: () => !!getToken(),
}
