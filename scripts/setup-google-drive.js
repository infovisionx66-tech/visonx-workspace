/**
 * VisionX ERP - Google Drive Cloud Storage 15 GB Setup Script
 *
 * Connects your personal @gmail.com account to VisionX ERP so assignments,
 * question papers, and student PDF submissions are stored directly in your
 * 15 GB free Google Drive space without Service Account quota limits.
 *
 * Usage:
 *   node scripts/setup-google-drive.js
 *   node scripts/setup-google-drive.js <CLIENT_ID> <CLIENT_SECRET>
 */

const http = require('http');
const url = require('url');
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { google } = require('googleapis');

const PORT = 3500;
const REDIRECT_URI = `http://localhost:${PORT}/oauth2callback`;
const ENV_PATH = path.join(__dirname, '..', '.env');

function readEnv() {
  if (!fs.existsSync(ENV_PATH)) return {};
  const content = fs.readFileSync(ENV_PATH, 'utf8');
  const env = {};
  content.split(/\r?\n/).forEach((line) => {
    const match = line.match(/^([^=]+)=(.*)$/);
    if (match) {
      let val = match[2].trim();
      if (val.startsWith('"') && val.endsWith('"')) val = val.slice(1, -1);
      env[match[1].trim()] = val;
    }
  });
  return env;
}

function updateEnv(updates) {
  let content = fs.existsSync(ENV_PATH) ? fs.readFileSync(ENV_PATH, 'utf8') : '';
  for (const [key, val] of Object.entries(updates)) {
    const regex = new RegExp(`^${key}=.*$`, 'm');
    const newLine = `${key}="${val}"`;
    if (regex.test(content)) {
      content = content.replace(regex, newLine);
    } else {
      content += `\n${newLine}`;
    }
  }
  fs.writeFileSync(ENV_PATH, content, 'utf8');
}

function ask(question) {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

async function main() {
  console.log('\n================================================================');
  console.log('   VisionX ERP - Google Drive 15 GB Free Cloud Storage Setup   ');
  console.log('================================================================\n');

  const env = readEnv();
  let clientId = process.argv[2] || env.GOOGLE_CLIENT_ID || '';
  let clientSecret = process.argv[3] || env.GOOGLE_CLIENT_SECRET || '';

  if (!clientId || !clientSecret) {
    console.log('To connect your personal 15 GB Google Drive, follow these 3 quick steps:');
    console.log('------------------------------------------------------------------------');
    console.log('1. Go to Google Cloud Console:');
    console.log('   https://console.cloud.google.com/apis/credentials');
    console.log('2. Click "+ CREATE CREDENTIALS" -> "OAuth client ID"');
    console.log('   - Application type: "Web application"');
    console.log('   - Name: "VisionX ERP Storage"');
    console.log(`   - Authorized redirect URIs: ${REDIRECT_URI}`);
    console.log('3. Copy your Client ID and Client Secret.\n');

    if (!clientId) {
      clientId = await ask('Enter your Google Client ID: ');
    }
    if (!clientSecret) {
      clientSecret = await ask('Enter your Google Client Secret: ');
    }
  }

  if (!clientId || !clientSecret) {
    console.error('Error: Google Client ID and Client Secret are required.');
    process.exit(1);
  }

  const oauth2Client = new google.auth.OAuth2(clientId, clientSecret, REDIRECT_URI);

  const authUrl = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    prompt: 'consent',
    scope: [
      'https://www.googleapis.com/auth/drive',
      'https://www.googleapis.com/auth/drive.file',
    ],
  });

  console.log('\n------------------------------------------------------------------------');
  console.log('👉 STEP 2: Authorize Google Drive');
  console.log('Open this link in your browser and log in with your Google account:');
  console.log('------------------------------------------------------------------------\n');
  console.log(authUrl);
  console.log('\nWaiting for your authorization on localhost:' + PORT + '...\n');

  // Start temporary local server to capture authorization code
  const server = http.createServer(async (req, res) => {
    try {
      const parsedUrl = url.parse(req.url, true);
      if (parsedUrl.pathname === '/oauth2callback') {
        const code = parsedUrl.query.code;
        if (!code) {
          res.writeHead(400, { 'Content-Type': 'text/html' });
          res.end('<h3>Error: No authorization code received from Google.</h3>');
          return;
        }

        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(`
          <div style="font-family: sans-serif; text-align: center; padding: 50px;">
            <h2 style="color: #2563eb;">Authorization Successful!</h2>
            <p>VisionX ERP is now connected to your 15 GB Google Drive.</p>
            <p>You can close this window and return to your terminal.</p>
          </div>
        `);

        // Exchange code for tokens
        const { tokens } = await oauth2Client.getToken(code);
        const refreshToken = tokens.refresh_token;

        if (!refreshToken) {
          console.warn('\n⚠️ Warning: No refresh token was returned.');
          console.warn('If you previously authorized this app, go to https://myaccount.google.com/permissions, remove access, and run this script again with prompt=consent.\n');
        } else {
          console.log('✅ Received Google Drive Refresh Token successfully!');
          updateEnv({
            GOOGLE_CLIENT_ID: clientId,
            GOOGLE_CLIENT_SECRET: clientSecret,
            GOOGLE_REFRESH_TOKEN: refreshToken,
          });
          console.log('✅ Updated .env with GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, and GOOGLE_REFRESH_TOKEN.');

          // Test upload verification
          try {
            console.log('\nTesting live connection and folder upload verification...');
            oauth2Client.setCredentials({ refresh_token: refreshToken });
            const drive = google.drive({ version: 'v3', auth: oauth2Client });

            const targetFolder = env.GOOGLE_DRIVE_FOLDER_ID;
            const testFile = await drive.files.create({
              requestBody: {
                name: 'visionx_drive_test.txt',
                parents: targetFolder ? [targetFolder] : undefined,
              },
              media: {
                mimeType: 'text/plain',
                body: 'VisionX ERP Google Drive connection verified successfully!',
              },
              fields: 'id, name, webViewLink',
            });

            console.log(`🎉 Connection verified! Test file created: ${testFile.data.name} (ID: ${testFile.data.id})`);
            await drive.files.delete({ fileId: testFile.data.id });
            console.log('🧹 Test file cleaned up.');

            const quota = await drive.about.get({ fields: 'storageQuota, user' });
            const limitGb = (Number(quota.data.storageQuota?.limit || 0) / (1024 * 1024 * 1024)).toFixed(1);
            const usageGb = (Number(quota.data.storageQuota?.usage || 0) / (1024 * 1024 * 1024)).toFixed(2);
            console.log(`📊 Google Drive Account: ${quota.data.user?.emailAddress || 'User'}`);
            console.log(`📦 Quota: ${usageGb} GB used of ${limitGb} GB`);
            console.log('\n================================================================');
            console.log('🚀 Setup Complete! Assignments & PDF Submissions will now stream');
            console.log('   directly into your 15 GB Google Drive!');
            console.log('================================================================\n');
          } catch (testErr) {
            console.error('Test upload warning:', testErr.message);
          }
        }

        server.close();
        process.exit(0);
      }
    } catch (err) {
      console.error('Callback error:', err.message);
      res.writeHead(500, { 'Content-Type': 'text/plain' });
      res.end('Server error: ' + err.message);
      server.close();
      process.exit(1);
    }
  });

  server.listen(PORT, () => {
    // Server running
  });
}

main().catch((err) => {
  console.error('Setup failed:', err);
  process.exit(1);
});
