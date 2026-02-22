#!/usr/bin/env node
/**
 * stagehand-server.js
 * 역할: "UI가 바뀌어도 테스트가 덜 깨지게" — 자연어 기반 브라우저 행동 보정
 * tools: act, extract, observe
 * fallback: Stagehand 실패 시 Playwright로 대체 실행
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { chromium } from "playwright";

const server = new McpServer({
  name: "stagehand-mcp",
  version: "0.1.0",
});

// Stagehand 인스턴스 캐시 (세션 내 재사용)
let stagehandInstance = null;
let playwrightBrowser = null;
let playwrightPage = null;

async function getStagehand() {
  if (stagehandInstance) return stagehandInstance;
  try {
    // Stagehand 동적 임포트 — 설치 안 된 경우 fallback
    const { Stagehand } = await import("@browserbasehq/stagehand");
    const sh = new Stagehand({
      env: "LOCAL",
      headless: true,
      verbose: false,
      modelName: "claude-opus-4-6",
    });
    await sh.init();
    stagehandInstance = sh;
    return sh;
  } catch {
    return null; // fallback to playwright
  }
}

async function getPlaywrightPage() {
  if (playwrightPage) return playwrightPage;
  playwrightBrowser = await chromium.launch({ headless: true });
  playwrightPage = await playwrightBrowser.newPage();
  return playwrightPage;
}

// ─── act ─────────────────────────────────────────────────────────────────────
server.tool(
  "act",
  "자연어 지시로 브라우저 액션을 수행한다. Stagehand 실패 시 Playwright fallback.",
  {
    instruction: z.string().describe("수행할 브라우저 액션 (자연어)"),
    url: z.string().optional().describe("액션 전 이동할 URL (선택)"),
  },
  async ({ instruction, url }) => {
    // ① Stagehand 시도
    const sh = await getStagehand();
    if (sh) {
      try {
        if (url) await sh.page.goto(url, { waitUntil: "domcontentloaded" });
        const result = await sh.act({ action: instruction });
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                engine: "stagehand",
                success: true,
                instruction,
                result,
              }, null, 2),
            },
          ],
        };
      } catch (stagehandErr) {
        // Stagehand 실패 → Playwright fallback
        console.error("[Stagehand] 실패, Playwright fallback:", stagehandErr.message);
      }
    }

    // ② Playwright fallback — 기본 액션 해석
    try {
      const page = await getPlaywrightPage();
      if (url) await page.goto(url, { waitUntil: "domcontentloaded", timeout: 15000 });

      const lower = instruction.toLowerCase();
      let actionResult = "executed";

      if (lower.includes("클릭") || lower.includes("click")) {
        const textMatch = instruction.match(/["']([^"']+)["']/);
        if (textMatch) {
          await page.getByText(textMatch[1], { exact: false }).first().click();
          actionResult = `clicked: ${textMatch[1]}`;
        }
      } else if (lower.includes("입력") || lower.includes("type") || lower.includes("fill")) {
        const match = instruction.match(/["']([^"']+)["'].+["']([^"']+)["']/);
        if (match) {
          await page.getByLabel(match[1]).fill(match[2]);
          actionResult = `filled: ${match[1]} = ${match[2]}`;
        }
      } else if (lower.includes("이동") || lower.includes("goto") || lower.includes("navigate")) {
        const urlMatch = instruction.match(/https?:\/\/\S+/);
        if (urlMatch) {
          await page.goto(urlMatch[0]);
          actionResult = `navigated to: ${urlMatch[0]}`;
        }
      }

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              engine: "playwright-fallback",
              success: true,
              instruction,
              result: actionResult,
              currentUrl: page.url(),
            }, null, 2),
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
    }
  }
);

// ─── extract ──────────────────────────────────────────────────────────────────
server.tool(
  "extract",
  "자연어 지시로 현재 페이지에서 데이터를 추출한다",
  {
    instruction: z.string().describe("추출할 내용 설명 (자연어)"),
    schema: z
      .object({}).passthrough()
      .optional()
      .describe("추출 결과 JSON 스키마 (선택)"),
    url: z.string().optional().describe("이동할 URL (선택)"),
  },
  async ({ instruction, schema, url }) => {
    const sh = await getStagehand();
    if (sh) {
      try {
        if (url) await sh.page.goto(url, { waitUntil: "domcontentloaded" });
        const result = await sh.extract({
          instruction,
          schema: schema ? schema : undefined,
          modelName: "claude-opus-4-6",
        });
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({ engine: "stagehand", data: result }, null, 2),
            },
          ],
        };
      } catch (err) {
        console.error("[Stagehand extract] 실패:", err.message);
      }
    }

    // Playwright fallback — 텍스트 추출
    try {
      const page = await getPlaywrightPage();
      if (url) await page.goto(url, { waitUntil: "domcontentloaded" });
      const bodyText = await page.evaluate(() => document.body.innerText);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              engine: "playwright-fallback",
              instruction,
              rawText: bodyText.slice(0, 3000),
            }, null, 2),
          },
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

// ─── observe ──────────────────────────────────────────────────────────────────
server.tool(
  "observe",
  "현재 페이지 상태를 관찰하고 가능한 액션 목록을 반환한다",
  {
    instruction: z
      .string()
      .optional()
      .describe("관찰 초점 (예: '로그인 폼의 요소들')"),
    url: z.string().optional().describe("관찰할 URL (선택)"),
  },
  async ({ instruction, url }) => {
    const sh = await getStagehand();
    if (sh) {
      try {
        if (url) await sh.page.goto(url, { waitUntil: "domcontentloaded" });
        const observations = await sh.observe({
          instruction: instruction || "페이지에서 가능한 모든 액션을 파악하라",
        });
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({ engine: "stagehand", observations }, null, 2),
            },
          ],
        };
      } catch (err) {
        console.error("[Stagehand observe] 실패:", err.message);
      }
    }

    // Playwright fallback — 인터랙티브 요소 스캔
    try {
      const page = await getPlaywrightPage();
      if (url) await page.goto(url, { waitUntil: "domcontentloaded" });

      const elements = await page.evaluate(() => {
        const interactable = [];
        document
          .querySelectorAll("button, a, input, select, textarea, [role='button']")
          .forEach((el) => {
            interactable.push({
              tag: el.tagName.toLowerCase(),
              text: el.innerText?.slice(0, 50) || el.getAttribute("placeholder") || "",
              type: el.type || el.getAttribute("role") || "",
              id: el.id || "",
              name: el.name || "",
            });
          });
        return interactable.slice(0, 30); // 최대 30개
      });

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              engine: "playwright-fallback",
              url: page.url(),
              title: await page.title(),
              interactableElements: elements,
            }, null, 2),
          },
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

// ─── Cleanup & Start ─────────────────────────────────────────────────────────
process.on("exit", async () => {
  if (stagehandInstance) await stagehandInstance.close().catch(() => {});
  if (playwrightBrowser) await playwrightBrowser.close().catch(() => {});
});

const transport = new StdioServerTransport();
await server.connect(transport);
