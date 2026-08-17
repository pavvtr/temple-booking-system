// ---- Simple state ----
let allEvents = [];
let currentEvent = null;
let currentDetailBooking = null;

// ---- View switching ----
function showView(viewName) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById(`view-${viewName}`).classList.add('active');

  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  const tabBtn = document.querySelector(`.tab-btn[data-view="${viewName}"]`);
  if (tabBtn) tabBtn.classList.add('active');
}

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const view = btn.dataset.view;
    showView(view);
    if (view === 'bookings') loadBookings();
  });
});

document.querySelectorAll('[data-back]').forEach(btn => {
  btn.addEventListener('click', () => showView(btn.dataset.back));
});

// ---- Load & render events ----
async function loadEvents() {
  const res = await fetch('/api/events');
  allEvents = await res.json();
  renderEvents(allEvents);
}

function renderEvents(list) {
  const container = document.getElementById('events-list');
  if (list.length === 0) {
    container.innerHTML = `<p class="empty-state">No temples match your search.</p>`;
    return;
  }
  container.innerHTML = list.map(e => `
    <div class="event-card" data-id="${e.id}">
      <h3>${escapeHtml(e.name)}</h3>
      <p class="loc">${escapeHtml(e.location)}</p>
      <p>${escapeHtml(e.description)}</p>
    </div>
  `).join('');

  container.querySelectorAll('.event-card').forEach(card => {
    card.addEventListener('click', () => openEventDetail(card.dataset.id));
  });
}

document.getElementById('event-search').addEventListener('input', (e) => {
  const q = e.target.value.toLowerCase();
  const filtered = allEvents.filter(ev =>
    ev.name.toLowerCase().includes(q) || ev.location.toLowerCase().includes(q)
  );
  renderEvents(filtered);
});

// ---- Event detail + booking form ----
async function openEventDetail(eventId) {
  const res = await fetch(`/api/events/${eventId}`);
  if (!res.ok) return;
  currentEvent = await res.json();

  document.getElementById('event-detail').innerHTML = `
    <div class="detail-head">
      <h2>${escapeHtml(currentEvent.name)}</h2>
      <p>${escapeHtml(currentEvent.location)}</p>
    </div>
  `;

  const dateSelect = document.getElementById('date-select');
  dateSelect.innerHTML = currentEvent.dates.map(d =>
    `<option value="${d.date}">${formatDate(d.date)}</option>`
  ).join('');

  populateSessions();
  dateSelect.onchange = populateSessions;

  document.getElementById('booking-form').reset();
  document.getElementById('form-message').textContent = '';
  showView('detail');
}

function populateSessions() {
  const date = document.getElementById('date-select').value;
  const dateEntry = currentEvent.dates.find(d => d.date === date);
  const sessionSelect = document.getElementById('session-select');

  sessionSelect.innerHTML = dateEntry.sessions.map(s => {
    const remaining = s.capacity - s.booked;
    const full = remaining <= 0;
    return `<option value="${s.id}" ${full ? 'disabled' : ''}>
      ${s.time} — ${full ? 'FULL' : remaining + ' spots left'}
    </option>`;
  }).join('');

  updateSessionNote();
  sessionSelect.onchange = updateSessionNote;
}

function updateSessionNote() {
  const date = document.getElementById('date-select').value;
  const sessionId = document.getElementById('session-select').value;
  const dateEntry = currentEvent.dates.find(d => d.date === date);
  const session = dateEntry.sessions.find(s => s.id === sessionId);
  const note = document.getElementById('session-note');
  if (session) {
    const remaining = session.capacity - session.booked;
    note.textContent = `Capacity: ${session.capacity} · ${remaining} spot(s) remaining`;
  }
}

// ---- Submit booking ----
document.getElementById('booking-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const msg = document.getElementById('form-message');
  msg.textContent = '';
  msg.className = 'form-message';

  const payload = {
    eventId: currentEvent.id,
    date: document.getElementById('date-select').value,
    sessionId: document.getElementById('session-select').value,
    visitorName: document.getElementById('visitor-name').value.trim(),
    contact: document.getElementById('visitor-contact').value.trim(),
    numVisitors: parseInt(document.getElementById('visitor-count').value, 10)
  };

  // Basic client-side validation
  if (!payload.visitorName) {
    return showFormMessage('Please enter a visitor name.', 'error');
  }
  if (!/^\d{10}$/.test(payload.contact)) {
    return showFormMessage('Please enter a valid 10-digit contact number.', 'error');
  }
  if (!payload.numVisitors || payload.numVisitors < 1) {
    return showFormMessage('Number of visitors must be at least 1.', 'error');
  }

  try {
    const res = await fetch('/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (!res.ok) {
      return showFormMessage(data.error || 'Something went wrong.', 'error');
    }

    showFormMessage(`Booking confirmed! Reference: ${data.booking.id}`, 'success');
    populateSessions(); // refresh remaining capacity
    setTimeout(() => { showView('bookings'); loadBookings(); }, 1200);
  } catch (err) {
    showFormMessage('Could not reach the server. Please try again.', 'error');
  }
});

function showFormMessage(text, type) {
  const msg = document.getElementById('form-message');
  msg.textContent = text;
  msg.className = `form-message ${type}`;
}

// ---- Bookings list ----
async function loadBookings() {
  const res = await fetch('/api/bookings');
  const bookings = await res.json();
  const container = document.getElementById('bookings-list');

  if (bookings.length === 0) {
    container.innerHTML = `<p class="empty-state">No bookings yet. Book a temple visit to see it here.</p>`;
    return;
  }

  container.innerHTML = bookings.slice().reverse().map(b => `
    <div class="booking-row" data-id="${b.id}">
      <div class="b-main">
        <strong>${escapeHtml(b.eventName)}</strong>
        <p>${formatDate(b.date)} · ${escapeHtml(b.sessionTime)} · ${b.numVisitors} visitor(s)</p>
      </div>
      <span class="status-badge status-${b.status}">${b.status}</span>
    </div>
  `).join('');

  container.querySelectorAll('.booking-row').forEach(row => {
    row.addEventListener('click', () => openBookingDetail(row.dataset.id));
  });
}

// ---- Booking detail (view / modify / cancel) ----
async function openBookingDetail(bookingId) {
  const res = await fetch(`/api/bookings/${bookingId}`);
  if (!res.ok) return;
  currentDetailBooking = await res.json();
  renderBookingDetail();
  showView('booking-detail');
}

function renderBookingDetail() {
  const b = currentDetailBooking;
  const cancelled = b.status === 'cancelled';

  document.getElementById('booking-detail').innerHTML = `
    <div class="detail-card">
      <span class="status-badge status-${b.status}">${b.status}</span>
      <dl>
        <dt>Temple</dt><dd>${escapeHtml(b.eventName)}</dd>
        <dt>Date</dt><dd>${formatDate(b.date)}</dd>
        <dt>Session</dt><dd>${escapeHtml(b.sessionTime)}</dd>
        <dt>Visitor</dt><dd>${escapeHtml(b.visitorName)}</dd>
        <dt>Contact</dt><dd>${escapeHtml(b.contact)}</dd>
        <dt>Number of visitors</dt><dd>${b.numVisitors}</dd>
        <dt>Booking reference</dt><dd>${b.id}</dd>
      </dl>
      ${cancelled ? '' : `
        <div class="detail-actions">
          <button class="btn-secondary" id="btn-modify">Modify visitors</button>
          <button class="btn-danger" id="btn-cancel">Cancel booking</button>
        </div>
      `}
    </div>
  `;

  if (!cancelled) {
    document.getElementById('btn-modify').addEventListener('click', modifyBooking);
    document.getElementById('btn-cancel').addEventListener('click', cancelBooking);
  }
}

async function modifyBooking() {
  const input = prompt('New number of visitors:', currentDetailBooking.numVisitors);
  if (input === null) return;
  const numVisitors = parseInt(input, 10);
  if (!numVisitors || numVisitors < 1) {
    alert('Please enter a valid number.');
    return;
  }

  const res = await fetch(`/api/bookings/${currentDetailBooking.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ numVisitors })
  });
  const data = await res.json();
  if (!res.ok) {
    alert(data.error || 'Could not update booking.');
    return;
  }
  currentDetailBooking = data.booking;
  renderBookingDetail();
}

async function cancelBooking() {
  if (!confirm('Cancel this booking? This cannot be undone.')) return;
  const res = await fetch(`/api/bookings/${currentDetailBooking.id}`, { method: 'DELETE' });
  const data = await res.json();
  currentDetailBooking = data.booking;
  renderBookingDetail();
  loadBookings();
}

// ---- Utilities ----
function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ---- Init ----
loadEvents();
