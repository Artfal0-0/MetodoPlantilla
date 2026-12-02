import { spawn } from 'child_process';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';

const app = spawn(npmCmd, ['run', 'dev'], { stdio: 'inherit' });
const diagram = spawn(npmCmd, ['run', 'dev:diagram'], { stdio: 'inherit' });

console.log('\n🏠 Escenario 3D (4 Casas):   http://localhost:5173');
console.log('📐 Diagrama UML 3D (En vivo): http://localhost:5174\n');

function shutdown() {
  app.kill();
  diagram.kill();
  process.exit(0);
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
