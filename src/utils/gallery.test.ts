import { describe, expect, it } from 'vitest';
import { buildGalleryItems, galleryItemKey } from './gallery';

const img = (n: number) => ({ src: `/media/i${n}`, alt: { en: `i${n}` } });
const vid = (n: number, position: number, poster?: string) => ({ src: `/media/v${n}`, position, ...(poster ? { poster } : {}) });

describe('buildGalleryItems', () => {
  it('returns only photos when there are no videos', () => {
    expect(buildGalleryItems([img(1), img(2)], undefined).map(galleryItemKey)).toEqual(['i:/media/i1', 'i:/media/i2']);
    expect(buildGalleryItems([img(1)], []).map((i) => i.kind)).toEqual(['image']);
  });

  it('inserts each video at its position among the photos', () => {
    const items = buildGalleryItems([img(1), img(2), img(3)], [vid(1, 1), vid(2, 4)]);
    expect(items.map(galleryItemKey)).toEqual(['i:/media/i1', 'v:/media/v1', 'i:/media/i2', 'i:/media/i3', 'v:/media/v2']);
  });

  it('clamps positions and works with videos only', () => {
    expect(buildGalleryItems([img(1)], [vid(1, 99)]).map((i) => i.kind)).toEqual(['image', 'video']);
    expect(buildGalleryItems([img(1)], [vid(1, -5)]).map((i) => i.kind)).toEqual(['video', 'image']);
    expect(buildGalleryItems([], [vid(1, 0)]).map((i) => i.kind)).toEqual(['video']);
  });

  it('keeps the posters on video items', () => {
    const [item] = buildGalleryItems([], [vid(1, 0, '/media/p1')]);
    expect(item.kind === 'video' && item.video.poster).toBe('/media/p1');
  });
});
