#!/usr/bin/env node
/**
 * playwright-server.js
 * 역할: 테스트 실행 주체 — 결과 판정, 리포트, CI 연동
 * tools: run_test_file, run_smoke_check, generate_html_report, capture_screenshot
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { chromium } from "playwright";
import { execFile } from "child_process";
import { promisify } from "util";
import { writeFile, mkdir } from "fs/promises";
import { existsSync } from "fs";
import path from "path";

const execFileAsync = promisify(execFile);

const server = new McpServer({
  name: "playwright-mcp",
  version: "0.1.0",
});

// ─── run_test_file ────────────────────────────────────────────────────────────
server.tool(
  "run_test_file",
  "Playwright 테스트 파일을 실행하고 결과 JSON을 반환한다",
  {
    path: z.string().describe("실행할 테스트 파일 경로 (절대 또는 상대)"),
    timeout: z.number().optional().describe("타임아웃(ms), 기본 60000"),
  },
  async ({ path: testPath, timeout = 60000 }) => {
    try {
      const { stdout, stderr } = await execFileAsync(
        "npx",
        ["playwright", "test", testPath, "--reporter=json"],
        { timeout, shell: true }
      );
      const result = JSON.parse(stdout || "{}");
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({ success: true, result }, null, 2),
          },
        ],
      };
    } catch (err) {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              { success: false, error: err.message, stderr: err.stderr },
              null,
              2
            ),
          },
        ],
      };
    }
  }
);

// ─── run_smoke_check ─────────────────────────────────────────────────────────
server.tool(
  "run_smoke_check",
  "URL을 열고 셀렉터 목록의 존재·동작을 빠르게 확인한다",
  {
    url: z.string().describe("테스트할 URL"),
    selectors: z
      .array(z.string())
      .describe("확인할 CSS 셀렉터 또는 텍스트 목록"),
    timeout: z.number().optional().describe("페이지 로드 타임아웃(ms), 기본 10000"),
  },
  async ({ url, selectors, timeout = 10000 }) => {
    let browser;
    const results = [];
    try {
      browser = await chromium.launch({ headless: true });
      const page = await browser.newPage();
      await page.goto(url, { waitUntil: "domcontentloaded", timeout });

      for (const selector of selectors) {
        try {
          // 텍스트 포함 셀렉터 시도
          const locator = page.locator(selector).first();
          await locator.waitFor({ timeout: 5000 });
          results.push({ selector, status: "pass" });
        } catch {
          results.push({ selector, status: "fail", reason: "element not found" });
        }
      }

      const passed = results.filter((r) => r.status === "pass").length;
      const failed = results.filter((r) => r.status === "fail").length;

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({ url, passed, failed, results }, null, 2),
          },
        ],
      };
    } catch (err) {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({ success: false, error: err.message }, null, 2),
          },
        ],
      };
    } finally {
      if (browser) await browser.close();
    }
  }
);

// ─── generate_html_report ────────────────────────────────────────────────────
server.tool(
  "generate_html_report",
  "테스트 결과 객체로 HTML 리포트를 생성하고 경로를 반환한다",
  {
    results: z.object({}).passthrough().describe("테스트 결과 JSON 객체"),
    outputDir: z
      .string()
      .optional()
      .describe("저장 디렉터리, 기본 ./playwright-report"),
  },
  async ({ results, outputDir = "./playwright-report" }) => {
    try {
      if (!existsSync(outputDir)) await mkdir(outputDir, { recursive: true });

      const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
      const filename = path.join(outputDir, `report-${timestamp}.html`);

      const passed = results.passed ?? 0;
      const failed = results.failed ?? 0;
      const total = passed + failed;

      const html = `<!DOCTYPE html>
<html lang="ko">
<head><meta charset="UTF-8"><title>Test Report</title>
<style>body{font-family:sans-serif;padding:24px;max-width:900px;margin:auto}
h1{color:#333}.summary{display:flex;gap:16px;margin:16px 0}
.badge{padding:8px 16px;border-radius:8px;font-weight:bold}
.pass{background:#d4edda;color:#155724}.fail{background:#f8d7da;color:#721c24}
table{width:100%;border-collapse:collapse}th,td{padding:8px;border:1px solid #ddd;text-align:left}
th{background:#f5f5f5}</style></head>
<body>
<h1>📊 테스트 결과 리포트</h1>
<p>생성: ${new Date().toLocaleString("ko-KR")}</p>
<div class="summary">
  <div class="badge pass">✅ 통과 ${passed}건</div>
  <div class="badge fail">❌ 실패 ${failed}건</div>
  <div class="badge" style="background:#e2e3e5;color:#383d41">전체 ${total}건</div>
</div>
<pre>${JSON.stringify(results, null, 2)}</pre>
</body></html>`;

      await writeFile(filename, html, "utf-8");
      return {
        content: [
          { type: "text", text: JSON.stringify({ reportPath: filename }, null, 2) },
        ],
      };
    } catch (err) {
      return {
        content: [
          { type: "text", text: JSON.stringify({ success: false, error: err.message }, null, 2) },
        ],
      };
    }
  }
);

// ─── capture_screenshot ──────────────────────────────────────────────────────
server.tool(
  "capture_screenshot",
  "URL 페이지의 스크린샷을 캡처하고 저장 경로를 반환한다",
  {
    url: z.string().describe("캡처할 URL"),
    name: z.string().describe("파일명 (확장자 제외)"),
    outputDir: z
      .string()
      .optional()
      .describe("저장 디렉터리, 기본 ./test-reports/screenshots"),
    fullPage: z.boolean().optional().describe("전체 페이지 캡처 여부, 기본 false"),
  },
  async ({ url, name, outputDir = "./test-reports/screenshots", fullPage = false }) => {
    let browser;
    try {
      if (!existsSync(outputDir)) await mkdir(outputDir, { recursive: true });
      browser = await chromium.launch({ headless: true });
      const page = await browser.newPage();
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15000 });

      const filePath = path.join(outputDir, `${name}.png`);
      await page.screenshot({ path: filePath, fullPage });

      return {
        content: [
          { type: "text", text: JSON.stringify({ screenshotPath: filePath }, null, 2) },
        ],
      };
    } catch (err) {
      return {
        content: [
          { type: "text", text: JSON.stringify({ success: false, error: err.message }, null, 2) },
        ],
      };
    } finally {
      if (browser) await browser.close();
    }
  }
);

// ─── Start ───────────────────────────────────────────────────────────────────
const transport = new StdioServerTransport();
await server.connect(transport);
