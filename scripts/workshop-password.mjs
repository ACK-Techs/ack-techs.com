import { randomBytes, scryptSync } from 'node:crypto';

let password = '';
process.stdin.setEncoding('utf8');
for await (const chunk of process.stdin) password += chunk;

// Accept a single shell-input line and preserve any intentional spaces.
password = password.replace(/\r?\n$/, '');
if (password.length < 16 || password.length > 256 || /[\r\n]/.test(password)) {
  console.error('Enter a single password of 16 to 256 characters on stdin.');
  process.exitCode = 1;
} else {
  const salt = randomBytes(16);
  console.log(salt.toString('hex') + ':' + scryptSync(password, salt, 64).toString('hex'));
}
