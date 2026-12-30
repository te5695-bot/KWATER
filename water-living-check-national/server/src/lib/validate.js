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

/* ---------- P2: 사용자 측정 기록 ---------- */
// 프론트(#/measure) 입력 검증과 같은 기준: 용기 0.01~100L, 시간 0.1~3600초, 유량 0.1~100 L/min
const measurementBodySchema = z.object({
  apartmentCode: z
    .string()
    .regex(/^[A-Za-z0-9_-]{1,20}$/, "단지 코드는 영문·숫자·-·_ 조합 20자 이하여야 합니다.")
    .nullable()
    .optional()
    .default(null),
  tap: z.enum(["욕실 샤워기", "세면대", "주방 수도꼭지"], { error: "측정 위치는 욕실 샤워기·세면대·주방 수도꼭지 중 하나여야 합니다." }),
  temp: z.enum(["냉수", "온수", "혼합수"], { error: "물 온도는 냉수·온수·혼합수 중 하나여야 합니다." }),
  openState: z.enum(["완전 개방", "부분 개방"], { error: "개방 정도는 완전 개방·부분 개방 중 하나여야 합니다." }),
  useState: z.enum(["단독 사용", "동시 사용"], { error: "사용 조건은 단독 사용·동시 사용 중 하나여야 합니다." }),
  containerL: z.coerce
    .number({ error: "용기 용량(L)은 숫자여야 합니다." })
    .min(0.01, "용기 용량은 0.01L 이상이어야 합니다.")
    .max(100, "용기 용량은 100L 이하여야 합니다."),
  seconds: z.coerce
    .number({ error: "충전 시간(초)은 숫자여야 합니다." })
    .min(0.1, "충전 시간은 0.1초 이상이어야 합니다.")
    .max(3600, "충전 시간은 3600초 이하여야 합니다."),
  flowLpm: z.coerce
    .number({ error: "유량(L/min)은 숫자여야 합니다." })
    .min(0.1, "유량은 0.1 L/min 이상이어야 합니다.")
    .max(100, "유량은 100 L/min 이하여야 합니다.")
    .optional(),
  // 3회 표본(선택): 각 표본은 0.1~100 L/min, 최대 3개. 대표 유량은 서버가 계산한 flowLpm 을 쓴다.
  samples: z
    .array(
      z.coerce
        .number({ error: "표본 유량은 숫자여야 합니다." })
        .min(0.1, "표본 유량은 0.1 L/min 이상이어야 합니다.")
        .max(100, "표본 유량은 100 L/min 이하여야 합니다."),
      { error: "표본은 숫자 배열이어야 합니다." }
    )
    .max(3, "표본은 최대 3개까지 저장할 수 있습니다.")
    .optional()
});

const meListQuerySchema = z.object({
  limit: z.coerce
    .number({ error: "limit은 숫자여야 합니다." })
    .int("limit은 정수여야 합니다.")
    .min(1, "limit은 1 이상이어야 합니다.")
    .max(100, "limit은 100 이하여야 합니다.")
    .default(20),
  cursor: z.coerce
    .number({ error: "cursor는 숫자여야 합니다." })
    .int("cursor는 정수여야 합니다.")
    .min(1, "cursor는 1 이상이어야 합니다.")
    .optional(),
  // 선택 필터(B8): 내 기록 중 특정 단지 코드만
  apartmentCode: z
    .string()
    .regex(/^[A-Za-z0-9_-]{1,20}$/, "단지 코드는 영문·숫자·-·_ 조합 20자 이하여야 합니다.")
    .optional()
});

/* ---------- B7: 관심 단지·최근 검색 ---------- */
const collectionListQuerySchema = z.object({
  limit: z.coerce
    .number({ error: "limit은 숫자여야 합니다." })
    .int("limit은 정수여야 합니다.")
    .min(1, "limit은 1 이상이어야 합니다.")
    .max(200, "limit은 200 이하여야 합니다.")
    .default(100)
});

/* ---------- B11: 관리자 발행(P3 최소) ---------- */
const publishBodySchema = z.object({
  version: z.string().trim().min(1, "version은 1자 이상이어야 합니다.").max(40, "version은 40자 이하여야 합니다.").optional(),
  note: z.string().trim().max(200, "note는 200자 이하여야 합니다.").optional()
});

const measurementIdParamSchema = z.object({
  id: z.string().regex(/^[1-9]\d{0,15}$/, "측정 기록 id는 양의 정수여야 합니다.")
});

module.exports = {
  parse,
  codeParamSchema,
  sidoParamSchema,
  searchQuerySchema,
  measurementsQuerySchema,
  measurementBodySchema,
  meListQuerySchema,
  collectionListQuerySchema,
  publishBodySchema,
  measurementIdParamSchema
};
