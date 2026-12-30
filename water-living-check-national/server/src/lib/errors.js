/* server/src/lib/errors.js — API 오류 형식 { error: { code, message, details? } } */

const DEFAULT_MESSAGES = {
  VALIDATION_ERROR: "요청 값이 올바르지 않습니다.",
  NOT_FOUND: "요청한 자료를 찾을 수 없습니다.",
  RATE_LIMITED: "요청이 너무 많습니다. 잠시 후 다시 시도하세요.",
  DATA_UNAVAILABLE: "데이터를 불러올 수 없습니다.",
  INTERNAL_ERROR: "서버 내부 오류가 발생했습니다."
};

class ApiError extends Error {
  constructor(statusCode, code, message, details) {
    super(message || DEFAULT_MESSAGES[code] || "오류가 발생했습니다.");
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

function errorBody(code, message, details) {
  const error = { code, message: message || DEFAULT_MESSAGES[code] || "오류가 발생했습니다." };
  if (details !== undefined && details !== null) error.details = details;
  return { error };
}

module.exports = { ApiError, errorBody, DEFAULT_MESSAGES };
