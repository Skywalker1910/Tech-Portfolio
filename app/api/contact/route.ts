import { NextRequest, NextResponse } from "next/server";
import { PutCommand, paginateScan } from "@aws-sdk/lib-dynamodb";
import { reserveRequest } from "@/lib/request-quota";
import { bindId, browserBinding } from "@/lib/analytics-binding";
import { readBoundedBody } from "@/lib/bounded-request";
import { docClient, CONTACTS_TABLE, DeleteCommand, UpdateCommand } from "@/lib/dynamodb";
import { isValidAdminRequest } from "@/lib/adminAuth";
import { getAnalyticsVisitorReference } from "@/lib/analytics";
import { retentionEpoch } from "@/lib/analytics-policy";

// This route must be dynamic so POST requests are handled at request time.
// The GitHub Pages static export excludes it via a webpack stub in next.config.ts.
export const dynamic = "force-dynamic";

type SenderType = "recruiter" | "visitor" | "friend" | "test" | null;

type ContactSubmission = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  message: string;
  submittedAt: string;
  read: boolean;
  senderType: SenderType;
  visitorKey?: string;
  visitorId?: string;
  expiresAt:number;
};

export async function POST(req: NextRequest) {
  try {
    let body;
    try { body=JSON.parse((await readBoundedBody(req,16384)).toString()); }
    catch(error) { return NextResponse.json({error:"Invalid submission."},{status:error instanceof RangeError?413:400}); }
    if (!body || typeof body !== "object") return NextResponse.json({error:"Invalid submission."},{status:400});
    const { firstName, lastName, email, message, analyticsVisitorId } = body;

    // Validate required fields
    if (![firstName,lastName,email,message].every(v=>typeof v === "string" && v.trim()) || firstName.length>80 || lastName.length>80 || email.length>254 || message.length>4000) {
      return NextResponse.json(
        { error: "All fields are required" },
        { status: 400 }
      );
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: "Invalid email format" },
        { status: 400 }
      );
    }

    const visitor = getAnalyticsVisitorReference(bindId(browserBinding(req),analyticsVisitorId));
    const denied = await reserveRequest("contact", 30, 3600);
    if (denied) return denied;
    const submission: ContactSubmission = {
      id: crypto.randomUUID(),
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: email.trim().toLowerCase(),
      message: message.trim(),
      submittedAt: new Date().toISOString(),
      read: false,
      senderType: null,
      expiresAt:retentionEpoch("contacts"),
      ...(visitor ?? {}),
    };

    await docClient.send(
      new PutCommand({
        TableName: CONTACTS_TABLE,
        Item: submission,
      })
    );

    return NextResponse.json(
      { success: true, message: "Message received!" },
      { status: 201 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("Contact form error:", message, error);
    return NextResponse.json(
      { error: "Failed to process your message" },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  if (!await isValidAdminRequest(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const items = [];
    for await (const page of paginateScan({client:docClient},{TableName:CONTACTS_TABLE})) items.push(...(page.Items ?? []));
    return NextResponse.json(items,{headers:{"Cache-Control":"no-store"}});
  } catch (error) {
    console.error("Error fetching submissions:", error);
    return NextResponse.json(
      { error: "Failed to fetch submissions" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  if (!await isValidAdminRequest(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { id } = await req.json();
    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "Missing or invalid id" }, { status: 400 });
    }

    await docClient.send(
      new DeleteCommand({ TableName: CONTACTS_TABLE, Key: { id } })
    );
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting submission:", error);
    return NextResponse.json({ error: "Failed to delete submission" }, { status: 500 });
  }
}

const VALID_SENDER_TYPES = new Set(["recruiter", "visitor", "friend", "test", null]);

export async function PATCH(req: NextRequest) {
  if (!await isValidAdminRequest(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { id, read, senderType } = body;

    if (!id || typeof id !== "string") {
      return NextResponse.json({ error: "Missing or invalid id" }, { status: 400 });
    }

    const updates: string[] = [];
    const names: Record<string, string> = {};
    const values: Record<string, unknown> = {};

    if (typeof read === "boolean") {
      updates.push("#rd = :read");
      names["#rd"] = "read";
      values[":read"] = read;
    }

    if ("senderType" in body) {
      if (!VALID_SENDER_TYPES.has(senderType)) {
        return NextResponse.json({ error: "Invalid senderType" }, { status: 400 });
      }
      updates.push("senderType = :senderType");
      values[":senderType"] = senderType ?? null;
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: "No fields to update" }, { status: 400 });
    }

    await docClient.send(
      new UpdateCommand({
        TableName: CONTACTS_TABLE,
        Key: { id },
        UpdateExpression: `SET ${updates.join(", ")}`,
        ExpressionAttributeNames: Object.keys(names).length ? names : undefined,
        ExpressionAttributeValues: values,
      })
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error updating submission:", error);
    return NextResponse.json({ error: "Failed to update submission" }, { status: 500 });
  }
}
