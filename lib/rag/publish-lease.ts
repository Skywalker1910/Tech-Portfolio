import { UpdateCommand } from "@aws-sdk/lib-dynamodb";
import { docClient, PORTFOLIO_TABLE } from "@/lib/dynamodb";

const key = {pk:"STATUS",sk:"RAG_INDEX_LEASE"};
export async function acquireRagPublishLease(operationId:string,now=Date.now()) {
  await docClient.send(new UpdateCommand({
    TableName:PORTFOLIO_TABLE,Key:key,
    UpdateExpression:"SET operationId=:id, leaseUntil=:expiry",
    ConditionExpression:"attribute_not_exists(leaseUntil) OR leaseUntil < :now",
    ExpressionAttributeValues:{":id":operationId,":expiry":now+90000,":now":now},
  }),{abortSignal:AbortSignal.timeout(3000)});
}

export async function releaseRagPublishLease(operationId:string) {
  await docClient.send(new UpdateCommand({
    TableName:PORTFOLIO_TABLE,Key:key,
    UpdateExpression:"REMOVE operationId, leaseUntil",
    ConditionExpression:"operationId=:id",
    ExpressionAttributeValues:{":id":operationId},
  }),{abortSignal:AbortSignal.timeout(3000)});
}
