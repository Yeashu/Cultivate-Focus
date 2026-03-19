"use client";

import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import {
  Flame,
  Clock3,
  CheckCircle2,
  Leaf,
} from "lucide-react";

import { useFocusData } from "@/context/focus-context";
import { FocusHistoryManager } from "@/components/history/focus-history-manager";
import { Skeleton } from "@/components/ui/skeleton";

const PlantLifecycle = dynamic(
  () => import("@/components/dashboard/plant-lifecycle").then((mod) => mod.PlantLifecycle),
  {
    ssr: false,
    loading: () => <Skeleton className="h-72 w-full rounded-2xl" />,
  }
);

const GardenStreak = dynamic(
  () => import("@/components/dashboard/garden-streak").then((mod) => mod.GardenStreak),
  {
    ssr: false,
    loading: () => <Skeleton className="h-72 w-full rounded-2xl" />,
  }
);

const WeeklyTrend = dynamic(
  () => import("@/components/dashboard/weekly-trend").then((mod) => mod.WeeklyTrend),
  {
    ssr: false,
    loading: () => <Skeleton className="h-64 w-full rounded-2xl" />,
  }
);

// Simplified stat display without heavy card containers
function StatValue({
  label,
  value,
  icon,
  accent = "focus",
}: {
  label: string;
  value: string | number;
  icon: React.ReactNode;
  accent?: "focus" | "break" | "muted";
}) {
  const accentColors = {
    focus: "text-[var(--focus)]",
    break: "text-[var(--break)]",
    muted: "text-[var(--muted)]",
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-center gap-3"
    >
      <div className={`${accentColors[accent]}`}>{icon}</div>
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-[var(--muted)]">
          {label}
        </p>
        <p className="text-xl font-semibold text-[var(--foreground)]">{value}</p>
      </div>
    </motion.div>
  );
}

export default function DashboardPage() {
  const { stats, tasks, loading, error } = useFocusData();

  const completedTasks = tasks.filter((task) => task.completed).length;
  const activeTasks = tasks.length - completedTasks;

  return (
    <div className="flex flex-col gap-10">
      {/* Today's Stats - Minimal inline display */}
      <section className="flex flex-wrap items-center gap-8 border-b border-[var(--border)]/40 pb-6">
        <StatValue
          label="Focus Points"
          value={loading ? "—" : stats.todayPoints}
          icon={<Flame className="h-5 w-5" />}
          accent="focus"
        />
        <StatValue
          label="Minutes"
          value={loading ? "—" : stats.todayMinutes}
          icon={<Clock3 className="h-5 w-5" />}
          accent="muted"
        />
        <StatValue
          label="Sessions"
          value={loading ? "—" : stats.todaySessions}
          icon={<CheckCircle2 className="h-5 w-5" />}
          accent="focus"
        />
        <StatValue
          label="Active Tasks"
          value={loading ? "—" : activeTasks}
          icon={<Leaf className="h-5 w-5" />}
          accent="break"
        />
      </section>

      {error && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="rounded-2xl border border-red-300/60 bg-red-50/60 p-4 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-200"
        >
          {error}
        </motion.div>
      )}

      {/* Plant Growth & Streak */}
      <section className="grid gap-6 lg:grid-cols-[2fr,1fr]">
        <PlantLifecycle stage={stats.growthStage} totalPoints={stats.totalPoints} />
        <GardenStreak streak={stats.streak} />
      </section>

      {/* Weekly Trend - Line graph */}
      <section>
        <WeeklyTrend data={stats.weekly} />
      </section>

      <section>
        <FocusHistoryManager
          title="History And Corrections"
          subtitle="Edit past sessions directly here so your dashboard stays accurate and useful."
        />
      </section>
    </div>
  );
}
