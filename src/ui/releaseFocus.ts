/**
 * After a mouse or touch click on a control, hand the keyboard back to the game.
 * Otherwise Space would press the button just clicked (buying more balls) rather
 * than fire. Keyboard users keep their focus: their clicks have detail 0.
 */
export function releaseFocusAfterPointer(root: HTMLElement): void {
  root.addEventListener('click', (e) => {
    if (e.detail === 0) return;
    // A click on a <label> focuses its input only after this event
    setTimeout(() => {
      if (document.activeElement instanceof HTMLElement && root.contains(document.activeElement)) {
        document.activeElement.blur();
      }
    });
  });
}
