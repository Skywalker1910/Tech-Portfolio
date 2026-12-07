import { UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { docClient, PORTFOLIO_TABLE } from "./dynamodb";

/** Atomic fixed-window quota shared by all SSR instances. */
export async function reserveRequest(scope:string, limit:number, seconds:number) {
  const window = Math.floor(Date.now()/1000/seconds);
  const end = (window+1)*seconds;
  try {
    await docClient.send(new UpdateCommand({
      TableName:PORTFOLIO_TABLE, Key:{pk:"REQUEST_QUOTA",sk:scope+"#"+window},
      ConditionExpression:"attribute_not_exists(#used) OR #used < :limit",
      UpdateExpression:"SET expiresAt = :expires ADD #used :one",
      ExpressionAttributeNames:{"#used":"used"},ExpressionAttributeValues:{":limit":limit,":one":1,":expires":end+86400}
    }), {abortSignal:AbortSignal.timeout(4000)});
    return null;
  } catch (error) {
    const limited = error instanceof Error && error.name === "ConditionalCheckFailedException";
    return Response.json({error:limited?"Request limit reached. Try again later.":"Service temporarily unavailable."},{
      status:limited?429:503, headers:{"Cache-Control":"no-store","Retry-After":String(limited?Math.max(1,end-Math.floor(Date.now()/1000)):30)}
    });
  }
}
