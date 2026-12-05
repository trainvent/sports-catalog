import { BODY_SEX_PREFERENCE_KEY } from '../../../lib/config.ts';
import { DEFAULT_BODY_SEX, type BodySex } from '../lib/body-map.ts';

function apply(sex: BodySex) {
  document.documentElement.dataset.bodySex = sex;
  for (const button of document.querySelectorAll<HTMLButtonElement>('.body-model-switch button')) {
    button.setAttribute('aria-pressed', String(button.dataset.bodySex === sex));
  }
}

export function initBodyModelSwitch() {
  apply(document.documentElement.dataset.bodySex === 'female' ? 'female' : DEFAULT_BODY_SEX);
  for (const control of document.querySelectorAll<HTMLElement>('.body-model-switch')) {
    control.hidden = false;
    for (const button of control.querySelectorAll<HTMLButtonElement>('button')) {
      button.addEventListener('click', () => {
        const sex = button.dataset.bodySex === 'female' ? 'female' : DEFAULT_BODY_SEX;
        apply(sex);
        try {
          localStorage.setItem(BODY_SEX_PREFERENCE_KEY, sex);
        } catch {
          // Keep the switch usable when browser storage is unavailable.
        }
      });
    }
  }
}
