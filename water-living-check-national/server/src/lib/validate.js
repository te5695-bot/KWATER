/* server/src/lib/validate.js — 요청 값 검증(zod v4). 실패 시 400 VALIDATION_ERROR + details */
const { z } = require("zod");
const { ApiError } = require("./errors");

function parse(schema, input) {
  const result = schema.safeParse(input === undefined || input === null ? {} : input);
  if (!result.success) {
    const details = (result.error.issues || []).map((issue) => ({
      path: Array.isArray(issue.path) ? issue.path.join(".") : String(issue.path || ""),
      message: issue.message
    }));
    throw new ApiError(400, "VALIDATION_ERROR", "요청 값이 올바르지 않습니다.", details);
  }
  return result.data;
}

const codeParamSchema = z.object({
  code: z
    .string()
    .regex(/^[A-Za-z0-9_-]{1,20}$/, "단지 코드는 영문·숫자·-·_ 조합 20자 이하여야 합니다.")
});

const sidoParamSchema = z.object({
  sido: z.string().trim().min(1, "시도 이름이 필요합니다.").max(40, "시도 이름이 너무 깁니다.")
});

const searchQuerySchema = z.object({
  q: z.string().trim().max(100, "검색어는 100자 이하여야 합니다.").default(""),
  sido: z.string().trim().max(50, "시도 이름이 너무 깁니다.").default(""),
  sigg: z.string().trim().max(50, "시군구 이름이 너무 깁니다.").default(""),
  limit: z.coerce
    .number({ error: "limit은 숫자여야 합니다." })
    .int("limit은 정수여야 합니다.")
    .min(1, "limit은 1 이상이어야 합니다.")
    .max(100, "limit은 100 이하여야 합니다.")
    .default(20),
  offset: z.coerce
    .number({ error: "offset은 숫자여야 합니다." })
    .int("offset은 정수여야 합니다.")
    .min(0, "offset은 0 이상이어야 합니다.")
    .max(1000000, "offset이 너무 큽니다.")
    .default(0)
});

const measurementsQuerySchema = z.object({
  scope: z.enum(["public"], { error: "scope는 public만 지원합니다(공개 실측 자료만 제공)." }).default("public")
});

/* ---------- B11: 관리자 발행(P3 최소) ---------- */
const publishBodySchema = z.object({
  version: z.string().trim().min(1, "version은 1자 이상이어야 합니다.").max(40, "version은 40자 이하여야 합니다.").optional(),
  note: z.string().trim().max(200, "note는 200자 이하여야 합니다.").optional()
});

module.exports = {
  parse,
  codeParamSchema,
  sidoParamSchema,
  searchQuerySchema,
  measurementsQuerySchema,
  publishBodySchema
};
