module.exports = class CustomErrorHandler extends Error {
  constructor(statusCode, message) {
    super(message);
    ((this.statusCode = statusCode), (this.isOperational = true));
  }

  static BadRequest(message = "So'rov ma'lumotlari noto'g'ri") {
    return new CustomErrorHandler(400, message);
  }
  static NotFound(message = "Ma'lumot topilmadi") {
    return new CustomErrorHandler(404, message);
  }
  static UnAuthorized(message = "Avtorizatsiyadan o'tilmagan") {
    return new CustomErrorHandler(401, message);
  }
  static Forbidden(message = "Bu amal uchun ruxsat yo'q") {
    return new CustomErrorHandler(403, message);
  }
};
