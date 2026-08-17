const express = require('express');
const router = express.Router();
const { events, bookings, getNextBookingId } = require('../data/store');

// Helper: find an event's specific date/session
function findSession(eventId, date, sessionId) {
  const event = events.find(e => e.id === eventId);
  if (!event) return { error: 'Event not found', status: 404 };

  const dateEntry = event.dates.find(d => d.date === date);
  if (!dateEntry) return { error: 'Date not available for this event', status: 404 };

  const session = dateEntry.sessions.find(s => s.id === sessionId);
  if (!session) return { error: 'Session not found', status: 404 };

  return { event, dateEntry, session };
}

// POST /api/bookings - create a new booking
router.post('/', (req, res) => {
  const { eventId, date, sessionId, visitorName, contact, numVisitors } = req.body;

  // Basic validation
  if (!eventId || !date || !sessionId || !visitorName || !contact || !numVisitors) {
    return res.status(400).json({
      error: 'Missing required fields: eventId, date, sessionId, visitorName, contact, numVisitors'
    });
  }
  if (typeof numVisitors !== 'number' || numVisitors < 1) {
    return res.status(400).json({ error: 'numVisitors must be a positive number' });
  }

  const result = findSession(eventId, date, sessionId);
  if (result.error) {
    return res.status(result.status).json({ error: result.error });
  }
  const { event, session } = result;

  // Capacity check
  const remaining = session.capacity - session.booked;
  if (numVisitors > remaining) {
    return res.status(409).json({
      error: `Not enough capacity. Only ${remaining} spot(s) left for this session.`
    });
  }

  // Create booking
  const booking = {
    id: getNextBookingId(),
    eventId,
    eventName: event.name,
    date,
    sessionId,
    sessionTime: session.time,
    visitorName,
    contact,
    numVisitors,
    status: 'confirmed',
    createdAt: new Date().toISOString()
  };

  session.booked += numVisitors;
  bookings.push(booking);

  res.status(201).json({ message: 'Booking confirmed', booking });
});

// GET /api/bookings - list all bookings
router.get('/', (req, res) => {
  res.json(bookings);
});

// GET /api/bookings/:id - single booking detail
router.get('/:id', (req, res) => {
  const booking = bookings.find(b => b.id === req.params.id);
  if (!booking) {
    return res.status(404).json({ error: 'Booking not found' });
  }
  res.json(booking);
});

// PUT /api/bookings/:id - modify a booking (e.g. change numVisitors)
router.put('/:id', (req, res) => {
  const booking = bookings.find(b => b.id === req.params.id);
  if (!booking) {
    return res.status(404).json({ error: 'Booking not found' });
  }
  if (booking.status === 'cancelled') {
    return res.status(400).json({ error: 'Cannot modify a cancelled booking' });
  }

  const { numVisitors, visitorName, contact } = req.body;

  if (numVisitors !== undefined) {
    if (typeof numVisitors !== 'number' || numVisitors < 1) {
      return res.status(400).json({ error: 'numVisitors must be a positive number' });
    }
    const result = findSession(booking.eventId, booking.date, booking.sessionId);
    const { session } = result;
    const remainingExcludingThisBooking = session.capacity - (session.booked - booking.numVisitors);
    if (numVisitors > remainingExcludingThisBooking) {
      return res.status(409).json({
        error: `Not enough capacity. Only ${remainingExcludingThisBooking} spot(s) available.`
      });
    }
    session.booked = session.booked - booking.numVisitors + numVisitors;
    booking.numVisitors = numVisitors;
  }
  if (visitorName) booking.visitorName = visitorName;
  if (contact) booking.contact = contact;

  res.json({ message: 'Booking updated', booking });
});

// PATCH /api/bookings/:id/status - update booking status
router.patch('/:id/status', (req, res) => {
  const booking = bookings.find(b => b.id === req.params.id);
  if (!booking) {
    return res.status(404).json({ error: 'Booking not found' });
  }
  const { status } = req.body;
  const validStatuses = ['pending', 'confirmed', 'cancelled'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: `status must be one of: ${validStatuses.join(', ')}` });
  }
  booking.status = status;
  res.json({ message: 'Status updated', booking });
});

// DELETE /api/bookings/:id - cancel a booking (frees up capacity)
router.delete('/:id', (req, res) => {
  const booking = bookings.find(b => b.id === req.params.id);
  if (!booking) {
    return res.status(404).json({ error: 'Booking not found' });
  }
  if (booking.status !== 'cancelled') {
    const result = findSession(booking.eventId, booking.date, booking.sessionId);
    if (!result.error) {
      result.session.booked -= booking.numVisitors;
    }
  }
  booking.status = 'cancelled';
  res.json({ message: 'Booking cancelled', booking });
});

module.exports = router;
