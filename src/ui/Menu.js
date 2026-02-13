export class Menu {
  constructor(onStart) {
    this.el = document.getElementById('menu-screen');
    this.partyPanel = document.getElementById('party-panel');
    this.diffSelector = document.getElementById('diff-selector');
    this.difficulty = 'normal';

    document.getElementById('btn-solo').addEventListener('click', () => {
      // toggle difficulty selector
      if (this.diffSelector.style.display === 'block') {
        this.diffSelector.style.display = 'none';
      } else {
        this.diffSelector.style.display = 'block';
        this.partyPanel.style.display = 'none';
      }
    });

    // difficulty buttons
    const diffBtns = this.diffSelector.querySelectorAll('.diff-btn');
    diffBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        diffBtns.forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        this.difficulty = btn.dataset.diff;
        this.hide();
        onStart('solo', this.difficulty);
      });
    });

    document.getElementById('btn-party').addEventListener('click', () => {
      // toggle party panel
      this.partyPanel.style.display = this.partyPanel.style.display === 'block' ? 'none' : 'block';
      this.diffSelector.style.display = 'none';
    });

    document.getElementById('btn-join').addEventListener('click', () => {
      // stub — party not implemented
      alert('Party mode coming soon!');
    });
  }

  show() {
    this.el.style.display = 'flex';
    this.diffSelector.style.display = 'none';
    // reset selection to normal
    this.difficulty = 'normal';
    const diffBtns = this.diffSelector.querySelectorAll('.diff-btn');
    diffBtns.forEach(b => b.classList.remove('selected'));
    this.diffSelector.querySelector('.diff-btn.normal').classList.add('selected');
  }
  hide() { this.el.style.display = 'none'; }
}
