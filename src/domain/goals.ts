import type { GoalCategory } from "./types";

export const GOAL_OPTIONS: { key: string; label: string; category: GoalCategory }[] = [
  { key: "energy", label: "I want more energy.", category: "energy" },
  { key: "stronger", label: "I want to feel stronger.", category: "strength" },
  { key: "mobility", label: "I want to improve my mobility.", category: "mobility" },
  { key: "confidence", label: "I want to feel more confident.", category: "confidence" },
  { key: "sleep", label: "I want to improve my sleep.", category: "sleep" },
  { key: "fat_loss", label: "I want to lose body fat.", category: "weight" },
  { key: "muscle", label: "I want to build muscle.", category: "strength" },
  { key: "maintain", label: "I want to maintain my health.", category: "wellbeing" },
  { key: "return", label: "I want to return to exercise.", category: "movement" },
  { key: "habits", label: "I want to manage my daily habits.", category: "custom" },
  { key: "move_comfortably", label: "I want to move more comfortably.", category: "mobility" },
  { key: "physio", label: "I want to support my physiotherapy programme.", category: "rehab" },
  { key: "stress", label: "I want to feel less stressed.", category: "wellbeing" },
  { key: "performance", label: "I want to improve athletic performance.", category: "endurance" },
  { key: "figuring_out", label: "I'm still figuring it out.", category: "wellbeing" },
];
