export const ErrorCode = Object.freeze({
  UNSUPPORTED_PAGE: "UNSUPPORTED_PAGE",
  PDF: "PDF",
  INSUFFICIENT_CONTENT: "INSUFFICIENT_CONTENT",
  NO_TRANSCRIPT: "NO_TRANSCRIPT",
  TRANSCRIPT_TIMEOUT: "TRANSCRIPT_TIMEOUT",
  TRANSCRIPT_EMPTY: "TRANSCRIPT_EMPTY",
  SHORTS_PERMISSION: "SHORTS_PERMISSION",
  INJECTION_FAILED: "INJECTION_FAILED",
  UNKNOWN: "UNKNOWN",
});

const MESSAGES = Object.freeze({
  [ErrorCode.UNSUPPORTED_PAGE]: "Bu sayfa desteklenmiyor. Firefox iç sayfaları ve Mozilla siteleri özetlenemez.",
  [ErrorCode.PDF]: "PDF dosyaları desteklenmiyor. PDF'i indirip ChatGPT'ye doğrudan yükleyebilirsin.",
  [ErrorCode.INSUFFICIENT_CONTENT]: "Sayfada özetlenecek kadar okunabilir içerik bulunamadı.",
  [ErrorCode.NO_TRANSCRIPT]: "Bu videonun transcript'i yok ya da erişilemiyor. Video özetlenmedi.",
  [ErrorCode.TRANSCRIPT_TIMEOUT]: "Transcript paneli açılamadı ya da yüklenmedi. YouTube arayüzü değişmiş olabilir; sayfayı yenileyip tekrar dene.",
  [ErrorCode.TRANSCRIPT_EMPTY]: "Transcript boş geldi. Video özetlenmedi.",
  [ErrorCode.SHORTS_PERMISSION]: "Shorts için YouTube izni gerekiyor. about:addons → AI Content Companion → İzinler bölümünden www.youtube.com iznini aç.",
  [ErrorCode.INJECTION_FAILED]: "Sayfanın içeriğine erişilemedi. Sayfa bir PDF ise desteklenmiyor; değilse sayfayı yenileyip tekrar dene.",
  [ErrorCode.UNKNOWN]: "Beklenmeyen bir hata oluştu.",
});

export function messageFor(code) {
  return MESSAGES[code] ?? MESSAGES[ErrorCode.UNKNOWN];
}
