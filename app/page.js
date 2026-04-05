"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bell,
  BellRing,
  CalendarClock,
  Clock3,
  Droplets,
  Plus,
  RefreshCw,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";

const STORAGE_KEY = "pingpulse.reminders.v1";
const CHECK_INTERVAL = 10_000;
const UI_TICK = 1_000;
const SOON_WINDOW = 5 * 60 * 1000;
const SNOOZE_MS = 5 * 60 * 1000;

function uid() {
  return globalThis.crypto?.randomUUID
    ? globalThis.crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function loadReminders() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function formatDateTime(value) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function formatCountdown(ms) {
  const abs = Math.max(0, ms);
  const totalSeconds = Math.floor(abs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) return `Due in ${days}d ${hours}h`;
  if (hours > 0) return `Due in ${hours}h ${minutes}m`;
  if (minutes > 0) return `Due in ${minutes}m ${seconds}s`;
  return `Due in ${seconds}s`;
}

function formatOverdue(ms) {
  const abs = Math.abs(ms);
  const totalSeconds = Math.floor(abs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) return `Overdue by ${days}d ${hours}h`;
  if (hours > 0) return `Overdue by ${hours}h ${minutes}m`;
  if (minutes > 0) return `Overdue by ${minutes}m ${seconds}s`;
  return `Overdue by ${seconds}s`;
}

function normalizeReminder(reminder) {
  if (reminder.kind === "interval") {
    const intervalMinutes = Number(reminder.intervalMinutes) || 1;
    return {
      ...reminder,
      intervalMinutes,
      nextTrigger: Number(reminder.nextTrigger) || Date.now() + intervalMinutes * 60000,
      lastTriggeredAt: reminder.lastTriggeredAt ?? null,
      completed: Boolean(reminder.completed),
      completedAt: reminder.completedAt ?? null,
      notifiedOnce: Boolean(reminder.notifiedOnce),
    };
  }

  const deadlineAt = reminder.deadlineAt;
  return {
    ...reminder,
    nextTrigger: Number(reminder.nextTrigger) || Date.parse(deadlineAt) || Date.now(),
    lastTriggeredAt: reminder.lastTriggeredAt ?? null,
    completed: Boolean(reminder.completed),
    completedAt: reminder.completedAt ?? null,
    notifiedOnce: Boolean(reminder.notifiedOnce),
  };
}

function createReminder({ kind, title, category, intervalMinutes, deadlineAt }) {
  const now = Date.now();

  if (kind === "interval") {
    return {
      id: uid(),
      kind: "interval",
      title,
      category,
      intervalMinutes,
      createdAt: now,
      nextTrigger: now + intervalMinutes * 60000,
      lastTriggeredAt: null,
      completed: false,
      completedAt: null,
      notifiedOnce: false,
    };
  }

  return {
    id: uid(),
    kind: "deadline",
    title,
    category,
    deadlineAt,
    createdAt: now,
    nextTrigger: Date.parse(deadlineAt),
    lastTriggeredAt: null,
    completed: false,
    completedAt: null,
    notifiedOnce: false,
  };
}

function getReminderMeta(reminder) {
  if (reminder.kind === "interval") {
    return {
      icon:
        reminder.category === "Health"
          ? Droplets
          : reminder.category === "Tech"
            ? Shield
            : Sparkles,
      tone:
        reminder.category === "Health"
          ? "text-teal-300"
          : reminder.category === "Tech"
            ? "text-sky-300"
            : "text-violet-300",
      label: `${reminder.intervalMinutes} min interval`,
    };
  }

  return {
    icon:
      reminder.category === "Tech"
        ? Shield
        : reminder.category === "Health"
          ? Droplets
          : CalendarClock,
    tone:
      reminder.category === "Health"
        ? "text-teal-300"
        : reminder.category === "Tech"
          ? "text-sky-300"
          : "text-amber-300",
    label: "deadline",
  };
}

function safeLoadPermission() {
  if (typeof window === "undefined") return "default";
  return "Notification" in window ? Notification.permission : "unsupported";
}

function App() {
  const [reminders, setReminders] = useState([]);
  const [mode, setMode] = useState("interval");
  const [now, setNow] = useState(Date.now());
  const [hydrated, setHydrated] = useState(false);
  const [permission, setPermission] = useState("default");
  const [taskName, setTaskName] = useState("");
  const [taskValue, setTaskValue] = useState("");
  const [taskDeadline, setTaskDeadline] = useState("");
  const [category, setCategory] = useState("Health");
  const remindersRef = useRef([]);
  const audioRef = useRef(null);

  function commitReminders(nextReminders) {
    const normalized = nextReminders.map(normalizeReminder);
    remindersRef.current = normalized;
    setReminders(normalized);
  }

  function playPing() {
    if (typeof window === "undefined") return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    let ctx = audioRef.current;
    if (!ctx) {
      ctx = new AudioContextClass();
      audioRef.current = ctx;
    }

    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const t = ctx.currentTime;
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-30, t);
    compressor.knee.setValueAtTime(22, t);
    compressor.ratio.setValueAtTime(10, t);
    compressor.attack.setValueAtTime(0.003, t);
    compressor.release.setValueAtTime(0.22, t);

    const master = ctx.createGain();
    master.gain.setValueAtTime(1.0, t);

    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const oscC = ctx.createOscillator();
    const gainA = ctx.createGain();
    const gainB = ctx.createGain();
    const gainC = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    filter.type = "bandpass";
    filter.frequency.setValueAtTime(1250, t);
    filter.Q.setValueAtTime(1.1, t);

    oscA.type = "triangle";
    oscB.type = "sine";
    oscC.type = "sine";
    oscA.frequency.setValueAtTime(784, t);
    oscA.frequency.exponentialRampToValueAtTime(988, t + 0.14);
    oscB.frequency.setValueAtTime(1175, t);
    oscB.frequency.exponentialRampToValueAtTime(1318, t + 0.16);
    oscC.frequency.setValueAtTime(1568, t);
    oscC.frequency.exponentialRampToValueAtTime(1760, t + 0.08);

    gainA.gain.setValueAtTime(0.0001, t);
    gainA.gain.exponentialRampToValueAtTime(0.22, t + 0.014);
    gainA.gain.exponentialRampToValueAtTime(0.0001, t + 0.62);

    gainB.gain.setValueAtTime(0.0001, t);
    gainB.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
    gainB.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);

    gainC.gain.setValueAtTime(0.0001, t);
    gainC.gain.exponentialRampToValueAtTime(0.08, t + 0.01);
    gainC.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);

    oscA.connect(gainA);
    oscB.connect(gainB);
    oscC.connect(gainC);
    gainA.connect(master);
    gainB.connect(master);
    gainC.connect(master);
    master.connect(filter);
    filter.connect(compressor);
    compressor.connect(ctx.destination);

    oscA.start(t);
    oscB.start(t);
    oscC.start(t);
    oscA.stop(t + 0.66);
    oscB.stop(t + 0.46);
    oscC.stop(t + 0.28);
  }

  function notifyReminder(reminder) {
    const title = "PingPulse reminder";
    const body =
      reminder.kind === "interval"
        ? `${reminder.title} is due again.`
        : `${reminder.title} has reached its deadline.`;

    if ("Notification" in window && Notification.permission === "granted") {
      new Notification(title, {
        body,
      });
    }

    playPing();
  }

  function checkDueReminders() {
    const current = remindersRef.current;
    const currentNow = Date.now();
    const due = current.filter((reminder) => !reminder.completed && reminder.nextTrigger <= currentNow);
    if (!due.length) return;

    const dueIds = new Set(due.map((reminder) => reminder.id));
    due.forEach((reminder) => notifyReminder(reminder));

    const next = current.map((reminder) => {
      if (!dueIds.has(reminder.id)) return reminder;

      if (reminder.kind === "interval") {
        return {
          ...reminder,
          lastTriggeredAt: currentNow,
          nextTrigger: currentNow + reminder.intervalMinutes * 60000,
          completed: false,
          completedAt: null,
          notifiedOnce: false,
        };
      }

      return {
        ...reminder,
        lastTriggeredAt: currentNow,
        nextTrigger: Date.parse(reminder.deadlineAt),
        completed: true,
        completedAt: currentNow,
        notifiedOnce: true,
      };
    });

    remindersRef.current = next;
    setReminders(next);
  }

  useEffect(() => {
    const stored = loadReminders().map(normalizeReminder);
    remindersRef.current = stored;
    setReminders(stored);
    setPermission(safeLoadPermission());
    setHydrated(true);
  }, []);

  useEffect(() => {
    remindersRef.current = reminders;
  }, [reminders]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(reminders));
  }, [hydrated, reminders]);

  useEffect(() => {
    const uiTimer = setInterval(() => setNow(Date.now()), UI_TICK);
    return () => clearInterval(uiTimer);
  }, []);

  useEffect(() => {
    const checkTimer = setInterval(checkDueReminders, CHECK_INTERVAL);
    checkDueReminders();
    return () => clearInterval(checkTimer);
  }, []);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        checkDueReminders();
      }
    };

    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, []);

  const activeCount = reminders.length;
  const intervalCount = reminders.filter((item) => item.kind === "interval").length;
  const deadlineCount = reminders.filter((item) => item.kind === "deadline").length;
  const dueSoonCount = reminders.filter((item) => !item.completed && item.nextTrigger - now <= SOON_WINDOW).length;
  const sortedReminders = [...reminders].sort((a, b) => a.nextTrigger - b.nextTrigger);

  const permissionLabel =
    permission === "unsupported"
      ? "Notifications Unsupported"
      : permission === "granted"
        ? "Notifications Enabled"
        : permission === "denied"
          ? "Notifications Blocked"
          : "Request Permission";

  const permissionDisabled = permission === "unsupported" || permission === "granted";
  const taskNamePlaceholder = mode === "interval" ? "for ex: drink water" : "for ex: renew license";

  function handlePermissionRequest() {
    if (!("Notification" in window)) return;
    Notification.requestPermission().then((result) => setPermission(result));
  }

  function handleSubmit(event) {
    event.preventDefault();
    const title = taskName.trim();
    const activeCategory = category;

    if (!title) return;

    let reminder = null;
    if (mode === "interval") {
      const intervalMinutes = Number(taskValue);
      if (!Number.isFinite(intervalMinutes) || intervalMinutes <= 0) return;
      reminder = createReminder({ kind: "interval", title, category: activeCategory, intervalMinutes });
    } else {
      if (!taskDeadline) return;
      const parsed = Date.parse(taskDeadline);
      if (!Number.isFinite(parsed) || parsed <= Date.now()) return;
      reminder = createReminder({ kind: "deadline", title, category: activeCategory, deadlineAt: taskDeadline });
    }

    const next = [reminder, ...remindersRef.current];
    commitReminders(next);
    setTaskName("");
    setTaskValue("");
    setTaskDeadline("");
    setCategory("Health");
  }

  function updateReminder(id, updater) {
    const next = remindersRef.current.map((item) => (item.id === id ? updater(item) : item));
    commitReminders(next);
  }

  function snoozeReminder(id) {
    updateReminder(id, (item) => ({
      ...item,
      nextTrigger: Date.now() + SNOOZE_MS,
      completed: false,
      completedAt: null,
      notifiedOnce: false,
    }));
  }

  function resetOrDoneReminder(id) {
    updateReminder(id, (item) => {
      if (item.kind === "interval") {
        return {
          ...item,
          nextTrigger: Date.now() + item.intervalMinutes * 60000,
          completed: false,
          completedAt: null,
          notifiedOnce: false,
        };
      }

      const deadlineTrigger = Date.parse(item.deadlineAt);
      if (item.completed) {
        return {
          ...item,
          nextTrigger: deadlineTrigger,
          completed: false,
          completedAt: null,
          notifiedOnce: false,
        };
      }

      return {
        ...item,
        nextTrigger: deadlineTrigger,
        completed: true,
        completedAt: Date.now(),
        notifiedOnce: true,
      };
    });
  }

  function removeReminder(id) {
    commitReminders(remindersRef.current.filter((item) => item.id !== id));
  }

  return (
    <main className="mx-auto min-h-screen max-w-7xl px-4 py-6 text-slate-100 sm:px-6 lg:px-8">
      <header className="glass-strong mb-6 rounded-3xl px-5 py-4 sm:px-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <div className="pulse-badge flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-900/70 text-sky-400">
              <Bell className="h-7 w-7" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight text-slate-50 sm:text-3xl">PingPulse</h1>
              <p className="mt-1 max-w-2xl text-sm text-slate-400">
                A browser-tab reminder deck for intervals and deadlines. Set it once, let it ping.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handlePermissionRequest}
              disabled={permissionDisabled}
              className="glass inline-flex items-center gap-2 rounded-2xl px-4 py-2 text-sm font-medium text-slate-100 transition hover:border-sky-400/40 hover:bg-slate-800/80 disabled:cursor-not-allowed disabled:opacity-70"
            >
              <ShieldCheck className="h-4 w-4" />
              <span>{permissionLabel}</span>
            </button>
            <div className="glass rounded-2xl px-4 py-2 text-sm text-slate-300">
              <span>{activeCount}</span> active reminders
            </div>
          </div>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[420px_minmax(0,1fr)]">
        <section className="glass rounded-3xl p-5 sm:p-6">
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-50">Create reminder</h2>
              <p className="text-sm text-slate-400">Choose an interval or a deadline and save it into local storage.</p>
            </div>
            <div className="rounded-2xl border border-sky-400/20 bg-sky-400/10 px-3 py-2 text-xs font-medium uppercase tracking-[0.2em] text-sky-300">
              Pulse Engine
            </div>
          </div>

          <div className="mb-5 grid grid-cols-2 gap-2 rounded-2xl border border-slate-700/80 bg-slate-950/20 p-2">
            <button
              type="button"
              onClick={() => setMode("interval")}
              className={mode === "interval" ? "tab-active rounded-xl px-4 py-3 text-sm font-semibold transition" : "rounded-xl border border-transparent px-4 py-3 text-sm font-semibold text-slate-400 transition hover:bg-slate-800/70"}
            >
              Recurring Interval
            </button>
            <button
              type="button"
              onClick={() => setMode("deadline")}
              className={mode === "deadline" ? "tab-active rounded-xl px-4 py-3 text-sm font-semibold transition" : "rounded-xl border border-transparent px-4 py-3 text-sm font-semibold text-slate-400 transition hover:bg-slate-800/70"}
            >
              Specific Deadline
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-300" htmlFor="taskName">
                Task Name
              </label>
              <input
                id="taskName"
                name="taskName"
                type="text"
                autoComplete="off"
                placeholder={taskNamePlaceholder}
                value={taskName}
                onChange={(event) => setTaskName(event.target.value)}
                className="w-full rounded-2xl border border-slate-700 bg-slate-950/30 px-4 py-3 text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-sky-400/50 focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-300" htmlFor="taskValue">
                  {mode === "interval" ? "Minutes" : "Date-Time"}
                </label>
                {mode === "interval" ? (
                  <input
                    id="taskValue"
                    name="taskValue"
                    type="number"
                    min="1"
                    step="1"
                    placeholder="30"
                    value={taskValue}
                    onChange={(event) => setTaskValue(event.target.value)}
                    className="w-full rounded-2xl border border-slate-700 bg-slate-950/30 px-4 py-3 text-slate-100 outline-none transition placeholder:text-slate-500 focus:border-sky-400/50 focus:ring-2 focus:ring-sky-500/20"
                  />
                ) : (
                  <input
                    id="taskDeadline"
                    name="taskDeadline"
                    type="datetime-local"
                    value={taskDeadline}
                    onChange={(event) => setTaskDeadline(event.target.value)}
                    className="w-full rounded-2xl border border-slate-700 bg-slate-950/30 px-4 py-3 text-slate-100 outline-none transition focus:border-sky-400/50 focus:ring-2 focus:ring-sky-500/20"
                  />
                )}
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-300" htmlFor="category">
                  Category
                </label>
                <select
                  id="category"
                  name="category"
                  value={category}
                  onChange={(event) => setCategory(event.target.value)}
                  className="w-full rounded-2xl border border-slate-700 bg-slate-950/30 px-4 py-3 text-slate-100 outline-none transition focus:border-sky-400/50 focus:ring-2 focus:ring-sky-500/20"
                >
                  <option>Health</option>
                  <option>Tech</option>
                  <option>Personal</option>
                </select>
              </div>
            </div>

            <p className="rounded-2xl border border-slate-700/70 bg-slate-950/30 px-4 py-3 text-sm text-slate-400">
              Interval reminders calculate their next ping from now. Deadlines use a selected date and time.
            </p>

            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500 to-teal-500 px-4 py-3.5 text-sm font-semibold text-white shadow-lg shadow-sky-500/20 transition hover:brightness-110 active:scale-[0.99]"
            >
              <Plus className="h-4 w-4" />
              Add Reminder
            </button>
          </form>

          <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="glass rounded-2xl p-4">
              <div className="text-xs uppercase tracking-[0.2em] text-slate-400">Intervals</div>
              <div className="mt-2 text-2xl font-semibold">{intervalCount}</div>
            </div>
            <div className="glass rounded-2xl p-4">
              <div className="text-xs uppercase tracking-[0.2em] text-slate-400">Deadlines</div>
              <div className="mt-2 text-2xl font-semibold">{deadlineCount}</div>
            </div>
            <div className="glass rounded-2xl p-4">
              <div className="text-xs uppercase tracking-[0.2em] text-slate-400">Due Soon</div>
              <div className="mt-2 text-2xl font-semibold">{dueSoonCount}</div>
            </div>
          </div>
        </section>

        <section className="min-w-0">
          <div className="glass rounded-3xl p-5 sm:p-6">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2 className="text-lg font-semibold text-slate-50">Dashboard</h2>
                <p className="text-sm text-slate-400">Countdowns update live. Cards turn red when they are within five minutes of expiry.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-sm text-slate-300">
                <span className="rounded-full border border-slate-700 bg-slate-950/30 px-3 py-1">Blue pulse</span>
                <span className="rounded-full border border-slate-700 bg-slate-950/30 px-3 py-1">Teal accent</span>
              </div>
            </div>

            {sortedReminders.length > 0 ? (
              <div id="remindersGrid" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {sortedReminders.map((reminder) => {
                  const meta = getReminderMeta(reminder);
                  const remaining = reminder.nextTrigger - now;
                  const dueSoon = !reminder.completed && remaining <= SOON_WINDOW;
                  const overdue = !reminder.completed && remaining <= 0;
                  const Icon = meta.icon;
                  const statusText = reminder.completed
                    ? "Completed"
                    : overdue
                      ? formatOverdue(remaining)
                      : formatCountdown(remaining);
                  const borderClass = dueSoon ? "danger-glow" : "border-slate-700/80";
                  const statusChip = reminder.completed
                    ? "bg-emerald-400/10 text-emerald-300 border-emerald-400/20"
                    : overdue
                      ? "bg-rose-400/10 text-rose-300 border-rose-400/20"
                      : "bg-slate-950/30 text-slate-300 border-slate-700/70";

                  return (
                    <article
                      key={reminder.id}
                      className={`glass flex h-full flex-col rounded-3xl border ${borderClass} p-5 transition hover:-translate-y-0.5 hover:shadow-2xl hover:shadow-sky-500/10`}
                    >
                      <div className="mb-4 flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-slate-950/40 ${meta.tone}`}>
                            <Icon className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="truncate text-base font-semibold text-slate-50">{reminder.title}</h3>
                              <span className={`rounded-full border px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.18em] ${statusChip}`}>
                                {reminder.kind}
                              </span>
                            </div>
                            <p className="mt-1 text-sm text-slate-400">
                              {reminder.category} • {meta.label}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeReminder(reminder.id)}
                          className="rounded-xl border border-slate-700/80 bg-slate-950/30 p-2 text-slate-400 transition hover:border-rose-400/40 hover:text-rose-300"
                          aria-label="Delete reminder"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="mb-4 rounded-2xl border border-slate-700/80 bg-slate-950/30 p-4">
                        <div className="text-xs uppercase tracking-[0.22em] text-slate-500">Countdown</div>
                        <div className="countdown mt-2 text-2xl font-semibold text-slate-50">{statusText}</div>
                        <div className="mt-2 text-sm text-slate-400">
                          {reminder.kind === "interval"
                            ? `Next ping: ${formatDateTime(reminder.nextTrigger)}`
                            : reminder.completed
                              ? `Completed at ${formatDateTime(reminder.completedAt || reminder.nextTrigger)}`
                              : `Deadline: ${formatDateTime(reminder.nextTrigger)}`}
                        </div>
                      </div>

                      <div className="mt-auto flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => snoozeReminder(reminder.id)}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl border border-slate-700/80 bg-slate-950/30 px-3 py-2.5 text-sm font-medium text-slate-200 transition hover:border-sky-400/40 hover:text-white"
                        >
                          <Clock3 className="h-4 w-4" />
                          Snooze 5m
                        </button>
                        <button
                          type="button"
                          onClick={() => resetOrDoneReminder(reminder.id)}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-500/90 to-teal-500/90 px-3 py-2.5 text-sm font-semibold text-white transition hover:brightness-110"
                        >
                          <RefreshCw className="h-4 w-4" />
                          {reminder.kind === "interval" ? "Reset" : reminder.completed ? "Reset" : "Done"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div id="emptyState" className="rounded-3xl border border-dashed border-slate-700/90 bg-slate-950/20 px-6 py-16 text-center">
                <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-800/70 text-sky-400">
                  <BellRing className="h-8 w-8" />
                </div>
                <h3 className="text-xl font-semibold text-slate-50">No reminders yet</h3>
                <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
                  Create your first interval or deadline reminder to start the pulse engine.
                </p>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}

export default App;
