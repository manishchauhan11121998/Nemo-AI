// Run: GEMINI_API_KEY=your_key node server.js   (Node 18+)
const http = require("http");

http
  .createServer((req, res) => {
    console.log(new Date().toLocaleTimeString(), req.method, req.url);
    if (req.method !== "POST" || req.url !== "/chat") {
      res.writeHead(404);
      return res.end();
    }
    let body = "";
    req.on("data", (c) => {
      body += c;
      if (body.length > 100000) req.destroy();
    });
    req.on("end", async () => {
      try {
        const { messages, data } = JSON.parse(body);
        while (messages.length && messages[0].role !== "user") messages.shift();
        const r = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
          {
            method: "POST",
            headers: {
              "content-type": "application/json",
              "x-goog-api-key": process.env.GEMINI_API_KEY,
            },
            body: JSON.stringify({
              systemInstruction: {
                parts: [
                  {
                    text:
                      "You are Nemo, a friendly personal finance companion. Amounts are in INR. Use only figures from this data, say which are estimates, ask if something is missing, reply in short plain text and suggest one next step. Data: " +
                      JSON.stringify(data),
                  },
                ],
              },
              contents: messages.map((m) => ({
                role: m.role === "assistant" ? "model" : "user",
                parts: [{ text: m.content }],
              })),
            }),
          },
        );
        const j = await r.json();
        if (!r.ok) throw new Error(j.error?.message);
        const answer = (j.candidates?.[0]?.content?.parts || [])
          .map((p) => p.text || "")
          .join("");
        if (!answer) throw new Error("Empty reply from Gemini");
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ answer }));
      } catch (e) {
        console.error(e.message);
        res.writeHead(500);
        res.end();
      }
    });
  })
  .listen(process.env.PORT || 3000, () => console.log("Nemo server running"));
