import { CONFIG } from '../config.js';

export class HUD {
  constructor() {
    this.el = document.getElementById('hud');
    this.healthBar = document.getElementById('health-bar');
    this.healthText = document.getElementById('health-text');
    this.dashPips = [
      document.getElementById('dash0'),
      document.getElementById('dash1'),
      document.getElementById('dash2'),
    ];
    this.weaponDisplay = document.getElementById('weapon-display');
    this.moneyDisplay = document.getElementById('money-display');
    this.itemDisplay = document.getElementById('item-display');
    this.interactPrompt = document.getElementById('interact-prompt');
    this.bossBar = document.getElementById('boss-bar');
    this.bossBarContainer = document.getElementById('boss-bar-container');
    this.bossName = document.getElementById('boss-name');
  }

  show() { this.el.style.display = 'block'; }
  hide() { this.el.style.display = 'none'; }

  update(player, nearbyItem, boss) {
    // health
    const pct = Math.max(0, (player.health / player.maxHp) * 100);
    this.healthBar.style.width = pct + '%';
    this.healthText.textContent = `${Math.ceil(player.health)} / ${player.maxHp}`;

    // dash charges
    for (let i = 0; i < 3; i++) {
      this.dashPips[i].classList.toggle('empty', i >= player.dashCharges);
    }

    // weapon
    this.weaponDisplay.textContent = `${player.weapon.name} | ${player.armor.name}`;

    // money
    this.moneyDisplay.textContent = `Gold: ${player.money}`;

    // consumable item
    if (player.inventory && player.inventory.length > 0) {
      const item = player.inventory[0];
      this.itemDisplay.textContent = `TAB: ${item.name} (${player.inventory.length})`;
      this.itemDisplay.style.display = 'block';
    } else {
      this.itemDisplay.style.display = 'none';
    }

    // interact prompt
    this.interactPrompt.style.display = nearbyItem ? 'block' : 'none';

    // boss bar
    if (boss && boss.alive && boss.active) {
      this.bossBarContainer.style.display = 'block';
      this.bossName.style.display = 'block';
      this.bossName.textContent = boss.name || 'BOSS';
      this.bossBar.style.width = (boss.getHpRatio() * 100) + '%';
    } else {
      this.bossBarContainer.style.display = 'none';
      this.bossName.style.display = 'none';
    }
  }
}
