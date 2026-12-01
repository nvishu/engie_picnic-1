/* ============================================================
   ENGIE Annual Picnic — app.js
   ============================================================ */

(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const C = CONFIG;

  const IDS = [
    'empId',
    'name',
    'mobile',
    'gender',
    'route',
    'pickup',
    'food',
    'shift',
    'days'
  ];

  let data = [];
  let filter = 'All';

  /* ---------------- Safe text helpers ---------------- */

  const esc = value =>
    String(value).replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char]));

  const initials = name =>
    String(name)
      .trim()
      .split(/\s+/)
      .map(word => word[0])
      .slice(0, 2)
      .join('')
      .toUpperCase() || '?';

  const hue = value =>
    [...String(value)].reduce(
      (total, char) => total + char.charCodeAt(0) * 7,
      0
    ) % 360;

  function toast(message, isError = false) {
    const element = $('toast');

    element.textContent = message;
    element.className = 'toast show' + (isError ? ' err' : '');

    clearTimeout(toast.timer);

    toast.timer = setTimeout(() => {
      element.className = 'toast';
    }, 4000);
  }

  /* ---------------- Dropdowns ---------------- */

  function fill(id, options, placeholder) {
    const select = $(id);

    select.replaceChildren();

    const first = document.createElement('option');
    first.value = '';
    first.textContent = placeholder;
    first.disabled = true;
    first.selected = true;
    select.appendChild(first);

    options.forEach(value => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = value;
      select.appendChild(option);
    });
  }

  fill('gender', C.gender, 'Select gender');
  fill('route', C.routes, 'Select route');
  fill('food', C.food, 'Select food');

  fill(
    'shift',
    C.extra1.options,
    'Select ' + C.extra1.label.toLowerCase()
  );

  fill(
    'days',
    C.extra2.options,
    'Select ' + C.extra2.label.toLowerCase()
  );

  function updatePickupOptions() {
    const route = $('route').value;
    const options = C.pickupsByRoute[route] || [];
    const pickup = $('pickup');

    fill(
      'pickup',
      options,
      route ? 'Select pickup point' : 'Select a route first'
    );

    pickup.disabled = options.length === 0;
    pickup.closest('.input').classList.remove('bad');

    updateProgress();
  }

  $('route').addEventListener('change', updatePickupOptions);

  $('l1').textContent = C.extra1.label;
  $('h1').textContent = C.extra1.label;

  $('l2').textContent = C.extra2.label;
  $('h2').textContent = C.extra2.label;

  document.title = C.event.name + ' · Registration';

  /* ---------------- Hero information ---------------- */

  const metaBits = [];

  if (C.event.date) {
    metaBits.push(
      `<span>
        <svg class="ico" viewBox="0 0 24 24">
          <use href="#i-calendar"></use>
        </svg>
        ${esc(C.event.date)}
      </span>`
    );
  }

  if (C.event.venue) {
    metaBits.push(
      `<span>
        <svg class="ico" viewBox="0 0 24 24">
          <use href="#i-pin"></use>
        </svg>
        ${esc(C.event.venue)}
      </span>`
    );
  }

  metaBits.push(
    `<span>
      <svg class="ico" viewBox="0 0 24 24">
        <use href="#i-bus"></use>
      </svg>
      ${esc(C.routes.join(' · '))} routes
    </span>`
  );

  $('meta').innerHTML = metaBits.join('');
  $('passDate').textContent = C.event.date || 'TBA';
  $('passRoutes').textContent = C.routes.join(' · ');

  /*
   * The original "next seat" is only a registration count,
   * not an actual allocated seat. Avoid presenting it as one.
   */
  $('passSeat').textContent = 'Not assigned';

  /* ---------------- Progress ---------------- */

  function updateProgress() {
    const completed = IDS.filter(id => $(id).value.trim()).length;

    $('progLabel').textContent =
      `${completed} of ${IDS.length} complete`;

    $('progBar').style.width =
      `${(completed / IDS.length) * 100}%`;
  }

  IDS.forEach(id => {
    const element = $(id);

    const clearError = () => {
      element.closest('.input').classList.remove('bad');
      element.removeAttribute('aria-invalid');
      updateProgress();
    };

    element.addEventListener('input', clearError);
    element.addEventListener('change', clearError);
  });

  $('mobile').addEventListener('input', event => {
    event.target.value = event.target.value.replace(/\D/g, '');
  });

  updatePickupOptions();

  /* ---------------- Statistics ---------------- */

  const STAT_COLORS = [
    '#22d3ee',
    '#4f8cff',
    '#ffc247',
    '#34d399',
    '#ff6b81',
    '#8b7cff'
  ];

  function stats() {
    const items = [
      { label: 'Total registered', value: data.length },
      ...C.routes.map(route => ({
        label: `${route} route`,
        value: data.filter(row => row.route === route).length
      })),
      ...C.food.map(food => ({
        label: `${food} meals`,
        value: data.filter(row => row.food === food).length
      }))
    ];

    $('stats').innerHTML = items.map((item, index) => `
      <div
        class="stat"
        style="--c:${STAT_COLORS[index % STAT_COLORS.length]}"
      >
        <b>${item.value}</b>
        <span>${esc(item.label)}</span>
      </div>
    `).join('');
  }

  /* ---------------- Registration table ---------------- */

  function render(newId) {
    const query = $('search').value.trim().toLowerCase();

    const list = data.filter(row => {
      const matchesRoute = filter === 'All' || row.route === filter;
      const matchesSearch = Object.values(row)
        .join(' ')
        .toLowerCase()
        .includes(query);

      return matchesRoute && matchesSearch;
    });

    $('count').textContent = data.length;
    $('empty').style.display = list.length ? 'none' : 'flex';

    const emptyTitle = $('empty').querySelector('b');
    const emptyDescription = $('empty').querySelector('span');

    if (data.length === 0) {
      emptyTitle.textContent = 'No registrations yet';
      emptyDescription.textContent =
        'Be the first one in — new entries appear here after registration.';
    } else {
      emptyTitle.textContent = 'No matching registrations';
      emptyDescription.textContent =
        'Try another search term or route filter.';
    }

    $('rows').innerHTML = list.map((row, index) => {
      const routeIndex =
        Math.max(0, C.routes.indexOf(row.route)) % 3;

      const foodIndex =
        Math.max(0, C.food.indexOf(row.food)) % 2;

      return `
        <tr class="${row.empId === newId ? 'new' : ''}">
          <td class="num">${index + 1}</td>

          <td>
            <div class="emp">
              <i style="background:hsl(${hue(row.name)} 62% 44%)">
                ${esc(initials(row.name))}
              </i>
              <div>
                <b>${esc(row.name)}</b>
                <small>ID ${esc(row.empId)}</small>
              </div>
            </div>
          </td>

          <td>${esc(row.mobile)}</td>
          <td>${esc(row.gender)}</td>
          <td>
            <span class="tag r${routeIndex}">
              ${esc(row.route)}
            </span>
          </td>
          <td>${esc(row.pickup)}</td>
          <td>
            <span class="tag f${foodIndex}">
              ${esc(row.food)}
            </span>
          </td>
          <td>${esc(row.shift)}</td>
          <td>${esc(row.days)}</td>
          <td class="num">${esc(row.time)}</td>
        </tr>
      `;
    }).join('');
  }

  /* ---------------- Load data ---------------- */

  async function load(newId) {
    try {
      const response = await fetch('/api/registrations', {
        headers: { Accept: 'application/json' },
        cache: 'no-store'
      });

      if (!response.ok) {
        throw new Error('Unable to load registrations.');
      }

      const result = await response.json();

      if (!Array.isArray(result)) {
        throw new Error('Unexpected server response.');
      }

      data = result;

      stats();
      render(newId);

      $('passCount').textContent =
        `${data.length} employee${data.length === 1 ? '' : 's'} registered`;

      return true;
    } catch {
      toast(
        'Cannot load registrations. Check that the Node server is running.',
        true
      );

      return false;
    }
  }

  /* ---------------- Filters ---------------- */

  $('chips').replaceChildren();

  ['All', ...C.routes].forEach(name => {
    const button = document.createElement('button');

    button.type = 'button';
    button.className = 'chip' + (name === 'All' ? ' on' : '');
    button.textContent = name;
    button.setAttribute('aria-pressed', String(name === 'All'));

    $('chips').appendChild(button);
  });

  $('chips').addEventListener('click', event => {
    const chip = event.target.closest('.chip');

    if (!chip) return;

    filter = chip.textContent;

    [...$('chips').children].forEach(button => {
      const selected = button === chip;

      button.classList.toggle('on', selected);
      button.setAttribute('aria-pressed', String(selected));
    });

    render();
  });

  $('search').addEventListener('input', () => render());

  /* ---------------- CSV export ---------------- */

  function safeExportCell(value) {
    let text = String(value ?? '');

    /*
     * Also protect exports containing older records that may
     * have been saved before server-side validation existed.
     */
    if (/^[\s]*[=+\-@]/.test(text)) {
      text = "'" + text;
    }

    return '"' + text.replace(/"/g, '""') + '"';
  }

  $('export').addEventListener('click', () => {
    const header = [
      'Registered at',
      'Emp ID',
      'Name',
      'Mobile',
      'Gender',
      'Route',
      'Pickup',
      'Food',
      C.extra1.label,
      C.extra2.label
    ];

    const rows = [
      header,
      ...data.map(row => [
        row.time,
        row.empId,
        row.name,
        row.mobile,
        row.gender,
        row.route,
        row.pickup,
        row.food,
        row.shift,
        row.days
      ])
    ];

    const csv = rows
      .map(row => row.map(safeExportCell).join(','))
      .join('\r\n');

    const blob = new Blob(
      ['\uFEFF', csv],
      { type: 'text/csv;charset=utf-8' }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download = 'engie-picnic-registrations.csv';

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 4000);

    toast('CSV downloaded.');
  });

  /* ---------------- Reveal cards ---------------- */

  const revealElements = document.querySelectorAll('.reveal');

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });

    revealElements.forEach(element => observer.observe(element));
  } else {
    revealElements.forEach(element => element.classList.add('in'));
  }

  /* ---------------- Form submission ---------------- */

  const form = $('form');
  const button = $('submit');
  const message = $('msg');

  function markBad(id) {
    const element = $(id);

    element.closest('.input').classList.add('bad');
    element.setAttribute('aria-invalid', 'true');
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();

    if (button.disabled) return;

    message.textContent = '';

    const values = {};
    const missing = [];

    IDS.forEach(id => {
      values[id] = $(id).value.trim();

      if (!values[id]) {
        missing.push(id);
      }
    });

    if (missing.length) {
      missing.forEach(markBad);

      message.textContent = 'Please fill in every field.';
      $(missing[0]).focus();
      return;
    }

    if (!/^[6-9]\d{9}$/.test(values.mobile)) {
      markBad('mobile');
      message.textContent = 'Enter a valid 10-digit mobile number.';
      $('mobile').focus();
      return;
    }

    const allowedPickups = C.pickupsByRoute[values.route] || [];

    if (!allowedPickups.includes(values.pickup)) {
      markBad('pickup');
      message.textContent =
        'Choose a pickup location for the selected route.';
      $('pickup').focus();
      return;
    }

    button.disabled = true;
    button.classList.add('loading');

    try {
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(values)
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok) {
        message.textContent =
          result.error || `Server error (${response.status}).`;

        if (response.status === 409) {
          markBad('empId');
          $('empId').focus();
        }

        return;
      }

      button.classList.remove('loading');
      button.classList.add('done');

      toast('Registration saved successfully.');

      form.reset();
      IDS.forEach(id => {
        $(id).closest('.input').classList.remove('bad');
        $(id).removeAttribute('aria-invalid');
      });

      updatePickupOptions();

      await load(values.empId);
    } catch {
      message.textContent =
        'Cannot reach the server. Check that it is running before retrying.';
    } finally {
      button.classList.remove('loading');

      if (button.classList.contains('done')) {
        setTimeout(() => {
          button.classList.remove('done');
          button.disabled = false;
        }, 1500);
      } else {
        button.disabled = false;
      }
    }
  });

  /* ---------------- Start ---------------- */

  load();
})();
