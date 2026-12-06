const mongoose = require('mongoose');

// Connects to MongoDB using the MONGODB_URI value from the .env file.
const connectDB = async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI is missing. Add it to your .env file.');
    process.exit(1);
  }

  if (uri.includes('<db_password>')) {
    console.error('MONGODB_URI still contains <db_password>. Replace it with your Atlas database user password in .env.');
    process.exit(1);
  }

  try {
    const conn = await mongoose.connect(uri, {
      dbName: process.env.DB_NAME || 'cv_website',
    });
    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  } catch (err) {
    console.error(`MongoDB connection error: ${err.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
