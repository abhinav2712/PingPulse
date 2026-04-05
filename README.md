# ⚡ PingPulse

<p align="center">
  <img width="1280" height="831" alt="image" src="https://github.com/user-attachments/assets/63ca16b2-de7a-450f-8dc5-2aac2a41f179" />
</p>

<p align="center">
  <strong>The high-utility, "set it and forget it" browser control panel.</strong><br />
  A minimalist reminder system for intervals (habits) and deadlines (renewals).
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Next.js-000000?style=for-the-badge&logo=nextdotjs&logoColor=white" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white" />
  <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" />
  <img src="https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white" />
</p>

<p align="center">
  <a href="#-features">Features</a> •
  <a href="#-tech-stack">Tech Stack</a> •
  <a href="#-how-it-works">How It Works</a> •
  <a href="#-getting-started">Getting Started</a> •
  <a href="#-deployment">Deployment</a>
</p>

---

## 📖 Overview

**PingPulse** was built for the "Deep Work" era. It bridges the gap between static to-do lists and intrusive phone alarms. Whether you need a nudge to drink water every 30 minutes or a 6-month warning to renew a server license, PingPulse handles it entirely within your browser.

> **Privacy First:** 100% of your data stays in your `localStorage`. No accounts, no tracking, no databases.

---

## 🚀 Features

* **🔄 Dual-Mode Engine:** Switch instantly between **Intervals** (Recurring) and **Deadlines** (One-time).
* **⏳ Live Countdown Cards:** Real-time ticking timers for every task on your dashboard.
* **🔔 Native Pings:** Uses the **Web Notifications API** to buzz you even if you're in another tab.
* **🎵 Audio Feedback:** A custom, non-annoying chime plays when a "Pulse" is triggered.
* **🚨 Danger Glow:** Cards pulse red when a reminder is within 5 minutes of expiring.
* **💤 Smart Snooze:** One-click to delay any reminder by 5 minutes.
* **📱 Responsive & Glassy:** A dark-themed, glassmorphism UI optimized for desktop and mobile.

---

## 🛠 Tech Stack

| Tool | Purpose |
| :--- | :--- |
| **Next.js 14** | Core Framework (App Router) |
| **Tailwind CSS** | Styling & Glassmorphism Effects |
| **Lucide React** | Minimalist Iconography |
| **Web APIs** | Notifications, Audio, & LocalStorage |

---

## ⚙️ How It Works

### 1. The Logic
- **Intervals:** Calculated as `Date.now() + (minutes * 60000)`. Once they fire, they auto-reset.
- **Deadlines:** Fixed Unix timestamps. Once they fire, they stay in a "Completed" state.

### 2. The Pulse Engine
A background `setInterval` runs every 10 seconds. It checks your `localStorage` array, compares timestamps to `Date.now()`, and triggers the Notification/Audio sequence if a match is found.

---

## 🏁 Getting Started

First, clone the repository and install the dependencies:

```bash
git clone [https://github.com/your-username/pingpulse.git](https://github.com/your-username/pingpulse.git)
cd pingpulse
npm install
