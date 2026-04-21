import { NextResponse } from "next/server";
import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

const prisma = 
 globalForPrisma.prisma ??
  new PrismaClient({
    log: ["error", "warn"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

/**
 * CHALLENGE: NOTIFICATION SYSTEM
 * 
 * Your goal is to implement a robust notification logic.
 * 1. When a scan is "completed", create a record in the Notification table.
 * 2. Return a success status to the client.
 * 3. Bonus: Handle potential errors (e.g., database connection issues).
 */

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const scanId =
      typeof body.scanId === "string" ? body.scanId.trim() : undefined;
    
    const status =
      typeof body.status === "string" ? body.status.trim() : undefined;

    if (!scanId || !status) {
      return NextResponse.json(
        { ok: false, error: "scanId and status are required" },
        { status: 400 }
      );
    }

    if (status !== "completed") {
      return NextResponse.json({
        ok: true,
        message: "No notification needed",
      });
    }
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.notification.findFirst({
        where: {
          scanId,
          type: "SCAN_COMPLETED",
        },
      });

      if (existing) {
        return {
          created: false,
          notification: existing,
        };
      }
      const notification = await tx.notification.create({
        data: {
          scanId,
          title: "New Scan Completed",
          message: `Patient scan ${scanId} is ready for clinic review.`,
          type: "SCAN_COMPLETED",
          read: false,
        },
      });
      return {
        created: true,
        notification,
      };
    });

    /* Simulated Async Notification Send  */

    queueMicrotask(() => {
      console.log(
        `[STUB] Alert sent to clinic for scan ${scanId} | notificationId=${result.notification.id}`
      );
    });

    return NextResponse.json(
      {
        ok: true,
        created: result.created,
        notification: result.notification,
        message: result.created
          ? "Notification triggered"
          : "Notification already exists",
      },
      { status: result.created ? 201 : 200 }
    );
  } catch (err: any) {
    console.error("Notification API Error:", err);
    if (err?.code === "P1001") {
      return NextResponse.json(
        {
          ok: false,
          error: "Database unavailable",
        },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        ok: false,
        error: "Internal Server Error",
      },
      { status: 500 }
    );
  }
}

