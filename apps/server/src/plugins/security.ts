import fastifyHelmet from '@fastify/helmet';
import fastifyRateLimit from '@fastify/rate-limit';
import fp from 'fastify-plugin';
import { DomainError } from '../shared/errors';

export interface SecurityPluginOptions {
  /** 每分钟单 IP 最大请求数；设为 0 可在特定测试场景关闭限流。 */
  rateLimitMax?: number;
}

/**
 * 全局安全响应头与限流插件：
 * 统一挂载 Helmet 安全头，并将限流异常转为 DomainError 交由全局错误处理器映射为标准 429 信封。
 */
export const securityPlugin = fp<SecurityPluginOptions>(async (app, opts) => {
  await app.register(fastifyHelmet, {
    global: true,
    contentSecurityPolicy: false,
  });

  const max = opts.rateLimitMax ?? 120;
  if (max > 0) {
    await app.register(fastifyRateLimit, {
      global: true,
      max,
      timeWindow: '1 minute',
      errorResponseBuilder(_req, context) {
        return new DomainError({
          code: 'TOO_MANY_REQUESTS',
          message: `Rate limit exceeded, retry in ${context.after}`,
        });
      },
    });
  }
});
