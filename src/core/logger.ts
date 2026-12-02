import pino, { Logger, TransportTargetOptions } from 'pino';

import { redactSecretFields, redactSecretText } from './logRedaction';

export interface CreateLoggerArgs {
  level?: string;
  isConsoleEnabled?: boolean;
  isFileEnabled?: boolean;
  filePath?: string;
  betterStackToken?: string;
  betterStackEndpoint?: string;
}

function buildLogtailIngestUrl(hostnameOrUrl: string): string {
  const trimmedValue = hostnameOrUrl.trim();

  if (
    trimmedValue.startsWith('https://') ||
    trimmedValue.startsWith('http://')
  ) {
    return trimmedValue;
  }

  return `https://${trimmedValue}`;
}

export function createLogger(args?: CreateLoggerArgs): Logger {
  const {
    // An empty LOG_LEVEL= line in .env is a common template leftover; pino refuses '' and the app dies at start.
    level = process.env.LOG_LEVEL?.trim() || 'info',
    isConsoleEnabled = true,
    isFileEnabled = false,
    filePath = './logs/output.logs',
    betterStackToken = process.env.BETTERSTACK_TOKEN,
    betterStackEndpoint = process.env.BETTERSTACK_ENDPOINT,
  } = args ?? {};

  const betterStackTokenResolved = betterStackToken?.trim();
  const betterStackEndpointRaw = betterStackEndpoint?.trim();
  const betterStackEndpointResolved = betterStackEndpointRaw
    ? buildLogtailIngestUrl(betterStackEndpointRaw)
    : undefined;

  const transportTargetList: TransportTargetOptions[] = [];

  if (isConsoleEnabled) {
    transportTargetList.push({
      target: 'pino-pretty',
      level: 'info',
      options: {
        colorize: true,
        translateTime: 'SYS:standard',
        ignore: 'pid,hostname',
      },
    });
  }

  if (isFileEnabled) {
    transportTargetList.push({
      target: 'pino-pretty',
      options: {
        destination: filePath,
        mkdir: true,
        colorize: false,
      },
    });
  }

  if (betterStackTokenResolved && betterStackEndpointResolved) {
    transportTargetList.push({
      target: '@logtail/pino',
      options: {
        sourceToken: betterStackTokenResolved,
        options: { endpoint: betterStackEndpointResolved },
      },
    });
  }

  return pino({
    level,
    // Exchange libraries log request payloads and stream keys; secrets must never reach log files.
    formatters: {
      log: (object) => redactSecretFields(object),
    },
    hooks: {
      logMethod(inputArgs, method) {
        const redactedArgs = inputArgs.map((argument) =>
          typeof argument === 'string' ? redactSecretText(argument) : argument,
        ) as typeof inputArgs;

        return method.apply(this, redactedArgs);
      },
    },
    serializers: {
      error: pino.stdSerializers.wrapErrorSerializer((error) => ({
        ...error,
        code: (error as Record<string, unknown>).code,
        exchange: (error as Record<string, unknown>).exchange,
      })),
    },
    transport: {
      targets: transportTargetList,
    },
  });
}

let loggerInstance: Logger | null = null;

export const logger = new Proxy({} as Logger, {
  get(_target, property) {
    if (!loggerInstance) {
      loggerInstance = createLogger({
        isConsoleEnabled: true,
        isFileEnabled: true,
      });
    }

    return loggerInstance[property as keyof Logger];
  },
});
