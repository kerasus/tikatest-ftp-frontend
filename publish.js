import fs from 'fs';
import path from 'path';
import axios from 'axios';
import archiver from 'archiver';
import { config } from 'dotenv';
import { Client } from 'basic-ftp';
import { spawn } from 'child_process';
import chalk from 'chalk';
import ProgressBar from 'progress';

// Load environment variables
config();

const APP_NAME = process.env.APP_NAME;
const FTP_HOST = process.env.FTP_HOST;
const FTP_PORT = process.env.FTP_PORT || 21; // Default FTP port is 21
const FTP_USERNAME = process.env.FTP_USERNAME;
const FTP_PASSWORD = process.env.FTP_PASSWORD;
const DEPLOYMENT_PATH = process.env.DEPLOYMENT_PATH || process.env.REMOTE_PATH || '/'; // Destination path on the server
const TRIGGER_DEPLOYMENT_PATH = process.env.TRIGGER_DEPLOYMENT_PATH || process.env.DEPLOY_WEBHOOK_URL;

// Local paths
const LOCAL_PATH = path.join(process.cwd(), 'dist', 'spa');
const ARCHIVE_PATH = path.join(process.cwd(), 'dist', 'spa.zip');

function logStep(title) {
  console.log(chalk.cyanBright.bold(`\n🚀 ${title} ...`));
}

function logDone(message) {
  console.log(chalk.green.bold(`✔️ ${message}`));
}

function logError(message) {
  console.error(chalk.red.bold(`❌ ${message}`));
}

function printBanner(lines, borderColor = '#FFD700') {
  const stripAnsi = (str) => str.replace(/\x1B\[[0-9;]*m/g, '');
  const maxWidth = Math.max(...lines.map((line) => stripAnsi(line).length));
  const color = chalk.hex(borderColor);
  const top = color(`╭${'─'.repeat(maxWidth + 2)}╮`);
  const bottom = color(`╰${'─'.repeat(maxWidth + 2)}╯`);

  console.log('');
  console.log(`  ${top}`);
  for (const line of lines) {
    const pad = ' '.repeat(maxWidth - stripAnsi(line).length);
    console.log(`  ${color('│')} ${line}${pad} ${color('│')}`);
  }
  console.log(`  ${bottom}`);
  console.log('');
}

// Build project using Quasar CLI via PNPM
async function buildProject() {
  logStep('Building project using Quasar CLI');
  return new Promise((resolve, reject) => {
    const buildStart = Date.now();

    // اجرای تمیز و بومی به کمک pnpm exec
    const child = spawn('pnpm', ['exec', 'quasar', 'build'], {
      stdio: 'inherit',
      shell: true,
    });

    child.on('close', (code) => {
      if (code !== 0) {
        logError(`Quasar build failed with exit code ${code}`);
        return reject(new Error(`Quasar build exited with code ${code}`));
      }
      const duration = ((Date.now() - buildStart) / 1000).toFixed(1);
      logDone(`Build completed successfully in ${duration}s`);
      resolve();
    });

    child.on('error', (err) => {
      logError(`Failed to start build process: ${err.message}`);
      reject(err);
    });
  });
}

// Compress the spa folder into a zip file
async function compressFolder() {
  logStep(`Compressing folder ${chalk.yellow(LOCAL_PATH)} → ${chalk.yellow(ARCHIVE_PATH)}`);
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(ARCHIVE_PATH);
    const archive = archiver('zip', { zlib: { level: 9 } }); // Use maximum compression level

    output.on('close', () => {
      const sizeMB = (archive.pointer() / 1024 / 1024).toFixed(2);
      logDone(`Compression finished — archive size: ${chalk.magentaBright(sizeMB + ' MB')}`);
      resolve();
    });

    archive.on('error', (err) => {
      logError(`Error during compression: ${err.message}`);
      reject(err);
    });

    archive.pipe(output);
    archive.directory(LOCAL_PATH, false); // Add the entire folder to the archive
    archive.finalize();
  });
}

// Upload the compressed file to the server
async function uploadFile(client, localFilePath, remoteFilePath) {
  logStep(`Uploading ${chalk.yellow(localFilePath)} → ${chalk.yellow(remoteFilePath)}`);

  const fileSize = fs.statSync(localFilePath).size;
  const totalMB = (fileSize / 1024 / 1024).toFixed(2);
  const progressBar = new ProgressBar('Uploading [:bar] :percent | :uploadedMB/:totalMB MB | ETA: :etas | :status', {
    width: 40,
    complete: '█',
    incomplete: '░',
    total: fileSize,
    clear: false,
  });

  let uploadedBytes = 0;

  client.trackProgress((info) => {
    // basic-ftp reports cumulative bytes for the current transfer in info.bytes
    if (info.bytes <= uploadedBytes) return;
    uploadedBytes = info.bytes;

    // Hold at 99% (fileSize - 1) while TCP buffer flushes and server confirms completion
    const targetCurr = uploadedBytes >= fileSize ? Math.max(0, fileSize - 1) : uploadedBytes;
    const delta = targetCurr - progressBar.curr;
    const tokens = {
      uploadedMB: (Math.min(uploadedBytes, fileSize) / 1024 / 1024).toFixed(2),
      totalMB,
      status: uploadedBytes >= fileSize ? 'Finalizing on server...' : 'Uploading...',
    };

    if (delta > 0) {
      progressBar.tick(delta, tokens);
    }
    if (uploadedBytes >= fileSize) {
      progressBar.render(tokens, true);
    }
  });

  // 🛡️ ترفند نجات: فعال‌سازی TCP Keep-Alive روی سوکت کنترل basic-ftp
  if (client.ftp.socket) {
    client.ftp.socket.setKeepAlive(true, 10000); // ارسال پاکت keep-alive هر ۱۰ ثانیه
    client.ftp.socket.setTimeout(300000); // ۵ دقیقه
  }

  try {
    await client.uploadFrom(localFilePath, remoteFilePath);

    // stop tracking and complete the bar to 100%
    client.trackProgress();
    const remaining = fileSize - progressBar.curr;
    if (remaining > 0) {
      progressBar.tick(remaining, {
        uploadedMB: totalMB,
        totalMB,
        status: 'Done',
      });
    } else if (!progressBar.complete) {
      progressBar.terminate();
    }
    logDone(`File upload completed — total uploaded: ${(uploadedBytes / 1024 / 1024).toFixed(2)} MB`);
  } catch (error) {
    client.trackProgress();
    if (!progressBar.complete) {
      process.stdout.write('\n');
    }
    logError(`Error during file upload: ${error.message}`);
    throw error;
  }
}

// Trigger remote deployment
async function triggerDeployment() {
  if (!TRIGGER_DEPLOYMENT_PATH) {
    logError('TRIGGER_DEPLOYMENT_PATH / DEPLOY_WEBHOOK_URL is not configured.');
    return;
  }
  logStep('Triggering remote deployment...');
  try {
    const response = await axios.get(TRIGGER_DEPLOYMENT_PATH);
    logDone(response.data.message || 'Deployment triggered successfully.');
  } catch (error) {
    logError(error.response?.data?.error || error.message);
  }
}

// Main process
async function main() {
  // timeout = 300000 -> 5 minutes
  const client = new Client(300000);

  const appTag = chalk.bgHex('#FFD700').black.bold(`  ${(APP_NAME || 'TikaTestFTP').toUpperCase()}  `);
  const title = chalk.hex('#FF0080').bold('DEPLOYMENT PIPELINE');
  const version = chalk.hex('#00DFD8')('[v2.0]');
  const divider = chalk.gray('─'.repeat(46));
  const details = `${chalk.hex('#00FFA3')('• Quasar SPA')}   ${chalk.hex('#FF4D4D')('• Cloud FTP')}   ${chalk.hex('#F5A623')('• Webhook Active')}`;

  printBanner([
    `${appTag}  ${title} ${version}`,
    divider,
    details,
  ]);

  try {
    // Step 1: Build the project
    await buildProject();

    // Step 2: Compress the folder
    await compressFolder();

    // Step 3: Connect to the FTP server
    logStep(`Connecting to FTP server ${chalk.yellow(`${FTP_HOST}:${FTP_PORT}`)}`);
    await client.access({
      host: FTP_HOST,
      port: parseInt(FTP_PORT, 10),
      user: FTP_USERNAME,
      password: FTP_PASSWORD,
      secure: false,
    });
    client.ftp.ipFamily = 4;
    logDone('Connected successfully.');

    // Step 4: Ensure the remote directory exists
    await client.ensureDir(DEPLOYMENT_PATH);

    // Step 5: Upload the compressed file
    const remoteArchivePath = path.posix.join(DEPLOYMENT_PATH, 'spa.zip');
    await uploadFile(client, ARCHIVE_PATH, remoteArchivePath);

    // Call the function at the end of your publish process
    await triggerDeployment();

    logDone('All steps completed successfully 💐');
  } catch (error) {
    logError(`Process failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    // Clean up: Delete the local archive file
    if (fs.existsSync(ARCHIVE_PATH)) {
      fs.unlinkSync(ARCHIVE_PATH);
      logDone('Local archive deleted.');
    }

    // Close the FTP connection
    await client.close();
    logDone('FTP connection closed.');
    console.log(chalk.blueBright('\n✨ Publish process finished.\n'));
  }
}

// Start the process
main();
