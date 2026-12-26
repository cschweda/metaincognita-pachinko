/**
 * A dialog that opens over whatever view you are on. The native element keeps
 * the focus inside, closes on Escape and gives the focus back.
 */
export class InfoDialog {
  readonly body: HTMLElement;
  private readonly dialog: HTMLDialogElement;
  private byPointer = false;

  constructor(name: string, title: string) {
    this.dialog = document.createElement('dialog');
    this.dialog.className = 'info-dialog';
    this.dialog.dataset['test'] = `${name}-dialog`;
    this.dialog.setAttribute('aria-labelledby', `${name}-title`);
    this.dialog.innerHTML = `
      <header class="info-dialog-header">
        <h2 id="${name}-title">${title}</h2>
        <button type="button" class="info-dialog-close" aria-label="Close">&times;</button>
      </header>
      <div class="info-dialog-body" tabindex="0" role="region" aria-labelledby="${name}-title"></div>
    `;
    this.body = this.dialog.querySelector('.info-dialog-body')!;
    this.dialog.querySelector('.info-dialog-close')!.addEventListener('click', () => this.dialog.close());
    this.dialog.addEventListener('click', (e) => {
      if (e.target === this.dialog) this.dialog.close(); // the backdrop
    });
    // Back on the button that opened it, Space would open it again instead of firing
    this.dialog.addEventListener('close', () => {
      if (this.byPointer && document.activeElement instanceof HTMLElement) document.activeElement.blur();
    });
    document.body.append(this.dialog);
  }

  get isOpen(): boolean {
    return this.dialog.open;
  }

  open(byPointer: boolean): void {
    if (this.isOpen) return;
    this.byPointer = byPointer;
    this.dialog.showModal();
  }
}

/** True while a dialog covers the game, so its keys do nothing. */
export const isDialogOpen = (): boolean => document.querySelector('dialog[open]') !== null;
