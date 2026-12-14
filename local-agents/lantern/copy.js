// Keep the on-page commands selected if the clipboard is unavailable.
const copy = document.querySelector('#copy');
const source = document.querySelector('#commands');
const statusLine = document.querySelector('#copy-status');
copy.hidden = false;
copy.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(source.textContent);
    statusLine.textContent = 'Commands copied.';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(source);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    statusLine.textContent = 'Selected. Use Copy, Ctrl+C or ⌘C.';
  }
});
