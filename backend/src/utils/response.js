function sendSuccess(res, data, statusCode = 200) {
  res.status(statusCode).json({ success: true, data });
}

function sendError(res, statusCode, message, details = null) {
  res.status(statusCode).json({ success: false, error: { message, details } });
}

module.exports = { sendSuccess, sendError };
