import type { NextConfig } from "next";

const rawBasePath = process.env.NEXT_PUBLIC_BASE_PATH?.trim() ?? "";
const basePath = rawBasePath === "/" ? "" : rawBasePath.replace(/\/+$/, "");

if (basePath && (!basePath.startsWith("/") || basePath.includes("?") || basePath.includes("#"))) {
  throw new Error("NEXT_PUBLIC_BASE_PATH must be an absolute path such as /lab");
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() || "https://api.xn--vz0ba242ncqcba79xhwx.site";
const supabaseOrigin = new URL(supabaseUrl).origin;
const supabaseWs = supabaseOrigin.replace(/^http/, "ws");
const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "frame-src 'none'",
  "form-action 'self'",
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  `img-src 'self' data: blob: ${supabaseOrigin}`,
  `connect-src 'self' ${supabaseOrigin} ${supabaseWs}`,
  "worker-src 'self' blob:",
].join("; ");

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.219.102", "192.168.219.117", "helper.xn--vz0ba242ncqcba79xhwx.site"],
  output: "standalone",
  basePath,
  // 배포 버전 어긋남 보호(2026-10-11): 배포 전에 열어 둔 화면이 새 서버로 이동하면 저절로 새로 고친다.
  // 없으면 옛 화면의 요청이 "Failed to find Server Action" 으로 실패해 불러오는 중에 멈출 수 있었다.
  // 빌드 때 커밋 해시(BUILD_VERSION → NEXT_PUBLIC_BUILD_VERSION, Dockerfile)를 쓴다. 개발 중에는 비어 있어 꺼진다.
  deploymentId: process.env.NEXT_PUBLIC_BUILD_VERSION || undefined,
  poweredByHeader: false,
  // 보안 헤더(2026-10-11 보안 점검). 연구소 응답에는 아무 헤더도 없었다. 다른 사이트 틀 안에 넣기·형식 추측·주소 조각 노출·
  // 카메라/마이크 요청을 막는다. 연구소는 틀(iframe)·카메라·마이크를 쓰지 않는다.
  // 내용 보안 정책(CSP, 2026-12-09 아지트 보안 점검·OI-032): 스크립트·연결을 이 사이트와 아지트 API 로만 묶는다.
  // Next 가 페이지마다 인라인 스크립트를 넣어 script-src 에 'unsafe-inline' 이 남는다(nonce 를 쓰면 모든 쪽이 매번 새로 그려져
  // 느려진다). 그래도 바깥 스크립트·바깥 연결·다른 사이트 틀 넣기·<base>·<object> 는 막힌다.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
        ],
      },
    ];
  },
};

export default nextConfig;
