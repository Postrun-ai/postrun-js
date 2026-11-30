import type { CSSProperties } from 'react';
import { FaXTwitter } from 'react-icons/fa6';
import { type EnrichedTweet, type TwitterComponents, Verified } from 'react-tweet';

/**
 * react-tweet's header, minus its links: they point at the post's x.com page,
 * which a draft doesn't have yet. Same layout and `--tweet-*` theme variables.
 */
export function XHeader({
  tweet,
  components,
}: {
  tweet: EnrichedTweet;
  components: TwitterComponents;
}) {
  const { user } = tweet;
  const Avatar = components.AvatarImg ?? 'img';
  return (
    <div style={HEADER}>
      <div style={AVATAR}>
        <Avatar src={user.profile_image_url_https} alt={user.name} width={48} height={48} />
      </div>
      <div style={AUTHOR}>
        <div style={NAME_ROW}>
          <span style={NAME} title={user.name}>
            {user.name}
          </span>
          {user.is_blue_verified ? (
            <span style={VERIFIED}>
              <Verified />
            </span>
          ) : null}
        </div>
        <div style={META}>
          <span style={HANDLE}>@{user.screen_name}</span>
          <span style={SEPARATOR}>·</span>
          <span style={FOLLOW}>Follow</span>
        </div>
      </div>
      <FaXTwitter size={24} aria-hidden style={BRAND} />
    </div>
  );
}

const HEADER: CSSProperties = {
  display: 'flex',
  paddingBottom: '0.75rem',
  lineHeight: 'var(--tweet-header-line-height)',
  fontSize: 'var(--tweet-header-font-size)',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
};

const AVATAR: CSSProperties = {
  flex: '0 0 auto',
  width: 48,
  height: 48,
  borderRadius: 9999,
  overflow: 'hidden',
};

const AUTHOR: CSSProperties = {
  maxWidth: 'calc(100% - 84px)',
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
  margin: '0 0.5rem',
};

const NAME_ROW: CSSProperties = { display: 'flex', alignItems: 'center' };

const NAME: CSSProperties = {
  fontWeight: 700,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
};

const VERIFIED: CSSProperties = {
  display: 'inline-flex',
  color: 'var(--tweet-verified-blue-color)',
};

const META: CSSProperties = { display: 'flex' };

const HANDLE: CSSProperties = {
  color: 'var(--tweet-font-color-secondary)',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
};

const SEPARATOR: CSSProperties = { padding: '0 0.25rem' };

const FOLLOW: CSSProperties = {
  color: 'var(--tweet-color-blue-secondary)',
  fontWeight: 700,
};

const BRAND: CSSProperties = {
  flex: '0 0 auto',
  marginInlineStart: 'auto',
  color: 'var(--tweet-twitter-icon-color)',
};
