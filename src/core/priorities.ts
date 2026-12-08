import { PARTS, type Part } from "./model";
import type { CoachPriority } from "./coachTypes";

export const PRIORITIES: Record<CoachPriority, string> = {
  balanced: "全身をバランスよく",
  chest: "胸",
  back: "背中",
  shoulders: "肩",
  arms: "腕",
  abs: "腹部",
  legs: "脚・お尻",
};
export const partPriority = {
  chest: "chest", upperChest: "chest",
  lats: "back", upperBack: "back", erectors: "back",
  frontDelts: "shoulders", sideDelts: "shoulders", rearDelts: "shoulders",
  biceps: "arms", triceps: "arms", forearms: "arms",
  quads: "legs", hamstrings: "legs", glutes: "legs", calves: "legs",
  abs: "abs",
} satisfies Record<Part, Exclude<CoachPriority, "balanced">>;

export const priorityParts = Object.fromEntries(
  Object.keys(PRIORITIES).map(priority => [
    priority, PARTS.filter(part => priority === "balanced" || partPriority[part] === priority),
  ]),
) as Record<CoachPriority, Part[]>;
