const fs = require("fs");
const path = require("path");
const { fileTypeFromFile } = require("file-type");

const uploadPath = path.join(__dirname, "..", "uploads", "images");

class FileService {
  async verifyMagicBytes(filePath) {
    const { fileTypeFromFile } = await import("file-type");

    const type = await fileTypeFromFile(filePath);

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    return Boolean(type && allowedTypes.includes(type.mime));
  }

  deleteFile(filename) {
    try {
      const filePath = path.join(uploadPath, filename);

      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (error) {
      console.error("File delete error:", error.message);
    }
  }

  deleteFiles(filenames = []) {
    filenames.forEach((filename) => this.deleteFile(filename));
  }
}

module.exports = new FileService();
