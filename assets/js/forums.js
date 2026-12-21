import { eventPath, formatEventDates, getPublicEvents } from './events.js';

const upcomingRoot = document.querySelector('[data-upcoming-events]');
const pastRoot = document.querySelector('[data-past-events]');

function text(tag, value, className) {
  const element = document.createElement(tag);
  element.textContent = value;
  if (className) element.className = className;
  return element;
}

function eventCard(event) {
  const article = document.createElement('article');
  article.className = 'forum-card';
  article.dataset.eventId = event.id;
  if (event.heroImage) {
    const image = document.createElement('img');
    image.className = 'forum-card-image';
    image.loading = 'lazy';
    image.alt = '';
    const frame = document.createElement('div');
    frame.className = 'forum-art';
    // Wait for the lazy image before filling the margins of non-wide artwork.
    image.addEventListener('load', () => {
      if (image.naturalWidth * 632 !== image.naturalHeight * 1280) {
        frame.style.backgroundImage = `url("${image.src}")`;
      }
    }, { once: true });
    image.src = event.heroImage;
    frame.append(image);
    article.append(frame);
  }
  article.dataset.status = event.status;
  const copy = document.createElement('div');
  copy.className = 'forum-card-copy';
  const isPast = event.status === 'past';
  const kind = event.type === 'seminar' ? 'Семинар' : 'Форум';
  const statusLabel = isPast ? `${kind} прошёл` : event.status === 'cancelled' ? `${kind} отменён` : event.status === 'live' ? 'Проходит сейчас' : 'Предстоящее событие';
  const status = text('span', statusLabel, `tag ${isPast ? 'tag-past' : ''}`);
  const details = text('p', `${event.city || 'Место уточняется'} · ${formatEventDates(event)}${event.venue ? `\n${event.venue}` : ''}`, 'preserve-lines');
  const link = text('a', isPast && event.type !== 'seminar' ? 'Программа и состав спикеров →' : 'Открыть событие →', 'text-link');
  link.href = eventPath(event);
  copy.append(status, text('h3', event.edition), details);
  const note = document.getElementById(event.id);
  if (note instanceof HTMLTemplateElement && isPast) copy.append(note.content.cloneNode(true));
  copy.append(link);
  article.append(copy);
  return article;
}

let request = 0;
let snapshot;
const fallback = document.querySelector('[data-event-fallback]');

function scheduleHasFocus() {
  const focused = document.activeElement;
  return upcomingRoot.contains(focused) || pastRoot.contains(focused) || fallback.contains(focused);
}

function focusSchedule(root = upcomingRoot) {
  root.tabIndex = -1;
  root.focus();
}

async function update() {
  const current = ++request;
  const warning = upcomingRoot.querySelector('[data-stale]');
  if (warning) {
    warning.setAttribute('aria-busy', 'true');
    warning.querySelector('p').textContent = 'Обновляем расписание…';
  }
  try {
    const events = await getPublicEvents();
    if (current !== request || (!warning && snapshot === JSON.stringify(events))) return;
    const upcoming = events.filter(event => ['upcoming', 'live'].includes(event.status))
      .sort((a, b) => Date.parse(a.startDate) - Date.parse(b.startDate));
    const past = events.filter(event => ['past', 'cancelled'].includes(event.status));
    const nextCards = upcoming.map(eventCard);
    const archive = past.map(eventCard);
    const restore = scheduleHasFocus();
    const active = document.activeElement;
    const previousRoot = pastRoot.contains(active) || fallback.contains(active) ? pastRoot : upcomingRoot;
    const index = Math.max(0, [...previousRoot.querySelectorAll('a')].indexOf(active));
    const previousId = active.closest('[data-event-id]')?.dataset.eventId;
    const previousLink = active.closest('a')?.href;
    upcomingRoot.replaceChildren(...(nextCards.length ? nextCards : [text('p', 'Новые встречи появятся здесь после подтверждения.', 'materials-state')]));
    pastRoot.replaceChildren(...(archive.length ? archive : [text('p', 'Архив пока пуст.', 'materials-state')]));
    fallback.hidden = true;
    if (restore) {
      const links = [...upcomingRoot.querySelectorAll('a'), ...pastRoot.querySelectorAll('a')];
      const neighbors = previousRoot.querySelectorAll('a');
      const next = links.find(link => link.closest('[data-event-id]').dataset.eventId === previousId)
        || (!previousId && links.find(link => link.href === previousLink))
        || neighbors[Math.min(index, neighbors.length - 1)];
      if (next) next.focus();
      else focusSchedule(previousRoot);
    }
    snapshot = JSON.stringify(events);
  } catch (_) {
    if (current !== request) return;
    if (warning) {
      warning.querySelector('p').textContent = 'Повторная попытка не удалась. Данные могут быть устаревшими.';
      warning.setAttribute('aria-busy', 'false');
      return;
    }
    const restore = scheduleHasFocus() && !fallback.contains(document.activeElement);
    const retry = text('button', 'Повторить загрузку', 'button button-secondary');
    retry.type = 'button';
    if (snapshot) {
      const notice = text('div', '', 'materials-state');
      notice.dataset.stale = '';
      notice.setAttribute('role', 'status');
      retry.addEventListener('click', update);
      notice.append(text('p', 'Не удалось обновить расписание. Данные могут быть устаревшими.'), retry);
      upcomingRoot.prepend(notice);
      return;
    }
    retry.addEventListener('click', () => {
      upcomingRoot.replaceChildren(text('p', 'Загружаем расписание…'));
      focusSchedule();
      update();
    });
    upcomingRoot.replaceChildren(text('p', 'Не удалось получить расписание.'), retry);
    if (restore) retry.focus();
    pastRoot.replaceChildren(text('p', 'Архив событий временно недоступен. Попробуйте обновить страницу позднее.', 'materials-state'));
  }
}
upcomingRoot.replaceChildren(text('p', 'Загружаем расписание…'));
pastRoot.replaceChildren(text('p', 'Загружаем архив событий…', 'materials-state'));
update();
document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
