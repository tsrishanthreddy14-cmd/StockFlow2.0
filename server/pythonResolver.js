const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

let cachedPythonPath = null;

function isRunnablePython(executable) {
  if (!executable) return false;
  if (path.isAbsolute(executable) && !fs.existsSync(executable)) return false;
  if (executable.toLowerCase().includes('windowsapps')) return false;
  const check = spawnSync(executable, ['--version'], { stdio: 'ignore', timeout: 5000 });
  return check.status === 0 && !check.error;
}

function getUvPythonCandidates() {
  const candidates = [];
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
    const uvDir = path.join(appData, 'uv', 'python');
    if (fs.existsSync(uvDir)) {
      for (const entry of fs.readdirSync(uvDir)) {
        candidates.push(path.join(uvDir, entry, 'python.exe'));
      }
    }
  }
  return candidates;
}

/**
 * Resolve the first runnable Python interpreter for the ML forecasting service.
 */
function getPythonPath() {
  if (cachedPythonPath) return cachedPythonPath;

  const mlVenvWin = path.join(__dirname, '..', 'ml_service', 'venv', 'Scripts', 'python.exe');
  const mlVenvPosix = path.join(__dirname, '..', 'ml_service', 'venv', 'bin', 'python');

  const candidates = [
    process.env.PYTHON_PATH,
    ...getUvPythonCandidates(),
    mlVenvWin,
    mlVenvPosix,
    'python3',
    'python'
  ].filter(Boolean);

  for (const candidate of candidates) {
    if (isRunnablePython(candidate)) {
      cachedPythonPath = candidate;
      return cachedPythonPath;
    }
  }

  return process.platform === 'win32' ? 'python' : 'python3';
}

if (require.main === module) {
  const scriptPath = path.join(__dirname, '..', 'ml_service', 'forecast_model.py');
  const args = process.argv.slice(2);
  const pythonExe = getPythonPath();
  const result = spawnSync(pythonExe, ['-u', scriptPath, ...args], { stdio: 'inherit' });
  process.exit(result.status ?? 1);
}

module.exports = { getPythonPath };
