import { InfoDialog } from './InfoDialog';
import { ABOUT_THE_PICTURES, MACHINE_STORY, TIMELINE } from './story';

export class StoryDialog {
  private readonly dialog = new InfoDialog('story', 'The story of pachinko');

  constructor() {
    this.dialog.body.innerHTML = `
      ${MACHINE_STORY.map(s => `<section><h3>${s.title}</h3><p>${s.text}</p></section>`).join('')}
      <section>
        <h3>How it got here</h3>
        <ol class="timeline">
          ${TIMELINE.map(e => `<li><p class="timeline-when">${e.when} · ${e.title}</p><p>${e.text}</p></li>`).join('')}
        </ol>
      </section>
      <section><h3>The pictures</h3><p>${ABOUT_THE_PICTURES}</p></section>
    `;
  }

  open(byPointer: boolean): void {
    this.dialog.open(byPointer);
  }
}
