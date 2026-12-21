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
    image.src = event.heroImage;
    article.append(image);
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
async function update() {
  const current = ++request;
  try {
  const events = await getPublicEvents();
  if (current !== request) return;
  const upcoming = events.filter((event) => event.status === 'upcoming' || event.status === 'live')
    .sort((a, b) => Date.parse(a.startDate) - Date.parse(b.startDate));
  const past = events.filter((event) => event.status === 'past' || event.status === 'cancelled');
  upcomingRoot.replaceChildren(...(upcoming.length ? upcoming.map(eventCard) : [text('p', 'Новые встречи появятся здесь после подтверждения.', 'materials-state')]));
  pastRoot.replaceChildren(...(past.length ? past.map(eventCard) : [text('p', 'Архив пока пуст.', 'materials-state')]));
  } catch (_) {
  if (current !== request) return;
  const retry = text('button', 'Повторить загрузку', 'button button-secondary');
  retry.type = 'button';
  retry.addEventListener('click', () => {
    upcomingRoot.replaceChildren(text('p', 'Загружаем расписание…'));
    update();
  });
  upcomingRoot.replaceChildren(text('p', 'Не удалось получить расписание.'), retry);
  pastRoot.replaceChildren(text('p', 'Архив событий временно недоступен. Попробуйте обновить страницу позднее.', 'materials-state'));
}
}
update();
document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
