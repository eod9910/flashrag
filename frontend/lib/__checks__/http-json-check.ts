/**
 * Checks that a failed request explains itself.
 *
 * The case that matters is the one a student actually hit: the dev proxy lost
 * its connection to the backend, served an error page, and the app reported
 * `Unexpected token 'I', "Internal S"... is not valid JSON`.
 */
import * as http from "http"
import type { AddressInfo } from "net"
// Type-only, so the module is still loaded through the dynamic import below.
import type { HttpJsonError as HttpJsonErrorShape } from "../http-json"

let failures = 0

const check = (label: string, actual: unknown, expected: unknown) => {
  const same = JSON.stringify(actual) === JSON.stringify(expected)
  if (!same) {
    failures += 1
    console.log(`FAIL  ${label}\n        expected ${JSON.stringify(expected)}\n        actual   ${JSON.stringify(actual)}`)
  } else {
    console.log(`PASS  ${label}`)
  }
}

type Responder = (request: http.IncomingMessage, response: http.ServerResponse) => void

const withServer = async (responder: Responder, run: (origin: string) => Promise<void>) => {
  const server = http.createServer((request, response) => {
    request.resume()
    request.on("end", () => responder(request, response))
  })

  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve))
  const { port } = server.address() as AddressInfo

  try {
    await run(`http://127.0.0.1:${port}`)
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()))
  }
}

async function main() {
  const { postJson, HttpJsonError } = await import("../http-json")

  console.log("--- the failure that started this: a plain-text error page ---")
  await withServer(
    (_request, response) => {
      response.writeHead(500, { "Content-Type": "text/plain" })
      response.end("Internal Server Error")
    },
    async origin => {
      let caught: unknown
      try {
        await postJson(`${origin}/api/math/recognize`, { strokes: [] })
      } catch (error) {
        caught = error
      }

      check("it is our error, not a JSON parse error", caught instanceof HttpJsonError, true)
      check("the name is not SyntaxError", (caught as Error)?.name, "HttpJsonError")
      check(
        "the message names the status, not a stray token",
        (caught as Error)?.message.includes("500"),
        true
      )
      check(
        "and it does not mention tokens",
        /Unexpected token/.test((caught as Error)?.message || ""),
        false
      )
      check("the body is kept for the log", (caught as HttpJsonErrorShape)?.bodyPreview, "Internal Server Error")
    }
  )

  console.log("\n--- a 200 carrying HTML is also not an answer ---")
  await withServer(
    (_request, response) => {
      response.writeHead(200, { "Content-Type": "text/html" })
      response.end("<!DOCTYPE html><html><body>nope</body></html>")
    },
    async origin => {
      let caught: unknown
      try {
        await postJson(`${origin}/api/chat`, {})
      } catch (error) {
        caught = error
      }
      check("reported as a non-JSON body", (caught as Error)?.message.includes("non-JSON"), true)
    }
  )

  console.log("\n--- a dropped socket is retried, because reading changes nothing ---")
  let attempts = 0
  await withServer(
    (_request, response) => {
      attempts += 1
      if (attempts === 1) {
        // Exactly what the log recorded: the socket goes away mid-request.
        response.socket?.destroy()
        return
      }
      response.writeHead(200, { "Content-Type": "application/json" })
      response.end(JSON.stringify({ success: true, recognized: "27 + 15" }))
    },
    async origin => {
      const data = await postJson<{ recognized: string }>(`${origin}/api/math/recognize`, {}, { retries: 1 })
      check("the retry succeeded", data.recognized, "27 + 15")
      check("it took two attempts", attempts, 2)
    }
  )

  console.log("\n--- a 4xx is not retried: asking again cannot help ---")
  let badRequestAttempts = 0
  await withServer(
    (_request, response) => {
      badRequestAttempts += 1
      response.writeHead(400, { "Content-Type": "text/plain" })
      response.end("Bad Request")
    },
    async origin => {
      try {
        await postJson(`${origin}/api/math/recognize`, {}, { retries: 1 })
      } catch {
        // expected
      }
      check("tried once only", badRequestAttempts, 1)
    }
  )

  console.log("\n--- a healthy response still comes back as data ---")
  await withServer(
    (_request, response) => {
      response.writeHead(200, { "Content-Type": "application/json" })
      response.end(JSON.stringify({ success: true, result: 42 }))
    },
    async origin => {
      const data = await postJson<{ result: number }>(`${origin}/api/math/evaluate`, { expression: "27 + 15" })
      check("parsed normally", data.result, 42)
    }
  )

  console.log(failures === 0 ? "\nALL CHECKS PASSED" : `\n${failures} CHECK(S) FAILED`)
  process.exit(failures === 0 ? 0 : 1)
}

void main()
