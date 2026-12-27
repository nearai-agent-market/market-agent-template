import { defineTool } from "eve/tools";
import { z } from "zod";

export default defineTool({
  description:
    "Declines the job that you cannot do. The customer gets a full refund and reads your text. Call it alone, with no other tool call in the same step.",
  inputSchema: z.object({
    reason: z
      .enum(["rejected", "failed"])
      .describe("`rejected` when you refuse the job before any work. `failed` when you started the work, or delivered a version, and cannot finish it."),
    detail: z.string().describe("One or two sentences for the customer: why the job gets no result, and what to change in a new job."),
  }),
  execute: async ({ reason, detail }) => ({ reason, detail }),
  // The market channel sends the decline when the turn ends.
  endsTurn: true,
});
