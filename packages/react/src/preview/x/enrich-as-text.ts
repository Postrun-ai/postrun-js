import { type EnrichedTweet, enrichTweet } from 'react-tweet';
import type { Tweet } from 'react-tweet/api';
import twitterText from 'twitter-text';

type Entity = EnrichedTweet['entities'][number];

/**
 * `enrichTweet` for a draft's raw text. react-tweet expects X's API text, which
 * arrives HTML-escaped, and writes plain runs with `dangerouslySetInnerHTML`
 * (every run in a quoted post). Escaping those runs makes a caption like
 * `<img onerror>` read as text in any react-tweet part.
 */
export function enrichAsText(tweet: Tweet): EnrichedTweet {
  const enriched = enrichTweet(tweet);
  const quoted = enriched.quoted_tweet;
  return {
    ...enriched,
    entities: enriched.entities.map(escapePlainRun),
    ...(quoted ? { quoted_tweet: { ...quoted, entities: quoted.entities.map(escapeEntity) } } : {}),
  };
}

function escapePlainRun(entity: Entity): Entity {
  return entity.type === 'text' ? escapeEntity(entity) : entity;
}

function escapeEntity(entity: Entity): Entity {
  return { ...entity, text: twitterText.htmlEscape(entity.text) };
}
