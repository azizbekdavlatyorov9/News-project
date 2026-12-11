const errorMiddleware = (err, req, res, next) => {
  const statusCode = err.statusCode || err.status || 500;
  const message = err.message || "Serverda ichki xatolik yuz berdi";

  const payload = {
    success: false,
    message,
  };

  if (err.errors) {
    payload.errors = err.errors;
  }

  return res.status(statusCode).json(payload);
};

module.exports = errorMiddleware;