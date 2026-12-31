import { describe, expect, it } from "vitest";

import { jobIdFromSearch, runRange } from "./run-filters";

const none = { range: "", status: "", workflow: "", request: "" };

describe("runRange", () => {
  it.each([
    ["no filters", {}, "7d"],
    ["a finished status", { status: "dead,rejected" }, "7d"],
    ["open and finished mixed", { status: "queued,dead" }, "7d"],
    ["awaiting approval", { status: "pending_approval" }, "all"],
    ["live", { status: "queued,running" }, "all"],
    ["one workflow", { workflow: "w" }, "all"],
    ["one request", { request: "r" }, "all"],
    ["an explicit choice wins", { range: "7d", status: "pending_approval" }, "7d"],
    ["explicit all", { range: "all" }, "all"],
    ["a junk range", { range: "1y" }, "7d"],
  ])("%s", (_n, v, expected) => expect(runRange({ ...none, ...v })).toBe(expected));
});

describe("jobIdFromSearch", () => {
  const A = "6a283d6bac931f6ce3a157c1", B = "6a283d6bac931f6c1819adf9";
  it.each([
    ["a full ID, loaded or not", "6A283D6BAC931F6C00000000", "6a283d6bac931f6c00000000"],
    ["the ID as the list shows it", "…e3a157c1", A],
    ["without the ellipsis", "1819adf9", B],
    ["too short to be an ID", "adf9", null],
    ["not on this page", "…ffffffff", null],
    ["a request ID", "req-quiz-1", null],
  ])("%s", (_n, text, expected) => expect(jobIdFromSearch(text, [A, B])).toBe(expected));
  it("an ambiguous ending is not guessed", () => expect(jobIdFromSearch("e3a157c1", [A, `0000${A.slice(4)}`])).toBeNull());
});
