
const jwt = require("jsonwebtoken");

const ACCESS_TOKEN_EXPIRES = "15m";
const REFRESH_TOKEN_EXPIRES = "7d";

const getSecrets = () => {
  const accessSecret = process.env.SECRET_KEY;
  const refreshSecret = process.env.JWT_REFRESH_SECRET;

  if (!accessSecret || !refreshSecret) {
    throw new Error("JWT secrets are not configured");
  }

  return { accessSecret, refreshSecret };
};


const createPayload = (user) => ({
  id: user._id.toString(),
  role: user.role,
  tokenVersion: user.tokenVersion ?? 0,
});

const access_token = (payload) => {
  return jwt.sign(payload, process.env.SECRET_KEY, {
    expiresIn: "15m",
  });
};


const refresh_token = (payload) => {
  const { refreshSecret } = getSecrets();

  return jwt.sign(payload, refreshSecret, {
    expiresIn: REFRESH_TOKEN_EXPIRES,
  });
};

const generateTokens = (user) => {
  const payload = createPayload(user);

  return {
    accessToken: access_token(payload),
    refreshToken: refresh_token(payload),
  };
};

module.exports = {
  generateTokens,
  access_token,
  refresh_token,
};
