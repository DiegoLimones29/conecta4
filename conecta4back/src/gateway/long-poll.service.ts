import { Injectable } from '@nestjs/common';
import { EventEmitter } from 'node:events';

@Injectable()
export class LongPollService {
  private readonly emitter = new EventEmitter();
  private lobbyVersion = 1;

  constructor() {
    this.emitter.setMaxListeners(200);
  }

  getLobbyVersion(): number {
    return this.lobbyVersion;
  }

  notifyLobby(): void {
    this.lobbyVersion += 1;
    this.emitter.emit('lobby', this.lobbyVersion);
  }

  notifyGame(gameId: number): void {
    this.emitter.emit(`game:${gameId}`);
  }

  waitForGameUpdate(
    gameId: number,
    signal: AbortSignal,
    timeoutMs = 25000,
  ): Promise<boolean> {
    if (signal.aborted) {
      return Promise.resolve(false);
    }

    const eventName = `game:${gameId}`;
    return new Promise((resolve) => {
      let settled = false;

      const cleanup = () => {
        clearTimeout(timer);
        this.emitter.off(eventName, onUpdate);
        signal.removeEventListener('abort', onAbort);
      };

      const finish = (changed: boolean) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(changed);
      };

      const onUpdate = () => finish(true);
      const onAbort = () => finish(false);
      const timer = setTimeout(() => finish(false), timeoutMs);

      this.emitter.on(eventName, onUpdate);
      signal.addEventListener('abort', onAbort, { once: true });
    });
  }

  waitForLobbyUpdate(
    sinceVersion: number,
    signal: AbortSignal,
    timeoutMs = 25000,
  ): Promise<boolean> {
    if (this.lobbyVersion > sinceVersion) {
      return Promise.resolve(true);
    }
    if (signal.aborted) {
      return Promise.resolve(false);
    }

    return new Promise((resolve) => {
      let settled = false;

      const cleanup = () => {
        clearTimeout(timer);
        this.emitter.off('lobby', onUpdate);
        signal.removeEventListener('abort', onAbort);
      };

      const finish = (changed: boolean) => {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(changed);
      };

      const onUpdate = () => finish(true);
      const onAbort = () => finish(false);
      const timer = setTimeout(() => finish(false), timeoutMs);

      this.emitter.on('lobby', onUpdate);
      signal.addEventListener('abort', onAbort, { once: true });
    });
  }
}
