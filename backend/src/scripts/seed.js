require('dotenv').config();
const connectDB = require('../config/db');
const Staff = require('../models/Staff');
const Settings = require('../models/Settings');


const seed = async () => {
  await connectDB();

  // --- Default Settings ---
  const existingSettings = await Settings.findOne();
  if (!existingSettings) {
    await Settings.create({
      collegeName: process.env.COLLEGE_NAME || 'Your College Name',
      botName: process.env.BOT_NAME || 'CollegeAssist',
      primaryLanguage: process.env.PRIMARY_LANGUAGE || 'English',
      contactNumber: process.env.CONTACT_NUMBER || '+91XXXXXXXXXX',
      brandingTone: process.env.BRANDING_TONE || 'friendly',
      officeHours: process.env.OFFICE_HOURS || 'Mon-Sat, 9:00 AM - 5:00 PM',
      enforceOfficeHours: process.env.ENFORCE_OFFICE_HOURS ? process.env.ENFORCE_OFFICE_HOURS === 'true' : true,
      officeTimezone: process.env.OFFICE_TIMEZONE || 'Asia/Kolkata',
      officeOpenTime: process.env.OFFICE_OPEN_TIME || '09:00',
      officeCloseTime: process.env.OFFICE_CLOSE_TIME || '17:00',
      officeOpenDays: process.env.OFFICE_OPEN_DAYS
        ? process.env.OFFICE_OPEN_DAYS.split(',').map((d) => d.trim().toUpperCase()).filter(Boolean)
        : ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
      websiteUrl: '',
      admissionsUrl: '',
    });
    console.log('✅ Default settings created');
  } else {
    console.log('ℹ️  Settings already exist, skipping');
  }

  // --- Default Admin User ---
  const existingAdmin = await Staff.findOne({ staffId: 'ADMIN001' });
  if (!existingAdmin) {
    const admin = new Staff({
      staffId: 'ADMIN001',
      name: 'System Administrator',
      email: process.env.SMTP_USER || 'admin@college.edu',
      passwordHash: 'Admin@1234',
      role: 'ADMIN',
    });
    await admin.save();
    console.log('✅ Default admin created');
    console.log('   Staff ID: ADMIN001');
    console.log('   Password: Admin@1234');
    console.log('   ⚠️  Change the password after first login!');
  } else {
    console.log('ℹ️  Admin user already exists, skipping');
  }

  console.log('\n🚀 Seed complete. You can now start the server.');
  process.exit(0);
};

seed().catch((err) => {
  console.error('❌ Seed failed:', err);
  process.exit(1);
});
