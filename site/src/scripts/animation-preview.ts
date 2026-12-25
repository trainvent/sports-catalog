import { PUSH_UP_PREVIEW } from '../lib/animation-preview.ts';
import { pushUpTempo } from '../lib/push-up-tempo.ts';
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
    const concentric = tuner.querySelector<HTMLInputElement>('[name="tempo-concentric"]')!;
    const eccentric = tuner.querySelector<HTMLInputElement>('[name="tempo-eccentric"]')!;
    const tempo = () => pushUpTempo(concentric.valueAsNumber, eccentric.valueAsNumber);
    const caption = root.querySelector<HTMLElement>('[data-animation-coverage]')!;
    const title = root.querySelector<HTMLElement>('.animation-caption')!;
    const locale = document.documentElement.lang === 'de' ? 'de' : 'en';
    const coverage = PUSH_UP_PREVIEW.coverage[locale];
    caption.lang = locale;
    let plateSelected = tuner.querySelector<HTMLButtonElement>('[data-tuner="resistance"] [aria-pressed="true"]')?.dataset.option === 'plate';
    let handlesSelected = tuner.querySelector<HTMLButtonElement>('[data-tuner="equipment"] [aria-pressed="true"]')?.dataset.option === 'handles';
    let oneArm = tuner.querySelector<HTMLButtonElement>('[data-tuner="laterality"] [aria-pressed="true"]')?.dataset.option === 'unilateral';
    const updateProps = () => {
      viewer?.setTempo(tempo());
      viewer?.setPose({ plate: plateSelected, handles: handlesSelected, oneArm });
      title.textContent = oneArm ? PUSH_UP_PREVIEW.oneArmTitle : PUSH_UP_PREVIEW.title;
      if (!handlesSelected) caption.textContent = plateSelected ? coverage.plate : coverage.reference;
      else if (oneArm) caption.textContent = plateSelected ? coverage.handleAndPlate : coverage.handle;
      else caption.textContent = plateSelected ? coverage.both : coverage.handles;
    };
    tuner.addEventListener('configurationchange', (event) => {
      const { resistance, equipment, laterality } = (event as CustomEvent<Selections>).detail;
      plateSelected = resistance === 'plate';
      handlesSelected = equipment === 'handles';
      oneArm = laterality === 'unilateral';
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
          viewer = await createPushUpScene(root, !reducedMotion.matches, tempo());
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
