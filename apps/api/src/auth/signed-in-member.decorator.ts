import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { RequestWithMember } from './team-member.guard.js';

/** The id of the team member signed in, on a route behind TeamMemberGuard. */
export const SignedInMember = createParamDecorator((_data: unknown, context: ExecutionContext): string => {
  return context.switchToHttp().getRequest<RequestWithMember>().teamMember!.id;
});
