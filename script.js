/* Sorts one flat list of product cards into a clear library.
   Title code:  [Type|Topic|Level|Minutes] Course name
   Type:        F flagship, S short course, M membership club, C community
   Only the type is required. A title without a valid code goes to "More courses". */
(function () {
  'use strict';

  /* Everything that depends on the site's theme sits here. */
  var CONFIG = {
    list: '#product-list',
    card: '.product',
    title: '.product-title',
    link: '.product-link',
    image: '.product-image',
    text: '.product-description',
    progress: '.product-progress',
    communityLink: '#sample-note', /* on a live Kajabi site: /products/communities */
    lengths: [
      { id: 'up-to-30', label: 'Up to 30 minutes', test: function (m) { return m <= 30; } },
      { id: '31-to-60', label: '31 to 60 minutes', test: function (m) { return m > 30 && m <= 60; } },
      { id: 'over-60', label: 'Over 60 minutes', test: function (m) { return m > 60; } }
    ],
    levels: ['Beginner', 'Intermediate', 'Advanced']
  };

  var FILTERS = [
    { key: 'topic', label: 'Topic', any: 'All topics' },
    { key: 'level', label: 'Level', any: 'All levels' },
    { key: 'length', label: 'Length', any: 'Any length' }
  ];

  function slug(text) {
    return text.toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
  }

  function parseTitle(raw) {
    var title = raw.replace(/\s+/g, ' ').trim();
    var match = title.match(/^\[\s*([FSMC])\s*((?:\|[^\]]*)?)\]\s*(\S.*)$/i);
    if (!match) return { type: 'X', name: title, topic: '', level: '', minutes: 0 };
    var parts = match[2].split('|').slice(1).map(function (p) { return p.trim(); });
    return {
      type: match[1].toUpperCase(),
      name: match[3],
      topic: parts[0] || '',
      level: parts[1] || '',
      minutes: parseInt(parts[2], 10) || 0
    };
  }

  window.readCourseTitle = parseTitle; /* SAMPLE ONLY: used by the naming part below */

  function readCard(card) {
    var get = function (selector) { return card.querySelector(selector); };
    var text = function (selector) { var n = get(selector); return n ? n.textContent.trim() : ''; };
    /* The Liquid version prints the clean title and keeps the full one in data-title. */
    var item = parseTitle(card.getAttribute('data-title') || text(CONFIG.title));
    var link = get(CONFIG.link);
    var image = get(CONFIG.image);
    var percent = text(CONFIG.progress).match(/\d+/);
    item.href = link ? link.getAttribute('href') : '';
    item.image = image ? image.getAttribute('src') : '';
    item.text = text(CONFIG.text);
    item.progress = percent ? Math.min(100, Number(percent[0])) : 0;
    var length = item.minutes && CONFIG.lengths.find(function (l) { return l.test(item.minutes); });
    item.values = { topic: slug(item.topic), level: slug(item.level), length: length ? length.id : '' };
    return item;
  }

  /* Small helper: text always goes in as text, never as HTML. */
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (key) {
      if (key === 'text') node.textContent = attrs[key];
      else node.setAttribute(key, attrs[key]);
    });
    (children || []).forEach(function (child) { if (child) node.appendChild(child); });
    return node;
  }

  function plural(n, word) { return n + ' ' + word + (n === 1 ? '' : 's'); }

  function progressLine(item) {
    if (!item.progress) return null;
    if (item.progress === 100) return el('p', { class: 'done', text: 'Completed' });
    var fill = el('span', {});
    fill.style.width = item.progress + '%';
    return el('div', { class: 'progress' }, [
      el('span', { class: 'track', 'aria-hidden': 'true' }, [fill]),
      el('span', { text: item.progress + '% complete' })
    ]);
  }

  function courseCard(item, kind) {
    var facts = [item.topic, kind === 'short' ? item.level : '', item.minutes ? item.minutes + '\u00a0min' : ''].filter(Boolean).join(', ');
    return el('article', { class: 'card card-' + kind }, [
      item.image ? el('img', { src: item.image, alt: '', width: '640', height: '400' }) : el('span', { class: 'no-image' }),
      el('div', { class: 'card-body' }, [
        el('h3', {}, [el('a', { href: item.href, text: item.name })]),
        facts ? el('p', { class: 'facts', text: facts }) : null,
        kind !== 'short' && item.text ? el('p', { class: 'text', text: item.text }) : null,
        progressLine(item)
      ])
    ]);
  }

  function section(id, title, intro, children) {
    return el('section', { id: id, class: 'group group-' + id, 'aria-labelledby': id + '-title', tabindex: '-1' }, [
      el('div', { class: 'wrap' }, [
        el('div', { class: 'group-head' }, [
          el('h2', { id: id + '-title', text: title }),
          intro ? el('p', { text: intro }) : null
        ])
      ].concat(children))
    ]);
  }

  function cards(items, kind) {
    return el('div', { class: 'cards cards-' + kind }, items.map(function (i) { return courseCard(i, kind); }));
  }

  function continueSection(items) {
    var started = items.filter(function (i) { return i.progress > 0 && i.progress < 100; })
      .sort(function (a, b) { return b.progress - a.progress; }).slice(0, 3);
    if (!started.length) return null;
    return section('continue', 'Continue where you left off', '', [
      el('div', { class: 'continue-list' }, started.map(function (item) {
        return el('article', { class: 'resume' }, [
          item.image ? el('img', { src: item.image, alt: '', width: '640', height: '400' }) : null,
          el('div', {}, [
            el('h3', { text: item.name }),
            progressLine(item),
            el('a', { class: 'button', href: item.href, 'aria-label': 'Continue ' + item.name, 'data-name': item.name, text: 'Continue' })
          ])
        ]);
      }))
    ]);
  }

  function communitySection(groups) {
    var names = groups.map(function (g) { return g.name.replace(/^community\s*:\s*/i, ''); });
    return section('community', 'Community', '', [
      el('div', { class: 'community' }, [
        el('div', {}, [
          el('p', { class: 'lead', text: 'Ask a question, share your work and meet the others.' }),
          el('p', { text: (names.length > 1 ? 'One door to all ' + names.length + ' of your groups: ' : 'Your group: ') + names.join(', ') + '.' })
        ]),
        el('a', { class: 'button button-light', href: CONFIG.communityLink, 'data-name': 'the community', text: 'Open the community' })
      ])
    ]);
  }

  function shortSection(items) {
    var state = {};
    var selects = {};
    var options = {
      topic: [], level: [],
      length: CONFIG.lengths.map(function (l) { return { id: l.id, label: l.label }; })
    };
    ['topic', 'level'].forEach(function (key) {
      items.forEach(function (item) {
        var id = item.values[key];
        if (id && !options[key].some(function (o) { return o.id === id; })) options[key].push({ id: id, label: item[key] });
      });
    });
    options.topic.sort(function (a, b) { return a.label.localeCompare(b.label); });
    var rank = function (o) { var i = CONFIG.levels.map(slug).indexOf(o.id); return i < 0 ? 99 : i; };
    options.level.sort(function (a, b) { return rank(a) - rank(b); });

    var form = el('form', { class: 'filters', 'aria-label': 'Filter short courses' }, FILTERS.map(function (f) {
      selects[f.key] = el('select', { id: 'filter-' + f.key, name: f.key },
        [el('option', { value: '', text: f.any })].concat(options[f.key].map(function (o) {
          return el('option', { value: o.id, text: o.label });
        })));
      return el('div', { class: 'filter' }, [el('label', { for: 'filter-' + f.key, text: f.label }), selects[f.key]]);
    }));
    var count = el('p', { class: 'count', role: 'status' });
    var clear = el('button', { type: 'button', class: 'clear', text: 'Clear filters' });
    var grid = cards(items, 'short');
    var nodes = Array.prototype.slice.call(grid.children);
    var emptyClear = el('button', { type: 'button', class: 'button', text: 'Show all short courses' });
    var empty = el('div', { class: 'empty' }, [
      el('h3', { text: 'No short course fits all three choices' }),
      el('p', { text: 'Try another length or level, or start again with the full list.' }),
      emptyClear
    ]);

    function fits(item, except) {
      return FILTERS.every(function (f) { return f.key === except || !state[f.key] || item.values[f.key] === state[f.key]; });
    }

    function render() {
      var shown = 0;
      items.forEach(function (item, i) {
        var ok = fits(item);
        nodes[i].hidden = !ok;
        if (ok) shown++;
      });
      FILTERS.forEach(function (f) {
        selects[f.key].value = state[f.key];
        options[f.key].forEach(function (o, i) {
          var n = items.filter(function (item) { return fits(item, f.key) && item.values[f.key] === o.id; }).length;
          selects[f.key].options[i + 1].textContent = o.label + ' (' + n + ')';
        });
      });
      var active = FILTERS.some(function (f) { return state[f.key]; });
      count.textContent = active ? shown + ' of ' + plural(items.length, 'short course') : plural(items.length, 'short course');
      clear.hidden = !active || !shown;
      empty.hidden = shown > 0;
      grid.hidden = !shown;
    }

    /* The address holds the filters, so a view can be bookmarked or shared. */
    function readAddress() {
      var params = new URLSearchParams(location.search);
      FILTERS.forEach(function (f) {
        var value = params.get(f.key) || '';
        state[f.key] = options[f.key].some(function (o) { return o.id === value; }) ? value : '';
      });
      render();
    }

    function writeAddress() {
      var url = new URL(location.href);
      FILTERS.forEach(function (f) {
        if (state[f.key]) url.searchParams.set(f.key, state[f.key]);
        else url.searchParams.delete(f.key);
      });
      try { history.pushState(null, '', url); } catch (e) { /* filters still work without it */ }
    }

    function reset() {
      FILTERS.forEach(function (f) { state[f.key] = ''; });
      writeAddress();
      render();
      selects.topic.focus();
    }

    form.addEventListener('submit', function (e) { e.preventDefault(); });
    form.addEventListener('change', function (e) {
      state[e.target.name] = e.target.value;
      writeAddress();
      render();
    });
    clear.addEventListener('click', reset);
    emptyClear.addEventListener('click', reset);
    window.addEventListener('popstate', readAddress);
    readAddress();

    return section('short', 'Short Courses', 'One sitting, one skill.', [
      form, el('div', { class: 'result-line' }, [count, clear]), grid, empty
    ]);
  }

  function build() {
    var list = document.querySelector(CONFIG.list);
    var target = document.getElementById('sorted-library');
    var items = Array.prototype.map.call(list.querySelectorAll(CONFIG.card), readCard);
    if (!items.length) return;
    var of = function (type) { return items.filter(function (i) { return i.type === type; }); };
    var courses = items.filter(function (i) { return i.type !== 'C'; });

    var parts = [
      ['F', 'flagship', 'Flagship Courses', function (x) { return section('flagship', 'Flagship Courses', 'Longer courses to work through over several weeks.', [cards(x, 'flagship')]); }],
      ['S', 'short', 'Short Courses', shortSection],
      ['M', 'club', 'Membership Club', function (x) { return section('club', 'Membership Club', 'New every month, included in your membership.', [cards(x, 'club')]); }],
      ['C', 'community', 'Community', communitySection],
      ['X', 'more', 'More courses', function (x) { return section('more', 'More courses', '', [cards(x, 'more')]); }]
    ].filter(function (p) { return of(p[0]).length; });

    var jump = el('nav', { class: 'jump', 'aria-label': 'Library sections' }, [
      el('div', { class: 'wrap' }, parts.map(function (p) {
        return el('a', { href: '#' + p[1] }, [
          document.createTextNode(p[2]),
          p[0] === 'C' ? null : el('span', { text: String(of(p[0]).length), 'aria-label': plural(of(p[0]).length, 'course') })
        ]);
      }))
    ]);

    var out = document.createDocumentFragment();
    [jump, continueSection(courses)].concat(parts.map(function (p) { return p[3](of(p[0])); }))
      .forEach(function (node) { if (node) out.appendChild(node); });

    /* Swap only when every course is really there. */
    if (out.querySelectorAll('.card').length !== courses.length) throw new Error('A course is missing, keeping the plain list');
    target.replaceChildren(out);
    target.hidden = false;
    list.hidden = true;
    document.getElementById('summary').textContent = plural(courses.length, 'course') + (of('C').length ? ' and one community.' : '.');
    if (location.hash.length > 1) {
      var goal = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (goal && target.contains(goal)) goal.scrollIntoView();
    }
  }

  try { build(); } catch (error) {
    document.querySelector(CONFIG.list).hidden = false;
    document.getElementById('sorted-library').hidden = true;
    if (window.console) console.warn('Library sorting skipped:', error.message);
  }
})();

/* SAMPLE ONLY, not part of the live version:
   the switch to the plain list, and a note instead of a real course page. */
(function () {
  'use strict';
  var sorted = document.getElementById('sorted-library');
  var plain = document.getElementById('product-list');
  var compare = document.getElementById('compare');
  var dialog = document.getElementById('sample-dialog');
  if (sorted.hidden) return;
  compare.hidden = false;

  /* The naming part uses the same reader as the library itself. */
  var byId = function (id) { return document.getElementById(id); };
  var input = byId('naming-input');
  var places = { F: 'Flagship Courses', S: 'Short Courses', M: 'Membership Club', C: 'Community', X: 'More courses' };
  function showPlace() {
    var course = window.readCourseTitle(input.value);
    var facts = [course.topic, course.level, course.minutes ? course.minutes + ' min' : ''].filter(Boolean).join(', ');
    var empty = !input.value.trim();
    byId('naming-section').textContent = empty ? 'Type a title first' : places[course.type];
    byId('naming-name').textContent = course.name;
    byId('naming-facts').textContent = facts;
    byId('naming-note').textContent = empty ? '' : {
      F: 'F stands for flagship. The topic is optional.',
      S: facts ? 'Topic, level and minutes feed the three filters. A new topic adds itself to the list.' : 'Add topic, level and minutes, and the three filters pick them up.',
      M: 'M stands for membership club. One letter is enough.',
      C: 'It gets no card of its own. All groups share one community link.',
      X: 'No valid code, so it still shows here and nothing gets lost.'
    }[course.type];
    Array.prototype.forEach.call(byId('naming-examples').children, function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.title === input.value));
    });
  }
  input.addEventListener('input', showPlace);
  byId('naming-examples').addEventListener('click', function (e) {
    if (!e.target.dataset.title) return;
    input.value = e.target.dataset.title;
    showPlace();
  });
  byId('naming').hidden = false;
  byId('naming-link').hidden = false;
  showPlace();
  if (location.hash === '#naming') byId('naming').scrollIntoView();

  compare.addEventListener('click', function () {
    var showPlain = plain.hidden;
    plain.hidden = !showPlain;
    sorted.hidden = showPlain;
    compare.textContent = showPlain ? 'Show the sorted library' : 'Show the plain list';
    compare.setAttribute('aria-pressed', String(showPlain));
    window.scrollTo(0, 0);
  });
  document.addEventListener('click', function (e) {
    var link = e.target.closest('a[href="#sample-note"]');
    if (!link || !dialog.showModal) return;
    e.preventDefault();
    var name = link.dataset.name || link.textContent.trim();
    var community = name === 'the community';
    document.getElementById('sample-dialog-title').textContent = community ? 'One link to the community' : name;
    document.getElementById('sample-dialog-text').textContent = community
      ? 'On a live site this opens the community once, for every group the learner belongs to.'
      : 'On a live site this opens the course. The sample stops here.';
    dialog.showModal();
  });
})();
