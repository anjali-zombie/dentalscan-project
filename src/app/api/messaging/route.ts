import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

/* Prisma Singleton*/

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

const prisma = globalForPrisma.prisma ??
  new PrismaClient({
    log: ["error", "warn"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

/**
 * CHALLENGE: MESSAGING SYSTEM
 * 
 * Your goal is to build a basic communication channel between the Patient and Dentist.
 * 1. Implement the POST handler to save a new message into a Thread.
 * 2. Implement the GET handler to retrieve message history for a given thread.
 * 3. Focus on data integrity and proper relations.
 */

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const threadId = searchParams.get("threadId")?.trim();

    if (!threadId) {
      return NextResponse.json(
        { ok: false, error: "Missing threadId" }, 
        { status: 400 }
      );
    }

  // TODO: Fetch messages for this thread
    const thread = await prisma.thread.findUnique({
        where: { id: threadId },
        include: {
          messages: {
            orderBy: {
              createdAt: "asc",
            },
          },
        },
      });
      
      if (!thread) {
      return NextResponse.json(
        { ok: false, error: "Thread not found" },
        { status: 404 }
      );
    }
    return NextResponse.json({
      ok: true,
      threadId: thread.id,
      patientId: thread.patientId,
      messages: thread.messages,
    });
  } catch (err) {
    console.error("Messaging GET Error:", err);

    return NextResponse.json(
      { ok: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const threadId =
      typeof body.threadId === "string"
        ? body.threadId.trim()
        : undefined;

    const patientId =
      typeof body.patientId === "string"
        ? body.patientId.trim()
        : undefined;

    const content =
      typeof body.content === "string"
        ? body.content.trim()
        : undefined;

    const sender =
      typeof body.sender === "string"
        ? body.sender.trim().toUpperCase()
        : undefined;

    if (!threadId || !patientId || !content || !sender) {
      return NextResponse.json(
        {
          ok: false,
          error:
            "threadId, patientId, content and sender are required",
        },
        { status: 400 }
      );
    }

    if (!["PATIENT", "DENTIST"].includes(sender)) {
      return NextResponse.json(
        {
          ok: false,
          error: "sender must be PATIENT or DENTIST",
        },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      let thread = await tx.thread.findUnique({
        where: { id: threadId },
      });

      if (!thread) {
        thread = await tx.thread.create({
          data: {
            id: threadId,
            patientId,
          },
        });
      }
      const message = await tx.message.create({
        data: {
          threadId: thread.id,
          content,
          sender,
        },
      });

      return { thread, message };
    });

    queueMicrotask(() => {
      console.log(
        `[STUB] New message in thread ${threadId}: ${content}`
      );
    });

    return NextResponse.json(
      {
        ok: true,
        thread: result.thread,
        message: result.message,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error("Messaging API Error:", err);

    if (err?.code === "P1001") {
      return NextResponse.json(
        { ok: false, error: "Database unavailable" },
        { status: 503 }
      );
    }

    return NextResponse.json(
      { ok: false, error: "Internal Server Error" },
      { status: 500 }
    );
  }
}
