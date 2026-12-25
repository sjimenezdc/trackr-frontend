import { act, fireEvent, render, screen } from '@testing-library/react';
import type { Video } from '../../api/types';
import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { embedUrl, LOAD_TIMEOUT_MS, TrailerPlayer } from './TrailerPlayer';

type Shown = Pick<Video, 'key' | 'name' | 'shape'>;
const trailer: Shown = { key: 'n9aM1Q5Y0Yw', name: 'Official Trailer', shape: 'wide' };
const short: Shown = { key: 'bbJiH-M1pBc', name: 'Family protector.', shape: 'vertical' };

describe('TrailerPlayer', () => {
  let rerender: (ui: React.ReactElement) => void;
  const frame = () => screen.queryByTitle(/^(Trailer|Tráiler): /);
  const box = () => frame()?.parentElement ?? screen.getByRole('status').parentElement;
  const show = (video: Shown) => {
    ({ rerender } = render(<TrailerPlayer video={video} />));
  };

  afterEach(() => {
    vi.useRealTimers();
  });

  describe('render', () => {
    describe('when it plays a video', () => {
      beforeEach(() => {
        show(trailer);
      });

      it("should play it in YouTube's player without cookies, started, in English", () => {
        expect(frame()).toHaveAttribute(
          'src',
          'https://www.youtube-nocookie.com/embed/n9aM1Q5Y0Yw?autoplay=1&rel=0&playsinline=1&hl=en&cc_lang_pref=en',
        );
      });

      it('should name the frame after the video', () => {
        expect(screen.getByTitle('Trailer: Official Trailer')).toBeInTheDocument();
      });

      it('should allow it to start, play protected video, float and go full screen', () => {
        expect(frame()).toHaveAttribute(
          'allow',
          'autoplay; encrypted-media; picture-in-picture; fullscreen',
        );
      });

      it('should link to it on YouTube, in a new tab', () => {
        expect(
          screen.getByRole('link', { name: 'Watch on YouTube (opens in a new tab)' }),
        ).toHaveAttribute('href', 'https://www.youtube.com/watch?v=n9aM1Q5Y0Yw');
      });
    });

    describe('when the words are Spanish', () => {
      beforeEach(() => {
        render(
          <WordsContext.Provider value={es}>
            <TrailerPlayer video={trailer} />
          </WordsContext.Provider>,
        );
      });

      it('should ask YouTube for its player and captions in Spanish', () => {
        expect(frame()?.getAttribute('src')).toMatch(/&hl=es&cc_lang_pref=es$/);
      });

      it('should name the frame in Spanish', () => {
        expect(screen.getByTitle('Tráiler: Official Trailer')).toBeInTheDocument();
      });
    });

    describe.each([
      ['wide', trailer, 'wide'],
      ['vertical', short, 'vertical'],
      ['of unknown shape', { ...trailer, shape: null }, 'wide'],
    ] as const)('when the video is %s', (_, video, shape) => {
      beforeEach(() => {
        show(video);
      });

      it(`should play it in a ${shape} box`, () => {
        expect(box()).toHaveAttribute('data-shape', shape);
      });
    });

    describe('when the frame has not loaded after 10 s', () => {
      beforeEach(() => {
        vi.useFakeTimers();
        show(short);
        act(() => vi.advanceTimersByTime(LOAD_TIMEOUT_MS));
      });

      it('should say so, in its shape, with the link to YouTube', () => {
        expect([
          screen.getByRole('status').textContent,
          frame(),
          box()?.getAttribute('data-shape'),
          screen.getByRole('link', { name: /Watch on YouTube/ }).getAttribute('href'),
        ]).toEqual([
          'The video didn’t load.',
          null,
          'vertical',
          'https://www.youtube.com/watch?v=bbJiH-M1pBc',
        ]);
      });
    });

    describe('when the frame has not loaded after under 10 s', () => {
      beforeEach(() => {
        vi.useFakeTimers();
        show(trailer);
        act(() => vi.advanceTimersByTime(LOAD_TIMEOUT_MS - 1));
      });

      it('should keep waiting', () => {
        expect(frame()).toBeInTheDocument();
      });
    });

    describe('when the frame loads in time', () => {
      beforeEach(() => {
        vi.useFakeTimers();
        show(trailer);
        fireEvent.load(frame()!);
        act(() => vi.advanceTimersByTime(LOAD_TIMEOUT_MS));
      });

      it('should keep playing', () => {
        expect([frame(), screen.queryByRole('status')]).toEqual([
          expect.any(HTMLIFrameElement),
          null,
        ]);
      });
    });

    describe('when another video is played after one failed', () => {
      beforeEach(() => {
        vi.useFakeTimers();
        show(trailer);
        act(() => vi.advanceTimersByTime(LOAD_TIMEOUT_MS));
        rerender(<TrailerPlayer video={short} />);
      });

      it('should play it, waiting again', () => {
        expect(frame()).toHaveAttribute('title', 'Trailer: Family protector.');
      });
    });
  });

  describe('embedUrl', () => {
    describe('when the key has characters an address would read', () => {
      it('should escape them', () => {
        expect(embedUrl('a/b?c', 'en')).toMatch(/\/embed\/a%2Fb%3Fc\?/);
      });
    });
  });
});
