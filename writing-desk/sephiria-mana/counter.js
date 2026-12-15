// One reported payment, with empty counters and a ready, uncapped Water Bag.
function onePayment(amount, inBattle) {
  if (!Number.isInteger(amount) || amount < 0 || amount > 45 || typeof inBattle !== 'boolean') {
    throw new RangeError('Use a whole number of MP from 0 to 45 and a combat state.');
  }
  const points = inBattle ? amount : 0;
  return { stacks: Math.floor(points / 15), saw: points % 15,
    shields: Math.floor(points / 40), letter: points % 40, bag: Number(amount > 0) };
}
if (typeof module !== 'undefined') module.exports = { onePayment };
if (typeof document !== 'undefined') {
  const el = id => document.getElementById(id);
  const slider = el('spent'), combat = el('fight');
  const buttons = document.querySelectorAll('.presets button');
  function render() {
    const amount = slider.valueAsNumber;
    const {stacks, saw, shields, letter, bag} = onePayment(amount, combat.checked);
    el('amount').value = `${amount} MP`;
    slider.setAttribute('aria-valuetext', `${amount} MP`);
    el('saw').textContent = !combat.checked ? 'Out of combat' : stacks === 3 ? '3 stacks · at cap' : `${stacks} stack${stacks === 1 ? '' : 's'} · ${saw}/15 toward the next`;
    el('shield').textContent = !combat.checked ? 'Out of combat' : `${shields} shield${shields === 1 ? '' : 's'} · ${letter}/40 toward the next`;
    el('sawMeter').value = saw;
    el('sawMeter').hidden = !combat.checked || stacks === 3;
    el('letterMeter').value = letter;
    el('letterMeter').hidden = !combat.checked;
    el('bag').textContent = `+${bag} Max MP`;
    buttons.forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.n === amount)));
  }
  slider.addEventListener('input', render);
  combat.addEventListener('change', render);
  buttons.forEach(b => b.addEventListener('click', () => {slider.value = b.dataset.n; render();}));
  render();
  document.querySelector('.controls').hidden = false;
}
