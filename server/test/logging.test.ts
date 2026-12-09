import Fastify from "fastify"
import { describe, expect, it } from "vitest"
import { serializeRequest } from "../src/lib/logging.js"

describe("request logging", () => {
  it("never writes the client IP address or query string to the log", async () => {
    const lines: string[] = []
    const app = Fastify({
      logger: { stream: { write: (line: string) => lines.push(line) }, serializers: { req: serializeRequest } },
      trustProxy: true,
    })
    app.get("/x", async () => "ok")
    await app.inject({ url: "/x?token=secret", remoteAddress: "198.51.100.7", headers: { "x-forwarded-for": "203.0.113.9" } })

    const output = lines.join("")
    expect(output).toContain('"url":"/x"')
    expect(output).not.toContain("203.0.113.9")
    expect(output).not.toContain("198.51.100.7")
    expect(output).not.toContain("remoteAddress")
    expect(output).not.toContain("secret")
  })
})
