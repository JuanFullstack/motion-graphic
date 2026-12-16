const { execFile } = require('child_process');

function runCommandAsync(cmd, args, cwd) {
    return new Promise((resolve, reject) => {
        execFile(
            cmd,
            args,
            { cwd, maxBuffer: 1024 * 1024 * 10, shell: process.platform === 'win32' },
            (err, stdout, stderr) => {
                if (err) {
                    const error = new Error(stderr || stdout || err.message);
                    error.stdout = stdout;
                    error.stderr = stderr;
                    return reject(error);
                }
                resolve({ stdout, stderr });
            }
        );
    });
}

module.exports = { runCommandAsync };
