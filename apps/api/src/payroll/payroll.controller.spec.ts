import { describe, expect, it } from 'vitest';
import { Reflector } from '@nestjs/core';

import { ROLES_KEY } from '../auth/decorators/roles.decorator.js';
import { PayrollController } from './payroll.controller.js';

describe('PayrollController Authorization', () => {
  const reflector = new Reflector();

  it('restricts all Payroll endpoints strictly to DIRECTOR role', () => {
    const methods: Array<keyof PayrollController> = [
      'create',
      'findAll',
      'getSummary',
      'findOne',
    ];

    for (const method of methods) {
      const roles = reflector.get<string[]>(
        ROLES_KEY,
        PayrollController.prototype[method],
      );
      expect(roles).toEqual(['DIRECTOR']);
      expect(roles).not.toContain('SUPERVISOR');
    }
  });
});
