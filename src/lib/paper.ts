/**
 * Prints this section and nothing else of the page (see `.ow-paper` in owner.css). Phones lay the paper out only
 * after `print()` has returned, so the section stays, unseen, until the next tap on the page.
 */
export function printPaper(paper: HTMLElement) {
  document.querySelector('body > .ow-paper')?.remove();
  paper.classList.add('ow-paper');
  document.body.append(paper);
  window.addEventListener('pointerdown', () => paper.remove(), { once: true });
  window.print();
}
