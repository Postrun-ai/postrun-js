import { describe, expect, it } from 'vitest';

import {
  type YouTubeVideoDetails,
  youtubeVideoDetails,
  youtubeVideoEdit,
  youtubeVideoProblems,
} from './youtube-edit';

const saved: YouTubeVideoDetails = {
  title: 'How we brew our Huila beans',
  description: 'Ten minutes at the bar with Ana.',
  privacy: 'public',
};

describe('youtubeVideoDetails', () => {
  it('reads the title, description and visibility of a saved video', () => {
    expect(
      youtubeVideoDetails({
        body: saved.description,
        settings: { title: saved.title, privacy_status: 'public' },
      }),
    ).toEqual(saved);
  });

  it('reads a video with none of them as empty', () => {
    expect(youtubeVideoDetails({ body: null, settings: {} })).toEqual({
      title: '',
      description: '',
      privacy: null,
    });
  });
});

describe('youtubeVideoEdit', () => {
  it('sends nothing when nothing changed', () => {
    expect(youtubeVideoEdit(saved, { ...saved })).toBeNull();
  });

  it('sends only the fields that changed', () => {
    expect(youtubeVideoEdit(saved, { ...saved, title: 'New title' })).toEqual({
      settings: { title: 'New title' },
    });
    expect(youtubeVideoEdit(saved, { ...saved, privacy: 'unlisted' })).toEqual({
      settings: { privacy_status: 'unlisted' },
    });
    expect(youtubeVideoEdit(saved, { ...saved, description: '' })).toEqual({
      body: '',
    });
  });

  it('never sends an unanswered visibility', () => {
    expect(youtubeVideoEdit(saved, { ...saved, privacy: null })).toBeNull();
  });
});

describe('youtubeVideoProblems', () => {
  it('accepts a valid video', () => {
    expect(youtubeVideoProblems(saved)).toEqual({});
  });

  it('flags the title YouTube refuses', () => {
    expect(youtubeVideoProblems({ ...saved, title: '  ' }).title).toBe(
      'Add a title.',
    );
    expect(
      youtubeVideoProblems({ ...saved, title: 'a'.repeat(101) }).title,
    ).toBe('Keep the title to 100 characters or fewer.');
    expect(youtubeVideoProblems({ ...saved, title: 'a <b>' }).title).toBe(
      'YouTube titles can’t contain < or >.',
    );
  });

  it('counts an emoji as one character, as YouTube’s limits do', () => {
    const draft = {
      ...saved,
      title: '🎬'.repeat(100),
      description: '🎬'.repeat(5000),
    };

    expect(youtubeVideoProblems(draft)).toEqual({});
    expect(
      youtubeVideoProblems({ ...draft, title: '🎬'.repeat(101) }).title,
    ).toBe('Keep the title to 100 characters or fewer.');
  });

  it('flags a description over 5,000 characters', () => {
    expect(youtubeVideoProblems({ ...saved, description: 'a'.repeat(5000) })).toEqual(
      {},
    );
    expect(
      youtubeVideoProblems({ ...saved, description: 'a'.repeat(5001) })
        .description,
    ).toBe('Keep the description to 5,000 characters or fewer.');
  });
});
