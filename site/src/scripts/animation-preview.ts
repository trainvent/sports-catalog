import { PUSH_UP_PREVIEW } from '../lib/animation-preview.ts';
import type { Selections } from '../../../lib/model/composition.ts';

export function initAnimationPreview() {
  for (const root of document.querySelectorAll<HTMLElement>('[data-animation-preview]')) {
    const preview = root.closest<HTMLElement>('[data-tuner-preview]')!;
    const views = preview.querySelector<HTMLElement>('[data-preview-views]')!;
    const muscles = preview.querySelector<HTMLElement>('[data-preview-muscles]')!;
    let viewer: Awaited<ReturnType<typeof import('./push-up-scene.ts')['createPushUpScene']>> | undefined;
    let loading: Promise<void> | undefined;
    let selected = 'animation';
    const tuner = document.querySelector<HTMLElement>('[data-exercise-tuner]')!;
    let plateSelected = tuner.querySelector<HTMLButtonElement>('[data-tuner="resistance"] [aria-pressed="true"]')?.dataset.option === 'plate';
    let handlesSelected = tuner.querySelector<HTMLButtonElement>('[data-tuner="equipment"] [aria-pressed="true"]')?.dataset.option === 'handles';
    const updateProps = () => {
      viewer?.setPlateVisible(plateSelected);
      viewer?.setHandlesVisible(handlesSelected);
      root.querySelector<HTMLElement>('[data-animation-coverage]')!.textContent = handlesSelected
        ? plateSelected ? PUSH_UP_PREVIEW.plateHandlesReference : PUSH_UP_PREVIEW.handlesReference
        : plateSelected ? PUSH_UP_PREVIEW.plateReference : PUSH_UP_PREVIEW.reference;
    };
    tuner.addEventListener('configurationchange', (event) => {
      plateSelected = (event as CustomEvent<Selections>).detail.resistance === 'plate';
      handlesSelected = (event as CustomEvent<Selections>).detail.equipment === 'handles';
      updateProps();
    });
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
          updateProps();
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
