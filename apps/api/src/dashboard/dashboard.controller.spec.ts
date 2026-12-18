import { describe, expect, it } from 'vitest';
import { Reflector } from '@nestjs/core';

import { ROLES_KEY } from '../auth/decorators/roles.decorator.js';
import { DashboardController } from './dashboard.controller.js';

describe('DashboardController Authorization', () => {
  const reflector = new Reflector();

  it('restricts GET /dashboard/summary strictly to DIRECTOR role', () => {
    const roles = reflector.get<string[]>(
      ROLES_KEY,
      DashboardController.prototype.getSummary,
    );
    expect(roles).toEqual(['DIRECTOR']);
    expect(roles).not.toContain('SUPERVISOR');
  });
});
