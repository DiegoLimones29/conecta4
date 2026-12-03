import { useEffect, useRef, useState } from 'react';
import {
  createGame,
  getLobby,
  joinGame,
  joinGameByCode,
  pollLobby,
} from '../api';

export default function LobbyView({ user, onOpenGame, onLogout }) {
  const [openGames, setOpenGames] = useState([]);
  const [myGames, setMyGames] = useState([]);
  const [roomCode, setRoomCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const versionRef = useRef(0);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function runLobbySync() {
      try {
        const initial = await getLobby();
        if (!active) return;
        setOpenGames(initial.openGames || []);
        setMyGames(initial.myGames || []);
        versionRef.current = initial.lobbyVersion || 1;
      } catch (err) {
        if (err.status === 401) {
          onLogout();
          return;
        }
        if (active) {
          setError(err.message || 'No se pudo cargar la lista de partidas');
        }
      }

      while (active) {
        try {
          const data = await pollLobby(versionRef.current, controller.signal);
          if (!active) break;
          if (data.changed) {
            setOpenGames(data.openGames || []);
            setMyGames(data.myGames || []);
          }
          if (typeof data.lobbyVersion === 'number') {
            versionRef.current = data.lobbyVersion;
          }
        } catch (err) {
          if (err.name === 'AbortError' || !active) break;
          if (err.status === 401) {
            onLogout();
            break;
          }
          await new Promise((resolve) => setTimeout(resolve, 2000));
        }
      }
    }

    runLobbySync();

    return () => {
      active = false;
      controller.abort();
    };
  }, [onLogout]);

  async function handleCreateGame(mode) {
    setError('');
    setBusy(true);
    try {
      const { game } = await createGame(mode);
      onOpenGame(game);
    } catch (err) {
      setError(err.message || 'No se pudo crear la partida');
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin(gameId) {
    setError('');
    setBusy(true);
    try {
      const { game } = await joinGame(gameId);
      onOpenGame(game);
    } catch (err) {
      setError(err.message || 'No se pudo unir a la partida');
    } finally {
      setBusy(false);
    }
  }

  async function handleJoinByCode(event) {
    event.preventDefault();
    if (!roomCode.trim()) return;
    setError('');
    setBusy(true);
    try {
      const { game } = await joinGameByCode(roomCode.trim());
      setRoomCode('');
      onOpenGame(game);
    } catch (err) {
      setError(err.message || 'No se pudo unir con ese código');
    } finally {
      setBusy(false);
    }
  }

  function formatStatus(game) {
    if (game.status === 'waiting') return 'Esperando oponente';
    if (game.status === 'playing') return 'En curso';
    if (game.winner === 0) return 'Empate';
    if (game.winner === 1) return `Ganó ${game.player1Name}`;
    if (game.winner === 2) return `Ganó ${game.player2Name || 'Jugador 2'}`;
    return 'Cancelada';
  }

  return (
    <div className="page-container">
      <header className="panel top-bar">
        <div>
          <h1 className="brand-title">Conecta 4</h1>
          <p className="muted-text">
            Conectado como <strong>{user.name}</strong> ({user.email})
          </p>
        </div>
        <div className="top-actions">
          <button type="button" className="btn btn-secondary" onClick={onLogout}>
            Cerrar sesión
          </button>
        </div>
      </header>

      {error && <p className="error-box">{error}</p>}

      <section className="panel">
        <h2>Nuevo juego</h2>
        <div className="mode-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => handleCreateGame('cpu')}
          >
            Jugar vs Máquina
          </button>
          <button
            type="button"
            className="btn btn-accent"
            disabled={busy}
            onClick={() => handleCreateGame('pvp')}
          >
            Crear partida vs Jugador
          </button>
        </div>

        <form onSubmit={handleJoinByCode} className="join-code-form">
          <input
            type="text"
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            placeholder="Código de sala (ej. A1B2C3)"
            maxLength={10}
          />
          <button type="submit" className="btn btn-secondary" disabled={busy}>
            Unirse por código
          </button>
        </form>
      </section>

      <div className="lobby-grid">
        <section className="panel">
          <h2>Salas abiertas (vs Jugador)</h2>
          {openGames.length === 0 ? (
            <p className="muted-text">No hay salas esperando jugador en este momento.</p>
          ) : (
            <ul className="game-list">
              {openGames.map((game) => (
                <li key={game.id} className="game-item">
                  <div>
                    <strong>Sala {game.code}</strong>
                    <div className="muted-text">Creada por {game.player1Name}</div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    disabled={busy}
                    onClick={() =>
                      game.player1Id === user.id
                        ? onOpenGame(game)
                        : handleJoin(game.id)
                    }
                  >
                    {game.player1Id === user.id ? 'Entrar' : 'Unirse'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>Mis partidas</h2>
          {myGames.length === 0 ? (
            <p className="muted-text">Todavía no has jugado ninguna partida.</p>
          ) : (
            <ul className="game-list">
              {myGames.map((game) => (
                <li key={game.id} className="game-item">
                  <div>
                    <strong>
                      {game.mode === 'cpu' ? 'vs Máquina' : `Sala ${game.code}`}
                    </strong>
                    <div className="muted-text">
                      {game.player1Name} vs {game.player2Name || 'Esperando...'} ·{' '}
                      {formatStatus(game)}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    onClick={() => onOpenGame(game)}
                  >
                    {game.status === 'finished' ? 'Ver' : 'Continuar'}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
