import type { ProductImage, ProductVideo } from '@/types';

export type GalleryItem =
  | { kind: 'image'; image: ProductImage }
  | { kind: 'video'; video: ProductVideo };

/**
 * One gallery out of photos + videos. Photos keep their order; each video is inserted at index `position` of the
 * combined list (clamped to the list, ties keep the API order). Mirrors the admin's "Gallery order" preview.
 */
export function buildGalleryItems(images: ProductImage[], videos: ProductVideo[] | undefined): GalleryItem[] {
  const items: GalleryItem[] = images.map((image) => ({ kind: 'image', image }));
  [...(videos ?? [])]
    .sort((a, b) => a.position - b.position)
    .forEach((video) => items.splice(Math.min(Math.max(video.position, 0), items.length), 0, { kind: 'video', video }));
  return items;
}

/** Stable signature so the gallery can reset to the first slide when the selection changes. */
export function galleryItemKey(item: GalleryItem): string {
  return item.kind === 'image' ? `i:${item.image.src}` : `v:${item.video.src}`;
}
