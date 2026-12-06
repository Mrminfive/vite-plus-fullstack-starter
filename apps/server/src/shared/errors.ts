import type { ApiErrorCode } from '@repo/contracts/errors';

/**
 * 传输协议无关的领域错误：
 * 业务层只表达标准错误码与可读语义，HTTP 状态码映射唯一收口于全局错误处理器插件。
 */
export class DomainError extends Error {
  readonly code: ApiErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(params: { code: ApiErrorCode; message: string; details?: Record<string, unknown> }) {
    super(params.message);
    this.name = 'DomainError';
    this.code = params.code;
    this.details = params.details;
  }
}
