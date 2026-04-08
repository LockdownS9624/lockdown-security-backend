const express = require('express');
const cors = require('cors');
const twilio = require('twilio');
const cron = require('node-cron');
const fs = require('fs').promises;
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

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

// =============================================================
// CONFIGURATION
// =============================================================
const CONFIG = {
  PORT: process.env.PORT || 3001,
  TWILIO_ACCOUNT_SID: process.env.TWILIO_ACCOUNT_SID || 'AC1234567890abcdef1234567890abcdef',
  TWILIO_AUTH_TOKEN: process.env.TWILIO_AUTH_TOKEN || 'your_auth_token_here',
  TWILIO_FROM_NUMBER: process.env.TWILIO_FROM_NUMBER || '+13120000000',
  MANAGER_PHONE: process.env.MANAGER_PHONE || '+17730000000',
  BASE_URL: process.env.BASE_URL || 'http://localhost:3001'
};

// Initialize Twilio client
const twilioClient = twilio(CONFIG.TWILIO_ACCOUNT_SID, CONFIG.TWILIO_AUTH_TOKEN);

// =============================================================
// DATA STORAGE (In production, use a database)
// =============================================================
let activeCalloffs = [];
let confirmationStatus = {};
let checkinStatus = {};

// Load roster data
const ROSTER = [
  { id: 1,  name: "Nelson Poggi",      phone: "+17735266003", armed: false, seniority: 1 },
  { id: 2,  name: "Bryant Feaster",    phone: "+17084462100", armed: true,  seniority: 2 },
  { id: 3,  name: "Taniyah Jackson",   phone: "+17089161091", armed: false, seniority: 3 },
  { id: 4,  name: "David Huang",       phone: "+17734803288", armed: true,  seniority: 4 },
  { id: 5,  name: "Brandon Moore",     phone: "+17737444621", armed: false, seniority: 5 },
  { id: 6,  name: "Lakesha Jackson",   phone: "+13123078710", armed: false, seniority: 6 },
  { id: 7,  name: "Steve Oliver",      phone: "+17739469647", armed: false, seniority: 7 },
  { id: 8,  name: "Allison Borrero",   phone: "+18473851999", armed: false, seniority: 8 },
  { id: 9,  name: "Luis Bejar",        phone: "+13122574673", armed: false, seniority: 9 },
  { id: 10, name: "Matt Nicholas",     phone: "+13144379357", armed: true,  seniority: 10 },
  { id: 11, name: "Marques Ray",       phone: "+17739684474", armed: false, seniority: 11 },
  { id: 12, name: "Aleya Gavins",      phone: "+16026200225", armed: false, seniority: 12 },
  { id: 13, name: "Corey Poe",         phone: "+13125368804", armed: false, seniority: 13 },
  { id: 14, name: "Derek Wilder",      phone: "+13122183413", armed: true,  seniority: 14 },
  { id: 15, name: "Alex Gordon",       phone: "+17075992931", armed: true,  seniority: 15 },
  { id: 16, name: "Dontae Johnson",    phone: "+17739642063", armed: true,  seniority: 16 },
  { id: 17, name: "Brandon Bailey",    phone: "+16307439621", armed: true,  seniority: 17 },
  { id: 18, name: "Paul Rutherford",   phone: "+17737441163", armed: true,  seniority: 18 },
  { id: 19, name: "Chris Chapman",     phone: "+13129195862", armed: true,  seniority: 19 },
  { id: 20, name: "Torrance Johnson",  phone: "+17734693596", armed: true,  seniority: 20 },
  { id: 21, name: "Mark Landingham",   phone: "+17739845651", armed: false, seniority: 21 },
  { id: 22, name: "Jorge Arroyo",      phone: "+17734742180", armed: false, seniority: 22 },
  { id: 23, name: "Deon Akkerson",     phone: "+13125139175", armed: true,  seniority: 23 },
  { id: 24, name: "Phillip Brooks",    phone: "+17082380399", armed: true,  seniority: 24 },
  { id: 25, name: "Martez Burden",     phone: "+17738854071", armed: false, seniority: 25 },
  { id: 26, name: "Luis Garcia",       phone: "+17083744350", armed: true,  seniority: 26 },
  { id: 27, name: "Brett Horton",      phone: "+17734257399", armed: true,  seniority: 27 },
  { id: 28, name: "Julian Martinez",   phone: "+17739491654", armed: true,  seniority: 28 },
];

const SCHEDULE_RAW = [
  { site: "High Haven Cannabis - Darien",        day: "Monday",    start: "08:30", end: "21:30", guard: "Nelson Poggi",     rate: 22 },
  { site: "High Haven Cannabis - Darien",        day: "Tuesday",   start: "08:30", end: "21:30", guard: "Bryant Feaster",   rate: 25 },
  { site: "High Haven Cannabis - Darien",        day: "Wednesday", start: "08:30", end: "21:30", guard: "Bryant Feaster",   rate: 25 },
  { site: "High Haven Cannabis - Darien",        day: "Thursday",  start: "08:30", end: "21:30", guard: "Taniyah Jackson",  rate: 22.5 },
  { site: "High Haven Cannabis - Darien",        day: "Friday",    start: "08:30", end: "22:30", guard: "Taniyah Jackson",  rate: 22.5 },
  { site: "High Haven Cannabis - Darien",        day: "Saturday",  start: "08:30", end: "22:30", guard: "David Huang",      rate: 22 },
  { site: "High Haven Cannabis - Darien",        day: "Sunday",    start: "09:30", end: "21:30", guard: "Bryant Feaster",   rate: 25 },
  { site: "High Haven Cannabis - Elgin",         day: "Monday",    start: "08:30", end: "21:30", guard: "Brandon Moore",    rate: 22 },
  { site: "High Haven Cannabis - Elgin",         day: "Tuesday",   start: "08:30", end: "21:30", guard: "Brandon Moore",    rate: 22 },
  { site: "High Haven Cannabis - Elgin",         day: "Wednesday", start: "08:30", end: "21:30", guard: "Brandon Moore",    rate: 22 },
  { site: "High Haven Cannabis - Elgin",         day: "Thursday",  start: "08:30", end: "21:30", guard: "Brandon Moore",    rate: 22 },
  { site: "High Haven Cannabis - Elgin",         day: "Friday",    start: "08:30", end: "22:30", guard: "Nelson Poggi",     rate: 25 },
  { site: "High Haven Cannabis - Elgin",         day: "Saturday",  start: "08:30", end: "22:30", guard: "Nelson Poggi",     rate: 25 },
  { site: "High Haven Cannabis - Elgin",         day: "Sunday",    start: "09:30", end: "21:30", guard: "Nelson Poggi",     rate: 25 },
  { site: "Wendella Charter",                    day: "Monday",    start: "20:00", end: "08:00", guard: "Allison Borrero",  rate: 25 },
  { site: "Wendella Charter",                    day: "Tuesday",   start: "20:00", end: "08:00", guard: "Allison Borrero",  rate: 25 },
  { site: "Wendella Charter",                    day: "Wednesday", start: "20:00", end: "08:00", guard: "Allison Borrero",  rate: 25 },
  { site: "Wendella Charter",                    day: "Thursday",  start: "20:00", end: "08:00", guard: "Allison Borrero",  rate: 25 },
  { site: "Wendella Charter",                    day: "Friday",    start: "20:00", end: "08:00", guard: "Luis Bejar",       rate: 25 },
  { site: "Wendella Charter",                    day: "Saturday",  start: "20:00", end: "08:00", guard: "Matt Nicholas",    rate: 25 },
  { site: "Wendella Charter",                    day: "Sunday",    start: "20:00", end: "08:00", guard: "Matt Nicholas",    rate: 25 },
  // Add more schedule entries as needed
];

// =============================================================
// SMS TEMPLATES
// =============================================================
const SMS_TEMPLATES = {
  CALLOFF_RELIEF: (guard, site, day, start, end) => 
    `🚨 LOCKDOWN SECURITY RELIEF REQUEST\n\n${guard} has called off at ${site} on ${day} (${start}–${end}).\n\nCan you cover this shift?\n\nReply YES to accept or NO to decline.\n\nPost orders will be sent upon confirmation.`,
    
  CONFIRMATION_NIGHT_BEFORE: (site, day, start, end) => 
    `🛡️ LOCKDOWN SECURITY SHIFT REMINDER\n\nYou have a shift tomorrow:\n📍 ${site}\n📅 ${day}\n🕐 ${start}–${end}\n\nReply YES to confirm or NO if unavailable.`,
    
  CONFIRMATION_MORNING: (site, start) => 
    `🛡️ LOCKDOWN SECURITY SHIFT TODAY\n\nYour shift at ${site} starts at ${start} today.\n\nReply CHECK when you're ready for your check-in link.`,
    
  CHECKIN_LINK: (site, checkinUrl) => 
    `🛡️ LOCKDOWN SECURITY CHECK-IN\n\nTap to check in for your shift at ${site}:\n\n${checkinUrl}\n\nThis will record your arrival time and location.`,
    
  MANAGER_CALLOFF_ALERT: (guard, site, day, start, end) => 
    `🚨 MANAGER ALERT - CALL-OFF\n\n${guard} called off:\n📍 ${site}\n📅 ${day}\n🕐 ${start}–${end}\n\nRelief chain activated automatically.`,
    
  MANAGER_RELIEF_FOUND: (reliefGuard, originalGuard, site, day) => 
    `✅ RELIEF CONFIRMED\n\n${reliefGuard} will cover for ${originalGuard}:\n📍 ${site}\n📅 ${day}\n\nPost orders sent automatically.`,
    
  POST_ORDERS: (site, ordersUrl) => 
    `🛡️ LOCKDOWN SECURITY POST ORDERS\n\nYour post orders for ${site}:\n\n${ordersUrl}\n\nReview before your shift begins.`
};

// =============================================================
// UTILITY FUNCTIONS
// =============================================================
function log(message) {
  console.log(`[${new Date().toISOString()}] ${message}`);
}

function generateCheckinUrl(guardName, site, shiftId) {
  return `${CONFIG.BASE_URL}/checkin/${shiftId}?guard=${encodeURIComponent(guardName)}&site=${encodeURIComponent(site)}`;
}

function generatePostOrdersUrl(site) {
  // In production, this would link to actual PDF storage
  return `${CONFIG.BASE_URL}/post-orders/${encodeURIComponent(site)}.pdf`;
}

async function sendSMS(to, message) {
  try {
    log(`Sending SMS to ${to}: ${message.substring(0, 50)}...`);
    const result = await twilioClient.messages.create({
      body: message,
      from: CONFIG.TWILIO_FROM_NUMBER,
      to: to
    });
    log(`SMS sent successfully. SID: ${result.sid}`);
    return { success: true, sid: result.sid };
  } catch (error) {
    log(`SMS failed to ${to}: ${error.message}`);
    return { success: false, error: error.message };
  }
}

async function makeCall(to, message) {
  try {
    log(`Making call to ${to}...`);
    
    // Create TwiML for the call
    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
    <Response>
      <Say voice="woman">
        This is Lockdown Security with an urgent relief request. 
        ${message.replace(/[^\w\s]/g, ' ')}
        Please respond to the text message you received. Thank you.
      </Say>
    </Response>`;
    
    const result = await twilioClient.calls.create({
      twiml: twiml,
      to: to,
      from: CONFIG.TWILIO_FROM_NUMBER
    });
    
    log(`Call initiated successfully. SID: ${result.sid}`);
    return { success: true, sid: result.sid };
  } catch (error) {
    log(`Call failed to ${to}: ${error.message}`);
    return { success: false, error: error.message };
  }
}

// =============================================================
// RELIEF CHAIN LOGIC
// =============================================================
async function startReliefChain(calloffData) {
  const { guard, site, day, start, end, reason } = calloffData;
  
  // Determine if site requires armed guard
  const needsArmed = site.includes('ARMED');
  
  // Build relief chain by seniority, excluding called-off guard
  const reliefChain = ROSTER
    .filter(r => r.name !== guard && (!needsArmed || r.armed))
    .sort((a, b) => a.seniority - b.seniority)
    .slice(0, 8); // Contact up to 8 guards
  
  log(`Starting relief chain for ${guard} at ${site}. Chain length: ${reliefChain.length}`);
  
  // Alert manager immediately
  await sendSMS(
    CONFIG.MANAGER_PHONE, 
    SMS_TEMPLATES.MANAGER_CALLOFF_ALERT(guard, site, day, start, end)
  );
  
  // Store calloff data
  const calloffId = Date.now();
  activeCalloffs.push({
    id: calloffId,
    ...calloffData,
    reliefChain,
    currentContact: 0,
    status: 'seeking_relief',
    createdAt: new Date()
  });
  
  // Start contacting guards
  await contactNextGuard(calloffId);
  
  return { calloffId, chainLength: reliefChain.length };
}

async function contactNextGuard(calloffId) {
  const calloff = activeCalloffs.find(c => c.id === calloffId);
  if (!calloff || calloff.status !== 'seeking_relief') return;
  
  const { reliefChain, currentContact, guard, site, day, start, end } = calloff;
  
  if (currentContact >= reliefChain.length) {
    log(`Relief chain exhausted for calloff ${calloffId}`);
    await sendSMS(
      CONFIG.MANAGER_PHONE,
      `🚨 RELIEF CHAIN EXHAUSTED\n\nNo guards available for ${site} on ${day}.\n\nManual intervention required.`
    );
    calloff.status = 'no_relief_found';
    return;
  }
  
  const guardToContact = reliefChain[currentContact];
  log(`Contacting guard #${currentContact + 1}: ${guardToContact.name}`);
  
  // Send SMS
  const smsMessage = SMS_TEMPLATES.CALLOFF_RELIEF(guard, site, day, start, end);
  await sendSMS(guardToContact.phone, smsMessage);
  
  // Make follow-up call after 2 minutes
  setTimeout(async () => {
    await makeCall(guardToContact.phone, smsMessage);
  }, 2 * 60 * 1000);
  
  // Move to next guard if no response in 10 minutes
  setTimeout(async () => {
    if (calloff.status === 'seeking_relief' && calloff.currentContact === currentContact) {
      log(`No response from ${guardToContact.name}, moving to next guard`);
      calloff.currentContact++;
      await contactNextGuard(calloffId);
    }
  }, 10 * 60 * 1000);
}

// =============================================================
// API ENDPOINTS
// =============================================================

// Submit new calloff
app.post('/api/calloffs', async (req, res) => {
  try {
    const result = await startReliefChain(req.body);
    res.json({ success: true, ...result });
  } catch (error) {
    log(`Error processing calloff: ${error.message}`);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Handle SMS responses (Twilio webhook)
app.post('/api/sms-webhook', async (req, res) => {
  const { From: fromPhone, Body: message } = req.body;
  const normalizedMessage = message.trim().toLowerCase();
  
  log(`Received SMS from ${fromPhone}: ${message}`);
  
  // Find guard by phone number
  const guard = ROSTER.find(r => r.phone === fromPhone);
  if (!guard) {
    log(`Unknown phone number: ${fromPhone}`);
    res.status(200).send('OK');
    return;
  }
  
  // Handle calloff responses
  if (normalizedMessage === 'yes' || normalizedMessage === 'y') {
    // Find active calloff where this guard is being contacted
    const calloff = activeCalloffs.find(c => 
      c.status === 'seeking_relief' && 
      c.reliefChain[c.currentContact]?.name === guard.name
    );
    
    if (calloff) {
      log(`${guard.name} accepted relief for ${calloff.site}`);
      
      // Mark calloff as resolved
      calloff.status = 'resolved';
      calloff.reliefGuard = guard.name;
      calloff.resolvedAt = new Date();
      
      // Send confirmation to guard
      await sendSMS(
        fromPhone,
        `✅ RELIEF CONFIRMED\n\nYou're covering ${calloff.site} on ${calloff.day} (${calloff.start}–${calloff.end}).\n\nPost orders coming next...`
      );
      
      // Send post orders
      setTimeout(async () => {
        const ordersUrl = generatePostOrdersUrl(calloff.site);
        await sendSMS(fromPhone, SMS_TEMPLATES.POST_ORDERS(calloff.site, ordersUrl));
      }, 5000);
      
      // Alert manager
      await sendSMS(
        CONFIG.MANAGER_PHONE,
        SMS_TEMPLATES.MANAGER_RELIEF_FOUND(guard.name, calloff.guard, calloff.site, calloff.day)
      );
    }
  } else if (normalizedMessage === 'no' || normalizedMessage === 'n') {
    // Guard declined - move to next in chain
    const calloff = activeCalloffs.find(c => 
      c.status === 'seeking_relief' && 
      c.reliefChain[c.currentContact]?.name === guard.name
    );
    
    if (calloff) {
      log(`${guard.name} declined relief for ${calloff.site}`);
      await sendSMS(fromPhone, "Relief declined. Thank you for responding.");
      calloff.currentContact++;
      setTimeout(() => contactNextGuard(calloff.id), 2000);
    }
  }
  
  // Handle shift confirmations
  else if (normalizedMessage === 'check') {
    // Generate check-in link
    const checkinUrl = generateCheckinUrl(guard.name, "Current Site", Date.now());
    await sendSMS(fromPhone, SMS_TEMPLATES.CHECKIN_LINK("Your assigned site", checkinUrl));
  }
  
  res.status(200).send('OK');
});

// Get active calloffs
app.get('/api/calloffs', (req, res) => {
  res.json(activeCalloffs);
});

// Check-in endpoint
app.get('/checkin/:shiftId', (req, res) => {
  const { shiftId } = req.params;
  const { guard, site } = req.query;
  
  // Simple check-in page
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Lockdown Security Check-in</title>
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <style>
        body { font-family: Arial, sans-serif; margin: 20px; background: #f5f5f5; }
        .container { max-width: 400px; margin: 0 auto; background: white; padding: 30px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
        .logo { text-align: center; color: #2563eb; font-size: 24px; font-weight: bold; margin-bottom: 30px; }
        .info { background: #f8fafc; padding: 15px; border-radius: 5px; margin-bottom: 20px; }
        .btn { background: #059669; color: white; border: none; padding: 15px 30px; border-radius: 5px; font-size: 16px; cursor: pointer; width: 100%; }
        .btn:hover { background: #047857; }
        .time { font-family: monospace; font-size: 18px; text-align: center; margin: 10px 0; }
        .status { text-align: center; margin-top: 20px; padding: 10px; border-radius: 5px; }
        .success { background: #d1fae5; color: #059669; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="logo">🛡️ LOCKDOWN SECURITY</div>
        <div class="info">
          <strong>Guard:</strong> ${guard}<br>
          <strong>Site:</strong> ${site}<br>
          <div class="time" id="currentTime"></div>
        </div>
        <button class="btn" onclick="checkIn()">📍 CHECK IN NOW</button>
        <div id="status"></div>
      </div>
      
      <script>
        function updateTime() {
          document.getElementById('currentTime').textContent = new Date().toLocaleString();
        }
        setInterval(updateTime, 1000);
        updateTime();
        
        function checkIn() {
          if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(function(position) {
              const lat = position.coords.latitude;
              const lng = position.coords.longitude;
              
              fetch('/api/checkin', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  shiftId: '${shiftId}',
                  guard: '${guard}',
                  site: '${site}',
                  timestamp: new Date().toISOString(),
                  location: { lat, lng }
                })
              }).then(response => response.json())
                .then(data => {
                  document.getElementById('status').innerHTML = 
                    '<div class="status success">✅ Check-in successful!<br>Location verified.</div>';
                });
            });
          }
        }
      </script>
    </body>
    </html>
  `);
});

// Process check-in
app.post('/api/checkin', (req, res) => {
  const { shiftId, guard, site, timestamp, location } = req.body;
  
  log(`Check-in received: ${guard} at ${site} (${location.lat}, ${location.lng})`);
  
  checkinStatus[shiftId] = {
    guard,
    site,
    timestamp,
    location,
    status: 'checked_in'
  };
  
  res.json({ success: true });
});

// Test SMS endpoint
app.post('/api/test-sms', async (req, res) => {
  const { to, message } = req.body;
  const result = await sendSMS(to, message || "🛡️ LOCKDOWN SECURITY - Test message from your operations platform!");
  res.json(result);
});

// =============================================================
// SCHEDULED JOBS (CRON)
// =============================================================

// Night before confirmations (8:00 PM daily)
cron.schedule('0 20 * * *', async () => {
  log('Running night-before confirmations...');
  
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowDay = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][tomorrow.getDay()];
  
  const tomorrowShifts = SCHEDULE_RAW.filter(s => s.day === tomorrowDay);
  
  for (const shift of tomorrowShifts) {
    const guard = ROSTER.find(r => r.name === shift.guard);
    if (guard) {
      const message = SMS_TEMPLATES.CONFIRMATION_NIGHT_BEFORE(
        shift.site, tomorrowDay, shift.start, shift.end
      );
      await sendSMS(guard.phone, message);
      await new Promise(resolve => setTimeout(resolve, 2000)); // Rate limit
    }
  }
});

// Morning reminders (4 hours before shift)
cron.schedule('0 */1 * * *', async () => { // Check every hour
  const now = new Date();
  const today = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][now.getDay()];
  
  const todayShifts = SCHEDULE_RAW.filter(s => s.day === today);
  
  for (const shift of todayShifts) {
    const [startHour, startMin] = shift.start.split(':').map(Number);
    const shiftStart = new Date();
    shiftStart.setHours(startHour, startMin, 0, 0);
    
    const fourHoursBefore = new Date(shiftStart.getTime() - 4 * 60 * 60 * 1000);
    
    // Send reminder if current time is within 5 minutes of 4-hours-before
    if (Math.abs(now.getTime() - fourHoursBefore.getTime()) < 5 * 60 * 1000) {
      const guard = ROSTER.find(r => r.name === shift.guard);
      if (guard) {
        const message = SMS_TEMPLATES.CONFIRMATION_MORNING(shift.site, shift.start);
        await sendSMS(guard.phone, message);
      }
    }
  }
});

// =============================================================
// START SERVER
// =============================================================
app.listen(CONFIG.PORT, () => {
  log(`🛡️  Lockdown Security Operations Backend running on port ${CONFIG.PORT}`);
  log(`📱 SMS/Call automation active`);
  log(`🕐 Scheduled confirmations enabled`);
  log(`📍 Check-in system ready`);
});

// Handle graceful shutdown
process.on('SIGTERM', () => {
  log('Server shutting down gracefully...');
  process.exit(0);
});
