// In-memory "database". No SQL required for this project — everything
// lives in these two arrays for as long as the server process is running.

let events = [
  {
    id: 'evt-001',
    name: 'Sri Venkateswara Temple',
    location: 'Tirupati, Andhra Pradesh',
    description: 'Special darshan booking for weekday and weekend visits.',
    dates: [
      {
        date: '2026-08-20',
        sessions: [
          { id: 's1', time: '06:00 - 08:00', capacity: 50, booked: 12 },
          { id: 's2', time: '09:00 - 11:00', capacity: 50, booked: 50 },
          { id: 's3', time: '17:00 - 19:00', capacity: 40, booked: 5 }
        ]
      },
      {
        date: '2026-08-21',
        sessions: [
          { id: 's4', time: '06:00 - 08:00', capacity: 50, booked: 0 },
          { id: 's5', time: '17:00 - 19:00', capacity: 40, booked: 22 }
        ]
      }
    ]
  },
  {
    id: 'evt-002',
    name: 'Meenakshi Amman Temple',
    location: 'Madurai, Tamil Nadu',
    description: 'Daily darshan slots, includes evening aarti session.',
    dates: [
      {
        date: '2026-08-20',
        sessions: [
          { id: 's6', time: '05:00 - 07:00', capacity: 60, booked: 30 },
          { id: 's7', time: '18:00 - 20:00', capacity: 60, booked: 10 }
        ]
      }
    ]
  }
];

let bookings = [];
let nextBookingId = 1;

module.exports = {
  events,
  bookings,
  getNextBookingId: () => `bkg-${String(nextBookingId++).padStart(4, '0')}`
};
