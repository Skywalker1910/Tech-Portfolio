import { ArcadeError, validateCountry, validateName } from "./policy";
import { reviewName } from "./moderation";
import { claimReview, publishedScore, saveScore } from "./repository";
import { validateCompletedRun, verifyRun } from "./runs";

export async function publishScore(body:Record<string,unknown>, dependencies: { reviewName: typeof reviewName; saveScore: typeof saveScore; publishedScore?: typeof publishedScore; claimReview?:typeof claimReview }={ reviewName, saveScore, publishedScore, claimReview }) {
  if (body.publish !== true) throw new ArcadeError("Confirm public score publication.");
  const name=validateName(body.name), country=validateCountry(body.country);
  const ticket=verifyRun(body.ticket);
  const run=validateCompletedRun(body,ticket);
  const release = await dependencies.claimReview?.(ticket.id);
  try {
    const existing=await dependencies.publishedScore?.(ticket.id);
    if(existing) return existing;
    const review=await dependencies.reviewName(name);
    return await dependencies.saveScore(ticket,run,review,country);
  } finally { await release?.(); }
}
