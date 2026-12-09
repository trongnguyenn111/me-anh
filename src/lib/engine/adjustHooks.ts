import { applyLocalAdjust } from './pixels';
import { registerRenderHook } from './render';
import type { RenderHookContext } from './render';

let registered = false;

export function registerLocalAdjustHook(): void {
  if (registered) return;
  registered = true;

  registerRenderHook('afterColor', (c: RenderHookContext) => {
    const { localStrokes, localBrightness } = c.state.adjust;
    if (!localStrokes.length || localBrightness === 0) return;

    const img = c.ctx.getImageData(0, 0, c.w, c.h);
    applyLocalAdjust(img.data, c.w, c.h, localStrokes, localBrightness);
    c.ctx.putImageData(img, 0, 0);
  });
}

registerLocalAdjustHook();
