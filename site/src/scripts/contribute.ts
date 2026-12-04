declare const hcaptcha: { getResponse(): string; reset(): void } | undefined;

const DRAFT_KEY = 'sports-catalog:request-draft';
const RECEIPT_KEY = 'sports-catalog:request-receipt';
const FIELDS = ['kind', 'entryId', 'text', 'email'] as const;

interface Draft {
  kind: string;
  entryId: string;
  /** Display name passed by the page that linked here; the request sends only the ID. */
  entryName?: string;
  text: string;
  email: string;
  idempotencyKey: string;
}
interface Receipt {
  status: 'pending' | 'received';
  reference: string;
  expiresAt: string;
}

function newKey(): string {
  return crypto.randomUUID();
}

function load<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null;
  } catch {
    return null;
  }
}

export function initContribute() {
  const form = document.getElementById('request') as HTMLFormElement;
  const messages: Record<string, string> = JSON.parse(document.getElementById('messages')!.textContent!);
  const message = (key: string) => messages[key] ?? key;
  const error = document.getElementById('form-error')!;
  const submit = document.getElementById('submit') as HTMLButtonElement;
  const draftNote = document.getElementById('draft-note')!;
  const receiptBox = document.getElementById('receipt')!;
  const entryField = document.getElementById('entry-field')!;
  const locale = form.dataset.locale!;
  const params = new URLSearchParams(location.search);

  let draft: Draft = load<Draft>(DRAFT_KEY) ?? { kind: 'exercise', entryId: '', text: '', email: '', idempotencyKey: newKey() };
  draft.kind = params.get('kind') ?? draft.kind;
  if (params.has('entry')) {
    draft.entryId = params.get('entry')!;
    draft.entryName = params.get('name') ?? '';
  }
  const entryName = document.getElementById('entry-name')!;

  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement | RadioNodeList;

  function fill() {
    (field('kind') as RadioNodeList).value = draft.kind;
    (field('entryId') as HTMLInputElement).value = draft.entryId;
    (field('text') as HTMLInputElement).value = draft.text;
    (field('email') as HTMLInputElement).value = draft.email;
    entryField.hidden = !draft.entryId;
    entryName.textContent = draft.entryName || draft.entryId;
    draftNote.hidden = !draft.text;
  }

  function save() {
    for (const name of FIELDS) draft[name] = String((field(name) as HTMLInputElement).value ?? '');
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    draftNote.hidden = !draft.text;
  }

  function showError(message: string | null) {
    error.textContent = message ?? '';
    error.hidden = !message;
  }

  function showReceipt(receipt: Receipt | null) {
    form.hidden = receipt !== null;
    receiptBox.hidden = receipt === null;
    if (!receipt) return;
    document.getElementById('receipt-status')!.textContent = message(receipt.status === 'pending' ? 'contribute.pending' : 'contribute.received');
    document.getElementById('receipt-reference')!.textContent = receipt.reference;
    const date = new Intl.DateTimeFormat(locale, { dateStyle: 'long' }).format(new Date(receipt.expiresAt));
    document.getElementById('receipt-expiry')!.textContent = message('contribute.expires').replace('{date}', date);
  }

  form.addEventListener('input', save);
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    save();
    showError(null);
    if (!form.reportValidity()) return;
    const captcha = typeof hcaptcha === 'undefined' ? '' : hcaptcha.getResponse();
    if (!captcha) return showError(message('contribute.error.captcha'));
    submit.disabled = true;
    submit.textContent = message('contribute.sending');
    try {
      const response = await fetch(form.dataset.endpoint!, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          kind: draft.kind,
          entryId: draft.entryId || null,
          text: draft.text,
          email: draft.email || null,
          language: locale,
          captcha,
          idempotencyKey: draft.idempotencyKey,
        }),
      });
      const body = await response.json().catch(() => ({}));
      if (response.ok) {
        const receipt: Receipt = { status: body.status, reference: body.reference, expiresAt: body.expiresAt };
        localStorage.setItem(RECEIPT_KEY, JSON.stringify(receipt));
        localStorage.removeItem(DRAFT_KEY);
        showReceipt(receipt);
        return;
      }
      const code = body?.error?.code;
      if (code === 'captcha_failed') showError(message('contribute.error.captcha'));
      else if (response.status === 429) showError(message('contribute.error.rate'));
      else if (code === 'conflict') {
        draft.idempotencyKey = newKey();
        save();
        showError(message('contribute.error.conflict'));
      } else if (code === 'bad_request') showError(message('contribute.error.invalid').replace('{message}', body.error.message));
      else showError(message('contribute.error.network'));
    } catch {
      showError(message('contribute.error.network'));
    } finally {
      if (typeof hcaptcha !== 'undefined') hcaptcha.reset();
      submit.disabled = false;
      submit.textContent = message('contribute.submit');
    }
  });
  document.getElementById('another')!.addEventListener('click', () => {
    localStorage.removeItem(RECEIPT_KEY);
    draft = { kind: 'exercise', entryId: '', text: '', email: '', idempotencyKey: newKey() };
    fill();
    showReceipt(null);
  });

  fill();
  showReceipt(params.has('entry') || params.has('kind') ? null : load<Receipt>(RECEIPT_KEY));
}
