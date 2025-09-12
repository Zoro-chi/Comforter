import { pinoHttp } from "pino-http";
import pino from "pino";

const pinoLogger = pino({
  level: "info",
  base: {
    serviceName: "comforter-backend",
  },
  serializers: pino.stdSerializers,
  timestamp: () => `,"time":"${new Date(Date.now()).toISOString()}"`,
  transport: {
    target: "pino-pretty", // for production we can use sentry
    level: "error",
  },
});

// Create a type-safe logger wrapper
export const logger = {
  info: (message: string, data?: any) => pinoLogger.info(data, message),
  debug: (message: string, data?: any) => pinoLogger.debug(data, message),
  warn: (message: string, data?: any) => pinoLogger.warn(data, message),
  error: (message: string, data?: any) => pinoLogger.error(data, message),
  fatal: (message: string, data?: any) => pinoLogger.fatal(data, message),
  trace: (message: string, data?: any) => pinoLogger.trace(data, message),
};

export const httpLogger = pinoHttp({
  level: "error",
  logger: pinoLogger,
});
