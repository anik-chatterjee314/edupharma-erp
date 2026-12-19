// Run server + test together
import { spawn } from 'child_process';
import { setTimeout } from 'timers/promises';

const server = spawn('node', ['src/index.js'], { cwd: 'C:/Users/Anik/.gemini/antigravity/scratch/edupharma-erp/server', stdio: 'pipe' });

let serverOutput = '';
server.stdout.on('data', d => { serverOutput += d.toString(); process.stdout.write(d); });
server.stderr.on('data', d => { serverOutput += d.toString(); process.stderr.write(d); });

// Wait for server to start
for (let i = 0; i < 20; i++) {
  await setTimeout(500);
  if (serverOutput.includes('Local:')) break;
}

// Run test
const test = spawn('node', ['test-full.mjs'], { cwd: 'C:/Users/Anik/.gemini/antigravity/scratch/edupharma-erp/server', stdio: 'inherit' });

test.on('close', (code) => {
  server.kill();
  process.exit(code);
});
