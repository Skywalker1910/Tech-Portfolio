import { createHash, randomUUID } from "node:crypto";
import { isIP } from "node:net";
import { TransactGetCommand, TransactWriteCommand } from "@aws-sdk/lib-dynamodb";
import { docClient, PORTFOLIO_TABLE } from "./dynamodb";

const day = 86400;
const unavailable = () => Response.json({ error: "Login temporarily unavailable." }, { status: 503 });
const locked = (seconds: number) => Response.json({ error: "Login locked." }, {
  status: 429, headers: { "Retry-After": String(seconds), "Cache-Control": "no-store" },
});

function logLimitFailure(error: unknown) {
  const detail = error && typeof error === "object" ? error as {
    name?: unknown;
    Code?: unknown;
    $metadata?: { httpStatusCode?: unknown; requestId?: unknown };
  } : {};
  console.error("[admin-login-limit] DynamoDB request failed", {
    errorName: typeof detail.name === "string" ? detail.name : "UnknownError",
    errorCode: typeof detail.Code === "string" ? detail.Code : undefined,
    httpStatusCode: typeof detail.$metadata?.httpStatusCode === "number" ? detail.$metadata.httpStatusCode : undefined,
    requestId: typeof detail.$metadata?.requestId === "string" ? detail.$metadata.requestId : undefined,
  });
}

// Called only after authenticating the gateway and its device assertion.
export async function checkLoginAttempt(device: string, address: string, validKey: boolean) {
  if (!isIP(address)) {
    console.error("[admin-login-limit] Trusted gateway did not provide a valid X-Admin-Client-IP header");
    return unavailable();
  }
  const ip = isIP(address) === 6 ? new URL(`http://[${address}]`).hostname : address;
  const keys = [`device#${device}`, `ip#${createHash("sha256").update(ip).digest("hex")}`]
    .map(sk => ({ pk: "ADMIN_LOGIN_LIMIT", sk }));

  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const read = await docClient.send(new TransactGetCommand({
        TransactItems: keys.map(Key => ({ Get: { TableName: PORTFOLIO_TABLE, Key } })),
      }));
      const now = Math.floor(Date.now() / 1000);
      const records = keys.map((_, index) => read.Responses?.[index].Item);
      const remaining = Math.max(...records.map(record => (record?.lockedUntil ?? 0) - now));
      if (remaining > 0) return locked(remaining);
      if (validKey) return null;

      const counts = records.map(record => (record && record.expiresAt > now ? record.failures : 0) + 1);
      const block = counts.some(count => count >= 3);
      await docClient.send(new TransactWriteCommand({
        TransactItems: keys.map((key, index) => {
          const previous = records[index];
          return { Put: {
            TableName: PORTFOLIO_TABLE,
            Item: { ...key, failures: counts[index], revision: randomUUID(), expiresAt: now + day, lockedUntil: block ? now + day : 0 },
            ConditionExpression: previous ? "revision = :previous" : "attribute_not_exists(pk)",
            ExpressionAttributeValues: previous ? { ":previous": previous.revision } : undefined,
          } };
        }),
      }));
      return block ? locked(day) : Response.json({ error: "Invalid admin key." }, { status: 401 });
    } catch (error) {
      if (!(error instanceof Error) || !["TransactionCanceledException", "TransactionConflictException"].includes(error.name)) {
        logLimitFailure(error);
        return unavailable();
      }
    }
  }
  console.error("[admin-login-limit] Login limit transaction retries exhausted");
  return unavailable();
}
