const dialog = document.querySelector('.book-dialog');

// Leave the inline descriptions intact in browsers without native dialogs.
if (dialog?.showModal) {
  const cover = new Image();
  cover.alt = '';
  dialog.querySelector('.book-content').prepend(cover);
  const title = dialog.querySelector('#book-title');
  const description = dialog.querySelector('.book-description');
  for (const entry of document.querySelectorAll('.book-entry')) {
    const summary = entry.querySelector('summary');
    const info = entry.querySelector('.book-info');
    const button = document.createElement('button');
    button.type = 'button';
    button.className = summary.className;
    button.dataset.analytics = summary.dataset.analytics;
    button.setAttribute('aria-haspopup', 'dialog');
    button.append(...summary.childNodes);
    button.addEventListener('click', () => {
      cover.src = button.querySelector('img').src;
      title.textContent = button.querySelector('strong').textContent;
      description.replaceChildren(info);
      button.focus({ preventScroll: true });
      dialog.showModal();
      dialog.scrollTop = 0;
    });
    entry.replaceWith(button);
  }

  dialog.querySelector('.book-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
}
