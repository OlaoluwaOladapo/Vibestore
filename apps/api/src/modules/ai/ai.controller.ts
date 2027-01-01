import { Body, Controller, Get, HttpCode, Post, Req, Res } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { aiChatSchema, type AIChatInput, type AIChatResponseDTO } from '@vibestore/shared';
import type { Request, Response } from 'express';
import { CurrentUser, Public, type AuthUser } from '../../common/decorators';
import { resolveCartIdentity } from '../../common/identity';
import { zod } from '../../common/zod.pipe';
import { AppConfigService } from '../../core/app-config.service';
import { AiService } from './ai.service';

@Controller('ai')
export class AiController {
  constructor(
    private readonly ai: AiService,
    private readonly config: AppConfigService,
  ) {}

  @Public()
  @Get('status')
  status() {
    return this.ai.engineInfo();
  }

  /** Public so guests can try the assistant; order lookups still require sign-in. */
  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @HttpCode(200)
  @Post('chat')
  async chat(
    @Body(zod(aiChatSchema)) body: AIChatInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
    @CurrentUser() user?: AuthUser,
  ): Promise<AIChatResponseDTO> {
    const identity = resolveCartIdentity(req, res, user, this.config);
    return this.ai.chat(identity, body);
  }

  @Get('conversations')
  conversations(@CurrentUser() user: AuthUser) {
    return this.ai.conversations(user.id);
  }
}
