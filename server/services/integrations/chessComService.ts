/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface ChessComProfile {
  id: string;
  username: string;
  name?: string;
  avatarUrl?: string;
  url: string;
  title?: string;
  country?: string;
  status?: string;
  joined?: number;
}

export interface RawChessComGame {
  url: string;
  pgn: string;
  time_control: string;
  end_time: number;
  rated: boolean;
  time_class: string;
  rules: string;
  white: {
    rating: number;
    result: string;
    username: string;
    uuid?: string;
  };
  black: {
    rating: number;
    result: string;
    username: string;
    uuid?: string;
  };
  fen?: string;
  initial_setup?: string;
  eco?: string;
}

export class ChessComService {
  private static readonly BASE_URL = 'https://api.chess.com/pub';
  private static readonly USER_AGENT = 'Grandmaster-AI-Chess-App/1.0 (Web Chess Analysis; support@grandmaster.ai)';

  /**
   * Fetches headers including required User-Agent for Chess.com API.
   */
  private static getHeaders(): Record<string, string> {
    return {
      'User-Agent': this.USER_AGENT,
      Accept: 'application/json',
    };
  }

  /**
   * Validates a Chess.com username and fetches their public profile.
   */
  public static async validateUser(username: string): Promise<ChessComProfile | null> {
    if (!username || typeof username !== 'string' || !/^[a-zA-Z0-9_-]{3,30}$/.test(username.trim())) {
      return null;
    }

    try {
      const cleanUsername = username.trim().toLowerCase();
      const res = await fetch(`${this.BASE_URL}/player/${encodeURIComponent(cleanUsername)}`, {
        headers: this.getHeaders(),
      });

      if (res.status === 404) {
        return null;
      }

      if (!res.ok) {
        throw new Error(`Chess.com API error (HTTP ${res.status})`);
      }

      const data = await res.json();
      return {
        id: data.player_id?.toString() || cleanUsername,
        username: data.username,
        name: data.name,
        avatarUrl: data.avatar,
        url: data.url || `https://www.chess.com/member/${cleanUsername}`,
        title: data.title,
        status: data.status,
        joined: data.joined,
      };
    } catch (err: any) {
      console.error(`[ChessComService.validateUser] Error validating ${username}:`, err);
      throw err;
    }
  }

  /**
   * Retrieves all available monthly game archive URLs for a player.
   */
  public static async getGameArchives(username: string): Promise<string[]> {
    const cleanUsername = username.trim().toLowerCase();
    const res = await fetch(`${this.BASE_URL}/player/${encodeURIComponent(cleanUsername)}/games/archives`, {
      headers: this.getHeaders(),
    });

    if (res.status === 404) {
      return [];
    }

    if (!res.ok) {
      throw new Error(`Failed to fetch Chess.com game archives (HTTP ${res.status})`);
    }

    const data = await res.json();
    return Array.isArray(data.archives) ? data.archives : [];
  }

  /**
   * Fetches games from a specific monthly archive URL.
   */
  public static async getGamesFromArchive(archiveUrl: string): Promise<RawChessComGame[]> {
    const res = await fetch(archiveUrl, {
      headers: this.getHeaders(),
    });

    if (!res.ok) {
      console.warn(`[ChessComService] Failed to fetch archive ${archiveUrl} (HTTP ${res.status})`);
      return [];
    }

    const data = await res.json();
    return Array.isArray(data.games) ? data.games : [];
  }

  /**
   * Imports games across monthly archives sequentially with rate-limit compliance.
   * Yields raw games one by one.
   */
  public static async *exportUserGames(
    username: string,
    sinceTimestampSeconds?: number,
    maxArchives: number = 6
  ): AsyncGenerator<RawChessComGame> {
    const archives = await this.getGameArchives(username);
    if (archives.length === 0) return;

    // Process from most recent archives backwards
    const recentArchives = archives.slice(-maxArchives).reverse();

    for (const archiveUrl of recentArchives) {
      try {
        // Pacing delay between archive fetches to respect API etiquette
        await new Promise((resolve) => setTimeout(resolve, 350));

        const games = await this.getGamesFromArchive(archiveUrl);

        // Sort descending by end_time
        games.sort((a, b) => (b.end_time || 0) - (a.end_time || 0));

        let reachedOldGames = false;
        for (const game of games) {
          // If a since cutoff is set, skip older games
          if (sinceTimestampSeconds && game.end_time && game.end_time <= sinceTimestampSeconds) {
            reachedOldGames = true;
            break;
          }

          // Skip non-standard chess variants like bughouse or crazyhouse unless rules is 'chess'
          if (game.rules && game.rules !== 'chess') {
            continue;
          }

          yield game;
        }

        if (reachedOldGames) {
          break;
        }
      } catch (archiveErr) {
        console.warn(`[ChessComService] Error processing archive ${archiveUrl}:`, archiveErr);
      }
    }
  }
}

