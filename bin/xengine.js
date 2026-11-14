#!/usr/bin/env node

import { run } from '../src/cli/app.js';

run(process.argv.slice(2)).catch((error) => {
    console.error('Core-X CLI failed:', error.message);
    process.exitCode = 1;
});
