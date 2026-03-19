"use client";

import { useMemo, useState } from "react";
import { CalendarDays, Clock3, Leaf, Pencil, Trash2 } from "lucide-react";

import { useFocusData, useSessionActions } from "@/context/focus-context";
import type { SessionDTO } from "@/types";

type EditDraft = {
  duration: number;
  date: string;
  taskId: string | null;
};

interface FocusHistoryManagerProps {
  title?: string;
  subtitle?: string;
}

function formatLongDate(dateIso: string): string {
  return new Date(dateIso).toLocaleDateString("en-US", {
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function FocusHistoryManager({
  title = "Focus History",
  subtitle = "Review every session, correct duration or date, relink the task, or remove entries.",
}: FocusHistoryManagerProps) {
  const { tasks, sessions, updateSession, deleteSession } = useSessionActions();
  const { loading, error } = useFocusData();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draft, setDraft] = useState<EditDraft | null>(null);
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const sortedSessions = useMemo(
    () =>
      [...sessions].sort((a, b) => {
        const dateDiff = b.date.localeCompare(a.date);
        if (dateDiff !== 0) {
          return dateDiff;
        }
        return b.createdAt.localeCompare(a.createdAt);
      }),
    [sessions]
  );

  const groupedByDate = useMemo(() => {
    return sortedSessions.reduce<Record<string, SessionDTO[]>>((acc, session) => {
      if (!acc[session.date]) {
        acc[session.date] = [];
      }
      acc[session.date].push(session);
      return acc;
    }, {});
  }, [sortedSessions]);

  const orderedDates = useMemo(
    () => Object.keys(groupedByDate).sort((a, b) => b.localeCompare(a)),
    [groupedByDate]
  );

  const beginEdit = (session: SessionDTO) => {
    setSubmitError(null);
    setEditingId(session._id);
    setDraft({
      duration: session.duration,
      date: session.date,
      taskId: session.taskId,
    });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setDraft(null);
    setSubmitError(null);
  };

  const handleSave = async (sessionId: string) => {
    if (!draft) {
      return;
    }

    const safeDuration = Math.max(1, Math.round(draft.duration));

    setSubmittingId(sessionId);
    setSubmitError(null);
    try {
      await updateSession({
        id: sessionId,
        duration: safeDuration,
        date: draft.date,
        taskId: draft.taskId,
      });
      cancelEdit();
    } catch (saveError) {
      setSubmitError(
        saveError instanceof Error ? saveError.message : "Unable to update session."
      );
    } finally {
      setSubmittingId(null);
    }
  };

  const handleDelete = async (sessionId: string) => {
    if (!window.confirm("Delete this focus session? This cannot be undone.")) {
      return;
    }

    setSubmittingId(sessionId);
    setSubmitError(null);
    try {
      await deleteSession(sessionId);
      if (editingId === sessionId) {
        cancelEdit();
      }
    } catch (deleteError) {
      setSubmitError(
        deleteError instanceof Error ? deleteError.message : "Unable to delete session."
      );
    } finally {
      setSubmittingId(null);
    }
  };

  return (
    <section className="space-y-6">
      <header className="border-b border-[var(--border)]/60 pb-4">
        <h2 className="text-2xl font-semibold text-[var(--foreground)]">{title}</h2>
        <p className="mt-2 text-sm text-[var(--muted)]">{subtitle}</p>
      </header>

      {error && (
        <div className="rounded-2xl border border-red-300/70 bg-red-50/60 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
          {error}
        </div>
      )}

      {submitError && (
        <div className="rounded-2xl border border-red-300/70 bg-red-50/60 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
          {submitError}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-[var(--muted)]">Loading your session history...</p>
      ) : orderedDates.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--border)] p-6 text-sm text-[var(--muted)]">
          No focus sessions yet. Start a timer and your history will appear here.
        </div>
      ) : (
        <div className="space-y-5">
          {orderedDates.map((date) => (
            <section key={date} className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-[var(--muted)]">
                {formatLongDate(date)}
              </h3>

              <div className="space-y-3">
                {groupedByDate[date].map((session) => {
                  const isEditing = editingId === session._id;
                  const taskTitle = session.taskId
                    ? tasks.find((task) => task._id === session.taskId)?.title ?? "Task"
                    : "General Focus";
                  const isSubmitting = submittingId === session._id;

                  return (
                    <article
                      key={session._id}
                      className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="space-y-2">
                          <p className="text-sm font-semibold text-[var(--foreground)]">{taskTitle}</p>
                          <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--muted)]">
                            <span className="inline-flex items-center gap-1">
                              <Clock3 className="h-3.5 w-3.5" />
                              {session.duration} min
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Leaf className="h-3.5 w-3.5" />
                              +{session.pointsEarned} FP
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <CalendarDays className="h-3.5 w-3.5" />
                              {session.date}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => beginEdit(session)}
                          className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--muted)] transition-colors hover:border-[var(--focus)] hover:text-[var(--focus)]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                      </div>

                      {isEditing && draft && (
                        <div className="mt-4 space-y-4 rounded-xl border border-[var(--border)] bg-[var(--surface-muted)]/40 p-4">
                          <div className="grid gap-3 sm:grid-cols-3">
                            <label className="space-y-1 text-xs font-medium text-[var(--muted)]">
                              Duration (minutes)
                              <input
                                type="number"
                                min={1}
                                value={draft.duration}
                                onChange={(event) =>
                                  setDraft((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          duration: Number(event.target.value),
                                        }
                                      : prev
                                  )
                                }
                                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)]"
                              />
                            </label>

                            <label className="space-y-1 text-xs font-medium text-[var(--muted)]">
                              Date
                              <input
                                type="date"
                                value={draft.date}
                                onChange={(event) =>
                                  setDraft((prev) =>
                                    prev ? { ...prev, date: event.target.value } : prev
                                  )
                                }
                                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)]"
                              />
                            </label>

                            <label className="space-y-1 text-xs font-medium text-[var(--muted)]">
                              Linked task
                              <select
                                value={draft.taskId ?? ""}
                                onChange={(event) =>
                                  setDraft((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          taskId: event.target.value || null,
                                        }
                                      : prev
                                  )
                                }
                                className="w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--foreground)]"
                              >
                                <option value="">General Focus</option>
                                {tasks.map((task) => (
                                  <option key={task._id} value={task._id}>
                                    {task.title}
                                  </option>
                                ))}
                              </select>
                            </label>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={isSubmitting}
                              onClick={() => handleSave(session._id)}
                              className="rounded-full bg-[var(--focus)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--focus)]/90 disabled:opacity-70"
                            >
                              {isSubmitting ? "Saving..." : "Save changes"}
                            </button>
                            <button
                              type="button"
                              disabled={isSubmitting}
                              onClick={cancelEdit}
                              className="rounded-full border border-[var(--border)] px-4 py-2 text-xs font-semibold text-[var(--muted)] transition-colors hover:text-[var(--foreground)] disabled:opacity-70"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              disabled={isSubmitting}
                              onClick={() => handleDelete(session._id)}
                              className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-4 py-2 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:opacity-70 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200 dark:hover:bg-red-950/50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete session
                            </button>
                          </div>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
