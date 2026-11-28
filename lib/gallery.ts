import type { Stop } from "@/components/GalleryWalk";
import type { Item } from "./types";
import data from "./gallery.json";

/** Bump after rendering new pictures so browsers do not keep the old ones. */
export const GALLERY_VERSION = 4;
export const GALLERY_STEPS: number = data.steps;
/** True once the walking frames (public/gallery/walk-*.webp) are published; until then rooms dissolve into each other. */
export const GALLERY_FRAMES = true;

/**
 * The rooms of the home page gallery (rendered by scripts/gallery/gallery.py): reception, then one room per
 * service category. Names and services follow the admin: hidden services disappear, new ones are listed in
 * their room without a wall screen.
 */
export function galleryStops(categories: Item[], services: Item[]): Stop[] {
  const placed = new Set<string>();
  const stops: Stop[] = data.stops.map((room) => {
    if (room.key === "lobby") return { key: room.key, name: "Reception", door: room.door, spots: [], more: [] };
    const category = categories.find((c) => c.slug === room.key);
    const inRoom = services.filter((s) => s.data.category === room.key);
    const wall = room.spots as { slug: string; clip: string; x: number; y: number; quad: number[][] }[];
    const spots = wall.flatMap((p) => {
      const s = inRoom.find((x) => x.slug === p.slug);
      return s ? [{ href: `/${s.slug}`, label: String(s.data.title), x: p.x, y: p.y, clip: p.clip, quad: p.quad }] : [];
    });
    const more = inRoom.filter((s) => !wall.some((p) => p.slug === s.slug)).map((s) => ({ href: `/${s.slug}`, label: String(s.data.title) }));
    inRoom.forEach((s) => placed.add(s.slug));
    return { key: room.key, name: String(category?.data.name || room.key), door: room.door, spots, more };
  });
  // services in a category without a room are still reachable from the last room
  stops[stops.length - 1].more.push(...services.filter((s) => !placed.has(s.slug)).map((s) => ({ href: `/${s.slug}`, label: String(s.data.title) })));
  return stops;
}
