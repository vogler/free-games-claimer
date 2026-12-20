#!/usr/bin/env node

import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import chalk from 'chalk';
import { datetime, delay } from './src/util.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const STORES = {
  epic: {
    key: 'epic',
    name: 'Epic Games Store',
    file: 'epic-games.js',
    default: true,
  },
  prime: {
    key: 'prime',
    name: 'Amazon Prime Gaming',
    file: 'prime-gaming.js',
    default: true,
  },
  gog: {
    key: 'gog',
    name: 'GOG',
    file: 'gog.js',
    default: true,
  },
  mi: {
    key: 'mi',
    name: 'Xiaomi Mi Points',
    file: 'mi.ts',
    default: true,
  },
  aliexpress: {
    key: 'aliexpress',
    name: 'AliExpress',
    file: 'aliexpress.js',
    default: false,
  },
  unreal: {
    key: 'unreal',
    name: 'Unreal Engine / Fab',
    file: 'unrealengine.js',
    default: false,
  },
};

const parseDurationMs = input => {
  if (!input) return 24 * 60 * 60 * 1000;
  if ((/^\d+$/).test(input)) {
    const num = Number(input);
    return num <= 100 ? num * 60 * 60 * 1000 : num * 1000;
  }
  const match = input.match(/^(\d+(?:\.\d+)?)\s*(d|h|m|s)?$/i);
  if (!match) return 24 * 60 * 60 * 1000;
  const val = parseFloat(match[1]);
  const unit = (match[2] || 'h').toLowerCase();
  switch (unit) {
    case 'd': return val * 24 * 60 * 60 * 1000;
    case 'h': return val * 60 * 60 * 1000;
    case 'm': return val * 60 * 1000;
    case 's': return val * 1000;
    default: return val * 60 * 60 * 1000;
  }
};

const getNextScheduledDate = timeStr => {
  const [hourStr, minStr] = timeStr.split(':');
  const targetHour = parseInt(hourStr, 10) || 0;
  const targetMin = parseInt(minStr, 10) || 0;

  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate(), targetHour, targetMin, 0, 0);

  if (next.getTime() <= now.getTime()) {
    next.setDate(next.getDate() + 1);
  }
  return next;
};

const printHelp = () => {
  console.log(`
${chalk.bold('free-games-claimer')} - Unified Claimer & Scheduler

${chalk.bold('USAGE:')}
  node index.js [stores...] [options]
  bun index.js [stores...] [options]

${chalk.bold('STORES:')}
  ${Object.entries(STORES)
    .map(([k, s]) => `${chalk.green(k.padEnd(12))} ${s.name} ${s.default ? chalk.dim('(default)') : chalk.dim('(optional)')}`)
    .join('\n  ')}
  ${chalk.green('all'.padEnd(12))} Run all available stores

${chalk.bold('OPTIONS:')}
  --loop, -l [interval]  Run continuously in a loop (default: 24h, e.g. 1d, 12h, 30m)
  --time, -t <HH:MM>     Run once daily at specified 24h time (e.g. 09:00, 08:30)
  --all, -a              Include all optional stores
  --help, -h             Show this help menu

${chalk.bold('ENVIRONMENT VARIABLES:')}
  STORES                 Comma-separated list of stores (e.g. STORES=epic,prime,mi)
  LOOP=1                 Enable continuous loop mode
  LOOP_INTERVAL          Loop interval (e.g. 24h, 1d)
  SCHEDULE_TIME          Target daily time (e.g. 09:00)

${chalk.bold('EXAMPLES:')}
  node index.js                    # Run default stores once (Epic, Prime, GOG, Xiaomi)
  node index.js mi                 # Run only Xiaomi Mi Points claimer
  node index.js epic gog           # Run Epic Games and GOG claimers
  node index.js --loop 1d          # Run default stores every 24 hours
  node index.js --time 09:00       # Run default stores daily at 09:00 AM
`);
};

const runScript = (storeKey, storeInfo) => {
  return new Promise(resolve => {
    const filePath = path.resolve(__dirname, storeInfo.file);
    const isTypeScript = storeInfo.file.endsWith('.ts');

    let command = process.execPath;
    let args = [filePath];

    if (isTypeScript) {
      if (typeof Bun !== 'undefined') {
        command = 'bun';
        args = [filePath];
      } else {
        command = 'bun';
        args = [filePath];
      }
    }

    console.log();
    console.log(chalk.bold.cyan(`>>> Running ${storeInfo.name} (${storeInfo.file})...`));

    const child = spawn(command, args, {
      stdio: 'inherit',
      env: process.env,
      cwd: __dirname,
    });

    child.on('error', err => {
      if (err.code === 'ENOENT' && isTypeScript && command === 'bun') {
        // Fallback if bun is not found in PATH
        console.warn(chalk.yellow('\'bun\' command not found. Trying with \'npx tsx\'...'));
        const fallback = spawn('npx', ['tsx', filePath], {
          stdio: 'inherit',
          env: process.env,
          cwd: __dirname,
        });
        fallback.on('close', code => {
          resolve({ key: storeKey, code: code ?? 0 });
        });
        return;
      }
      console.error(chalk.red(`Failed to start ${storeInfo.file}:`), err.message);
      resolve({ key: storeKey, code: 1, error: err });
    });

    child.on('close', code => {
      resolve({ key: storeKey, code: code ?? 0 });
    });
  });
};

const parseArgs = () => {
  const args = process.argv.slice(2);
  let isLoop = process.env.LOOP === '1';
  let loopIntervalStr = process.env.LOOP_INTERVAL || '24h';
  let scheduleTime = process.env.SCHEDULE_TIME || null;
  let includeAll = false;
  const requestedStores = [];

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    } else if (arg === '--all' || arg === '-a') {
      includeAll = true;
    } else if (arg === '--loop' || arg === '-l') {
      isLoop = true;
      const next = args[i + 1];
      if (next && !next.startsWith('-') && !STORES[next.toLowerCase()] && next.toLowerCase() !== 'all') {
        loopIntervalStr = next;
        i++;
      }
    } else if (arg === '--time' || arg === '-t') {
      isLoop = true;
      const next = args[i + 1];
      if (next && (/^\d{1,2}:\d{2}$/).test(next)) {
        scheduleTime = next;
        i++;
      } else {
        console.error(chalk.red('Error: --time requires HH:MM format (e.g. --time 09:00)'));
        process.exit(1);
      }
    } else if (arg.startsWith('--loop=')) {
      isLoop = true;
      loopIntervalStr = arg.split('=')[1];
    } else if (arg.startsWith('--time=')) {
      isLoop = true;
      scheduleTime = arg.split('=')[1];
    } else if (!arg.startsWith('-')) {
      requestedStores.push(arg.toLowerCase());
    }
  }

  // Determine active stores
  let selectedStores = [];
  if (requestedStores.length > 0) {
    if (requestedStores.includes('all')) {
      selectedStores = Object.values(STORES);
    } else {
      for (const name of requestedStores) {
        if (STORES[name]) {
          selectedStores.push(STORES[name]);
        } else {
          console.error(chalk.red(`Unknown store: '${name}'. Run with --help to see available stores.`));
          process.exit(1);
        }
      }
    }
  } else if (process.env.STORES) {
    const names = process.env.STORES.split(',').map(s => s.trim().toLowerCase());
    for (const name of names) {
      if (STORES[name]) selectedStores.push(STORES[name]);
    }
  } else if (includeAll) {
    selectedStores = Object.values(STORES);
  } else {
    selectedStores = Object.values(STORES).filter(s => s.default);
  }

  return { isLoop, loopIntervalStr, scheduleTime, selectedStores };
};

const runBatch = async stores => {
  console.log(chalk.bold(`\n=== Starting Claimer Batch (${stores.map(s => s.name).join(', ')}) at ${datetime()} ===`));
  const results = [];

  for (const store of stores) {
    const res = await runScript(store.key, store);
    results.push(res);
  }

  console.log();
  console.log(chalk.bold('================ Execution Summary ================'));
  for (const r of results) {
    const store = STORES[r.key];
    const status = r.code === 0 ? chalk.green('SUCCESS') : chalk.red(`FAILED (exit code ${r.code})`);
    console.log(`${store.name.padEnd(25)} : ${status}`);
  }
  console.log(chalk.bold('==================================================='));
  console.log();

  return results;
};

const main = async () => {
  const { isLoop, loopIntervalStr, scheduleTime, selectedStores } = parseArgs();

  if (selectedStores.length === 0) {
    console.error(chalk.red('No stores selected to run.'));
    process.exit(1);
  }

  let isRunning = true;
  process.on('SIGINT', () => {
    console.log(chalk.yellow('\nReceived SIGINT. Shutting down runner...'));
    isRunning = false;
    process.exit(130);
  });
  process.on('SIGTERM', () => {
    console.log(chalk.yellow('\nReceived SIGTERM. Shutting down runner...'));
    isRunning = false;
    process.exit(143);
  });

  if (!isLoop) {
    const results = await runBatch(selectedStores);
    const hasFailures = results.some(r => r.code !== 0);
    process.exitCode = hasFailures ? 1 : 0;
    return;
  }

  console.log(chalk.bold.magenta('\n*** Continuous Scheduler Mode Active ***'));
  console.log(`Active stores: ${selectedStores.map(s => chalk.cyan(s.name)).join(', ')}`);

  while (isRunning) {
    try {
      await runBatch(selectedStores);
    } catch (err) {
      console.error(chalk.red('Unexpected error during batch run:'), err);
    }

    if (!isRunning) break;

    let waitMs = 0;
    let nextRunDate = null;

    if (scheduleTime) {
      nextRunDate = getNextScheduledDate(scheduleTime);
      waitMs = nextRunDate.getTime() - Date.now();
    } else {
      waitMs = parseDurationMs(loopIntervalStr);
      nextRunDate = new Date(Date.now() + waitMs);
    }

    const waitHours = (waitMs / (1000 * 60 * 60)).toFixed(2);
    console.log(chalk.blue(`Next run scheduled for: ${nextRunDate.toLocaleString()} (in ${waitHours} hours)`));
    console.log(chalk.dim('Press Ctrl+C to stop the runner.'));

    await delay(waitMs);
  }
};

await main();
