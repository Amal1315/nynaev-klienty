// Вариант 1. Постоянные клиенты магазина.
// Условие: вывести покупателей со скидкой 5 %.

'use strict';

/* Класс отвечает только за данные: хранит, ищет, меняет */
class ClientBook {
  constructor(storageName) {
    this.storageName = storageName;
    const text = localStorage.getItem(storageName);
    this.clients = text ? JSON.parse(text) : ClientBook.examples();
  }

  static examples() {
    const rows = [
      ['Алиев Мурат Османович', 'Черкесск, ул. Ленина, 48, кв. 12', 5],
      ['Белова Ирина Викторовна', 'Черкесск, ул. Кавказская, 19, кв. 3', 10],
      ['Герюгов Азамат Юсуфович', 'Усть-Джегута, ул. Богатырёва, 7', 3],
      ['Дудова Марьям Ибрагимовна', 'Карачаевск, ул. Мира, 25, кв. 40', 5],
      ['Захаров Олег Петрович', 'Черкесск, пр. Ленина, 111, кв. 8', 15],
      ['Койчуева Асият Магомедовна', 'Черкесск, ул. Октябрьская, 301', 5],
      ['Лысенко Анна Дмитриевна', 'Невинномысск, ул. Гагарина, 14, кв. 77', 7],
      ['Огузов Рамазан Алиевич', 'посёлок Кавказский, ул. Садовая, 2', 10],
      ['Петренко Светлана Юрьевна', 'Черкесск, ул. Космонавтов, 33, кв. 21', 5],
      ['Тебуев Шамиль Борисович', 'Теберда, ул. Лесная, 9', 3]
    ];
    return rows.map(([fio, address, discount], i) => ({ id: i + 1, fio, address, discount }));
  }

  save() {
    localStorage.setItem(this.storageName, JSON.stringify(this.clients));
  }

  get(id) {
    return this.clients.find(client => client.id === id);
  }

  add(data) {
    const lastId = this.clients.reduce((max, client) => Math.max(max, client.id), 0);
    this.clients.push({ id: lastId + 1, ...data });
    this.save();
  }

  update(id, data) {
    Object.assign(this.get(id), data);
    this.save();
  }

  remove(id) {
    const client = this.get(id);
    this.clients = this.clients.filter(item => item !== client);
    this.save();
    return client;
  }

  putBack(client) {
    this.clients.push(client);
    this.save();
  }

  // Какие скидки вообще есть в списке (для кнопок фильтра)
  discounts() {
    return [...new Set(this.clients.map(client => client.discount))].sort((a, b) => a - b);
  }

  // discount = null означает «все клиенты»
  select({ discount, query, order }) {
    const words = query.toLowerCase();
    const result = this.clients.filter(client =>
      (discount === null || client.discount === discount) &&
      (client.fio + ' ' + client.address).toLowerCase().includes(words));

    if (order === 'discount') result.sort((a, b) => b.discount - a.discount || a.fio.localeCompare(b.fio, 'ru'));
    else result.sort((a, b) => a.fio.localeCompare(b.fio, 'ru'));
    return result;
  }

  restore() {
    this.clients = ClientBook.examples();
    this.save();
  }
}

/* Дальше всё, что связано с экраном */
const book = new ClientBook('nynaev.clients');
const view = { discount: null, query: '', order: 'fio' };
let editingId = 0;       // 0 значит «добавляем нового»
let deleted = null;      // последний удалённый клиент
let toastTimer = 0;

const main = document.querySelector('#cards');
const nav = document.querySelector('#discounts');
const dialog = document.querySelector('#editor');
const form = dialog.querySelector('form');
const toast = document.querySelector('#toast');

function clientsWord(n) {
  const two = n % 100, one = n % 10;
  if (two > 10 && two < 20) return 'клиентов';
  if (one === 1) return 'клиент';
  return one > 1 && one < 5 ? 'клиента' : 'клиентов';
}

function show() {
  // Кнопки скидок. 5 % есть всегда, потому что это условие задания
  const values = [...new Set([5, ...book.discounts()])].sort((a, b) => a - b);
  nav.innerHTML = '';
  for (const value of [null, ...values]) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.discount = value ?? '';
    button.textContent = value === null ? 'Все' : value + '%';
    button.setAttribute('aria-pressed', String(view.discount === value));
    nav.append(button);
  }

  // Карточки
  const clients = book.select(view);
  const template = document.querySelector('#card');
  main.innerHTML = '';
  for (const client of clients) {
    const card = template.content.cloneNode(true);
    card.querySelector('article').dataset.id = client.id;
    card.querySelector('b').textContent = client.discount + '%';
    card.querySelector('h2').textContent = client.fio;
    card.querySelector('p').textContent = client.address;
    main.append(card);
  }
  if (!clients.length) {
    const text = document.createElement('p');
    text.textContent = 'Таких клиентов нет. Выберите другую скидку или измените поиск.';
    main.append(text);
  }

  document.querySelector('#found').textContent = `${clients.length} ${clientsWord(clients.length)}`;
  document.querySelector('#order').textContent =
    view.order === 'fio' ? 'Сначала по алфавиту' : 'Сначала большая скидка';
}

function openEditor(client) {
  editingId = client ? client.id : 0;
  form.reset();
  form.querySelector('h2').textContent = client ? 'Изменить клиента' : 'Новый клиент';
  form.fio.value = client ? client.fio : '';
  form.address.value = client ? client.address : '';
  form.discount.value = client ? client.discount : 5;
  dialog.showModal();
}

function showToast(client) {
  deleted = client;
  toast.querySelector('span').textContent = `Удалён: ${client.fio.split(' ')[0]}`;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 6000);
}

/* Один обработчик на все кнопки: что делать, написано в data-action */
document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;

  if (button.dataset.discount !== undefined) {
    view.discount = button.dataset.discount === '' ? null : Number(button.dataset.discount);
    show();
    return;
  }

  if (button.dataset.step) {
    const next = Number(form.discount.value) + Number(button.dataset.step);
    form.discount.value = Math.min(50, Math.max(1, next));
    return;
  }

  const id = Number(button.closest('article')?.dataset.id);

  switch (button.dataset.action) {
    case 'add':     openEditor(null); break;
    case 'edit':    openEditor(book.get(id)); break;
    case 'close':   dialog.close(); break;
    case 'delete':  showToast(book.remove(id)); show(); break;
    case 'undo':    book.putBack(deleted); toast.hidden = true; show(); break;
    case 'order':   view.order = view.order === 'fio' ? 'discount' : 'fio'; show(); break;
    case 'restore':
      if (confirm('Вернуть список с примерами? Ваши изменения пропадут.')) { book.restore(); show(); }
      break;
  }
});

form.addEventListener('submit', () => {
  const data = {
    fio: form.fio.value.trim(),
    address: form.address.value.trim(),
    discount: Number(form.discount.value)
  };
  if (editingId) book.update(editingId, data);
  else book.add(data);
  show();
});

document.querySelector('#query').addEventListener('input', event => {
  view.query = event.target.value.trim();
  show();
});

show();
if (navigator.serviceWorker) navigator.serviceWorker.register('sw.js');
