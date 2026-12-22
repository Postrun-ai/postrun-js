import { useState } from 'react';

/** A profile picture's URL until it fails to load, then null: networks' image
 * hosts refuse or expire these links. A new URL is tried again. */
export function useAvatarSrc(url: string | null | undefined) {
  const [failed, setFailed] = useState<string | null>(null);
  const src = url && url !== failed ? url : null;
  return { src, onError: () => setFailed(src) };
}
