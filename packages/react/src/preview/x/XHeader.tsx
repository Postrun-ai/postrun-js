import type { CSSProperties } from 'react';
import { LuEllipsis } from 'react-icons/lu';
import { type EnrichedTweet, type TwitterComponents, Verified } from 'react-tweet';

import { useAvatarSrc } from '../avatar-src';
import { PLACEHOLDER_AVATAR } from './to-tweet';

const AVATAR_SIZE = 40;

/** The feed's avatar column: a 40px round photo the post sits beside. */
export function XAvatar({
  tweet,
  components,
}: {
  tweet: EnrichedTweet;
  components: TwitterComponents;
}) {
  const { src, onError } = useAvatarSrc(tweet.user.profile_image_url_https);
  const photo = {
    src: src ?? PLACEHOLDER_AVATAR,
    alt: tweet.user.name,
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
  };
  return (
    <div style={AVATAR}>
      {components.AvatarImg ? (
        <components.AvatarImg {...photo} />
      ) : (
        <img {...photo} onError={onError} />
      )}
    </div>
  );
}

/**
 * The feed post's one header line: name, badge, @handle and "· now", with "⋯"
 * on the right. No links: a draft has no x.com page yet.
 */
export function XHeader({ tweet }: { tweet: EnrichedTweet }) {
  const { user } = tweet;
  return (
    <div style={HEADER}>
      <span style={NAME} title={user.name}>
        {user.name}
      </span>
      {user.is_blue_verified ? (
        <span style={VERIFIED}>
          <Verified />
        </span>
      ) : null}
      {user.screen_name ? <span style={HANDLE}>@{user.screen_name}</span> : null}
      <span style={MUTED}>·</span>
      <span style={MUTED}>now</span>
      <LuEllipsis size={18} role="img" aria-label="More" style={MORE} />
    </div>
  );
}

const SECONDARY = 'var(--tweet-font-color-secondary)';

const AVATAR: CSSProperties = {
  flex: '0 0 auto',
  width: AVATAR_SIZE,
  height: AVATAR_SIZE,
  borderRadius: 9999,
  overflow: 'hidden',
};

const HEADER: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 4,
  fontSize: 15,
  lineHeight: '20px',
  whiteSpace: 'nowrap',
};

const ELLIPSIS: CSSProperties = { overflow: 'hidden', textOverflow: 'ellipsis' };

const NAME: CSSProperties = { ...ELLIPSIS, flex: '0 1 auto', fontWeight: 700 };

const VERIFIED: CSSProperties = {
  display: 'inline-flex',
  flex: '0 0 auto',
  color: 'var(--tweet-verified-blue-color)',
};

/** X cuts the handle before the name when the line runs out of room. */
const HANDLE: CSSProperties = { ...ELLIPSIS, flex: '0 1000 auto', color: SECONDARY };

const MUTED: CSSProperties = { flex: '0 0 auto', color: SECONDARY };

const MORE: CSSProperties = {
  ...MUTED,
  boxSizing: 'content-box',
  marginInlineStart: 'auto',
  paddingInlineStart: 8,
};
