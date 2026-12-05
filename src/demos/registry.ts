import type { DemoInstance, DemoModule, DemoOptions } from './types';

// Each demo is its own chunk, loaded only when someone opens it.
const loaders: Record<string, () => Promise<{ default: DemoModule }>> = {
  fractals: () => import('./fractals'),
};

export const hasDemo = (id: string | undefined): id is string => !!id && id in loaders;

export async function loadDemo(id: string): Promise<DemoModule> {
  return (await loaders[id]()).default;
}

/**
 * Mount a demo and manage its lifecycle: pauses while the tab is hidden or the
 * host is off screen. Returns a handle that is safe to destroy before loading finishes.
 */
export function mountDemo(id: string, host: HTMLElement, opts: DemoOptions): DemoInstance {
  let inst: DemoInstance | null = null;
  let destroyed = false;
  let visible = true;
  let paused = false;

  const sync = () => {
    if (!inst) return;
    if (visible && !paused && !document.hidden) inst.resume();
    else inst.pause();
  };
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; sync(); });
  io.observe(host);
  document.addEventListener('visibilitychange', sync);

  loadDemo(id).then((mod) => {
    if (destroyed) return;
    inst = mod.mount(host, opts);
    sync();
  });

  return {
    pause() { paused = true; sync(); },
    resume() { paused = false; sync(); },
    destroy() {
      destroyed = true;
      io.disconnect();
      document.removeEventListener('visibilitychange', sync);
      inst?.destroy();
      host.replaceChildren();
    },
  };
}
