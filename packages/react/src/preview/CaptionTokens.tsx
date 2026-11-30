import { Fragment } from 'react';

import { type CaptionNetwork, tokenizeCaption } from './tokenize-caption';

/** A caption as the network highlights it: hashtags, mentions and links in
 * `color`, everything as text. Nothing is parsed as markup or linked. */
export function CaptionTokens({
  network,
  text,
  color,
}: {
  network: CaptionNetwork;
  text: string;
  color: string;
}) {
  return tokenizeCaption(network, text).map((token, i) =>
    token.kind === 'text' ? (
      <Fragment key={i}>{token.value}</Fragment>
    ) : (
      <span key={i} style={{ color }}>
        {token.value}
      </span>
    ),
  );
}
