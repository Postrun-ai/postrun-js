'use client';

import { YOUTUBE_TERMS_URL, YOUTUBE_UPLOAD_NOTICE } from '@postrun/js';
import type { CSSProperties } from 'react';

export interface YouTubeUploadNoticeProps {
  /** The Terms of Service URL to link: {@link YOUTUBE_TERMS_URL} by default, or
   * `YOUTUBE_MOBILE_TERMS_URL` for an upload made on a mobile device. */
  termsUrl?: string;
  className?: string;
  style?: CSSProperties;
}

/**
 * The warning YouTube's API Terms of Service (§9.1) require on the screen where
 * the user clicks upload, verbatim, with the Terms URL as a link. Unstyled: it
 * takes your text styles through `className` / `style`.
 */
export function YouTubeUploadNotice({
  termsUrl = YOUTUBE_TERMS_URL,
  className,
  style,
}: YouTubeUploadNoticeProps) {
  return (
    <p className={className} style={style}>
      {YOUTUBE_UPLOAD_NOTICE.beforeUrl}
      <a href={termsUrl} target="_blank" rel="noreferrer">
        {termsUrl}
      </a>
      {YOUTUBE_UPLOAD_NOTICE.afterUrl}
    </p>
  );
}
