import m01 from '../assets/image-maps/M01-road-ambush.png';
import m02 from '../assets/image-maps/M02-goblin-patrol.png';
import m03 from '../assets/image-maps/M03-cragmaw-reinforcements.png';
import m04 from '../assets/image-maps/M04-trail-bend.png';
import m05 from '../assets/image-maps/M05-root-clearing.png';
import m06 from '../assets/image-maps/M06-wide-path.png';
import m07 from '../assets/image-maps/M07-cave-mouth.png';
import m08 from '../assets/image-maps/M08-cave-interior.png';
import m09 from '../assets/image-maps/M09-sildar-chamber.png';
import m10 from '../assets/image-maps/M10-klarg-chamber.png';
import m11 from '../assets/image-maps/M11-village-street.png';
import m13 from '../assets/image-maps/M13-street-crossing.png';
import m14 from '../assets/image-maps/M14-narrow-street.png';
import m15 from '../assets/image-maps/M15-captains-alley.png';
import m16 from '../assets/image-maps/M16-hidden-hillside-door.png';
import m17 from '../assets/image-maps/M17-hideout-passage.png';
import m18 from '../assets/image-maps/M18-occupied-room.png';
import m19 from '../assets/image-maps/M19-nothic-rift.png';
import m20 from '../assets/image-maps/M20-prison-passage.png';
import m21 from '../assets/image-maps/M21-office-antechamber.png';
import m22 from '../assets/image-maps/M22-last-barricade.png';
import m23 from '../assets/image-maps/M23-glasstaff-gallery.png';
import m24 from '../assets/image-maps/M24-north-road.png';
import m25 from '../assets/image-maps/M25-stream-camp.png';
import m26 from '../assets/image-maps/M26-stone-bridge.png';
import m27 from '../assets/image-maps/M27-hill-watch.png';
import m28 from '../assets/image-maps/M28-castle-entry.png';
import m29 from '../assets/image-maps/M29-castle-services.png';
import m30 from '../assets/image-maps/M30-north-wing.png';
import m31 from '../assets/image-maps/M31-grol-room.png';
import m34 from '../assets/image-maps/M34-thundertree-edge.png';
import m35 from '../assets/image-maps/M35-thundertree-crossing.png';
import m36 from '../assets/image-maps/M36-reidoth-house.png';
import m37 from '../assets/image-maps/M37-venomfang-tower.png';
import m38 from '../assets/image-maps/M38-wyvern-road.png';
import m39 from '../assets/image-maps/M39-hidden-rock-camp.png';
import m40 from '../assets/image-maps/M40-brughor-chamber.png';
import m41 from '../assets/image-maps/M41-mercenary-road.png';
import m42 from '../assets/image-maps/M42-extraction-galleries.png';
import m43 from '../assets/image-maps/M43-collapsed-entrance.png';
import m44 from '../assets/image-maps/M44-forgotten-guardroom.png';
import m45 from '../assets/image-maps/M45-south-barracks.png';
import m46 from '../assets/image-maps/M46-north-barracks.png';
import m47 from '../assets/image-maps/M47-ancient-smelter.png';
import m48 from '../assets/image-maps/M48-star-cavern.png';
import m49 from '../assets/image-maps/M49-spell-forge-workshop.png';
import m50 from '../assets/image-maps/M50-nezznar-room.png';

const URLS: Readonly<Record<string, string>> = {
  'M01-road-ambush.png': m01, 'M02-goblin-patrol.png': m02, 'M03-cragmaw-reinforcements.png': m03,
  'M04-trail-bend.png': m04, 'M05-root-clearing.png': m05, 'M06-wide-path.png': m06,
  'M07-cave-mouth.png': m07, 'M08-cave-interior.png': m08, 'M09-sildar-chamber.png': m09,
  'M10-klarg-chamber.png': m10, 'M11-village-street.png': m11, 'M13-street-crossing.png': m13,
  'M14-narrow-street.png': m14, 'M15-captains-alley.png': m15, 'M16-hidden-hillside-door.png': m16,
  'M17-hideout-passage.png': m17, 'M18-occupied-room.png': m18, 'M19-nothic-rift.png': m19,
  'M20-prison-passage.png': m20, 'M21-office-antechamber.png': m21, 'M22-last-barricade.png': m22,
  'M23-glasstaff-gallery.png': m23, 'M24-north-road.png': m24, 'M25-stream-camp.png': m25,
  'M26-stone-bridge.png': m26, 'M27-hill-watch.png': m27, 'M28-castle-entry.png': m28,
  'M29-castle-services.png': m29, 'M30-north-wing.png': m30, 'M31-grol-room.png': m31,
  'M34-thundertree-edge.png': m34, 'M35-thundertree-crossing.png': m35, 'M36-reidoth-house.png': m36,
  'M37-venomfang-tower.png': m37, 'M38-wyvern-road.png': m38, 'M39-hidden-rock-camp.png': m39,
  'M40-brughor-chamber.png': m40, 'M41-mercenary-road.png': m41, 'M42-extraction-galleries.png': m42,
  'M43-collapsed-entrance.png': m43, 'M44-forgotten-guardroom.png': m44, 'M45-south-barracks.png': m45,
  'M46-north-barracks.png': m46, 'M47-ancient-smelter.png': m47, 'M48-star-cavern.png': m48,
  'M49-spell-forge-workshop.png': m49, 'M50-nezznar-room.png': m50,
};

export function storyImageUrl(image: string): string {
  const url = URLS[image];
  if (!url) throw new Error(`Unknown story image map: ${image}`);
  return url;
}

/** Backwards-compatible alias for the chapter-one-only integration. */
export const chapter1ImageUrl = storyImageUrl;
