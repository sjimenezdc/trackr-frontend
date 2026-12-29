import { ApiError } from '../api/client';
import type { AppSession } from '../api/session';
import type { TokenStore } from '../lib/appToken';
import type { SignedInUser } from '../lib/session';
import type { SessionApi } from './signInFlow';

export interface AppSessionDependencies {
  tokens: TokenStore;
  /** Signs in for a session's token: `startAppSession`. */
  start(idToken: string): Promise<AppSession>;
  /** Who the token sent belongs to: `getMe`. */
  current(): Promise<SignedInUser>;
  /** Ends the session of the token sent: `endSession`. */
  end(): Promise<void>;
  /** Sends this token with every request from now on, or none: `setBearerToken`. */
  sendToken(token: string | null): void;
}

/**
 * Trackr's sessions in the app: a token kept on the phone and sent as a bearer, in place of the
 * website's cookie (mobile-app.md D4, D6). The sign-in flow uses it as it uses the website's.
 */
export function createAppSessionApi({
  tokens,
  start,
  current,
  end,
  sendToken,
}: AppSessionDependencies): SessionApi {
  const forget = async (): Promise<void> => {
    sendToken(null);
    await tokens.remove();
  };

  return {
    async start(idToken) {
      const { user, token } = await start(idToken);
      await tokens.save(token);
      sendToken(token);
      return user;
    },

    async current() {
      const token = await tokens.load();
      // As the API would answer: no session. Nothing to ask.
      if (token === null) throw new ApiError(401);
      sendToken(token);
      try {
        return await current();
      } catch (error) {
        // Ended or expired: it will never work again. Any other failure may pass, so it is kept.
        if (error instanceof ApiError && error.status === 401) await forget();
        throw error;
      }
    },

    async end() {
      await end();
      await forget();
    },
  };
}
