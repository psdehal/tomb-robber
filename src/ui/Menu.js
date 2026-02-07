export class Menu {
  constructor(onStart) {
    this.el = document.getElementById('menu-screen');
    this.partyPanel = document.getElementById('party-panel');

    document.getElementById('btn-solo').addEventListener('click', () => {
      this.hide();
      onStart('solo');
    });

    document.getElementById('btn-party').addEventListener('click', () => {
      // toggle party panel
      this.partyPanel.style.display = this.partyPanel.style.display === 'block' ? 'none' : 'block';
    });

    document.getElementById('btn-join').addEventListener('click', () => {
      // stub — party not implemented
      alert('Party mode coming soon!');
    });
  }

  show() { this.el.style.display = 'flex'; }
  hide() { this.el.style.display = 'none'; }
}
