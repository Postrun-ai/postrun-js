/** Where a field error points: the variant it belongs to, and the path
 * inside that variant (or inside the request body, when `variantIndex` is null). */
export interface FieldPath {
  /** The index of the variant in the request's `variants`, or `null` for a
   * post-level field such as `schedule_at`. */
  variantIndex: number | null;
  /** The remaining path parts, such as `['settings', 'title']`. */
  path: string[];
}

/**
 * Splits the dotted `field` of a field error (a 422 `errors[]` item or a
 * `POST /v1/posts/validate` `issues[]` item) into the variant it belongs to and
 * the path inside it. `variants.0.settings.title` gives `{ variantIndex: 0,
 * path: ['settings', 'title'] }`; `schedule_at` gives `{ variantIndex: null,
 * path: ['schedule_at'] }`; the empty string (the whole body) gives
 * `{ variantIndex: null, path: [] }`.
 */
export function parseFieldPath(field: string): FieldPath {
  const parts = field === '' ? [] : field.split('.');
  const [head, index, ...rest] = parts;

  if (head === 'variants' && index !== undefined && /^\d+$/.test(index)) {
    return { variantIndex: Number(index), path: rest };
  }

  return { variantIndex: null, path: parts };
}
