import m01 from '../assets/image-maps/M01-road-ambush.webp';
import m02 from '../assets/image-maps/M02-goblin-patrol.webp';
import m03 from '../assets/image-maps/M03-cragmaw-reinforcements.webp';
import m04 from '../assets/image-maps/M04-trail-bend.webp';
import m05 from '../assets/image-maps/M05-root-clearing.webp';
import m06 from '../assets/image-maps/M06-wide-path.webp';
import m07 from '../assets/image-maps/M07-cave-mouth.webp';
import m08 from '../assets/image-maps/M08-cave-interior.webp';
import m09 from '../assets/image-maps/M09-sildar-chamber.webp';
import m10 from '../assets/image-maps/M10-klarg-chamber.webp';
import m11 from '../assets/image-maps/M11-village-street.webp';
import m13 from '../assets/image-maps/M13-street-crossing.webp';
import m14 from '../assets/image-maps/M14-narrow-street.webp';
import m15 from '../assets/image-maps/M15-captains-alley.webp';
import m16 from '../assets/image-maps/M16-hidden-hillside-door.webp';
import m17 from '../assets/image-maps/M17-hideout-passage.webp';
import m18 from '../assets/image-maps/M18-occupied-room.webp';
import m19 from '../assets/image-maps/M19-nothic-rift.webp';
import m20 from '../assets/image-maps/M20-prison-passage.webp';
import m21 from '../assets/image-maps/M21-office-antechamber.webp';
import m22 from '../assets/image-maps/M22-last-barricade.webp';
import m23 from '../assets/image-maps/M23-glasstaff-gallery.webp';
import m24 from '../assets/image-maps/M24-north-road.webp';
import m25 from '../assets/image-maps/M25-stream-camp.webp';
import m26 from '../assets/image-maps/M26-stone-bridge.webp';
import m27 from '../assets/image-maps/M27-hill-watch.webp';
import m28 from '../assets/image-maps/M28-castle-entry.webp';
import m29 from '../assets/image-maps/M29-castle-services.webp';
import m30 from '../assets/image-maps/M30-north-wing.webp';
import m31 from '../assets/image-maps/M31-grol-room.webp';
import m34 from '../assets/image-maps/M34-thundertree-edge.webp';
import m35 from '../assets/image-maps/M35-thundertree-crossing.webp';
import m36 from '../assets/image-maps/M36-reidoth-house.webp';
import m37 from '../assets/image-maps/M37-venomfang-tower.webp';
import m38 from '../assets/image-maps/M38-wyvern-road.webp';
import m39 from '../assets/image-maps/M39-hidden-rock-camp.webp';
import m40 from '../assets/image-maps/M40-brughor-chamber.webp';
import m41 from '../assets/image-maps/M41-mercenary-road.webp';
import m42 from '../assets/image-maps/M42-extraction-galleries.webp';
import m43 from '../assets/image-maps/M43-collapsed-entrance.webp';
import m44 from '../assets/image-maps/M44-forgotten-guardroom.webp';
import m45 from '../assets/image-maps/M45-south-barracks.webp';
import m46 from '../assets/image-maps/M46-north-barracks.webp';
import m47 from '../assets/image-maps/M47-ancient-smelter.webp';
import m48 from '../assets/image-maps/M48-star-cavern.webp';
import m49 from '../assets/image-maps/M49-spell-forge-workshop.webp';
import m50 from '../assets/image-maps/M50-nezznar-room.webp';

const URLS: Readonly<Record<string, string>> = {
  'M01-road-ambush.webp': m01, 'M02-goblin-patrol.webp': m02, 'M03-cragmaw-reinforcements.webp': m03,
  'M04-trail-bend.webp': m04, 'M05-root-clearing.webp': m05, 'M06-wide-path.webp': m06,
  'M07-cave-mouth.webp': m07, 'M08-cave-interior.webp': m08, 'M09-sildar-chamber.webp': m09,
  'M10-klarg-chamber.webp': m10, 'M11-village-street.webp': m11, 'M13-street-crossing.webp': m13,
  'M14-narrow-street.webp': m14, 'M15-captains-alley.webp': m15, 'M16-hidden-hillside-door.webp': m16,
  'M17-hideout-passage.webp': m17, 'M18-occupied-room.webp': m18, 'M19-nothic-rift.webp': m19,
  'M20-prison-passage.webp': m20, 'M21-office-antechamber.webp': m21, 'M22-last-barricade.webp': m22,
  'M23-glasstaff-gallery.webp': m23, 'M24-north-road.webp': m24, 'M25-stream-camp.webp': m25,
  'M26-stone-bridge.webp': m26, 'M27-hill-watch.webp': m27, 'M28-castle-entry.webp': m28,
  'M29-castle-services.webp': m29, 'M30-north-wing.webp': m30, 'M31-grol-room.webp': m31,
  'M34-thundertree-edge.webp': m34, 'M35-thundertree-crossing.webp': m35, 'M36-reidoth-house.webp': m36,
  'M37-venomfang-tower.webp': m37, 'M38-wyvern-road.webp': m38, 'M39-hidden-rock-camp.webp': m39,
  'M40-brughor-chamber.webp': m40, 'M41-mercenary-road.webp': m41, 'M42-extraction-galleries.webp': m42,
  'M43-collapsed-entrance.webp': m43, 'M44-forgotten-guardroom.webp': m44, 'M45-south-barracks.webp': m45,
  'M46-north-barracks.webp': m46, 'M47-ancient-smelter.webp': m47, 'M48-star-cavern.webp': m48,
  'M49-spell-forge-workshop.webp': m49, 'M50-nezznar-room.webp': m50,
};

export function storyImageUrl(image: string): string {
  const url = URLS[image];
  if (!url) throw new Error(`Unknown story image map: ${image}`);
  return url;
}

/** Backwards-compatible alias for the chapter-one-only integration. */
export const chapter1ImageUrl = storyImageUrl;
