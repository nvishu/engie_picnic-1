/* ============================================================
   Event configuration
   Used by both the browser and the Node.js server.
   ============================================================ */

const CONFIG = {
  event: {
    name: 'Engie Annual Picnic',
    date: 'Date to be announced',
    venue: 'Green Meadows Lawns, Pune'
  },

  routes: ['North', 'South'],

  pickupsByRoute: {
    North: [
      'Tech Park — Gate 1',
      'Tech Park — Gate 3',
      'City Mall Circle',
      'Riverside Junction',
      'Airport Road Metro'
    ],

    South: [
      'Greenfield Society',
      'Lakeview Chowk',
      'Central Station',
      'South Stop 4 — update this location',
      'South Stop 5 — update this location'
    ]
  },

  food: ['Veg', 'Non-Veg'],

  gender: ['Male', 'Female', 'Other'],

  extra1: {
    label: 'Shift',
    options: ['Morning', 'General', 'Evening', 'Night']
  },

  extra2: {
    label: 'Travel Days',
    options: ['Mon – Fri', 'Mon – Sat']
  }
};

/* Makes the same configuration available to server.js. */
if (typeof module !== 'undefined' && module.exports) {
  module.exports = CONFIG;
}
