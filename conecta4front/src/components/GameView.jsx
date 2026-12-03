import { useEffect, useRef, useState } from 'react';
import {
  createGame,
  forfeitGame,
  getGame,
  makeMove,
  pollGame,
} from '../api';

export default function GameView({
  initialGame,
  user,
  onBackToLobby,
  onOpenGame,
  onLogout,
}) {
  const [game, setGame] = useState(initialGame);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const versionRef = useRef(initialGame.version);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    async function syncGame() {
      try {
        const fresh = await getGame(initialGame.id);
        if (!active) return;
        setGame(fresh.game);
        versionRef.current = fresh.game.version;
      } catch (err) {
        if (err.status === 401) {
          onLogout();
          return;
        }
      }

      while (active) {
        try {
          const res = await pollGame(
            initialGame.id,
            versionRef.current,
            controller.signal,
          );
          if (!active) break;

          if (res.changed && res.game) {
            setGame(res.game);
            versionRef.current = res.game.version;
            if (res.game.status === 'finished') {
              break;
            }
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

    if (initialGame.status !== 'finished') {
      syncGame();
    }

    return () => {
      active = false;
      controller.abort();
    };
  }, [initialGame.id, initialGame.status, onLogout]);

  const mySlot =
    game.player1Id === user.id ? 1 : game.player2Id === user.id ? 2 : null;
  const isMyTurn =
    game.status === 'playing' && mySlot !== null && game.currentTurn === mySlot;

  const winningSet = new Set(
    (game.winningCells || []).map(([r, c]) => `${r}-${c}`),
  );

  async function handleColumnClick(col) {
    if (!isMyTurn || submitting) return;
    if (game.board[0][col] !== 0) return;

    setError('');
    setSubmitting(true);
    try {
      const { game: updated } = await makeMove(game.id, col);
      setGame(updated);
      versionRef.current = updated.version;
    } catch (err) {
      setError(err.message || 'No se pudo realizar el movimiento');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForfeit() {
    setError('');
    setSubmitting(true);
    try {
      const { game: updated } = await forfeitGame(game.id);
      setGame(updated);
      versionRef.current = updated.version;
    } catch (err) {
      setError(err.message || 'No se pudo abandonar la partida');
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePlayAgain() {
    setError('');
    setSubmitting(true);
    try {
      const { game: nextGame } = await createGame(game.mode);
      onOpenGame(nextGame);
    } catch (err) {
      setError(err.message || 'No se pudo crear una nueva partida');
    } finally {
      setSubmitting(false);
    }
  }

  function renderStatusBanner() {
    if (game.status === 'waiting') {
      return (
        <div className="status-banner waiting">
          Esperando a otro jugador... Comparte el código{' '}
          <strong>{game.code}</strong>
        </div>
      );
    }

    if (game.status === 'finished') {
      if (game.winner === 0) {
        return <div className="status-banner draw">¡Empate! Tablero lleno.</div>;
      }
      if (game.winner === 1) {
        return (
          <div className="status-banner win-red">
            ¡Ganó {game.player1Name} (Fichas Rojas)!
          </div>
        );
      }
      if (game.winner === 2) {
        return (
          <div className="status-banner win-yellow">
            ¡Ganó {game.player2Name || 'Jugador 2'} (Fichas Amarillas)!
          </div>
        );
      }
      return <div className="status-banner draw">Partida cancelada.</div>;
    }

    if (isMyTurn) {
      return (
        <div className="status-banner your-turn">
          Es tu turno ({mySlot === 1 ? 'Ficha Roja' : 'Ficha Amarilla'})
        </div>
      );
    }

    const turnPlayerName =
      game.currentTurn === 1
        ? game.player1Name
        : game.player2Name || 'Oponente';

    return (
      <div className="status-banner opponent-turn">
        Turno de {turnPlayerName} ({game.currentTurn === 1 ? 'Roja' : 'Amarilla'})
      </div>
    );
  }

  return (
    <div className="page-container">
      <header className="panel top-bar">
        <div className="top-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onBackToLobby}
          >
            ← Volver al menú
          </button>
          <div>
            <strong>
              {game.mode === 'cpu' ? 'Modo vs Máquina' : `Sala ${game.code}`}
            </strong>
          </div>
        </div>

        <div className="top-actions">
          {game.status !== 'finished' && mySlot !== null && (
            <button
              type="button"
              className="btn btn-danger"
              disabled={submitting}
              onClick={handleForfeit}
            >
              {game.status === 'waiting' ? 'Cancelar sala' : 'Rendirse'}
            </button>
          )}
        </div>
      </header>

      <section className="panel players-bar">
        <div
          className={`player-card ${game.currentTurn === 1 && game.status === 'playing' ? 'active-turn' : ''}`}
        >
          <span className="mini-disc disc-red" />
          <div>
            <strong>{game.player1Name}</strong>
            <div className="muted-text">
              Jugador 1 {game.player1Id === user.id ? '(Tú)' : ''}
            </div>
          </div>
        </div>

        <div
          className={`player-card ${game.currentTurn === 2 && game.status === 'playing' ? 'active-turn' : ''}`}
        >
          <span className="mini-disc disc-yellow" />
          <div>
            <strong>{game.player2Name || 'Esperando jugador...'}</strong>
            <div className="muted-text">
              {game.mode === 'cpu'
                ? 'Máquina'
                : `Jugador 2 ${game.player2Id === user.id ? '(Tú)' : ''}`}
            </div>
          </div>
        </div>
      </section>

      {renderStatusBanner()}
      {error && <p className="error-box">{error}</p>}

      <div className="board-wrapper">
        <div className="board" role="grid" aria-label="Tablero Conecta 4">
          {game.board.map((row, rowIndex) =>
            row.map((cell, colIndex) => {
              const isWinningCell = winningSet.has(`${rowIndex}-${colIndex}`);
              const canClick =
                isMyTurn && !submitting && game.board[0][colIndex] === 0;
              const discClass =
                cell === 1
                  ? 'disc-red'
                  : cell === 2
                    ? 'disc-yellow'
                    : 'disc-empty';

              return (
                <button
                  key={`${rowIndex}-${colIndex}`}
                  type="button"
                  className={`board-cell ${canClick ? 'clickable' : ''}`}
                  onClick={() => handleColumnClick(colIndex)}
                  disabled={!canClick}
                  aria-label={`Fila ${rowIndex + 1}, Columna ${colIndex + 1}`}
                >
                  <span
                    className={`disc ${discClass} ${isWinningCell ? 'winning-disc' : ''}`}
                  />
                </button>
              );
            }),
          )}
        </div>
      </div>

      {game.status === 'finished' && (
        <div className="finished-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={submitting}
            onClick={handlePlayAgain}
          >
            Jugar otra vez ({game.mode === 'cpu' ? 'vs Máquina' : 'nueva sala'})
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onBackToLobby}
          >
            Volver al menú
          </button>
        </div>
      )}
    </div>
  );
}
