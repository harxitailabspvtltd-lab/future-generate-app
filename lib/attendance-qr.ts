export type AttendanceOtpType = "CHECK_IN" | "CHECK_OUT"

export const ATTENDANCE_OTP_REFRESH_INTERVAL_MS = 2 * 60 * 1000

const hashValue = (value: string) => {
  let hash = 2166136261

  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }

  return hash >>> 0
}

const normalizeOtp = (value: string) => value.replace(/\D/g, "").slice(0, 6)

export const getAttendanceOtpCode = (type: AttendanceOtpType, schoolId?: string | null, now = Date.now()) => {
  const slot = Math.floor(now / ATTENDANCE_OTP_REFRESH_INTERVAL_MS)
  const typeToken = type === "CHECK_IN" ? "IN" : "OUT"
  const codeNumber = hashValue(`${schoolId || ""}:${typeToken}:${slot}`) % 1000000
  return String(codeNumber).padStart(6, "0")
}

export const getAttendanceOtpSecondsRemaining = (now = Date.now()) => {
  const elapsed = now % ATTENDANCE_OTP_REFRESH_INTERVAL_MS
  return Math.max(1, Math.ceil((ATTENDANCE_OTP_REFRESH_INTERVAL_MS - elapsed) / 1000))
}

export const validateAttendanceOtpCode = (
  value: string,
  type: AttendanceOtpType,
  schoolId?: string | null,
  now = Date.now()
) => {
  const cleanValue = normalizeOtp(value)
  if (cleanValue.length !== 6) return false
  return cleanValue === getAttendanceOtpCode(type, schoolId, now)
}
