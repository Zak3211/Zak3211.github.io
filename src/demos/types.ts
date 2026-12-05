// The contract every interactive demo implements. The site knows nothing else
// about a demo: how it renders (Canvas, WebGL, WASM, Pyodide...) is its own business.

export type DemoMode = 'preview' | 'lab';

export interface DemoOptions {
  /** preview: small, self-running, no controls. lab: full screen with controls. */
  mode: DemoMode;
  /** Initial state, e.g. read from the URL so a lab view can be shared. */
  state?: URLSearchParams;
  /** Called when shareable state changes (lab mode writes it to the URL). */
  onState?: (state: URLSearchParams) => void;
  /** Lab mode: element to put controls in. */
  controls?: HTMLElement;
}

export interface DemoInstance {
  pause(): void;
  resume(): void;
  destroy(): void;
}

export interface DemoModule {
  title: string;
  /** One-line hint shown in lab mode, e.g. "scroll to zoom, drag to pan". */
  hint?: string;
  mount(host: HTMLElement, opts: DemoOptions): DemoInstance;
}
