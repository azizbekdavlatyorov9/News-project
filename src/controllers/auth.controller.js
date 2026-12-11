const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../schema/users.schema.js");
const CustomErrorHandler = require("../error/error.js");
const { generateTokens } = require("../utils/token.generator.js");
const mongoose = require('mongoose')

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
  path: "/",
};

const setCookies = (res, tokens) => {
  res.cookie("accessToken", tokens.accessToken, {
    ...cookieOptions,
    maxAge: 15 * 60 * 1000,
  });

  res.cookie("refreshToken", tokens.refreshToken, {
    ...cookieOptions,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
};

const clearCookies = (res) => {
  res.clearCookie("accessToken", cookieOptions);
  res.clearCookie("refreshToken", cookieOptions);
};

const Register = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      throw CustomErrorHandler.BadRequest(
        "Name, email and password are required",
      );
    }

    if (name.trim().length < 2 || name.trim().length > 50) {
      throw CustomErrorHandler.BadRequest("Name must contain 2-50 characters");
    }

    if (password.length < 8) {
      throw CustomErrorHandler.BadRequest(
        "Password must be at least 8 characters",
      );
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      throw CustomErrorHandler.BadRequest("Email already exists");
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
    });

    return res.status(201).json({
      success: true,
      message: "Registered successfully",
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return next(CustomErrorHandler.BadRequest("Email already exists"));
    }

    return next(error);
  }
};

const Login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      throw CustomErrorHandler.BadRequest("Email and password are required");
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({
      email: normalizedEmail,
    }).select("+password");

    if (!user) {
      throw CustomErrorHandler.UnAuthorized("Email or password is incorrect");
    }

    if (user.isBlocked) {
      throw CustomErrorHandler.Forbidden(user.blockReason || "User is blocked");
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);

    if (!isPasswordValid) {
      throw CustomErrorHandler.UnAuthorized("Email or password is incorrect");
    }

    const tokens = generateTokens(user);

    const decodedToken = jwt.verify(tokens.accessToken, process.env.SECRET_KEY);

    console.log("NEW TOKEN PAYLOAD:", decodedToken);
    console.log("DATABASE USER ID:", user._id.toString());
    console.log("DATABASE USER EMAIL:", user.email);

    console.log("LOGIN DATABASE:", mongoose.connection.name);
    console.log("LOGIN COLLECTION:", User.collection.name);
    console.log("LOGIN USER ID:", user._id.toString());

    setCookies(res, tokens);

    return res.status(200).json({
      success: true,
      message: "Login successful",
      accessToken: tokens.accessToken,
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    return next(error);
  }
};

const Logout = async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user._id, {
      $inc: { tokenVersion: 1 },
    });

    clearCookies(res);

    return res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    return next(error);
  }
};

const Refresh = async (req, res, next) => {
  try {
    const refreshSecret = process.env.JWT_REFRESH_SECRET;

    if (!refreshSecret) {
      throw new Error("JWT_REFRESH_SECRET is not configured");
    }

    const refreshToken = req.cookies?.refreshToken;

    if (!refreshToken) {
      throw CustomErrorHandler.UnAuthorized("Refresh token topilmadi");
    }

    const decoded = jwt.verify(refreshToken, refreshSecret);

    if (!decoded.id || decoded.tokenVersion === undefined) {
      throw CustomErrorHandler.UnAuthorized("Refresh token payload yaroqsiz");
    }

    const user = await User.findById(decoded.id);

    if (!user) {
      throw CustomErrorHandler.UnAuthorized("Foydalanuvchi topilmadi");
    }

    if (user.isBlocked) {
      clearCookies(res);

      throw CustomErrorHandler.Forbidden("Akkauntingiz bloklangan");
    }

    if (user.tokenVersion !== decoded.tokenVersion) {
      clearCookies(res);

      throw CustomErrorHandler.UnAuthorized("Refresh token eskirgan");
    }

    const tokens = generateTokens(user);

    setCookies(res, tokens);

    return res.status(200).json({
      success: true,
      message: "Access token yangilandi",
      accessToken: tokens.accessToken,
    });
  } catch (error) {
    if (
      error.name === "TokenExpiredError" ||
      error.name === "JsonWebTokenError" ||
      error.name === "NotBeforeError"
    ) {
      clearCookies(res);

      return next(
        CustomErrorHandler.UnAuthorized(
          "Refresh token yaroqsiz yoki muddati tugagan",
        ),
      );
    }

    return next(error);
  }
};

const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id)
    .select("-password -__v")

    if (!user) {
      throw CustomErrorHandler.UnAuthorized("Foydalanuvchi topilmadi");
    }

    return res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    return next(error);
  }
};

const updateMe = async (req, res, next) => {
  try {
    const { name, email } = req.body;

    const updates = {};

    if (name !== undefined) {
      const normalizedName = name.trim();

      if (normalizedName.length < 2 || normalizedName.length > 50) {
        throw CustomErrorHandler.BadRequest(
          "Name must contain 2-50 characters",
        );
      }

      updates.name = normalizedName;
    }

    if (email !== undefined) {
      const normalizedEmail = email.trim().toLowerCase();

      const emailExists = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: req.user._id },
      });

      if (emailExists) {
        throw CustomErrorHandler.BadRequest("Bu email band");
      }

      updates.email = normalizedEmail;
    }

    if (Object.keys(updates).length === 0) {
      throw CustomErrorHandler.BadRequest(
        "Yangilash uchun ma'lumot kiritilmadi",
      );
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      {
        new: true,
        runValidators: true,
      },
    );

    if (!updatedUser) {
      throw CustomErrorHandler.BadRequest("Foydalanuvchi topilmadi");
    }

    return res.status(200).json({
      success: true,
      message: "Profil yangilandi",
      data: updatedUser,
    });
  } catch (error) {
    if (error.code === 11000) {
      return next(CustomErrorHandler.BadRequest("Bu email band"));
    }

    return next(error);
  }
};
const changePassword = async (req, res, next) => {
  try {
    const { oldPassword, newPassword } = req.body;

    if (!oldPassword || !newPassword) {
      throw CustomErrorHandler.BadRequest(
        "Eski va yangi parol kiritilishi shart",
      );
    }

    if (newPassword.length < 8) {
      throw CustomErrorHandler.BadRequest(
        "Yangi parol kamida 8 ta belgidan iborat bo'lishi kerak",
      );
    }

    if (oldPassword === newPassword) {
      throw CustomErrorHandler.BadRequest(
        "Yangi parol eski paroldan farq qilishi kerak",
      );
    }

    const user = await User.findById(req.user._id).select("+password");

    if (!user) {
      throw CustomErrorHandler.UnAuthorized("Foydalanuvchi topilmadi");
    }

    const isMatch = await bcrypt.compare(oldPassword, user.password);

    if (!isMatch) {
      throw CustomErrorHandler.BadRequest("Eski parol noto'g'ri");
    }

    user.password = await bcrypt.hash(newPassword, 12);

    user.tokenVersion = (user.tokenVersion ?? 0) + 1;

    await user.save();

    clearCookies(res);

    return res.status(200).json({
      success: true,
      message: "Parol muvaffaqiyatli o'zgartirildi. Qaytadan tizimga kiring",
    });
  } catch (error) {
    return next(error);
  }
};

module.exports = {
  Register,
  Login,
  Logout,
  Refresh,
  getMe,
  updateMe,
  changePassword,
};
