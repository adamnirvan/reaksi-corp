import { describe, expect, it } from 'vitest';
import { Reflector } from '@nestjs/core';

import { ROLES_KEY } from '../auth/decorators/roles.decorator.js';
import { ProjectsController } from './projects.controller.js';

describe('ProjectsController Lifecycle Authorization', () => {
  const reflector = new Reflector();

  it('restricts startRetention and complete strictly to DIRECTOR', () => {
    for (const method of ['startRetention', 'complete'] as const) {
      const roles = reflector.get<string[]>(
        ROLES_KEY,
        ProjectsController.prototype[method],
      );
      expect(roles).toEqual(['DIRECTOR']);
      expect(roles).not.toContain('SUPERVISOR');
    }
  });
});
