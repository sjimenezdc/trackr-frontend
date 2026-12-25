import { StrictMode } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Video } from '../../api/types';
import { WordsContext } from '../../lib/words/context';
import { es } from '../../lib/words/es';
import { TrailerButton } from './TrailerButton';

const video = (key: string, fields: Partial<Video> = {}): Video => ({
  key,
  name: key,
  type: 'trailer',
  language: 'en',
  official: true,
  publishedAt: '2026-10-02T16:00:00.000Z',
  shape: 'wide',
  ...fields,
});
const finalTrailer = video('finalTrail1', { name: 'Final Trailer' });
const teaser = video('teaserTrai1', {
  name: 'Teaser',
  type: 'teaser',
  publishedAt: '2026-03-01T00:00:00.000Z',
});
const featurette = video('featurette1', { name: 'Making the worms', type: 'featurette' });
const short = video('shortVideo1', { name: 'Their path', type: 'teaser', shape: 'vertical' });
const otherShort = video('shortVideo2', { name: 'Fear nothing', type: 'clip', shape: 'vertical' });

describe('TrailerButton', () => {
  let user: ReturnType<typeof userEvent.setup>;
  const button = () => screen.queryByRole('button', { name: /^(Trailer|Shorts|Videos|Tráiler)/ });
  const sheet = () => screen.queryByRole('dialog', { name: 'Dune: Part Three' });
  const frame = () => sheet()?.querySelector('iframe') ?? null;
  const show = (videos: Video[]) =>
    render(<TrailerButton videos={videos} name="Dune: Part Three" />);
  const openSheet = async (videos: Video[]) => {
    show(videos);
    await user.click(button()!);
  };

  beforeEach(() => {
    user = userEvent.setup();
  });

  describe('render', () => {
    describe('when there are trailers and other videos', () => {
      beforeEach(() => {
        show([finalTrailer, teaser, featurette]);
      });

      it('should offer the trailer, with how many videos there are', () => {
        expect(button()).toHaveAccessibleName('Trailer 3 videos');
      });

      it('should not open the sheet by itself, nor load anything of YouTube', () => {
        expect([sheet(), document.querySelector('iframe, img')]).toEqual([null, null]);
      });
    });

    describe('when there is only one video', () => {
      beforeEach(() => {
        show([finalTrailer]);
      });

      it('should say so in the singular', () => {
        expect(button()).toHaveAccessibleName('Trailer 1 video');
      });
    });

    describe('when there is no trailer, but other videos', () => {
      beforeEach(() => {
        show([featurette]);
      });

      it('should offer the videos', () => {
        expect(button()).toHaveAccessibleName('Videos 1 video');
      });
    });

    describe('when there are only Shorts and other videos', () => {
      beforeEach(() => {
        show([featurette, short]);
      });

      it('should offer the Shorts', () => {
        expect(button()).toHaveAccessibleName('Shorts 2 videos');
      });
    });

    describe('when there are no videos', () => {
      beforeEach(() => {
        show([]);
      });

      it('should show no button', () => {
        expect(button()).toBeNull();
      });
    });

    describe('when the words are Spanish', () => {
      beforeEach(() => {
        render(
          <WordsContext.Provider value={es}>
            <TrailerButton videos={[finalTrailer, teaser]} name="Dune: Parte tres" />
          </WordsContext.Provider>,
        );
      });

      it('should offer it in Spanish', () => {
        expect(button()).toHaveAccessibleName('Tráiler 2 vídeos');
      });
    });
  });

  describe('open', () => {
    describe('when the button is pressed in development, where React mounts twice', () => {
      beforeEach(async () => {
        render(
          <StrictMode>
            <TrailerButton videos={[finalTrailer]} name="Dune: Part Three" />
          </StrictMode>,
        );
        await user.click(button()!);
      });

      it('should keep the sheet open', () => {
        expect(sheet()).toHaveAttribute('open');
      });
    });

    describe('when the button is pressed', () => {
      beforeEach(async () => {
        await openSheet([finalTrailer, teaser, featurette]);
      });

      it('should open a sheet named after the title, playing the first trailer', () => {
        expect([sheet()?.hasAttribute('open'), frame()?.getAttribute('title')]).toEqual([
          true,
          'Trailer: Final Trailer',
        ]);
      });

      it('should put focus on the player', () => {
        expect(document.activeElement).toBe(frame());
      });

      it('should list the trailers with their kind and month, marking the one playing', () => {
        const trailers = within(screen.getByRole('region', { name: 'Trailers · 2' }));

        expect(trailers.getAllByRole('button').map((row) => row.textContent)).toEqual([
          'Final Trailer Trailer · Oct 2026 Playing',
          'Teaser Teaser · Mar 2026',
        ]);
      });

      it("should show YouTube's picture of each", () => {
        expect(
          [...sheet()!.querySelectorAll('img')].map((picture) => picture.getAttribute('src')),
        ).toEqual([
          'https://i.ytimg.com/vi/finalTrail1/hqdefault.jpg',
          'https://i.ytimg.com/vi/teaserTrai1/hqdefault.jpg',
          'https://i.ytimg.com/vi/featurette1/hqdefault.jpg',
        ]);
      });

      it('should fold the other videos, with how many', () => {
        expect(screen.getByText('More videos · 1').closest('details')).not.toHaveAttribute('open');
      });
    });

    describe('when only other videos are there', () => {
      beforeEach(async () => {
        await openSheet([featurette]);
      });

      it('should play the first, with its list open', () => {
        expect([
          frame()?.getAttribute('title'),
          screen.getByText('More videos · 1').closest('details')?.hasAttribute('open'),
        ]).toEqual(['Trailer: Making the worms', true]);
      });
    });
  });

  describe('languages', () => {
    const rowsText = () =>
      within(screen.getByRole('region', { name: /^(Trailers|Tráileres) · 3$/ }))
        .getAllByRole('button')
        .map((row) => row.textContent);
    const inLanguages = [
      finalTrailer,
      video('spanishTra1', { name: 'Tráiler oficial', language: 'es' }),
      video('silentTrai1', { name: 'Silent teaser', type: 'teaser', language: null }),
    ];

    describe('when the reader is English', () => {
      beforeEach(async () => {
        await openSheet(inLanguages);
      });

      it('should say the language of the videos not in English, and none of those of no language', () => {
        expect(rowsText()).toEqual([
          'Final Trailer Trailer · Oct 2026 Playing',
          'Tráiler oficial Trailer · Oct 2026 · Spanish',
          'Silent teaser Teaser · Oct 2026',
        ]);
      });

      it("should mark each name with its video's language, for screen readers", () => {
        expect(screen.getByText('Tráiler oficial')).toHaveAttribute('lang', 'es');
      });
    });

    describe('when the reader is Spanish', () => {
      beforeEach(async () => {
        render(
          <WordsContext.Provider value={es}>
            <TrailerButton videos={inLanguages} name="Dune: Part Three" />
          </WordsContext.Provider>,
        );
        await user.click(button()!);
      });

      it('should say the language of the videos not in Spanish, in Spanish', () => {
        expect(rowsText()).toEqual([
          'Final Trailer Tráiler · oct 2026 · inglés Reproduciendo',
          'Tráiler oficial Tráiler · oct 2026',
          'Silent teaser Avance · oct 2026',
        ]);
      });
    });
  });

  describe('shorts', () => {
    const groupNames = () =>
      screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent);
    const box = () => frame()?.parentElement;

    describe('when there are trailers and Shorts', () => {
      beforeEach(async () => {
        await openSheet([finalTrailer, short, otherShort]);
      });

      it('should play the trailer, wide, with the Shorts after the trailers', () => {
        expect([box()?.getAttribute('data-shape'), groupNames()]).toEqual([
          'wide',
          ['Trailers · 1', 'Shorts · 2'],
        ]);
      });

      it("should show each Short as a card, with YouTube's picture and its name", () => {
        const shorts = within(screen.getByRole('region', { name: 'Shorts · 2' }));

        expect(
          shorts
            .getAllByRole('button')
            .map((card) => [card.textContent, card.querySelector('img')?.getAttribute('src')]),
        ).toEqual([
          ['Their path', 'https://i.ytimg.com/vi/shortVideo1/hqdefault.jpg'],
          ['Fear nothing', 'https://i.ytimg.com/vi/shortVideo2/hqdefault.jpg'],
        ]);
      });
    });

    describe('when a Short is tapped', () => {
      beforeEach(async () => {
        await openSheet([finalTrailer, short, otherShort]);
        await user.click(screen.getByRole('button', { name: 'Fear nothing' }));
      });

      it('should play it tall, in the same player', () => {
        expect([
          sheet()?.querySelectorAll('iframe').length,
          frame()?.getAttribute('title'),
          box()?.getAttribute('data-shape'),
        ]).toEqual([1, 'Trailer: Fear nothing', 'vertical']);
      });

      it('should mark it, and put the Shorts first', () => {
        expect([
          screen.getByRole('button', { name: 'Fear nothing Playing' }),
          groupNames(),
        ]).toEqual([expect.any(HTMLButtonElement), ['Shorts · 2', 'Trailers · 1']]);
      });
    });

    describe('when a trailer is played again after a Short', () => {
      beforeEach(async () => {
        await openSheet([finalTrailer, short]);
        await user.click(screen.getByRole('button', { name: 'Their path' }));
        await user.click(screen.getByRole('button', { name: /^Final Trailer/ }));
      });

      it('should play it wide, with the trailers first again', () => {
        expect([box()?.getAttribute('data-shape'), groupNames()]).toEqual([
          'wide',
          ['Trailers · 1', 'Shorts · 1'],
        ]);
      });
    });

    describe('when there are Shorts and other videos, but no trailer', () => {
      beforeEach(async () => {
        await openSheet([featurette, short]);
      });

      it('should play the Short, the other videos folded', () => {
        expect([
          frame()?.getAttribute('title'),
          screen.getByText('More videos · 1').closest('details')?.hasAttribute('open'),
        ]).toEqual(['Trailer: Their path', false]);
      });
    });

    describe('when there are only Shorts', () => {
      beforeEach(async () => {
        await openSheet([short, otherShort]);
      });

      it('should play the first, tall', () => {
        expect([frame()?.getAttribute('title'), box()?.getAttribute('data-shape')]).toEqual([
          'Trailer: Their path',
          'vertical',
        ]);
      });
    });
  });

  describe('play', () => {
    describe('when another row is tapped', () => {
      beforeEach(async () => {
        await openSheet([finalTrailer, teaser]);
        await user.click(screen.getByRole('button', { name: /^Teaser/ }));
      });

      it('should play it in the same player, marking it', () => {
        expect([
          sheet()?.querySelectorAll('iframe').length,
          frame()?.getAttribute('title'),
          screen.getByRole('button', { name: /^Teaser/ }),
        ]).toEqual([
          1,
          'Trailer: Teaser',
          expect.objectContaining({ textContent: expect.stringMatching(/Playing$/) }),
        ]);
      });

      it('should leave the first one unmarked', () => {
        expect(screen.getByRole('button', { name: /^Final Trailer/ })).not.toHaveAttribute(
          'aria-current',
        );
      });
    });
  });

  describe('close', () => {
    describe('when ✕ is pressed', () => {
      beforeEach(async () => {
        await openSheet([finalTrailer, teaser]);
        await user.click(screen.getByRole('button', { name: 'Close' }));
      });

      it('should close the sheet, which stops the video', () => {
        expect([sheet(), document.querySelector('iframe')]).toEqual([null, null]);
      });

      it('should give focus back to the button', () => {
        expect(document.activeElement).toBe(button());
      });
    });

    describe('when it is opened again', () => {
      beforeEach(async () => {
        await openSheet([finalTrailer, teaser]);
        await user.click(screen.getByRole('button', { name: /^Teaser/ }));
        await user.click(screen.getByRole('button', { name: 'Close' }));
        await user.click(button()!);
      });

      it('should play the first trailer again', () => {
        expect(frame()).toHaveAttribute('title', 'Trailer: Final Trailer');
      });
    });
  });
});
