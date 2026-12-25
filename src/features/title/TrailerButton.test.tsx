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

describe('TrailerButton', () => {
  let user: ReturnType<typeof userEvent.setup>;
  const button = () => screen.queryByRole('button', { name: /^(Trailer|Videos|Tráiler)/ });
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

    describe.each([
      ['no videos', []],
      ['only vertical ones, until Shorts are shown', [short]],
    ])('when there are %s', (_, videos) => {
      beforeEach(() => {
        show(videos);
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
          'Final TrailerTrailer · Oct 2026Playing',
          'TeaserTeaser · Mar 2026',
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
