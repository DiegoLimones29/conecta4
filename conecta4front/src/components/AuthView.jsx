import { useState } from 'react';
import { login, register, setToken } from '../api';

export default function AuthView({ onAuthenticated }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const result =
        mode === 'login'
          ? await login(email, password)
          : await register(name, email, password);
      setToken(result.token);
      onAuthenticated(result.user);
    } catch (err) {
      setError(err.message || 'No se pudo iniciar sesión');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-container">
      <div className="panel auth-panel">
        <div className="auth-header">
          <div className="discs-preview" aria-hidden="true">
            <span className="mini-disc disc-red" />
            <span className="mini-disc disc-yellow" />
          </div>
          <h1>Conecta 4</h1>
          <p className="muted-text">Inicia sesión para jugar</p>
        </div>

        <div className="tabs">
          <button
            type="button"
            className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
            onClick={() => {
              setMode('login');
              setError('');
            }}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
            onClick={() => {
              setMode('register');
              setError('');
            }}
          >
            Registrarse
          </button>
        </div>

        <form onSubmit={handleSubmit} className="form-stack">
          {mode === 'register' && (
            <label className="field">
              <span>Nombre</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Tu nombre"
                required
                minLength={2}
              />
            </label>
          )}

          <label className="field">
            <span>Correo electrónico</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="correo@ejemplo.com"
              required
            />
          </label>

          <label className="field">
            <span>Contraseña</span>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              required
              minLength={6}
            />
          </label>

          {error && <p className="error-box">{error}</p>}

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading
              ? 'Procesando...'
              : mode === 'login'
                ? 'Entrar'
                : 'Crear cuenta'}
          </button>
        </form>
      </div>
    </div>
  );
}
