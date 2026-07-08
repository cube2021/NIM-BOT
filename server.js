const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 5178;
const PUBLIC_DIR = path.join(__dirname, "public");
const NVIDIA_BASE_URL = "https://integrate.api.nvidia.com/v1";

const contentTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

function serveStatic(req, res) {
  const urlPath = req.url === "/" ? "/index.html" : decodeURIComponent(req.url.split("?")[0]);
  const safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(PUBLIC_DIR, safePath);

  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }

    const ext = path.extname(filePath);
    res.writeHead(200, { "Content-Type": contentTypes[ext] || "application/octet-stream" });
    res.end(data);
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1024 * 1024) {
        reject(new Error("Request body is too large."));
        req.destroy();
      }
    });
    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}

async function handleChat(req, res) {
  try {
    const body = JSON.parse(await readBody(req));
    const apiKey = body.apiKey;
    const messages = body.messages;
    const model = body.model || "nvidia/nemotron-3-ultra-550b-a55b";

    if (!apiKey || typeof apiKey !== "string") {
      sendJson(res, 400, { error: "NVIDIA API 키를 입력해주세요." });
      return;
    }

    if (!Array.isArray(messages) || messages.length === 0) {
      sendJson(res, 400, { error: "대화 내용이 비어 있습니다." });
      return;
    }

    const upstream = await fetch(`${NVIDIA_BASE_URL}/chat/completions`, {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages,
        temperature: body.temperature ?? 0.7,
        top_p: body.top_p ?? 0.95,
        max_tokens: body.max_tokens ?? 2048,
        stream: false,
        extra_body: {
          chat_template_kwargs: {
            enable_thinking: false,
          },
        },
      }),
    });

    const text = await upstream.text();
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text || "NVIDIA API 응답을 읽지 못했습니다." };
    }

    if (!upstream.ok) {
      sendJson(res, upstream.status, {
        error: data.error?.message || data.error || "NVIDIA API 요청에 실패했습니다.",
      });
      return;
    }

    sendJson(res, 200, {
      message: data.choices?.[0]?.message?.content || "",
      usage: data.usage || null,
    });
  } catch (error) {
    sendJson(res, 500, { error: error.message || "서버 오류가 발생했습니다." });
  }
}

const server = http.createServer((req, res) => {
  if (req.method === "POST" && req.url === "/api/chat") {
    handleChat(req, res);
    return;
  }

  if (req.method === "GET") {
    serveStatic(req, res);
    return;
  }

  res.writeHead(405);
  res.end("Method not allowed");
});

server.listen(PORT, () => {
  console.log(`NIM chat app is running at http://localhost:${PORT}`);
});
