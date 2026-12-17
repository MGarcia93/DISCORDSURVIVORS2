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

const URLS: Readonly<Record<string, string>> = {
  'M01-road-ambush.png': m01, 'M02-goblin-patrol.png': m02, 'M03-cragmaw-reinforcements.png': m03,
  'M04-trail-bend.png': m04, 'M05-root-clearing.png': m05, 'M06-wide-path.png': m06,
  'M07-cave-mouth.png': m07, 'M08-cave-interior.png': m08, 'M09-sildar-chamber.png': m09,
  'M10-klarg-chamber.png': m10, 'M11-village-street.png': m11, 'M13-street-crossing.png': m13,
  'M14-narrow-street.png': m14, 'M15-captains-alley.png': m15, 'M16-hidden-hillside-door.png': m16,
  'M17-hideout-passage.png': m17, 'M18-occupied-room.png': m18, 'M19-nothic-rift.png': m19,
  'M20-prison-passage.png': m20, 'M21-office-antechamber.png': m21, 'M22-last-barricade.png': m22,
  'M23-glasstaff-gallery.png': m23,
};

export function storyImageUrl(image: string): string {
  const url = URLS[image];
  if (!url) throw new Error(`Unknown story image map: ${image}`);
  return url;
}

/** Backwards-compatible alias for the chapter-one-only integration. */
export const chapter1ImageUrl = storyImageUrl;
