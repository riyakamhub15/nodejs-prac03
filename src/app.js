// index.js

const express = require('express');
const app = express();
const port = 3000;

app.use(express.json());

// === Configuration and State ===
const LOCK_DURATION_MS = 60000; // 1 minute lock time

// In-memory data store for seats
// Key is seat ID (string), value contains status and lock details
const seats = {
  '1': { status: 'available', lockExpiration: null, lockTimer: null },
  '2': { status: 'available', lockExpiration: null, lockTimer: null },
  '3': { status: 'available', lockExpiration: null, lockTimer: null },
  '4': { status: 'available', lockExpiration: null, lockTimer: null },
  '5': { status: 'available', lockExpiration: null, lockTimer: null },
};

// Function to clear a seat lock
const clearLock = (seatId) => {
  const seat = seats[seatId];
  if (seat && seat.status === 'locked') {
    clearTimeout(seat.lockTimer); // Stop the expiration timer
    seat.status = 'available';
    seat.lockExpiration = null;
    seat.lockTimer = null;
    console.log(`Lock for Seat ${seatId} expired and reset to available.`);
  }
};

// === API Endpoints ===

// 1. GET /seats - View all seat statuses
app.get('/seats', (req, res) => {
  // Map the internal state to a cleaner output, excluding the internal lock details
  const publicSeats = {};
  for (const [id, data] of Object.entries(seats)) {
    publicSeats[id] = { status: data.status };
  }
  res.status(200).json(publicSeats);
});

// 2. POST /lock/:id - Lock a seat
app.post('/lock/:id', (req, res) => {
  const seatId = req.params.id;
  const seat = seats[seatId];

  if (!seat) {
    return res.status(404).json({ message: `Seat ${seatId} not found.` });
  }

  // Check if the seat is already locked or booked
  if (seat.status !== 'available') {
    return res.status(409).json({ message: `Seat ${seatId} is already ${seat.status}.` });
  }

  // Apply the lock
  seat.status = 'locked';
  seat.lockExpiration = Date.now() + LOCK_DURATION_MS;

  // Set the lock expiration timer
  // This function will automatically clear the lock if 'confirm' isn't called in time
  seat.lockTimer = setTimeout(() => {
    clearLock(seatId);
  }, LOCK_DURATION_MS);

  // Success response
  res.status(200).json({
    message: `Seat ${seatId} locked successfully. Confirm within ${LOCK_DURATION_MS / 1000} seconds.`,
    lockExpiresAt: new Date(seat.lockExpiration).toISOString()
  });
});

// 3. POST /confirm/:id - Confirm a booking
app.post('/confirm/:id', (req, res) => {
  const seatId = req.params.id;
  const seat = seats[seatId];

  if (!seat) {
    return res.status(404).json({ message: `Seat ${seatId} not found.` });
  }

  // Check if the seat is currently locked
  if (seat.status !== 'locked') {
    // Return a 400 Bad Request if trying to confirm an available or already booked seat
    return res.status(400).json({ message: `Seat ${seatId} is not locked and cannot be booked.` });
  }

  // --- Confirmation Logic ---
  // 1. Clear the expiration timer to prevent it from resetting the seat
  clearTimeout(seat.lockTimer);

  // 2. Update the status to booked
  seat.status = 'booked';
  seat.lockExpiration = null;
  seat.lockTimer = null; // Clear the timer reference

  // Success response
  res.status(200).json({
    message: `Seat ${seatId} booked successfully!`
  });
});

// Start the server
app.listen(port, () => {
  console.log(`Booking API running at http://localhost:${port}`);
  console.log(`Lock duration is ${LOCK_DURATION_MS / 1000} seconds.`);
});