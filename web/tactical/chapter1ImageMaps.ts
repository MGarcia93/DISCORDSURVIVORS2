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

const URLS: Readonly<Record<string, string>> = {
  'M01-road-ambush.png': m01, 'M02-goblin-patrol.png': m02, 'M03-cragmaw-reinforcements.png': m03,
  'M04-trail-bend.png': m04, 'M05-root-clearing.png': m05, 'M06-wide-path.png': m06,
  'M07-cave-mouth.png': m07, 'M08-cave-interior.png': m08, 'M09-sildar-chamber.png': m09,
  'M10-klarg-chamber.png': m10,
};

export function chapter1ImageUrl(image: string): string {
  const url = URLS[image];
  if (!url) throw new Error(`Unknown chapter-one image map: ${image}`);
  return url;
}
