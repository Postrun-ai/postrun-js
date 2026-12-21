import type { PostPlatform } from '@postrun/js';
import { describe, expect, expectTypeOf, it } from 'vitest';

import { type CaptionNetwork, tokenizeCaption } from './tokenize-caption';

const highlighted = (network: CaptionNetwork, text: string) =>
  tokenizeCaption(network, text)
    .filter((token) => token.kind !== 'text')
    .map((token) => `${token.kind}:${token.value}`);

describe('tokenizeCaption', () => {
  describe.each(['instagram', 'tiktok'] as const)('%s', (network) => {
    it('ends a hashtag before trailing punctuation', () => {
      expect(tokenizeCaption(network, 'Fresh #oatlatte.')).toEqual([
        { kind: 'text', value: 'Fresh ' },
        { kind: 'hashtag', value: '#oatlatte' },
        { kind: 'text', value: '.' },
      ]);
    });

    it('keeps unicode hashtags whole, combining marks included', () => {
      expect(highlighted(network, '#café, #日本 and #नमस्ते!')).toEqual([
        'hashtag:#café',
        'hashtag:#日本',
        'hashtag:#नमस्ते',
      ]);
    });

    it('keeps the dots inside a handle but not one after it', () => {
      expect(highlighted(network, 'Shot with @acme.studio.')).toEqual(['mention:@acme.studio']);
    });

    it('leaves links as plain text, as the app does', () => {
      expect(highlighted(network, 'Menu at https://acme.com/menu')).toEqual([]);
    });
  });

  describe('x', () => {
    it('marks links, hashtags, mentions and cashtags the way X does', () => {
      expect(tokenizeCaption('x', 'Read https://acme.com/launch. #ship @acme $ACME')).toEqual([
        { kind: 'text', value: 'Read ' },
        { kind: 'link', value: 'https://acme.com/launch' },
        { kind: 'text', value: '. ' },
        { kind: 'hashtag', value: '#ship' },
        { kind: 'text', value: ' ' },
        { kind: 'mention', value: '@acme' },
        { kind: 'text', value: ' ' },
        { kind: 'hashtag', value: '$ACME' },
      ]);
    });

    it('ends #tag. at the dot and keeps unicode hashtags', () => {
      expect(highlighted('x', '#oatlatte. #日本')).toEqual(['hashtag:#oatlatte', 'hashtag:#日本']);
    });

    it('links a bare domain and keeps positions right after an emoji', () => {
      expect(highlighted('x', '🎉🎉 acme.com #launch')).toEqual(['link:acme.com', 'hashtag:#launch']);
    });
  });

  describe('linkedin', () => {
    it('links a URL without the punctuation around it', () => {
      expect(tokenizeCaption('linkedin', 'See (https://acme.com/a?b=c).')).toEqual([
        { kind: 'text', value: 'See (' },
        { kind: 'link', value: 'https://acme.com/a?b=c' },
        { kind: 'text', value: ').' },
      ]);
    });

    it('leaves a bare domain as text, as the card does', () => {
      expect(highlighted('linkedin', 'Visit acme.com')).toEqual([]);
    });

    it('marks hashtags and the mention names it is given', () => {
      const tokens = tokenizeCaption('linkedin', 'Thanks Jane Doe! #team.', {
        mentionNames: ['Jane Doe'],
      });
      expect(tokens).toEqual([
        { kind: 'text', value: 'Thanks ' },
        { kind: 'mention', value: 'Jane Doe' },
        { kind: 'text', value: '! ' },
        { kind: 'hashtag', value: '#team' },
        { kind: 'text', value: '.' },
      ]);
    });
  });

  it('names networks by the SDK’s platform values', () => {
    expectTypeOf<CaptionNetwork>().toEqualTypeOf<
      Extract<PostPlatform, 'x' | 'linkedin' | 'instagram' | 'tiktok' | 'facebook_page' | 'youtube'>
    >();
  });

  describe('facebook_page', () => {
    it('links a bare domain, as Facebook does', () => {
      expect(tokenizeCaption('facebook_page', 'Menu: embercoffee.com/menu.')).toEqual([
        { kind: 'text', value: 'Menu: ' },
        { kind: 'link', value: 'embercoffee.com/menu' },
        { kind: 'text', value: '.' },
      ]);
    });

    it('marks hashtags but not @mentions', () => {
      expect(highlighted('facebook_page', 'Fresh #oatlatte. with @acme and https://acme.com')).toEqual([
        'hashtag:#oatlatte',
        'link:https://acme.com',
      ]);
    });
  });

  describe('youtube', () => {
    it('links timestamps, links, hashtags and handles, as YouTube does in a description', () => {
      expect(
        highlighted('youtube', 'Chapters\n00:00 Intro\n1:02:30 Outro #launch by @acme.studio at https://acme.studio/x.'),
      ).toEqual([
        'link:00:00',
        'link:1:02:30',
        'hashtag:#launch',
        'mention:@acme.studio',
        'link:https://acme.studio/x',
      ]);
    });

    it('leaves an aspect ratio and digits inside a word alone', () => {
      expect(highlighted('youtube', 'Shot in 16:9 on v2:30b, take 12:345')).toEqual([]);
    });
  });

  it.each(['x', 'linkedin', 'instagram', 'tiktok', 'facebook_page', 'youtube'] as const)(
    'gives back every character of the text, in order (%s)',
    (network) => {
      const text = 'Line one 🎉\n#tag. @a.b https://acme.com/x?y=(1). $ACME  end';
      expect(
        tokenizeCaption(network, text)
          .map((token) => token.value)
          .join(''),
      ).toBe(text);
    },
  );

  it('returns nothing for an empty caption', () => {
    expect(tokenizeCaption('x', '')).toEqual([]);
  });
});
