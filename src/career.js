// Tournament and shop: five fights make a cup, wins pay gold, gold buys gear. Saved on the device.
export const FIGHTS = 5;
export const PRICES = { medieval: 0, katana: 200, spear: 250, axe: 250, ornate: 300, heavy: 400, shield: 150, armor: 300, khanjar: 180, kurdish: 200 };
const KEY = 'sow-career';

export const career = { gold: 0, owned: ['medieval'], fight: 1, cups: 0 };
try { Object.assign(career, JSON.parse(localStorage.getItem(KEY))); } catch (e) { /* private mode or first run */ }

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(career)); } catch (e) { /* private mode */ }
}

export const owns = (id) => career.owned.includes(id);

export function buy(id) {
  if (owns(id)) return true;
  if (career.gold < PRICES[id]) return false;
  career.gold -= PRICES[id];
  career.owned.push(id);
  save();
  return true;
}

// A loss keeps your place in the cup and still pays a little, so nobody gets stuck.
export function result(win) {
  if (!win) { career.gold += 25; save(); return { gold: 25, champion: false }; }
  let gold = 80 + career.fight * 30;
  const champion = career.fight >= FIGHTS;
  if (champion) { gold += 300; career.cups++; career.fight = 1; }
  else career.fight++;
  career.gold += gold;
  save();
  return { gold, champion };
}
