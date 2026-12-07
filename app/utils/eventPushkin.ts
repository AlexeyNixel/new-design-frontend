import type { Event } from '~~/services/types/event.type';

/**
 * Событие можно оплатить Пушкинской картой.
 * Boolean с бэкенда иногда приходит строкой ('true'/'false'), поэтому сравниваем
 * через String(...) — как isDeleted в афише.
 */
export const isPushkinEvent = (event: Pick<Event, 'isPushkin'>) =>
  String(event.isPushkin).toLowerCase() === 'true';

/**
 * Строка про покупку билета по Пушкинской карте.
 * Раньше бэкенд дописывал её в описание события; теперь текст формирует сайт
 * и показывает только на странице «Пушкинская карта».
 */
export const PUSHKIN_TICKET_TEXT
  = 'На это событие можно купить билет по Пушкинской карте.';

/** Текст про Пушкинскую карту: только у событий с isPushkin */
export const pushkinTicketText = (event: Pick<Event, 'isPushkin'>) =>
  isPushkinEvent(event) ? PUSHKIN_TICKET_TEXT : '';
