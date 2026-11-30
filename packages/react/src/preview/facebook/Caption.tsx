import type { CSSProperties } from 'react';

import { ExpandableText } from '../ExpandableText';
import { CaptionTokens } from '../CaptionTokens';
import { FB } from './theme';

/** The caption, hashtags and links in Facebook's link blue, folded at three
 * lines behind "… See more". Text is only ever rendered as text. */
export function Caption({ text, style }: { text: string; style?: CSSProperties }) {
  return (
    <ExpandableText
      text={text}
      render={(shown) => <CaptionTokens network="facebook_page" text={shown} color={FB.link} />}
      lines={3}
      moreLabel="See more"
      lessLabel="See less"
      style={{ ...captionStyle, ...style }}
    />
  );
}

const captionStyle: CSSProperties = {
  fontSize: 15,
  lineHeight: '20px',
  color: FB.text,
};
