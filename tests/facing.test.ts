import { describe, expect, it } from 'vitest';
import { facingToward } from '../web/tactical/facing.js';

describe('facingToward', () => {
  const unit = { x: 100, y: 100 };

  it('turns its back to the camera when the attacker is above it', () => {
    expect(facingToward(unit, { x: 100, y: 40 })).toEqual({ mirror: null, view: 'back' });
  });

  it('faces the camera when the attacker is below it', () => {
    expect(facingToward(unit, { x: 100, y: 160 })).toEqual({ mirror: null, view: 'front' });
  });

  it('mirrors left and keeps the back view for an attacker above-left', () => {
    expect(facingToward(unit, { x: 40, y: 40 })).toEqual({ mirror: -1, view: 'back' });
  });

  it('mirrors right and keeps the front view for an attacker below-right', () => {
    expect(facingToward(unit, { x: 160, y: 160 })).toEqual({ mirror: 1, view: 'front' });
  });

  it('keeps the current mirror when the attacker shares its column', () => {
    expect(facingToward(unit, { x: 100, y: 160 }).mirror).toBeNull();
  });
});
