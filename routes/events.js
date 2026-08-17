const express = require('express');
const router = express.Router();
const { events } = require('../data/store');

// GET /api/events - list all temples/events (summary only)
router.get('/', (req, res) => {
  const summary = events.map(e => ({
    id: e.id,
    name: e.name,
    location: e.location,
    description: e.description
  }));
  res.json(summary);
});

// GET /api/events/:id - full detail including dates + sessions
router.get('/:id', (req, res) => {
  const event = events.find(e => e.id === req.params.id);
  if (!event) {
    return res.status(404).json({ error: 'Event not found' });
  }
  res.json(event);
});

module.exports = router;
