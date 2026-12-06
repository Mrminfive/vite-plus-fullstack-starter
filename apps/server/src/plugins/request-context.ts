import fp from 'fastify-plugin';
import { runWithRequestContext } from '../shared/context';

/**
 * 全局请求上下文插件：
 * 1. 通过回调式 onRequest 钩子建立 AsyncLocalStorage 上下文，保证跨异步生命周期稳定透传；
 * 2. 在响应头回写 x-request-id，便于客户端与日志、Outbox 事件串联排障。
 */
export const requestContextPlugin = fp(async (app) => {
  app.addHook('onRequest', (req, _reply, done) => {
    runWithRequestContext({ requestId: req.id, actor: null }, done);
  });

  app.addHook('onSend', async (req, reply, payload) => {
    reply.header('x-request-id', req.id);
    return payload;
  });
});
