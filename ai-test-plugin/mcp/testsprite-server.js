#!/usr/bin/env node
/**
 * testsprite-server.js
 * 역할: "무슨 테스트를 해야 할지" 아이디어와 테스트 케이스 생성
 * tools: generate_test_cases, suggest_edge_cases, generate_e2e_scenarios
 * fallback: TESTSPRITE_API_KEY 없으면 Claude Anthropic SDK로 자체 생성
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import Anthropic from "@anthropic-ai/sdk";

const server = new McpServer({
  name: "testsprite-mcp",
  version: "0.1.0",
});

const TESTSPRITE_API_KEY = process.env.TESTSPRITE_API_KEY;
const ANTHROPIC_API_KEY = process.env.ANTHROPIC_API_KEY;

// ─── TestSprite API 호출 시도 ─────────────────────────────────────────────────
async function callTestSpriteAPI(endpoint, body) {
  if (!TESTSPRITE_API_KEY) return null;
  try {
    const res = await fetch(`https://api.testsprite.io/v1/${endpoint}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${TESTSPRITE_API_KEY}`,
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// ─── Claude fallback 헬퍼 ─────────────────────────────────────────────────────
async function claudeGenerate(prompt) {
  if (!ANTHROPIC_API_KEY) {
    // ANTHROPIC_API_KEY도 없으면 규칙 기반 생성
    return null;
  }
  const client = new Anthropic({ apiKey: ANTHROPIC_API_KEY });
  const msg = await client.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 1024,
    messages: [{ role: "user", content: prompt }],
  });
  return msg.content[0]?.text ?? "";
}

// ─── 규칙 기반 폴백 (API 키 없을 때) ────────────────────────────────────────
function ruleBasedTestCases(feature, instruction) {
  const base = [
    `[Happy Path] ${feature} 정상 동작 확인`,
    `[Auth] 로그인 없이 ${feature} 접근 시 인증 요구 확인`,
    `[Validation] ${feature} 입력값 검증 (빈값, 최대길이, 특수문자)`,
    `[Error] ${feature} 서버 오류(5xx) 시 에러 메시지 표시 확인`,
    `[UI] ${feature} 페이지 정상 렌더링 및 반응형 레이아웃 확인`,
  ];
  if (instruction) {
    base.unshift(`[지시 반영] ${instruction}`);
  }
  return base;
}

function ruleBasedEdgeCases(feature, testCases) {
  return [
    `[경계값] ${feature} 입력 최소값(0, 1) 및 최대값(MAX) 처리`,
    `[동시성] ${feature} 동시 다중 요청 처리 (Race condition)`,
    `[네트워크] 느린 네트워크 환경에서 ${feature} 동작 (Loading 상태)`,
    `[권한] 권한 없는 사용자의 ${feature} 접근 차단 확인`,
  ];
}

function ruleBasedE2EScenarios(userFlow, instruction) {
  const steps = userFlow.split(/[→\-]/g).map((s) => s.trim()).filter(Boolean);
  const scenarios = steps.map((step, i) => ({
    id: i + 1,
    name: `시나리오 ${i + 1}: ${step}`,
    precondition: i === 0 ? "사용자가 앱에 접속한 상태" : `이전 단계(${steps[i - 1]}) 완료`,
    steps: [`${step} 화면으로 이동`, `${step} 주요 액션 수행`, `결과 확인`],
    expected: `${step}이 정상적으로 완료되고 다음 단계로 진행된다`,
  }));
  if (instruction) {
    scenarios.unshift({
      id: 0,
      name: `[지시 반영] ${instruction}`,
      precondition: "지시사항 기반 전제조건",
      steps: ["지시사항 기반 단계"],
      expected: "지시사항 기반 기대결과",
    });
  }
  return scenarios;
}

// ─── generate_test_cases ──────────────────────────────────────────────────────
server.tool(
  "generate_test_cases",
  "기능명과 컨텍스트를 받아 테스트 케이스 목록을 생성한다",
  {
    feature: z.string().describe("테스트할 기능명 (예: 로그인, 장바구니)"),
    context: z.string().describe("프로젝트 컨텍스트 (기술스택, 주요 URL 등)"),
    instruction: z
      .string()
      .optional()
      .describe("사용자 지시사항 (있으면 최우선 반영)"),
  },
  async ({ feature, context, instruction }) => {
    // ① TestSprite API 시도
    const spriteResult = await callTestSpriteAPI("test-cases/generate", {
      feature,
      context,
      instruction,
    });
    if (spriteResult?.testCases) {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(
              { source: "testsprite", feature, testCases: spriteResult.testCases },
              null,
              2
            ),
          },
        ],
      };
    }

    // ② Claude fallback
    const prompt = `당신은 QA 전문가입니다. 아래 기능에 대한 테스트 케이스를 JSON 배열로 생성하세요.

기능: ${feature}
컨텍스트: ${context}
${instruction ? `특별 지시: ${instruction} (최우선 반영)` : ""}

요구사항:
- Happy Path / Edge Case / Error Case 각 2-3개씩
- 각 케이스: {"id": "TC-001", "type": "happy|edge|error", "name": "케이스명", "description": "설명", "priority": "critical|major|minor"}
- JSON 배열만 출력 (설명 없음)`;

    const claudeResult = await claudeGenerate(prompt);
    if (claudeResult) {
      try {
        const testCases = JSON.parse(claudeResult.match(/\[[\s\S]*\]/)?.[0] ?? "[]");
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({ source: "claude-fallback", feature, testCases }, null, 2),
            },
          ],
        };
      } catch {
        /* ignore parse error, use rule-based */
      }
    }

    // ③ 규칙 기반 폴백
    const testCases = ruleBasedTestCases(feature, instruction).map((name, i) => ({
      id: `TC-${String(i + 1).padStart(3, "0")}`,
      type: i === 0 ? "happy" : i < 3 ? "edge" : "error",
      name,
      description: name,
      priority: i === 0 ? "critical" : i < 3 ? "major" : "minor",
    }));

    return {
      content: [
        {
          type: "text",
          text: JSON.stringify({ source: "rule-based", feature, testCases }, null, 2),
        },
      ],
    };
  }
);

// ─── suggest_edge_cases ───────────────────────────────────────────────────────
server.tool(
  "suggest_edge_cases",
  "기존 테스트 케이스를 보완할 엣지 케이스를 추가 제안한다",
  {
    feature: z.string().describe("테스트 대상 기능명"),
    test_cases: z.array(z.string()).describe("기존 테스트 케이스 목록"),
  },
  async ({ feature, test_cases }) => {
    const spriteResult = await callTestSpriteAPI("test-cases/edge", {
      feature,
      existingCases: test_cases,
    });
    if (spriteResult?.edgeCases) {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({ source: "testsprite", edgeCases: spriteResult.edgeCases }, null, 2),
          },
        ],
      };
    }

    const prompt = `QA 전문가로서 아래 기능의 기존 테스트 케이스를 검토하고, 누락된 엣지 케이스를 JSON 배열로 추가 제안하세요.

기능: ${feature}
기존 케이스: ${test_cases.join(", ")}

JSON 형식: [{"name": "케이스명", "reason": "왜 중요한지", "priority": "major|minor"}]
JSON 배열만 출력.`;

    const claudeResult = await claudeGenerate(prompt);
    if (claudeResult) {
      try {
        const edgeCases = JSON.parse(claudeResult.match(/\[[\s\S]*\]/)?.[0] ?? "[]");
        return {
          content: [
            { type: "text", text: JSON.stringify({ source: "claude-fallback", edgeCases }, null, 2) },
          ],
        };
      } catch {
        /* fallthrough */
      }
    }

    const edgeCases = ruleBasedEdgeCases(feature, test_cases).map((name) => ({
      name,
      reason: "일반적인 엣지 케이스 패턴",
      priority: "major",
    }));
    return {
      content: [
        { type: "text", text: JSON.stringify({ source: "rule-based", edgeCases }, null, 2) },
      ],
    };
  }
);

// ─── generate_e2e_scenarios ───────────────────────────────────────────────────
server.tool(
  "generate_e2e_scenarios",
  "유저 플로우를 받아 E2E 시나리오 체크리스트를 생성한다",
  {
    user_flow: z
      .string()
      .describe("유저 플로우 설명 (예: '로그인 → 상품조회 → 장바구니')"),
    instruction: z
      .string()
      .optional()
      .describe("사용자 지시사항 (있으면 최우선 반영)"),
  },
  async ({ user_flow, instruction }) => {
    const spriteResult = await callTestSpriteAPI("e2e/scenarios", {
      userFlow: user_flow,
      instruction,
    });
    if (spriteResult?.scenarios) {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({ source: "testsprite", scenarios: spriteResult.scenarios }, null, 2),
          },
        ],
      };
    }

    const prompt = `QA 전문가로서 아래 유저 플로우에 대한 E2E 테스트 시나리오를 JSON 배열로 생성하세요.

유저 플로우: ${user_flow}
${instruction ? `특별 지시: ${instruction} (최우선 반영)` : ""}

각 시나리오 형식:
{
  "id": 1,
  "name": "시나리오명",
  "priority": "critical|major|minor",
  "precondition": "전제조건",
  "steps": ["단계1", "단계2", ...],
  "expected": "기대결과"
}

JSON 배열만 출력.`;

    const claudeResult = await claudeGenerate(prompt);
    if (claudeResult) {
      try {
        const scenarios = JSON.parse(claudeResult.match(/\[[\s\S]*\]/)?.[0] ?? "[]");
        return {
          content: [
            { type: "text", text: JSON.stringify({ source: "claude-fallback", scenarios }, null, 2) },
          ],
        };
      } catch {
        /* fallthrough */
      }
    }

    const scenarios = ruleBasedE2EScenarios(user_flow, instruction);
    return {
      content: [
        { type: "text", text: JSON.stringify({ source: "rule-based", scenarios }, null, 2) },
      ],
    };
  }
);

// ─── Start ───────────────────────────────────────────────────────────────────
const transport = new StdioServerTransport();
await server.connect(transport);
