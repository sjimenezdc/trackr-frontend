import { endSession, getMe, startSession, updateMe } from './session';

describe('session', () => {
  const me = {
    id: '00000000-0000-4000-8000-0000000000a1',
    name: 'Ana',
    picture: null,
    language: 'en-US',
  };
  let fetch: ReturnType<typeof vi.fn<typeof globalThis.fetch>>;

  const reply = (status: number, body?: unknown) =>
    fetch.mockResolvedValue(
      new Response(body === undefined ? null : JSON.stringify(body), { status }),
    );
  const asked = () => {
    const [url, init] = fetch.mock.calls[0] ?? [];
    return { url, method: init?.method ?? 'GET', body: init?.body };
  };

  beforeEach(() => {
    fetch = vi.fn<typeof globalThis.fetch>();
    vi.stubGlobal('fetch', fetch);
  });

  describe('startSession', () => {
    beforeEach(() => {
      reply(201, { user: me });
    });

    describe("when it is given Google's token", () => {
      it('should send it to Trackr once, and return who signed in', async () => {
        expect(await startSession('google-token')).toEqual(me);
        expect(asked()).toEqual({
          url: '/v1/sessions',
          method: 'POST',
          body: '{"idToken":"google-token"}',
        });
      });
    });
  });

  describe('updateMe', () => {
    beforeEach(() => {
      reply(200, { ...me, language: 'es-ES' });
    });

    describe('when a language is chosen', () => {
      it('should save it as the account’s, and return the account', async () => {
        expect(await updateMe('es-ES')).toEqual({ ...me, language: 'es-ES' });
        expect(asked()).toEqual({ url: '/v1/me', method: 'PATCH', body: '{"language":"es-ES"}' });
      });
    });
  });

  describe('getMe', () => {
    beforeEach(() => {
      reply(200, me);
    });

    describe('when there is a session', () => {
      it('should return who is signed in', async () => {
        expect(await getMe()).toEqual(me);
        expect(asked()).toEqual({ url: '/v1/me', method: 'GET', body: undefined });
      });
    });
  });

  describe('endSession', () => {
    beforeEach(() => {
      reply(204);
    });

    describe('when it is called', () => {
      it('should end the session of the cookie', async () => {
        await endSession();

        expect(asked()).toEqual({ url: '/v1/sessions/current', method: 'DELETE', body: undefined });
      });
    });
  });
});
