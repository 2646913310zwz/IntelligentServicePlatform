export const RouteRank = {
  Dashboard: 10,
  Chat: 20,
  Knowledge: 30,
  Tools: 40,
  Agent: 50,
  Workflow: 60,
  Analytics: 70,
  Marketplace: 80,
  Memory: 90,
  Eval: 100,
  Safety: 110,
  Cost: 120,
  Prompt: 130,
  Integration: 140,
} as const;

export type RouteRank = (typeof RouteRank)[keyof typeof RouteRank];
