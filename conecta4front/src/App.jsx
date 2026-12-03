import { useCallback, useEffect, useState } from 'react';
import { getMe, getToken, setToken } from './api';
import AuthView from './components/AuthView';
import GameView from './components/GameView';
import LobbyView from './components/LobbyView';
import './App.css';

export default function App() {
  const [user, setUser] = useState(null);
  const [activeGame, setActiveGame] = useState(null);
  const [checkingSession, setCheckingSession] = useState(() => Boolean(getToken()));

  const handleLogout = useCallback(() => {
    setToken(null);
    setUser(null);
    setActiveGame(null);
  }, []);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      return;
    }

    let active = true;
    getMe()
      .then((res) => {
        if (active) {
          setUser(res.user);
        }
      })
      .catch(() => {
        if (active) {
          setToken(null);
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setCheckingSession(false);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  if (checkingSession) {
    return (
      <div className="auth-container">
        <div className="panel">
          <p>Verificando sesión...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthView onAuthenticated={setUser} />;
  }

  if (activeGame) {
    return (
      <GameView
        key={activeGame.id}
        initialGame={activeGame}
        user={user}
        onBackToLobby={() => setActiveGame(null)}
        onOpenGame={(nextGame) => setActiveGame(nextGame)}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <LobbyView
      user={user}
      onOpenGame={(game) => setActiveGame(game)}
      onLogout={handleLogout}
    />
  );
}
