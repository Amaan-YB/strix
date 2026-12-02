/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import crypto from 'crypto';

export interface LichessUserProfile {
  id: string;
  username: string;
  title?: string;
  url: string;
  perfs?: Record<string, any>;
  createdAt?: number;
  seenAt?: number;
}

export interface LichessExportOptions {
  since?: number;
  max?: number;
  perfTypes?: string[];
  ratedOnly?: boolean;
}

export interface RawLichessGame {
  id: string;
  rated: boolean;
  variant: string;
  speed: string;
  perf: string;
  createdAt: number;
  lastMoveAt: number;
  status: string;
  players: {
    white: {
      user?: { name: string; id: string; title?: string };
      rating?: number;
      ratingDiff?: number;
    };
    black: {
      user?: { name: string; id: string; title?: string };
      rating?: number;
      ratingDiff?: number;
    };
  };
  winner?: 'white' | 'black';
  opening?: {
    eco: string;
    name: string;
    ply: number;
  };
  moves?: string;
  pgn?: string;
  clock?: {
    initial: number;
    increment: number;
    totalTime: number;
  };
  initialFen?: string;
}

export class LichessService {
  private static readonly LICHESS_BASE_URL = 'https://lichess.org';

  /**
   * Generates a cryptographically random code verifier for PKCE.
   */
  public static generateCodeVerifier(): string {
    return crypto.randomBytes(32).toString('base64url');
  }

  /**
   * Computes the S256 code challenge from a code verifier.
   */
  public static generateCodeChallenge(verifier: string): string {
    return crypto.createHash('sha256').update(verifier).digest('base64url');
  }

  /**
   * Builds the official Lichess OAuth 2.0 authorization URL with PKCE.
   */
  public static getAuthorizationUrl(
    clientId: string,
    redirectUri: string,
    state: string,
    codeChallenge: string
  ): string {
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: 'preference:read',
      code_challenge_method: 'S256',
      code_challenge: codeChallenge,
      state,
    });

    return `${this.LICHESS_BASE_URL}/oauth?${params.toString()}`;
  }

  /**
   * Exchanges an authorization code for an OAuth access token using PKCE.
   */
  public static async exchangeCodeForToken(
    clientId: string,
    redirectUri: string,
    code: string,
    codeVerifier: string,
    clientSecret?: string
  ): Promise<{ accessToken: string; tokenType: string }> {
    const bodyParams: Record<string, string> = {
      grant_type: 'authorization_code',
      code,
      code_verifier: codeVerifier,
      redirect_uri: redirectUri,
      client_id: clientId,
    };

    if (clientSecret) {
      bodyParams.client_secret = clientSecret;
    }

    const res = await fetch(`${this.LICHESS_BASE_URL}/api/token`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams(bodyParams).toString(),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Lichess token exchange failed (HTTP ${res.status}): ${errText}`);
    }

    const data = await res.json();
    return {
      accessToken: data.access_token,
      tokenType: data.token_type || 'Bearer',
    };
  }

  /**
   * Fetches the authenticated user's Lichess profile.
   */
  public static async getProfile(accessToken: string): Promise<LichessUserProfile> {
    const res = await fetch(`${this.LICHESS_BASE_URL}/api/account`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!res.ok) {
      throw new Error(`Failed to fetch Lichess profile (HTTP ${res.status})`);
    }

    const data = await res.json();
    return {
      id: data.id,
      username: data.username,
      title: data.title,
      url: `${this.LICHESS_BASE_URL}/@/${data.username}`,
      perfs: data.perfs,
      createdAt: data.createdAt,
      seenAt: data.seenAt,
    };
  }

  /**
   * Revokes a Lichess access token.
   */
  public static async revokeToken(accessToken: string): Promise<void> {
    try {
      await fetch(`${this.LICHESS_BASE_URL}/api/token`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });
    } catch (err) {
      console.warn('[LichessService] Token revocation error (ignored):', err);
    }
  }

  /**
   * Fetches games for a Lichess user via NDJSON streaming.
   * Yields parsed game objects one-by-one.
   */
  public static async *exportUserGames(
    username: string,
    accessToken?: string,
    options: LichessExportOptions = {}
  ): AsyncGenerator<RawLichessGame> {
    const params = new URLSearchParams({
      pgnInJson: 'true',
      clocks: 'true',
      evals: 'false',
      opening: 'true',
      moves: 'true',
    });

    if (options.since) {
      params.append('since', options.since.toString());
    }

    if (options.max) {
      params.append('max', Math.min(options.max, 300).toString());
    }

    if (options.perfTypes && options.perfTypes.length > 0) {
      params.append('perfType', options.perfTypes.join(','));
    }

    if (options.ratedOnly) {
      params.append('rated', 'true');
    }

    const headers: Record<string, string> = {
      Accept: 'application/x-ndjson',
      'User-Agent': 'Grandmaster-AI-App (https://grandmaster.ai)',
    };

    if (accessToken) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    const url = `${this.LICHESS_BASE_URL}/api/games/user/${encodeURIComponent(username)}?${params.toString()}`;
    console.log(`[LichessService] Exporting games from: ${url}`);

    const res = await fetch(url, { headers });

    if (res.status === 429) {
      throw new Error('Lichess API rate limit exceeded. Please wait a minute and try again.');
    }

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Lichess game export failed (HTTP ${res.status}): ${errText}`);
    }

    if (!res.body) {
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            const gameObj = JSON.parse(trimmed) as RawLichessGame;
            yield gameObj;
          } catch (parseErr) {
            console.warn('[LichessService] Skipping malformed NDJSON line:', parseErr);
          }
        }
      }

      // Check remaining buffer
      if (buffer.trim()) {
        try {
          const gameObj = JSON.parse(buffer.trim()) as RawLichessGame;
          yield gameObj;
        } catch {
          // ignore
        }
      }
    } finally {
      reader.releaseLock();
    }
  }
}
