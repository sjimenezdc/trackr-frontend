import { ApiError } from '../api/client';
import type { TokenStore } from '../lib/appToken';
import type { SignedInUser } from '../lib/session';
import { createAppSessionApi, type AppSessionDependencies } from './appSession';
import type { SessionApi } from './signInFlow';

describe('appSession', () => {
  const ana: SignedInUser = { id: 'a1', name: 'Ana', picture: null, language: 'en-US' };
  let saved: string | null;
  let deps: { [K in Exclude<keyof AppSessionDependencies, 'tokens'>]: ReturnType<typeof vi.fn> };
  let tokens: TokenStore;
  let api: SessionApi;

  beforeEach(() => {
    saved = null;
    tokens = {
      load: async () => saved,
      save: async (token) => {
        saved = token;
      },
      remove: async () => {
        saved = null;
      },
    };
    deps = {
      start: vi.fn(async () => ({ user: ana, token: 'session-secret' })),
      current: vi.fn(async () => ana),
      end: vi.fn(async () => {}),
      sendToken: vi.fn(),
    };
    api = createAppSessionApi({ tokens, ...deps } as AppSessionDependencies);
  });

  describe('start', () => {
    describe('when Trackr accepts the ID token', () => {
      it('should keep the session token, send it from now on, and return who signed in', async () => {
        expect(await api.start('google-token')).toEqual(ana);
        expect(deps.start).toHaveBeenCalledWith('google-token');
        expect(saved).toBe('session-secret');
        expect(deps.sendToken).toHaveBeenCalledExactlyOnceWith('session-secret');
      });
    });

    describe('when Trackr refuses it', () => {
      beforeEach(() => {
        deps.start.mockRejectedValueOnce(new ApiError(401));
      });

      it('should keep and send nothing', async () => {
        await expect(api.start('forged')).rejects.toBeInstanceOf(ApiError);
        expect([saved, deps.sendToken.mock.calls]).toEqual([null, []]);
      });
    });
  });

  describe('current', () => {
    describe('when the app kept a token', () => {
      beforeEach(() => {
        saved = 'session-secret';
      });

      it('should send it, and return who it belongs to', async () => {
        expect(await api.current()).toEqual(ana);
        expect(deps.sendToken).toHaveBeenCalledWith('session-secret');
      });
    });

    describe('when it kept none', () => {
      it('should reject with ApiError 401, without asking Trackr', async () => {
        await expect(api.current()).rejects.toMatchObject({ status: 401 });
        expect(deps.current).not.toHaveBeenCalled();
      });
    });

    describe('when its session has ended', () => {
      beforeEach(() => {
        saved = 'session-secret';
        deps.current.mockRejectedValueOnce(new ApiError(401));
      });

      it('should forget the token, and stop sending it', async () => {
        await expect(api.current()).rejects.toMatchObject({ status: 401 });
        expect(saved).toBeNull();
        expect(deps.sendToken).toHaveBeenLastCalledWith(null);
      });
    });

    describe('when Trackr cannot be reached', () => {
      beforeEach(() => {
        saved = 'session-secret';
        deps.current.mockRejectedValueOnce(new ApiError(null));
      });

      it('should keep the token for next time', async () => {
        await expect(api.current()).rejects.toMatchObject({ status: null });
        expect(saved).toBe('session-secret');
        expect(deps.sendToken).toHaveBeenLastCalledWith('session-secret');
      });
    });
  });

  describe('end', () => {
    describe('when Trackr ends the session', () => {
      beforeEach(() => {
        saved = 'session-secret';
      });

      it('should forget the token, and stop sending it', async () => {
        await api.end();

        expect(deps.end).toHaveBeenCalledTimes(1);
        expect(saved).toBeNull();
        expect(deps.sendToken).toHaveBeenLastCalledWith(null);
      });
    });

    describe('when Trackr cannot be reached', () => {
      beforeEach(() => {
        saved = 'session-secret';
        deps.end.mockRejectedValueOnce(new ApiError(null));
      });

      it('should keep the token: the user is still signed in', async () => {
        await expect(api.end()).rejects.toBeInstanceOf(ApiError);
        expect(saved).toBe('session-secret');
        expect(deps.sendToken).not.toHaveBeenCalled();
      });
    });
  });
});
