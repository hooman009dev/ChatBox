/** JSON whitespace heartbeats keep long media work alive behind reverse proxies.
 * Opt-in clients must inspect the final {error} payload as well as HTTP status.
 */
export function jsonProcessingStream(task: () => Promise<unknown>, heartbeatMs = 10000): Response {
  const encoder = new TextEncoder();
  let closed = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode("\n"));
      timer = setInterval(() => { if (!closed) controller.enqueue(encoder.encode("\n")); }, heartbeatMs);
      void (async () => {
        let result: unknown;
        try { result = await task(); }
        catch (error) { result = {error:error instanceof Error ? error.message : "Unable to send message."}; }
        finally { clearInterval(timer); }
        if (closed) return;
        closed = true;
        controller.enqueue(encoder.encode(JSON.stringify(result)));
        controller.close();
      })();
    },
    cancel() { closed = true;clearInterval(timer); }
  });
  return new Response(body,{headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store, no-transform","X-Accel-Buffering":"no"}});
}
