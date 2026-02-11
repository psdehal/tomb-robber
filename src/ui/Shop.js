import { CONFIG } from '../config.js';

export class Shop {
  constructor() {
    this.overlay = document.getElementById('shop-overlay');
    this.shopName = document.getElementById('shop-name');
    this.itemList = document.getElementById('shop-items');
    this.closeBtn = document.getElementById('shop-close');
    this.goldDisplay = document.getElementById('shop-gold');
    this._onPurchase = null;
    this.closeBtn.addEventListener('click', () => this.hide());
  }

  show(shopKey, player, onPurchase) {
    const shop = CONFIG.SHOPS[shopKey];
    if (!shop) return;
    this._onPurchase = onPurchase;
    this.shopName.textContent = shop.name;
    this.goldDisplay.textContent = `Your Gold: ${player.money}`;
    this.itemList.innerHTML = '';

    for (const item of shop.items) {
      const btn = document.createElement('button');
      btn.className = 'shop-item';
      const canAfford = player.money >= item.cost;
      btn.disabled = !canAfford;
      btn.innerHTML = `
        <div class="shop-item-name">${item.name}</div>
        <div class="shop-item-desc">${item.desc}</div>
        <div class="shop-item-cost">${item.cost} gold</div>
      `;
      btn.addEventListener('click', () => {
        if (player.money >= item.cost) {
          player.money -= item.cost;
          this._applyEffect(item, player);
          this.goldDisplay.textContent = `Your Gold: ${player.money}`;
          // refresh buttons
          this.show(shopKey, player, onPurchase);
          if (onPurchase) onPurchase(item);
        }
      });
      this.itemList.appendChild(btn);
    }

    this.overlay.style.display = 'flex';
  }

  hide() {
    this.overlay.style.display = 'none';
  }

  get isOpen() {
    return this.overlay.style.display === 'flex';
  }

  _applyEffect(item, player) {
    switch (item.effect) {
      case 'heal':
        player.heal(item.value);
        break;
      case 'heal_full':
        player.health = player.maxHp;
        break;
      case 'poison_tip':
        player.bonusDamage = (player.bonusDamage || 0) + item.value;
        player._poisonTimer = 60;
        break;
      case 'speed_boost':
        player.speedMult = 1.5;
        player._speedTimer = 60;
        break;
      case 'acid':
        player.bonusDamage = (player.bonusDamage || 0) + item.value;
        player._poisonTimer = 60;
        break;
      case 'molotov':
        player.bonusDamage = (player.bonusDamage || 0) + 8;
        player._poisonTimer = 30;
        break;
      case 'cyanide':
        player.bonusDamage = (player.bonusDamage || 0) + 15;
        player._poisonTimer = 10;
        break;
      case 'equip_armor':
        player.equipArmor(item.value);
        break;
    }
  }
}
