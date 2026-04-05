# PingPulse

<p align="center">
  <strong>PingPulse</strong> is a browser-tab reminder app for intervals and deadlines.
  It is designed to feel like a calm, high-utility control panel that lives in your browser and pings only when it matters.
</p>

<p align="center">
  <a href="#features">Features</a> •
  <a href="#tech-stack">Tech Stack</a> •
  <a href="#how-it-works">How It Works</a> •
  <a href="#getting-started">Getting Started</a> •
  <a href="#deployment">Deployment</a>
</p>

---

## Overview

PingPulse is a modern reminder dashboard built with Next.js. It supports two reminder modes:

- **Recurring intervals** for repeated habits like water breaks, focus sessions, or check-ins
- **Specific deadlines** for one-time tasks like renewals, due dates, and timed follow-ups

The app stores everything in `localStorage`, runs entirely in the browser, and is optimized for instant use without any backend setup.

## Features

- **Dual reminder modes** with a clean tab switch between interval and deadline creation
- **Live countdown cards** that update in real time
- **Desktop notifications** via the Web Notifications API
- **Audible ping alerts** with a brighter, more charming notification chime
- **Automatic interval reset** after a reminder fires
- **Snooze support** to push a reminder forward by 5 minutes
- **Done / Reset actions** for deadline and interval management
- **Danger glow state** when a reminder is within 5 minutes of expiring
- **Persistent local storage** so reminders survive refreshes and tab closes
- **Responsive layout** that looks good on mobile and desktop
- **Glassmorphism UI** with a dark, polished aesthetic

## Tech Stack

- **Next.js** App Router
- **React**
- **Tailwind CSS via CDN**
- **Vanilla browser APIs**
  - `localStorage`
  - `Notification`
  - Web Audio API
- **Lucide React** icons

## Preview

The interface is built around a dark, glassy dashboard with a focused creation panel on the left and a live reminder grid on the right.

If you want to include a screenshot in the repo, add it to something like:

```txt
/public/pingpulse-preview.png
```

Then reference it in this README:

```md
![PingPulse Preview](/pingpulse-preview.png)
```

## How It Works

### Reminder Types

- **Interval reminders** calculate the next trigger as `Date.now() + minutes * 60000`
- **Deadline reminders** use the selected datetime timestamp directly

### Pulse Engine

- Reminders are saved as an array of objects in `localStorage`
- A background check runs every 10 seconds
- When a reminder becomes due:
  - a desktop notification is shown if permission is granted
  - a browser chime plays
  - interval reminders automatically schedule their next cycle

### Countdown Logic

- Cards display a human-readable countdown like:
  - `Due in 12m 30s`
  - `Due in 2h 14m`
  - `Due in 10d 23h`
- Reminders within 5 minutes of firing get a red glow to make them visually urgent

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Run the development server

```bash
npm run dev
```

### 3. Open the app

Visit:

```txt
http://localhost:3000
```

## Scripts

```bash
npm run dev     # Start the Next.js development server
npm run build   # Create a production build
npm run start   # Start the production server
```

## Deployment

This app is ready for standard Next.js deployment platforms like:

- Vercel
- Netlify
- Any Node-compatible hosting provider

For a static-style deployment, keep in mind that this app depends on browser features such as notifications and audio, so it should be served as a real web app rather than just a static HTML file.

## Project Structure

```txt
app/
  layout.js      # Root layout and metadata
  page.js        # PingPulse UI and reminder logic
  globals.css    # App-wide styling
```

## Notes

- Notifications require browser permission.
- Audio ping playback may require the user to interact with the page first, depending on browser policies.
- Reminder data is stored locally in the browser, so clearing site storage will remove saved reminders.

---

Built for a “set it and forget it” workflow.
