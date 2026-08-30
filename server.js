require('dotenv').config();
const express = require('express');
const nodemailer = require('nodemailer');
const multer = require('multer');
const schedule = require('node-schedule');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

// ============================================================================
// CONFIGURATION
// ============================================================================
const app = express();
const PORT = process.env.PORT || 3000;

// Session store to keep user's refresh token (in production, use a database)
let userRefreshToken = process.env.REFRESH_TOKEN || null;

// Configure multer for file uploads
const upload = multer({ 
  dest: 'uploads/',
  limits: { fileSize: 25 * 1024 * 1024 } // 25MB max file size
});

// ============================================================================
// MIDDLEWARE
// ============================================================================
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(express.static('public'));

// ============================================================================
// UTILITY: Get Gmail's SMTP token using OAuth2 refresh token
// ============================================================================
async function getAccessToken() {
  if (!userRefreshToken) {
    throw new Error('No refresh token available. Please authenticate via /auth first.');
  }

  try {
    console.log('🔑 Getting new access token using refresh token...');
    const response = await axios.post('https://oauth2.googleapis.com/token', {
      client_id: process.env.CLIENT_ID,
      client_secret: process.env.CLIENT_SECRET,
      refresh_token: userRefreshToken,
      grant_type: 'refresh_token'
    });
    console.log('✓ Access token obtained successfully');
    return response.data.access_token;
  } catch (error) {
    console.error('✗ Error getting access token:', error.response?.data || error.message);
    throw new Error('Failed to get Gmail access token. Please re-authenticate.');
  }
}

// ============================================================================
// ROUTE: Start OAuth2 authentication flow
// ============================================================================
app.get('/auth', (req, res) => {
  const scopes = [
    'https://www.googleapis.com/auth/gmail.send',
    'https://www.googleapis.com/auth/gmail.readonly'
  ];

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.append('client_id', process.env.CLIENT_ID);
  authUrl.searchParams.append('redirect_uri', process.env.REDIRECT_URI);
  authUrl.searchParams.append('response_type', 'code');
  authUrl.searchParams.append('scope', scopes.join(' '));
  authUrl.searchParams.append('access_type', 'offline');
  authUrl.searchParams.append('prompt', 'consent');

  res.redirect(authUrl.toString());
});

// ============================================================================
// ROUTE: OAuth2 callback - exchange code for refresh token
// ============================================================================
app.get('/auth/callback', async (req, res) => {
  const { code, error } = req.query;

  if (error) {
    return res.send(`<h1>Authentication Failed</h1><p>${error}</p>`);
  }

  try {
    const response = await axios.post('https://oauth2.googleapis.com/token', {
      code,
      client_id: process.env.CLIENT_ID,
      client_secret: process.env.CLIENT_SECRET,
      redirect_uri: process.env.REDIRECT_URI,
      grant_type: 'authorization_code'
    });

    userRefreshToken = response.data.refresh_token;
    
    // Save to .env file for persistence (in production, use a database)
    const envPath = path.join(__dirname, '.env');
    let envContent = fs.readFileSync(envPath, 'utf8');
    envContent = envContent.replace(
      /REFRESH_TOKEN=.*/,
      `REFRESH_TOKEN=${userRefreshToken}`
    );
    fs.writeFileSync(envPath, envContent);

    res.send(`
      <h1>✓ Authentication Successful!</h1>
      <p>Your Gmail account is now connected.</p>
      <p><a href="/">← Back to Email Sender</a></p>
    `);
  } catch (error) {
    console.error('OAuth error:', error.response?.data || error.message);
    res.send(`
      <h1>Authentication Error</h1>
      <p>${error.response?.data?.error_description || error.message}</p>
      <p><a href="/auth">← Try Again</a></p>
    `);
  }
});

// ============================================================================
// HELPER: Create Nodemailer transporter with OAuth2
// ============================================================================
// ============================================================================
// HELPER: Create Nodemailer transporter with Gmail App Password
// ============================================================================
async function createTransporter() {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.GMAIL_USER,
      pass: process.env.GMAIL_APP_PASSWORD
    }
  });
}

// ============================================================================
// HELPER: Send individual email
// ============================================================================
async function sendIndividualEmail(to, mailOptions) {
  try {
    console.log(`\n📤 Attempting to send email to ${to}...`);
    const transporter = await createTransporter();
    console.log(`✓ Transporter created successfully`);
    
    const result = await transporter.sendMail({
      ...mailOptions,
      to: to
    });
    
    console.log(`✓ Email sent to ${to}: ${result.response}`);
    return { success: true, to, messageId: result.messageId };
  } catch (error) {
    console.error(`✗ FAILED to send to ${to}:`);
    console.error(`   Error: ${error.message}`);
    console.error(`   Full error:`, error);
    return { success: false, to, error: error.message };
  }
}

// ============================================================================
// HELPER: Send bulk emails
// ============================================================================
async function sendBulkEmails(recipients, mailOptions) {
  const results = [];
  
  // Send emails sequentially to avoid rate limiting
  for (const recipient of recipients) {
    const result = await sendIndividualEmail(recipient, mailOptions);
    results.push(result);
    
    // Small delay between sends to avoid hitting Gmail rate limits
    await new Promise(resolve => setTimeout(resolve, 500));
  }

  return results;
}

// ============================================================================
// HELPER: Clean up uploaded files
// ============================================================================
function cleanupFiles(filePaths) {
  filePaths.forEach(filePath => {
    if (fs.existsSync(filePath)) {
      fs.unlink(filePath, (err) => {
        if (err) console.error(`Failed to delete ${filePath}:`, err);
      });
    }
  });
}

// ============================================================================
// ROUTE: Send emails (immediate or scheduled)
// ============================================================================
app.post('/send', upload.array('attachments', 10), async (req, res) => {
  try {
    const { from, recipients, cc, subject, body, scheduledTime } = req.body;

    console.log('\n========== NEW SEND REQUEST ==========');
    console.log(`From: ${from}`);
    console.log(`Raw recipients: ${recipients}`);
    console.log(`Subject: ${subject}`);

    // Validation
    if (!from || !recipients || recipients.length === 0 || !subject || !body) {
      cleanupFiles(req.files ? req.files.map(f => f.path) : []);
      return res.status(400).json({ 
        success: false, 
        error: 'Missing required fields: from, recipients, subject, body' 
      });
    }

    // Parse recipients (comma or newline separated)
    const recipientList = recipients
      .split(/[,\n]/)
      .map(r => r.trim())
      .filter(r => r.length > 0 && r.includes('@'));

    console.log(`Parsed recipients (${recipientList.length}):`, recipientList);

    if (recipientList.length === 0) {
      cleanupFiles(req.files ? req.files.map(f => f.path) : []);
      return res.status(400).json({ 
        success: false, 
        error: 'No valid email addresses found in recipients' 
      });
    }

    // Prepare attachments
    const attachments = req.files.map(file => ({
      filename: file.originalname,
      path: file.path
    }));

    // Mail options (common for all recipients)
    const mailOptions = {
      from: from,
      cc: cc && cc.trim().length > 0 ? cc : undefined,
      subject: subject,
      html: body,
      attachments: attachments.length > 0 ? attachments : undefined
    };

    // Function to send emails
    const doSend = async () => {
      const results = await sendBulkEmails(recipientList, mailOptions);
      cleanupFiles(req.files.map(f => f.path));

      const successful = results.filter(r => r.success).length;
      const failed = results.filter(r => !r.success).length;

      console.log(`\n📧 Bulk send completed: ${successful}/${recipientList.length} successful`);
      
      return res.json({
        success: true,
        message: `Emails sent successfully: ${successful}/${recipientList.length}`,
        details: results,
        summary: { successful, failed, total: recipientList.length }
      });
    };

    // Scheduled or immediate send
    if (scheduledTime) {
      const scheduleDate = new Date(scheduledTime);
      if (scheduleDate <= new Date()) {
        cleanupFiles(req.files.map(f => f.path));
        return res.status(400).json({ 
          success: false, 
          error: 'Scheduled time must be in the future' 
        });
      }

      // Schedule the job
      schedule.scheduleJob(scheduleDate, async () => {
        console.log(`\n⏰ Executing scheduled send at ${scheduleDate.toISOString()}`);
        const results = await sendBulkEmails(recipientList, mailOptions);
        cleanupFiles(req.files.map(f => f.path));
        console.log(`📧 Scheduled send completed: ${results.filter(r => r.success).length}/${recipientList.length} successful`);
      });

      res.json({
        success: true,
        message: `Emails scheduled for ${scheduleDate.toLocaleString()}`,
        scheduledTime: scheduleDate.toISOString(),
        recipientCount: recipientList.length
      });
    } else {
      // Send immediately
      await doSend();
    }

  } catch (error) {
    console.error('Send error:', error.message);
    if (req.files) {
      cleanupFiles(req.files.map(f => f.path));
    }
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// ============================================================================
// ROUTE: Check authentication status
// ============================================================================
app.get('/api/auth-status', (req, res) => {
  res.json({
    authenticated: !!userRefreshToken,
    message: userRefreshToken 
      ? 'Gmail account connected' 
      : 'Please authenticate by visiting /auth',
    gmailUser: process.env.GMAIL_USER
  });
});

// ============================================================================
// SERVER START
// ============================================================================
app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════════════════════════╗
║         🚀 OneTap Bulk Email Sender Started                   ║
╠════════════════════════════════════════════════════════════════╣
║ 🌐 Frontend: http://localhost:${PORT}                          
║ 🔐 OAuth2 Auth: http://localhost:${PORT}/auth                  
║ ✉️  API: http://localhost:${PORT}/send                         
║                                                                ║
║ First time? Visit /auth to connect your Gmail account         ║
╚════════════════════════════════════════════════════════════════╝
  `);
});
