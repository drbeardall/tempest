#!/usr/bin/env node
/** Bounded child processes on macOS/Linux without GNU timeout or a shell command string. */
import { spawn } from 'node:child_process';
import { mkdir, open, stat, unlink } from 'node:fs/promises';
import { basename, dirname, resolve } from 'node:path';

function duration(value, name) {
  const match = /^(\d+(?:\.\d+)?)(ms|s|m|h)?$/.exec(value ?? '');
  const scale = { ms: 1, s: 1000, m: 60000, h: 3600000 };
  const milliseconds = match ? Number(match[1]) * scale[match[2] ?? 's'] : NaN;
  if (!Number.isFinite(milliseconds) || milliseconds < 1 || milliseconds > 86400000) {
    throw new Error(`${name} must be a positive duration up to 24 hours (for example 500ms, 10s or 3m).`);
  }
  return Math.ceil(milliseconds);
}

async function main(args) {
  let timeout = '3m', killAfter = '10s', lockPath;
  while (args.length && args[0] !== '--') {
    const option = args.shift(), value = args.shift();
    if (!value) throw new Error(`Missing value for ${option}.`);
    if (option === '--timeout') timeout = value;
    else if (option === '--kill-after') killAfter = value;
    else if (option === '--lock') lockPath = resolve(value);
    else throw new Error(`Unknown option ${option}.`);
  }
  if (args.shift() !== '--' || !args.length) throw new Error('Usage: node scripts/build-runner.mjs --timeout 3m --kill-after 10s [--lock path] -- command [args...]');
  const timeoutMs = duration(timeout, '--timeout'), graceMs = duration(killAfter, '--kill-after');
  const [command, ...commandArgs] = args;
  let lock;
  if (lockPath) {
    await mkdir(dirname(lockPath), { recursive: true });
    try {
      lock = await open(lockPath, 'wx', 0o600);
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      console.error(`Another helper holds ${lockPath}. If an earlier process was forcibly killed, confirm it has stopped before removing that stale lock.`);
      return 75;
    }
  }

  try {
    if (lock) await lock.writeFile(JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString(), command: basename(command) }) + '\n');
    // A POSIX process group lets TERM/KILL reach build workers as well as the wrapper.
    const grouped = process.platform !== 'win32';
    const child = spawn(command, commandArgs, { stdio: 'inherit', detached: grouped, shell: false, env: process.env });
    let requestedExit, hardStop;
    const signalChild = signal => {
      if (!child.pid) return;
      try {
        if (grouped) process.kill(-child.pid, signal);
        else child.kill(signal);
      } catch (error) { if (error.code !== 'ESRCH') console.error(`Could not forward ${signal}: ${error.message}`); }
    };
    const stop = (signal, code) => {
      if (requestedExit !== undefined) { signalChild('SIGKILL'); return; }
      requestedExit = code;
      signalChild(signal);
      hardStop = setTimeout(() => signalChild('SIGKILL'), graceMs);
    };
    const timeoutTimer = setTimeout(() => {
      console.error(`Command exceeded ${timeout}; sending TERM, with a ${killAfter} shutdown allowance.`);
      stop('SIGTERM', 124);
    }, timeoutMs);
    const interrupt = () => stop('SIGINT', 130), terminate = () => stop('SIGTERM', 143);
    process.on('SIGINT', interrupt);
    process.on('SIGTERM', terminate);
    try {
      return await new Promise(resolveExit => {
        child.once('error', error => {
          console.error(`Could not start ${basename(command)}: ${error.message}`);
          resolveExit(69);
        });
        child.once('close', (code, signal) => {
          // A terminating wrapper may exit before a worker that ignores TERM.
          if (requestedExit !== undefined) signalChild('SIGKILL');
          resolveExit(requestedExit ?? code ?? (signal === 'SIGINT' ? 130 : 1));
        });
      });
    } finally {
      clearTimeout(timeoutTimer);
      clearTimeout(hardStop);
      process.removeListener('SIGINT', interrupt);
      process.removeListener('SIGTERM', terminate);
    }
  } finally {
    if (lock) {
      // Never remove a lock that someone else replaced while this helper ran.
      const owned = await lock.stat();
      const current = await stat(lockPath).catch(() => null);
      if (current && owned.ino === current.ino && owned.dev === current.dev) await unlink(lockPath);
      await lock.close();
    }
  }
}

try { process.exitCode = await main(process.argv.slice(2)); }
catch (error) { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 64; }
