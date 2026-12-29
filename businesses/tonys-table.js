// ============================================================
//  ONE BUSINESS = ONE FILE
//
//  This file's name, without ".js", is the business's ID: tonys-table
//  To add a business, copy this file, give it a new name such as
//  marias-cafe.js, and change the details.
//
//  - Change the words between the "quotes". Keep the quotes and commas.
//  - The chat only knows what is written here. If it isn't here,
//    the chat says it doesn't know and gives out the phone number.
//  - Everything here is public. The email address that receives requests
//    is private, so it goes in Netlify's settings instead (see README).
//  - If you make a typo, the update fails and the old version stays up.
// ============================================================

export default {
  name: "Tony's Table",
  type: "restaurant",
  // Websites that may show this chat. No https:// and no slashes.
  // "www." is included automatically. List other subdomains separately.
  // Your own Netlify site is always allowed, so you can preview the chat.
  approvedDomains: [],

  // Colour of the chat bubble. It must be dark enough for white writing.
  color: "#1f5c3f",

  tagline: "Red sauce, wood fire, and a seat for everyone.",
  phone: "(212) 555-0142",
  address: "123 Example Street, New York, NY 10001",
  directions: "Two blocks east of the park. Street parking only. The entrance is step-free.",

  // Used to work out what "today" and "tomorrow" mean.
  timezone: "America/New_York",

  // 24-hour times. [] means closed.
  // Two sittings look like this: [["11:30", "14:30"], ["17:00", "22:00"]]
  hours: {
    monday: [],
    tuesday: [["17:00", "22:00"]],
    wednesday: [["17:00", "22:00"]],
    thursday: [["17:00", "22:00"]],
    friday: [["17:00", "23:00"]],
    saturday: [["12:00", "23:00"]],
    sunday: [["12:00", "21:00"]],
  },

  // Holidays and other one-off closures, like "2027-12-25".
  closedDates: [],

  // Don't write "nut-free" or "gluten-free" here: allergy questions go to staff.
  menu: [
    {
      section: "Starters",
      items: [
        { name: "Garlic knots", price: "$8", description: "Six warm knots with marinara for dipping" },
        { name: "Burrata", price: "$15", description: "Roasted tomatoes, basil and grilled bread" },
        { name: "Fried calamari", price: "$16", description: "Lemon and spicy tomato sauce" },
      ],
    },
    {
      section: "Mains",
      items: [
        { name: "Spaghetti and meatballs", price: "$21", description: "Beef and pork meatballs in Sunday sauce" },
        { name: "Rigatoni alla vodka", price: "$20", description: "Tomato cream sauce and parmesan (vegetarian)" },
        { name: "Chicken parm", price: "$24", description: "Breaded cutlet, mozzarella and a side of spaghetti" },
        { name: "Margherita pizza", price: "$18", description: "Wood-fired, with mozzarella and basil (vegetarian)" },
      ],
    },
    {
      section: "Desserts",
      items: [
        { name: "Tiramisu", price: "$10", description: "Espresso, mascarpone and cocoa" },
        { name: "Lemon sorbet", price: "$8", description: "Two scoops" },
      ],
    },
  ],

  // Anything else the chat may tell people.
  otherFacts: [
    "Takeout is available by phone during opening hours.",
    "High chairs are available.",
    "There is no dress code.",
  ],

  reservations: {
    maxPartySize: 10, // Bigger groups are asked to call.
    maxDaysAhead: 60,
    lastBookingMinutesBeforeClose: 60,
  },

  // ---------------- Cost controls ----------------
  limits: {
    maxMessageCharacters: 500,
    messagesPerVisitorPerDay: 20,
    messagesPerDayThisBusiness: 300,
    requestsPerVisitorPerDay: 5, // Each request sends an email.
  },

  // Smarter: "claude-opus-5-6". Much cheaper: "claude-haiku-5-5".
  model: "claude-opus-5-6",
};
