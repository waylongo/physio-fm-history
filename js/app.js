'use strict';

const byId = id => document.getElementById(id);
const timeline = byId('timeline');
const topic = byId('topic');
const search = byId('search');
const records = new Map();

function element(tag, text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

function anchor(text, href) {
  const link = element('a', text);
  link.href = href;
  return link;
}

function renderEntry(entry, names) {
  const row = byId('entry-template').content.firstElementChild.cloneNode(true);
  row.id = entry.id;
  const time = row.querySelector('time');
  time.dateTime = entry.date;
  time.textContent = entry.date.replace('-', '.');
  row.querySelector('.entry-name').textContent = entry.name + ' · ' + entry.topic;
  row.querySelector('strong').textContent = entry.title;
  row.querySelector('.method').textContent = entry.method;
  row.querySelector('.reading span').textContent = entry.reading;
  const sources = row.querySelector('.sources');
  sources.append(anchor(entry.source + ' ↗', entry.url));
  if (entry.extra) sources.append(anchor(entry.extra.label + ' ↗', entry.extra.url));
  const related = row.querySelector('.related');
  for (const id of entry.related) related.append(anchor(names.get(id), '#' + id));
  related.hidden = !entry.related.length;

  const searchable = [entry.date, entry.topic, entry.name, entry.title, entry.method, entry.reading, entry.source];
  records.set(entry.id, { row, topic: entry.topic, text: searchable.join(' ').toLowerCase() });
  return row;
}

function applyFilters() {
  const query = search.value.trim().toLowerCase();
  let count = 0;
  for (const { row, topic: category, text } of records.values()) {
    row.hidden = (topic.value !== '' && category !== topic.value) || !text.includes(query);
    if (!row.hidden) count++;
    if (row.hidden && row.open) {
      row.open = false;
      if (location.hash === '#' + row.id) history.replaceState(null, '', location.pathname + location.search);
    }
  }
  for (const section of timeline.children) {
    section.hidden = !section.querySelector('.entry:not([hidden])');
    byId('link-' + section.id).hidden = section.hidden;
  }
  byId('count').textContent = count + ' / ' + records.size + ' 项';
  byId('empty').hidden = count !== 0;
}

function resetFilters() {
  search.value = '';
  topic.value = '';
  topic.dispatchEvent(new Event('change'));
}

function showHash() {
  const target = document.getElementById(location.hash.slice(1));
  const current = timeline.querySelector('details[open]');
  if (current && current !== target) current.open = false;
  if (!target || !timeline.contains(target)) return;
  if (target.hidden) resetFilters();
  if (target.matches('details')) target.open = true;
  target.scrollIntoView({ block: 'start' });
}

async function init() {
  const response = await fetch('data/entries.json');
  if (!response.ok) throw new Error('HTTP ' + response.status);
  const { topics, periods } = await response.json();
  const names = new Map(periods.flatMap(p => p.entries.map(e => [e.id, e.name])));
  const guide = document.querySelector('.guide');
  const introduction = guide.textContent;
  for (const name of Object.keys(topics)) topic.add(new Option(name, name));
  topic.addEventListener('change', () => {
    guide.textContent = topics[topic.value] || introduction;
    applyFilters();
  });
  const wideScreen = matchMedia('(min-width: 801px)');
  const sizeMenu = () => { byId('period-menu').open = wideScreen.matches; };
  sizeMenu();
  wideScreen.addEventListener('change', sizeMenu);
  for (const period of periods) {
    const section = element('section', '');
    section.className = 'period';
    section.id = 'era-' + period.id;
    const link = anchor('', '#' + section.id);
    link.id = 'link-' + section.id;
    link.append(element('small', period.dates), element('span', period.title));
    byId('period-links').append(link);
    section.append(element('p', period.dates), element('h3', period.title));
    for (const entry of period.entries) section.append(renderEntry(entry, names));
    timeline.append(section);
  }
  byId('status').hidden = true;
  byId('sidebar').hidden = false;
  byId('filters').hidden = false;
  applyFilters();
  showHash();
}

search.addEventListener('input', applyFilters);
byId('reset').addEventListener('click', () => {
  resetFilters();
  search.focus();
});

// Native summary activation also works with Enter and Space.
timeline.addEventListener('click', event => {
  const summary = event.target.closest('summary');
  if (!summary) return;
  const row = summary.parentElement;
  history.pushState(null, '', row.open ? location.pathname + location.search : '#' + row.id);
});

document.addEventListener('keydown', event => {
  const current = timeline.querySelector('details[open]');
  if (event.key === 'Escape' && current) {
    current.open = false;
    current.querySelector('summary').focus();
    history.pushState(null, '', location.pathname + location.search);
  }
  if (!['ArrowDown', 'ArrowUp'].includes(event.key) || !event.target.matches('.entry > summary')) return;
  const items = [...timeline.querySelectorAll('details:not([hidden]) > summary')];
  const next = items[items.indexOf(event.target) + (event.key === 'ArrowDown' ? 1 : -1)];
  if (next) {
    event.preventDefault();
    next.focus();
  }
});

window.addEventListener('hashchange', showHash);
init().catch(error => {
  byId('status').textContent = '年谱未能载入，请刷新页面重试。';
  console.error(error);
});
