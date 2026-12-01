// Try-it panel building blocks. Ids are unique within the panel; the playground shows one panel at a time.

export const slider = (id: string, label: string, min: number, max: number, val: number, unit: string) =>
  `<div class="pg-row"><label for="pg-${id}">${label}</label><output id="pg-${id}o" for="pg-${id}">${val}${unit}</output></div>` +
  `<input type="range" class="pg-range" id="pg-${id}" min="${min}" max="${max}" value="${val}" />`;

export const button = (id: string, text: string, kind: '' | 'primary' | 'danger' = '') =>
  `<button type="button" class="pg-btn${kind ? ` pg-btn--${kind}` : ''}" id="pg-${id}">${text}</button>`;

export const toggle = (id: string, text: string, on: boolean) =>
  `<label class="pg-toggle"><input type="checkbox" id="pg-${id}" ${on ? 'checked' : ''} /><span class="pg-sw" aria-hidden="true"></span>${text}</label>`;

export const hint = (text: string) => `<div class="pg-empty">${text}</div>`;

/** a pill switch of options `[value, text]`; wire it with `ui.seg(id, fn)` */
export const seg = (id: string, label: string, opts: [string, string][], cur: string) =>
  `<div class="pg-seg" role="group" aria-label="${label}" id="pg-${id}">` +
  opts.map(([v, t]) => `<button type="button" data-v="${v}" aria-pressed="${v === cur}">${t}</button>`).join('') +
  `</div>`;

/** Root-scoped lookups and listeners for the panel's controls. */
export function createControls(root: HTMLElement) {
  const el = <E extends HTMLElement = HTMLElement>(id: string) => root.querySelector<E>(`#pg-${id}`)!;
  const shows = new Map<string, () => void>();
  return {
    el,
    all: <E extends HTMLElement = HTMLElement>(sel: string) => [...root.querySelectorAll<E>(sel)],
    /** keep a slider's readout and filled track in step, and report each change; `fmt` writes the readout (default value + unit) */
    bind(id: string, unit: string, on: (v: number) => void, fmt?: (v: number) => string) {
      const i = el<HTMLInputElement>(id);
      const o = el<HTMLOutputElement>(`${id}o`);
      const show = () => {
        o.textContent = fmt ? fmt(+i.value) : i.value + unit;
        i.style.setProperty('--p', `${((+i.value - +i.min) / (+i.max - +i.min)) * 100}%`);
      };
      shows.set(id, show);
      show();
      i.addEventListener('input', () => {
        show();
        on(+i.value);
      });
    },
    /** move a bound slider from code (readout and track follow; its handler is not called) */
    set(id: string, v: number) {
      const i = root.querySelector<HTMLInputElement>(`#pg-${id}`);
      if (!i) return; // fast-forwarded builds may call this after their panel is gone
      i.value = String(v);
      shows.get(id)?.();
    },
    /** wire a `toggle()` switch: reports its checked state */
    toggle(id: string, on: (checked: boolean) => void) {
      const i = el<HTMLInputElement>(id);
      i.addEventListener('change', () => on(i.checked));
    },
    /** press option `v` of a `seg()` switch from code (a build changed the state); a no-op once the panel is gone */
    mark(id: string, v: string) {
      root.querySelectorAll<HTMLButtonElement>(`#pg-${id} button[data-v]`).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
    },
    /** wire a `seg()` switch: marks the pressed option and reports its value */
    seg(id: string, on: (v: string) => void) {
      const g = el(id);
      g.addEventListener('click', (e) => {
        const b = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-v]');
        if (!b) return;
        g.querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        on(b.dataset.v!);
      });
    },
    click: (id: string, fn: (b: HTMLButtonElement) => void) => el<HTMLButtonElement>(id).addEventListener('click', (e) => fn(e.currentTarget as HTMLButtonElement)),
  };
}
