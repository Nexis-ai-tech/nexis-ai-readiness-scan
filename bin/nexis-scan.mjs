#!/usr/bin/env node
const major = Number(process.versions.node.split('.')[0]);
if (major < 18) { process.stderr.write('nexis-scan needs Node.js 18.17 or newer.\n'); process.exit(5); }
const { run } = await import('../src/cli.mjs');
process.exitCode = await run(process.argv.slice(2));
