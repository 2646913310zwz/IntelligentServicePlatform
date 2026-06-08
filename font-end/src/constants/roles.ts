export const RoleType = {
  Admin: 'admin',
  User: 'user',
  Developer: 'developer',
} as const;

export type RoleType = (typeof RoleType)[keyof typeof RoleType];
