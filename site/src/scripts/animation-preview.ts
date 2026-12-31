import { PUSH_UP_PREVIEW as ui } from '../lib/animation-preview.ts';
import { pushUpTempo } from '../lib/push-up-tempo.ts';
import type { Selections } from '../../../lib/model/composition.ts';

type Player = ReturnType<(typeof import('./exercise-scene.ts'))['exerciseScene']>;
type Reference = Awaited<ReturnType<(typeof import('./push-up-scene.ts'))['createPushUpScene']>>;

export function initAnimationPreview() {
  for (const root of document.querySelectorAll<HTMLElement>('[data-animation-preview]')) {
    const preview = root.closest<HTMLElement>('[data-tuner-preview]')!;
    const views = preview.querySelector<HTMLElement>('[data-preview-views]')!;
    const muscles = preview.querySelector<HTMLElement>('[data-preview-muscles]')!;
    const caption = root.querySelector<HTMLElement>('[data-animation-coverage]')!;
    const credit = root.querySelector<HTMLElement>('.animation-credit')!;
    const status = root.querySelector<HTMLElement>('[data-animation-status]')!;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const locale = document.documentElement.lang === 'de' ? 'de' : 'en';
    const coverage = ui.coverage[locale];
    caption.lang = locale;
    let player: Player | undefined;
    let reference: Reference | undefined;
    let selected = 'animation';
    let available = false;
    let generation = 0;
    let active: HTMLElement | undefined;
    let settings: Selections = {};

    function select() {
      const show = available && selected === 'animation';
      views.hidden = !available;
      root.hidden = !show;
      muscles.hidden = show;
      for (const button of views.querySelectorAll<HTMLButtonElement>('button'))
        button.setAttribute('aria-pressed', String(button.dataset.previewView === selected));
      player?.setVisible(show);
      reference?.setVisible(show);
    }
    async function update() {
      if (!active) return;
      const token = ++generation;
      const id = active.dataset.motion;
      const plate = settings.resistance === 'plate';
      const handles = settings.equipment === 'handles';
      const oneArm = settings.laterality === 'unilateral';
      // Keep the original configurable one-arm props for combinations with no baked motion.
      const legacy =
        !id &&
        active.dataset.exerciseTuner === 'push-up' &&
        (handles || plate) &&
        settings['foot-support'] === 'floor' &&
        settings.execution === 'controlled' &&
        (handles || settings.equipment === 'floor') &&
        !active.querySelector('.tuner-result')?.hasAttribute('hidden');
      available = !!id || legacy;
      select();
      if (!available || selected !== 'animation') return;
      const seconds = (phase: string) =>
        active!.querySelector<HTMLInputElement>('[name="tempo-' + phase + '"]')?.valueAsNumber ?? NaN;
      const tempo = pushUpTempo(seconds('concentric'), seconds('eccentric'));
      const label = active.querySelector<HTMLElement>('[data-tuner-result-title]')!.textContent ?? '';
      credit.hidden = caption.hidden = !legacy;
      try {
        if (legacy) {
          player?.dispose();
          player = undefined;
          if (!reference) {
            const { createPushUpScene } = await import('./push-up-scene.ts');
            if (generation !== token) return;
            const loaded = await createPushUpScene(root, !reduced.matches, tempo);
            if (generation !== token) {
              loaded.dispose();
              return;
            }
            reference = loaded;
          }
          reference.setTempo(tempo);
          reference.setPose({ plate, handles, oneArm });
          caption.textContent = !handles
            ? coverage.plate
            : oneArm
              ? plate
                ? coverage.handleAndPlate
                : coverage.handle
              : plate
                ? coverage.both
                : coverage.handles;
        } else if (id) {
          reference?.dispose();
          reference = undefined;
          if (!player) {
            const { exerciseScene } = await import('./exercise-scene.ts');
            if (generation !== token) return;
            player = exerciseScene(root, !reduced.matches, tempo);
          }
          await player.change(id, tempo, label);
        }
      } catch (error) {
        if (generation !== token) return;
        console.error(error);
        status.textContent = ui.unavailable;
        status.hidden = false;
        root.dataset.state = 'error';
      }
    }
    views.addEventListener('click', (event) => {
      const button = (event.target as Element).closest<HTMLButtonElement>('[data-preview-view]');
      if (!button) return;
      selected = button.dataset.previewView!;
      void update();
    });
    for (const tuner of document.querySelectorAll<HTMLElement>('[data-exercise-tuner]')) {
      tuner.addEventListener('configurationchange', (event) => {
        if (tuner.hidden) return;
        active = tuner;
        settings = (event as CustomEvent<Selections>).detail;
        void update();
      });
      if (!tuner.hidden && tuner.dataset.motion !== undefined) {
        active = tuner;
        for (const button of tuner.querySelectorAll<HTMLElement>('[data-option][aria-pressed="true"]')) {
          const key = button.closest<HTMLElement>('[data-tuner]')?.dataset.tuner;
          if (key) settings[key] = button.dataset.option!;
        }
        void update();
      }
    }
    window.addEventListener('pagehide', (event) => {
      if (event.persisted) {
        player?.setVisible(false);
        reference?.setVisible(false);
      } else {
        generation++;
        player?.dispose();
        reference?.dispose();
      }
    });
    window.addEventListener('pageshow', select);
  }
}
