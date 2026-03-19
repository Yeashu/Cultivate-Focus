import { NextResponse } from "next/server";

import { getAuthSession } from "@/lib/auth";
import { connectToDatabase } from "@/lib/mongodb";
import { SessionModel } from "@/models/session";
import { TaskModel } from "@/models/task";
import {
  serializeSession,
  serializeTask,
  type SessionLike,
  type TaskLike,
} from "@/lib/serialize";
import { isTaskGoalMet } from "@/lib/tasks";

function parseIsoDate(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  return value;
}

async function adjustTaskPoints(
  userId: string,
  taskId: string,
  delta: number
): Promise<TaskLike | null> {
  const task = await TaskModel.findOne({ _id: taskId, userId });
  if (!task) {
    return null;
  }

  const nextPoints = Math.max(0, task.earnedPoints + delta);
  task.earnedPoints = nextPoints;

  if (isTaskGoalMet(task)) {
    task.completed = true;
  }

  await task.save();
  return task as TaskLike;
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json(
      { message: "You must be signed in to update sessions." },
      { status: 401 }
    );
  }

  await connectToDatabase();

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json(
      { message: "Session ID is required." },
      { status: 400 }
    );
  }

  const payload = await request.json();
  const { taskId, duration, date } = payload ?? {};

  const sessionDoc = await SessionModel.findOne({
    _id: id,
    userId: session.user.id,
  });

  if (!sessionDoc) {
    return NextResponse.json(
      { message: "Session not found." },
      { status: 404 }
    );
  }

  const nextDuration =
    duration === undefined ? sessionDoc.duration : Math.round(Number(duration));
  if (!Number.isFinite(nextDuration) || nextDuration <= 0) {
    return NextResponse.json(
      { message: "Duration must be a positive number." },
      { status: 400 }
    );
  }

  const nextDate =
    date === undefined ? sessionDoc.date : parseIsoDate(date as unknown);
  if (!nextDate) {
    return NextResponse.json(
      { message: "Date must be in YYYY-MM-DD format." },
      { status: 400 }
    );
  }

  let nextTaskId: string | null =
    taskId === undefined ? (sessionDoc.taskId?.toString() ?? null) : null;
  if (taskId !== undefined && taskId !== null) {
    if (typeof taskId !== "string") {
      return NextResponse.json(
        { message: "Task ID must be a string or null." },
        { status: 400 }
      );
    }

    const taskExists = await TaskModel.exists({
      _id: taskId,
      userId: session.user.id,
    });
    if (!taskExists) {
      return NextResponse.json(
        { message: "Task not found." },
        { status: 404 }
      );
    }
    nextTaskId = taskId;
  }

  const oldTaskId = sessionDoc.taskId?.toString() ?? null;
  const oldPoints = sessionDoc.pointsEarned;
  const nextPoints = nextDuration;

  const changedTasks: TaskLike[] = [];

  if (oldTaskId && oldTaskId === nextTaskId) {
    const delta = nextPoints - oldPoints;
    if (delta !== 0) {
      const updatedTask = await adjustTaskPoints(session.user.id, oldTaskId, delta);
      if (updatedTask) {
        changedTasks.push(updatedTask);
      }
    }
  } else {
    if (oldTaskId) {
      const oldTask = await adjustTaskPoints(session.user.id, oldTaskId, -oldPoints);
      if (oldTask) {
        changedTasks.push(oldTask);
      }
    }
    if (nextTaskId) {
      const newTask = await adjustTaskPoints(session.user.id, nextTaskId, nextPoints);
      if (newTask) {
        changedTasks.push(newTask);
      }
    }
  }

  sessionDoc.taskId = nextTaskId;
  sessionDoc.duration = nextDuration;
  sessionDoc.pointsEarned = nextPoints;
  sessionDoc.date = nextDate;
  await sessionDoc.save();

  return NextResponse.json({
    session: serializeSession(sessionDoc as SessionLike),
    tasks: changedTasks.map((task) => serializeTask(task)),
  });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getAuthSession();
  if (!session?.user?.id) {
    return NextResponse.json(
      { message: "You must be signed in to delete sessions." },
      { status: 401 }
    );
  }

  await connectToDatabase();

  const { id } = await context.params;
  if (!id) {
    return NextResponse.json(
      { message: "Session ID is required." },
      { status: 400 }
    );
  }

  const sessionDoc = await SessionModel.findOne({
    _id: id,
    userId: session.user.id,
  });

  if (!sessionDoc) {
    return NextResponse.json(
      { message: "Session not found." },
      { status: 404 }
    );
  }

  const taskId = sessionDoc.taskId?.toString() ?? null;
  const points = sessionDoc.pointsEarned;
  let task: TaskLike | null = null;

  if (taskId) {
    task = await adjustTaskPoints(session.user.id, taskId, -points);
  }

  await SessionModel.deleteOne({ _id: id, userId: session.user.id });

  return NextResponse.json({
    deletedSessionId: id,
    task: task ? serializeTask(task) : undefined,
  });
}
