const multer = require("multer");
const fs = require("fs");
const path = require("path");

const FileService = require("../services/file.services");

const uploadPath = path.join(__dirname, "..", "uploads", "images");

if (!fs.existsSync(uploadPath)) {
  fs.mkdirSync(uploadPath, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadPath);
  },

  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();

    const uniqueFilename = `${Date.now()}-${Math.round(Math.random() * 1e9)}${ext}`;

    cb(null, uniqueFilename);
  },
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

  if (!allowedTypes.includes(file.mimetype)) {
    return cb(new Error("Only JPG, PNG and WEBP images are allowed"));
  }

  cb(null, true);
};

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 5,
  },
}).array("images", 5);

const uploadMiddleware = (req, res, next) => {
  upload(req, res, async (err) => {
    if (err) {
      if (req.files?.length) {
        FileService.deleteFiles(req.files.map((file) => file.filename));
      }

      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(413).json({
            message: "File size must not exceed 5 MB",
          });
        }

        return res.status(400).json({
          message: "Maximum 5 images are allowed",
        });
      }

      return res.status(400).json({
        message: err.message,
      });
    }

    try {
      for (const file of req.files || []) {
        const isValid = await FileService.verifyMagicBytes(file.path);

        if (!isValid) {
          FileService.deleteFiles(req.files.map((item) => item.filename));

          return res.status(415).json({
            message: "Invalid image file content",
          });
        }
      }

      console.log("BODY:", req.body);
      console.log("FILES:", req.files);
      next();
    } catch (error) {
      FileService.deleteFiles((req.files || []).map((file) => file.filename));
      next(error);
    }
  });
};

module.exports = uploadMiddleware;
