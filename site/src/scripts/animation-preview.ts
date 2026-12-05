import { PUSH_UP_PREVIEW } from '../lib/animation-preview.ts';

export function initAnimationPreview() {
  for (const root of document.querySelectorAll<HTMLElement>('[data-animation-preview]')) {
    const preview = root.closest<HTMLElement>('[data-tuner-preview]')!;
    const views = preview.querySelector<HTMLElement>('[data-preview-views]')!;
    const muscles = preview.querySelector<HTMLElement>('[data-preview-muscles]')!;
    let viewer: Awaited<ReturnType<typeof import('./push-up-scene.ts')['createPushUpScene']>> | undefined;
    let loading: Promise<void> | undefined;
    let selected = 'animation';
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const select = (value: string) => {
      selected = value;
      root.hidden = value !== 'animation';
      muscles.hidden = value !== 'muscles';
      for (const button of views.querySelectorAll<HTMLButtonElement>('button')) button.setAttribute('aria-pressed', String(button.dataset.previewView === value));
      viewer?.setVisible(value === 'animation');
      if (value === 'animation' && !loading) {
        loading = import('./push-up-scene.ts').then(async ({ createPushUpScene }) => {
          viewer = await createPushUpScene(root, !reducedMotion.matches);
          viewer?.setVisible(selected === 'animation');
        }).catch(() => {
          root.querySelector<HTMLElement>('[data-animation-status]')!.textContent = PUSH_UP_PREVIEW.unavailable;
          root.dataset.state = 'error';
        });
      }
    };
    views.hidden = false;
    views.addEventListener('click', (event) => {
      const button = (event.target as Element).closest<HTMLButtonElement>('[data-preview-view]');
      if (button) select(button.dataset.previewView!);
    });
    window.addEventListener('pagehide', (event) => {
      if (event.persisted) viewer?.setVisible(false);
      else viewer?.dispose();
    });
    window.addEventListener('pageshow', () => viewer?.setVisible(selected === 'animation'));
    select('animation');
  }
}
