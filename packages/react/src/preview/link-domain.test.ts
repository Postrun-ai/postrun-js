import { describe, expect, it } from 'vitest';

import { linkDomain } from './link-domain';

describe('linkDomain', () => {
  it('strips the protocol, www and the path', () => {
    expect(linkDomain('https://www.example.com/a/b?c=1')).toBe('example.com');
    expect(linkDomain('http://news.ycombinator.com/item?id=1')).toBe('news.ycombinator.com');
  });

  it('gives nothing for a string that is not a URL', () => {
    expect(linkDomain('not a url')).toBeUndefined();
  });
});
