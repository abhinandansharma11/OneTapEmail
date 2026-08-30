# 📧 OneTap - Bulk Email Sender

A lightweight, full-stack bulk email sender application using Node.js + Express backend and vanilla HTML/CSS/JS frontend. Send personalized emails to multiple recipients through Gmail using OAuth2 authentication.

## Features

✅ **Gmail OAuth2 Authentication** - Connect your Gmail account securely  
✅ **Bulk Email Sending** - Send to multiple recipients individually (not group emails)  
✅ **Scheduled Sending** - Schedule emails for tomorrow morning/afternoon or custom date/time  
✅ **Rich Text Editor** - Format emails with bold, italic, underline, links, and lists  
✅ **File Attachments** - Attach PDFs, Office documents, and images (up to 25MB)  
✅ **Real-time Recipient Count** - See how many recipients you've added  
✅ **Gmail-Inspired UI** - Clean, minimal interface matching Gmail's design  
✅ **Toast Notifications** - Success/error feedback after each action  
✅ **Loading Spinner** - Visual feedback while sending emails  

## Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | HTML5, CSS3, Vanilla JavaScript |
| **Backend** | Node.js, Express.js |
| **Email** | Nodemailer + Gmail API (OAuth2) |
| **File Uploads** | Multer |
| **Scheduling** | node-schedule |
| **Environment** | dotenv |

## Prerequisites

- **Node.js** v14+ and npm
- **Google Cloud Account** (free tier works)
- **Gmail Account** (to authenticate)

## Installation & Setup

### Step 1: Create Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Sign in with your Google account
3. Click the project selector dropdown at the top
4. Click **NEW PROJECT**
5. Enter project name: `OneTap Email`
6. Click **CREATE**
7. Wait for the project to be created, then select it

### Step 2: Enable Gmail API

1. In Google Cloud Console, go to **APIs & Services** → **API Library**
2. Search for **Gmail API**
3. Click on it and press **ENABLE**
4. Wait for it to enable (takes ~10 seconds)

### Step 3: Configure OAuth Consent Screen

1. Go to **APIs & Services** → **OAuth consent screen**
2. If not already set up, click **CONFIGURE CONSENT SCREEN**:
   - Choose **External** for User Type (this allows testing)
   - Fill in the app name: `OneTap`
   - Add your email as the support contact
   - Click **SAVE AND CONTINUE** through all screens
3. **Important: Add Test Users** (to avoid "access_denied" errors):
   - On the OAuth consent screen page, scroll to **Test users** section
   - Click **+ ADD USERS**
   - Enter your Gmail address (the one you'll use to authenticate)
   - Click **ADD**
   - Click **SAVE AND CONTINUE**

### Step 3b: Create OAuth2 Credentials

1. Go to **APIs & Services** → **Credentials**
2. Click **+ CREATE CREDENTIALS** → **OAuth Client ID**
3. Choose **Web application**
4. Under **Authorized JavaScript origins**, add:
   ```
   http://localhost:3000
   ```
5. Under **Authorized redirect URIs**, add:
   ```
   http://localhost:3000/auth/callback
   ```
6. Click **CREATE**
7. Copy the **Client ID** and **Client Secret** (you'll need these)

### Step 4: Install Dependencies First

```bash
cd /path/to/OneTap
npm install
```

### Step 5: Configure Initial .env

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```

2. Edit `.env` and add your **Client ID** and **Client Secret** (get these from Google Cloud Console):
   ```
   CLIENT_ID=your_client_id.apps.googleusercontent.com
   CLIENT_SECRET=your_client_secret
   REDIRECT_URI=http://localhost:3000/auth/callback
   PORT=3000
   ```
   
   Leave `REFRESH_TOKEN` empty for now - we'll get it in the next step.

### Step 6: Get REFRESH_TOKEN Automatically

The app will do this automatically for you:

1. **Start the server:**
   ```bash
   npm start
   ```

2. **Open your browser:**
   ```
   http://localhost:3000/auth
   ```

3. **Follow the OAuth flow:**
   - You'll see a Google login screen
   - Select your Gmail account (the one you added as a test user)
   - Click **Allow** when asked for permissions
   - You'll be redirected back with a success message ✓

4. **The refresh token is now saved** in your `.env` file automatically!

**⚠️ If you get "access_denied" error:**
- Make sure you added your email as a **Test User** in Step 3
- Try clicking "Use another account" and select the email you added
- Then try again

### Step 7: You're Ready! 🎉

Once the refresh token is saved, you can now start sending emails:

1. **Open your browser:**
   ```
   http://localhost:3000
   ```

2. **Start composing:**
   - Fill in your recipients
   - Compose your email with rich formatting
   - Add attachments if needed
3. **Send emails:**
   - Click **Send** to send immediately
   - Or click **Schedule Send** to send at a specific time

### Troubleshooting the "access_denied" Error

If you still get the error from the screenshot:

**Error:** `Access blocked: OneTap has not completed the Google verification process`

**Solution:**
1. Go to Google Cloud Console → **APIs & Services** → **OAuth consent screen**
2. Check if you're on the right project (OneTap)
3. Scroll down to **Test users** section
4. Make sure your Gmail address is listed there
5. If not, click **+ ADD USERS** and add it
6. Wait 2-3 minutes for changes to propagate
7. Try authenticating at `/auth` again

## Usage

### Sending Emails

1. **Fill the form:**
   - **From**: Your Gmail address (must match authenticated account)
   - **To**: Comma or newline-separated recipient emails
   - **CC**: Optional additional recipients
   - **Subject**: Email subject line
   - **Body**: Compose your message with formatting
   - **Attachments**: Optional files (PDF, DOCX, images)

2. **Send options:**
   - **Send**: Sends immediately to all recipients
   - **Schedule Send**: Opens dropdown with options:
     - Tomorrow morning (8:00 AM)
     - Tomorrow afternoon (2:00 PM)
     - Custom date/time picker

3. **Each recipient gets a personal email** - not a group email (better for HR communication)

4. **Get instant feedback** - Toast notifications show success/error status

### Keyboard Shortcuts

- **Ctrl/Cmd + Enter** in message body: Send email immediately

## Project Structure

```
OneTap/
├── public/
│   ├── index.html          # Main UI
│   ├── style.css           # Gmail-inspired styling
│   └── app.js              # Frontend logic
├── uploads/                # Temporary attachment storage
├── server.js               # Express backend + OAuth2
├── package.json
├── .env.example            # Template for environment variables
├── .env                    # Your credentials (keep secret!)
├── .gitignore              # Git ignore rules
└── README.md              # This file
```

## API Endpoints

### POST `/send`
Sends emails immediately or schedules them for later.

**Request:**
```javascript
{
  from: "user@gmail.com",
  recipients: "email1@example.com, email2@example.com\nemail3@example.com",
  cc: "manager@company.com",
  subject: "Subject line",
  body: "<p>Email body with <strong>HTML</strong></p>",
  scheduledTime: "2025-04-20T08:00:00" // ISO format, optional
}
// Plus multipart/form-data for attachments
```

**Response (Success):**
```javascript
{
  success: true,
  message: "Emails sent successfully: 3/3",
  summary: {
    successful: 3,
    failed: 0,
    total: 3
  },
  details: [
    { success: true, to: "email1@example.com", messageId: "..." },
    { success: true, to: "email2@example.com", messageId: "..." },
    { success: true, to: "email3@example.com", messageId: "..." }
  ]
}
```

### GET `/auth`
Initiates Gmail OAuth2 authentication flow.

### GET `/auth/callback`
OAuth2 callback endpoint. Stores refresh token for future API access.

### GET `/api/auth-status`
Check if user is authenticated.

**Response:**
```javascript
{
  authenticated: true,
  message: "Gmail account connected"
}
```

## Troubleshooting

### "No refresh token available" Error
- Visit `http://localhost:3000/auth` to authenticate your Gmail account
- Make sure you granted all permissions during the OAuth flow

### "Failed to get Gmail access token"
- Check that your `REFRESH_TOKEN` is correct in `.env`
- Verify your `CLIENT_ID` and `CLIENT_SECRET` match your Google Cloud credentials
- Try re-authenticating at `/auth`

### Emails not being sent
- Check the server console for detailed error messages
- Verify all recipients are valid email addresses
- Ensure the `GMAIL_USER` in `.env` matches your Gmail address
- Check Gmail's "Less secure app" settings if using app passwords instead of OAuth

### Port 3000 already in use
- Change the `PORT` in `.env` (e.g., `PORT=3001`)
- Or kill the process: `lsof -ti:3000 | xargs kill -9`

### Attachments not working
- Check file size (max 25MB)
- Supported formats: PDF, DOCX, XLS, XLSX, PNG, JPG, JPEG, GIF
- Verify files exist and aren't corrupted

## Security Notes

🔐 **Keep your `.env` file secret!** Never commit it to version control.

- OAuth2 tokens are stored locally in `.env` (not recommended for production)
- For production, use:
  - Database for token storage
  - Encrypted credentials
  - HTTPS only
  - CSRF protection
  - Rate limiting

## Rate Limiting

Gmail API has rate limits:
- **~1000 emails/day** per user (varies)
- **~100 emails/minute** per thread

The app sends emails with 500ms delays between sends to avoid hitting limits.

## Performance Tips

- Split large recipient lists into batches
- Schedule sends during off-peak hours
- Minimize attachment sizes
- Use simple HTML formatting in emails

## Development

To run with auto-restart on file changes:

```bash
npm run dev
```

Requires: `npm install -D nodemon`

## License

MIT License - Free to use and modify

## Support & Contribution

- Found a bug? Check the error in the server console
- Want to add features? Fork and submit a pull request
- Questions? Review the code comments throughout the project

---

**Built with ❤️ using Node.js + Express + Gmail API**
