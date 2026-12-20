import { z } from "zod";
import { Batch } from "./engine";
import { cutoff, drop } from "./clock";
const id = z.string().min(1).max(100);
const batch = { batchId: id };
export const schemas = {
  list_batches: z.object({ gateId: id }),
  join_batch: z.object({
    ...batch,
    dishId: id,
    studentId: id.regex(/^[\w-]+$/),
  }),
  batch_status: z.object(batch),
  decide_batch: z.object(batch),
  verify_pickup: z.object({ ...batch, qrToken: id }),
};
export type Tool = keyof typeof schemas;
export function execute(b: Batch, name: Tool, args: unknown, external = false) {
  if (name === "list_batches")
    return {
      batches:
        schemas.list_batches.parse(args).gateId === b.gateId ? [b.list()] : [],
    };
  if (schemas.batch_status.parse(args).batchId !== b.id)
    throw Error("Unknown batch.");
  switch (name) {
    case "join_batch": {
      const a = schemas.join_batch.parse(args);
      return b.join(a.studentId, a.dishId);
    }
    case "batch_status":
      return b.status();
    case "decide_batch": {
      b.advance(cutoff);
      return {
        ...b.status(),
        released: b.state === "released" ? b.count : 0,
        bags: b.holds
          .filter((h) => h.paid)
          .map((h) => ({
            bag: h.bag,
            ...(external && !h.studentId.startsWith("guest:")
              ? { studentId: h.studentId, qrToken: h.qrToken }
              : {}),
          })),
      };
    }
    case "verify_pickup": {
      if (external && b.state === "confirmed") b.advance(drop);
      return b.verify(schemas.verify_pickup.parse(args).qrToken);
    }
  }
}
