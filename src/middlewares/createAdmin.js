const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const User = require("../schema/users.schema");

async function createAdmin() {
  await mongoose.connect(process.env.MONGO.URI);

  const hashedPassword = await bcrypt.hash("KuchliParol123!", 10);

  await User.findOneAndUpdate(
    { email: "azizbek@example.com" },
    {
      name: "Admin",
      email: "admin@gmail.com",
      password: hashedPassword,
      role: "ADMIN",
    },
    { upsert: true, new: true },
  );
  console.log("Admin tayyor");
  await mongoose.disconnect();
}

module.exports = createAdmin()
