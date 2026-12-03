const API_BASE = import.meta.env.VITE_API_URL || '/api';
const TOKEN_KEY = 'conecta4_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const message = Array.isArray(data.message)
      ? data.message.join(', ')
      : data.message || `Error HTTP ${response.status}`;
    const err = new Error(message);
    err.status = response.status;
    throw err;
  }

  return data;
}

export function register(name, email, password) {
  return request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  });
}

export function login(email, password) {
  return request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function getMe() {
  return request('/auth/me');
}

export function createGame(mode) {
  return request('/games', {
    method: 'POST',
    body: JSON.stringify({ mode }),
  });
}

export function getLobby() {
  return request('/games/lobby');
}

export function pollLobby(sinceVersion, signal) {
  return request(`/games/lobby/poll?sinceVersion=${sinceVersion}`, {
    signal,
  });
}

export function getGame(gameId) {
  return request(`/games/${gameId}`);
}

export function pollGame(gameId, sinceVersion, signal) {
  return request(`/games/${gameId}/poll?sinceVersion=${sinceVersion}`, {
    signal,
  });
}

export function joinGame(gameId) {
  return request(`/games/${gameId}/join`, {
    method: 'POST',
  });
}

export function joinGameByCode(code) {
  return request('/games/join-by-code', {
    method: 'POST',
    body: JSON.stringify({ code }),
  });
}

export function makeMove(gameId, col) {
  return request(`/games/${gameId}/move`, {
    method: 'POST',
    body: JSON.stringify({ col }),
  });
}

export function forfeitGame(gameId) {
  return request(`/games/${gameId}/forfeit`, {
    method: 'POST',
  });
}
