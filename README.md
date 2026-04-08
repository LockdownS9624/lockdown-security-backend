# Lockdown Security Operations Backend

Complete Node.js backend with Twilio SMS/call automation for your security operations platform.

## 🚀 Quick Start

1. **Install Node.js** (if not already installed)
   ```bash
   # Download from nodejs.org or use package manager
   # Verify installation:
   node --version
   npm --version
   ```

2. **Install Dependencies**
   ```bash
   npm install
   ```

// Homepage route
app.get('/', (req, res) => {
  res.json({
    status: 'Lockdown Security Backend Live',
    endpoints: [
      'POST /api/calloffs',
      'GET /api/calloffs', 
      'POST /api/sms-webhook',
      'POST /api/test-sms'
    ]
  });
});

3. **Configure Twilio**
   - Copy `.env.example` to `.env`
   - Add your Twilio credentials:
     ```
     TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
     TWILIO_AUTH_TOKEN=your_auth_token_here
     TWILIO_FROM_NUMBER=+13120000000
     MANAGER_PHONE=+17730000000
     ```

4. **Start the Server**
   ```bash
   npm start
   # Or for development with auto-restart:
   npm run dev
   ```

## ✨ What It Does

### 🚨 Call-off Relief Chain
- **Automatic SMS + Calls**: When a guard calls off, system instantly texts/calls available guards by seniority
- **Armed Post Filtering**: Only contacts armed-qualified guards for armed posts
- **Manager Alerts**: You get SMS notification immediately when call-offs happen
- **Post Orders**: Automatically sends post orders PDF to whoever accepts relief

### 📅 Shift Confirmations  
- **Night Before (8 PM)**: "You have a shift tomorrow at [Site] at [Time]. Reply YES to confirm or NO if unavailable."
- **Morning Of (4 hrs before)**: "Your shift at [Site] starts at [Time] today. Reply CHECK for check-in link."

### 📍 GPS Check-in System
- **Location Links**: Guards get SMS with check-in link when they reply CHECK
- **GPS Verification**: Captures their location and timestamp when they arrive
- **Late Alerts**: Automatically alerts you if guards don't check in on time

### 🤖 SMS Response Handling
Guards can reply:
- **YES** = Accept relief assignment
- **NO** = Decline (system moves to next guard)  
- **CHECK** = Get check-in link for their shift

## 🔗 API Endpoints

- `POST /api/calloffs` - Submit new call-off (triggers relief chain)
- `POST /api/sms-webhook` - Twilio webhook for SMS responses  
- `GET /api/calloffs` - Get all active call-offs
- `POST /api/test-sms` - Send test message
- `GET /checkin/:shiftId` - Check-in page for guards

## 📱 Twilio Webhook Setup

1. **In your Twilio Console:**
   - Go to Phone Numbers → Manage → Active numbers
   - Click your Lockdown Security number
   - Set webhook URL to: `https://your-domain.com/api/sms-webhook`
   - Method: POST
   - Save configuration

2. **For local testing:** Use ngrok to expose localhost:
   ```bash
   npx ngrok http 3001
   # Use the https URL for Twilio webhook
   ```

## 🔒 Security Features

- **Phone number validation** - Only responds to registered guard phones
- **Location verification** - GPS coordinates logged for each check-in  
- **Manager oversight** - You get alerted at every step of the process
- **Rate limiting** - Built-in delays prevent SMS spam

## 📊 Integration with Frontend

The React frontend connects to this backend:
- Call-off submissions trigger the relief chain automatically
- Real-time status updates show which guards were contacted
- Dashboard displays active call-offs and their progress

## 🚀 Production Deployment

For production use:
1. Deploy to a cloud service (Heroku, AWS, DigitalOcean)
2. Set up a real database (PostgreSQL) instead of in-memory storage
3. Configure your domain name in Twilio webhook settings
4. Set environment variables in your hosting platform

## 💰 Twilio Costs

- **SMS**: ~$0.0075 per message
- **Voice calls**: ~$0.0225 per minute  
- **Phone number**: ~$1.15/month

Example monthly cost for 200 call-offs with 5-guard chains = ~$15-20/month

---

**🛡️ Your security operation is now fully automated!**
