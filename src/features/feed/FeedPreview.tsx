import { Badge } from '../../ui/Badge';
import { Poster } from '../../ui/Poster';
import row from '../../ui/row.module.css';
import { Section } from '../../ui/Section';
import { FEED_MOCK, type FeedItem } from './feed.mock';
import styles from './FeedPreview.module.css';

/** What the feed will look like, with invented people. Nothing in it can be used. */
export function FeedPreview() {
  return (
    <Section title="Feed" action={<Badge>Preview</Badge>}>
      <p className={styles.note}>An example of what your friends’ activity will look like.</p>
      {/* Nothing inside takes focus, so the row itself does: otherwise the keyboard can't scroll it. */}
      <div
        role="group"
        aria-label="Example activity"
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        className={row.row}
      >
        <ul className={styles.list}>
          {FEED_MOCK.map((item, index) => (
            <li key={item.id}>
              <FeedCard item={item} colour={index % 4} />
            </li>
          ))}
        </ul>
      </div>
    </Section>
  );
}

function FeedCard({ item, colour }: { item: FeedItem; colour: number }) {
  return (
    <article className={styles.card}>
      <div className={styles.person}>
        <span className={styles.avatar} data-colour={colour} aria-hidden="true">
          {item.person.charAt(0)}
        </span>
        <h3 className={styles.name}>{item.person}</h3>
        <span className={styles.when}>{item.when}</span>
      </div>
      <p className={styles.activity}>
        {item.activity} <b>{item.title}</b> · {item.detail}
      </p>
      <div className={styles.poster}>
        <Poster id={item.id} name={item.title} coverUrl={null} />
      </div>
    </article>
  );
}
