// Tiny shared control kit so every demo's lab panel looks the same.

export function slider(
  parent: HTMLElement,
  label: string,
  opts: { min: number; max: number; step?: number; value: number },
  onInput: (v: number) => void,
) {
  const row = el('label', 'ctl');
  const name = el('span', 'ctl-name', label);
  const val = el('span', 'ctl-val', fmt(opts.value));
  const input = document.createElement('input');
  input.type = 'range';
  input.min = String(opts.min);
  input.max = String(opts.max);
  input.step = String(opts.step ?? 'any');
  input.value = String(opts.value);
  input.addEventListener('input', () => { val.textContent = fmt(+input.value); onInput(+input.value); });
  row.append(name, input, val);
  parent.append(row);
  return { set(v: number) { input.value = String(v); val.textContent = fmt(v); } };
}

export function choice<T extends string>(
  parent: HTMLElement,
  label: string,
  options: { value: T; label: string }[],
  value: T,
  onChange: (v: T) => void,
) {
  const row = el('div', 'ctl');
  row.append(el('span', 'ctl-name', label));
  const group = el('div', 'seg');
  const buttons = options.map((o) => {
    const b = el('button', 'seg-btn', o.label) as HTMLButtonElement;
    b.type = 'button';
    b.onclick = () => { set(o.value); onChange(o.value); };
    group.append(b);
    return { b, v: o.value };
  });
  const set = (v: T) => buttons.forEach(({ b, v: bv }) => b.classList.toggle('on', bv === v));
  set(value);
  row.append(group);
  parent.append(row);
  return { set };
}

export function button(parent: HTMLElement, label: string, onClick: () => void) {
  const b = el('button', 'btn', label) as HTMLButtonElement;
  b.type = 'button';
  b.onclick = onClick;
  parent.append(b);
  return b;
}

export function el(tag: string, cls?: string, text?: string) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

const fmt = (v: number) => (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(2));
