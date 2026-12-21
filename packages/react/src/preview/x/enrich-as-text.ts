import { type EnrichedTweet, enrichTweet } from 'react-tweet';
import type { Tweet } from 'react-tweet/api';
import twitterText from 'twitter-text';

type Entity = EnrichedTweet['entities'][number];

/**
 * `enrichTweet` for a draft's raw text. react-tweet expects X's API text, which
 * arrives HTML-escaped, and writes plain runs with `dangerouslySetInnerHTML`.
 * Escaping those runs makes a caption like `<img onerror>` read as text in any
 * react-tweet part.
 */
export function enrichAsText(tweet: Tweet): EnrichedTweet {
  const enriched = enrichTweet(tweet);
  return { ...enriched, entities: enriched.entities.map(escapePlainRun) };
}

function escapePlainRun(entity: Entity): Entity {
  return entity.type === 'text' ? { ...entity, text: twitterText.htmlEscape(entity.text) } : entity;
}
