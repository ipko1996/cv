// Long-form technical deep dives, served verbatim by the `deep_dive` MCP tool.
//
// These are the "ask me to explain it properly" answers: the matching
// `commonQa` entry in cv.ts gives the short interview answer and points here.
// Pure static text – no LLM, same as every other tool. Deliberately NOT indexed
// by verify_claim: this is explanation, not evidence about my experience.

export type DeepDive = {
  slug: string;
  title: string;
  aliases: string[];
  summary: string;
  body: string;
};

const EVENT_LOOP = `## TL;DR

- JavaScript runs your code on **one thread with one call stack**. A function always runs to completion before anything else gets the thread.
- Anything slow (timers, network, disk, crypto) is handed to the **host**: the browser, or **libuv** in Node.js. The host does the waiting and later queues a callback.
- The **event loop** is the scheduler that takes those callbacks off the queues one at a time. After each one it fully drains the **microtask queue** (promises). Node adds \`process.nextTick\`, which runs even before promises, and splits the loop into **phases** (timers → poll → check → …).

The rest of this page is the long version: how it works underneath, the ordering rules people trip on, and how to avoid blocking the loop in production.

---

## 1. The mental model: one thread, one stack, run-to-completion

The JavaScript engine (V8 in Chrome and Node.js) gives you three things:

- **Call stack**: frames for the functions currently executing. \`main()\` calls \`a()\`, which calls \`b()\`. When \`b\` returns, its frame is popped.
- **Heap**: where objects live. It is shared by everything running on that thread.
- **Run-to-completion**: once a function starts, nothing preempts it. No other JS on that thread runs until the stack is empty again. That is why you never need a mutex around \`counter++\` in JavaScript, and also why a \`while (true) {}\` freezes everything.

The engine itself has **no idea what a timer or a socket is**. ECMAScript only defines "jobs" (that is where promise reactions come from). \`setTimeout\`, \`fetch\`, \`fs.readFile\` and DOM events are all provided by the **host environment**. The event loop belongs to the host, not the language:

- In browsers it is specified by the **HTML Living Standard** ("event loop processing model").
- In Node.js it is implemented by **libuv**, a C library that wraps the OS's async I/O primitives (epoll on Linux, kqueue on macOS/BSD, IOCP on Windows).

So "JavaScript is single-threaded" really means **your JavaScript runs on a single thread**. The process around it is not single-threaded at all.

---

## 2. Where async work actually happens

When you write:

\`\`\`js
setTimeout(() => console.log("later"), 100);
console.log("now");
\`\`\`

this is what happens:

1. \`setTimeout\` is a host function. It registers a timer with the host and **returns immediately**.
2. \`console.log("now")\` runs. The script finishes and the stack becomes empty.
3. About 100 ms later the host notices the timer has expired and **queues** the callback.
4. The event loop sees a queued callback and the stack is empty, so it pushes the callback onto the stack and runs it.

The key insight is that the waiting happens **outside** JavaScript. Your thread was free the whole time. This is why one Node.js process can hold tens of thousands of open sockets: it is not blocking a thread per connection. It asks the kernel to "tell me when any of these sockets has data", and the kernel does the waiting.

---

## 3. Tasks vs microtasks: the two-queue rule

Callbacks don't all go into the same queue. There are two kinds:

| | **Tasks** (a.k.a. macrotasks) | **Microtasks** |
| --- | --- | --- |
| Examples | \`setTimeout\`, \`setInterval\`, \`setImmediate\` (Node), I/O callbacks, UI events, \`MessageChannel\` | Promise \`.then/.catch/.finally\` reactions, \`await\` continuations, \`queueMicrotask\`, \`MutationObserver\` |
| How many per turn | **One** | **All of them**, including ones queued while draining |
| When | When the loop picks the next task | Right after the current task (or any callback) finishes and the stack is empty |

The core algorithm, simplified:

\`\`\`text
while (true) {
  task = pick oldest runnable task
  run(task)                       // until the stack is empty
  while (microtaskQueue not empty) {
    run(microtaskQueue.shift())   // may enqueue more microtasks: keep going
  }
  maybe render (browser only)
}
\`\`\`

Two consequences matter in practice:

- **Promises always beat timers.** \`Promise.resolve().then(f)\` runs before \`setTimeout(g, 0)\`, every time, because the microtask queue is drained before the next task is even looked at.
- **Microtask starvation is real.** A microtask that schedules another microtask that schedules another… never lets the loop move on. No timers fire, no I/O is processed, and in a browser nothing gets painted:

\`\`\`js
function starve() {
  Promise.resolve().then(starve); // the page/process is now frozen, no stack overflow needed
}
starve();
\`\`\`

It never throws "Maximum call stack size exceeded", because each call starts on an empty stack. It just never yields.

---

## 4. The browser event loop

A browser event loop iteration looks roughly like this:

1. Pick **one task** from one of the task queues. The browser may prioritise queues; user input is usually favoured over timers.
2. Run it, then **drain all microtasks**.
3. If it's time for a frame (usually ~60 Hz, matched to the display's refresh rate):
   - run \`requestAnimationFrame\` callbacks,
   - recalculate style, do layout,
   - paint / composite.
4. If there's spare time before the next frame, \`requestIdleCallback\` callbacks may run.

What follows from this:

- **Rendering only happens between tasks.** If your click handler sets \`el.style.left\` 100 times in a loop, the user sees only the final position. If your task takes 300 ms, the page is frozen for 300 ms: no scrolling, no typing, no paint. Tasks over 50 ms count as "long tasks" and directly hurt metrics like INP.
- **\`requestAnimationFrame\` is the right place for visual updates.** It runs right before the frame is painted. \`setTimeout(fn, 16)\` only hopes to.
- **Timers are a minimum, not a promise.** \`setTimeout(fn, 0)\` means "no sooner than 0 ms, and after everything already queued." In browsers, once timers are nested more than 5 levels deep the delay is clamped to **at least 4 ms**, and background tabs are throttled much harder, to around 1 second or more.
- Every tab or worker has its own event loop. A **Web Worker** is a separate thread with a separate loop and heap. It talks to the main thread only through \`postMessage\`, which is a task on the receiving side.

---

## 5. The Node.js event loop: libuv phases

Node.js doesn't have "one task queue". libuv runs the loop in **phases**, and each phase has its own FIFO queue of callbacks:

\`\`\`text
   ┌───────────────────────────┐
┌─>│          timers           │  setTimeout / setInterval callbacks whose time has come
│  └─────────────┬─────────────┘
│  ┌─────────────┴─────────────┐
│  │     pending callbacks     │  some deferred system callbacks (e.g. certain TCP errors)
│  └─────────────┬─────────────┘
│  ┌─────────────┴─────────────┐
│  │       idle, prepare       │  internal to libuv / Node
│  └─────────────┬─────────────┘      ┌───────────────┐
│  ┌─────────────┴─────────────┐      │   incoming:   │
│  │           poll            │<─────┤  connections, │
│  └─────────────┬─────────────┘      │   data, etc.  │
│  ┌─────────────┴─────────────┐      └───────────────┘
│  │           check           │  setImmediate callbacks
│  └─────────────┬─────────────┘
│  ┌─────────────┴─────────────┐
└──┤      close callbacks      │  'close' events, e.g. socket.on('close')
   └───────────────────────────┘

   Between EVERY individual callback above:
     1. drain the process.nextTick queue
     2. drain the Promise microtask queue
     (repeat until both are empty)
\`\`\`

What each phase does:

- **timers**: runs callbacks of \`setTimeout\`/\`setInterval\` whose threshold has passed. The threshold is a lower bound. If the poll phase was busy, the timer fires late. In Node, a delay below 1 ms (or above ~24.8 days, \`2^31 - 1\` ms) is coerced to **1 ms**.
- **pending callbacks**: runs I/O callbacks that were deferred to the next iteration, such as some TCP error reports (\`ECONNREFUSED\` on certain systems).
- **idle, prepare**: internal bookkeeping. You never interact with it directly.
- **poll**: the heart of the loop. It does two things:
  1. Works out how long it may **block waiting for I/O**. If there are pending \`setImmediate\` callbacks it won't block at all. Otherwise it waits until the nearest timer is due, or indefinitely if there are none.
  2. Processes I/O events: incoming connections, data on sockets, completed file reads (delivered from the thread pool), and so on. Their callbacks run here.
- **check**: runs \`setImmediate\` callbacks. \`setImmediate\` really means "run right after this poll phase."
- **close callbacks**: runs \`'close'\` handlers, for example after \`socket.destroy()\`.

**When does the process exit?** When the loop has nothing left that keeps it alive: no active timers, no open servers/sockets, no pending requests. These are "ref'ed handles". Calling \`.unref()\` on a timer or a server tells the loop "don't stay alive just for me", which is handy for background intervals that shouldn't keep a CLI tool running.

---

## 6. \`process.nextTick\` vs Promise microtasks

Node has **two** high-priority queues that sit outside the phases:

1. The **nextTick queue** (Node's own, \`process.nextTick(fn)\`).
2. The **microtask queue** (V8's: promises, \`queueMicrotask\`).

After **every** callback (every timer, every I/O callback, every immediate), Node drains the nextTick queue completely, then the microtask queue completely, and repeats until both are empty. Only then does it move to the next callback.

\`\`\`js
Promise.resolve().then(() => console.log("promise"));
process.nextTick(() => console.log("nextTick"));
// → nextTick
// → promise
\`\`\`

A few more details:

- **"Between every callback" is the Node ≥ 11 behaviour.** Before Node 11, microtasks were drained only between *phases*, so two \`setTimeout(0)\` callbacks would both run before a promise scheduled inside the first one. Node 11 aligned the behaviour with browsers:

  \`\`\`js
  setTimeout(() => {
    console.log("t1");
    Promise.resolve().then(() => console.log("p1"));
  }, 0);
  setTimeout(() => console.log("t2"), 0);
  // Node ≥ 11 (and browsers): t1, p1, t2
  // Node ≤ 10:                t1, t2, p1
  \`\`\`

- **\`nextTick\` can starve the loop even more easily than promises.** A recursive \`process.nextTick\` blocks all I/O forever. The Node docs themselves suggest preferring \`queueMicrotask\` or \`setImmediate\` for most user code.
- **Why does \`nextTick\` exist at all?** Mostly for API design inside Node core and libraries: letting the caller attach listeners before an event fires, or making a callback API *consistently* async even when the result is already known. That avoids the "sometimes sync, sometimes async" bug class, which some people call "releasing Zalgo".
- **ES modules caveat:** an ES module's top level is itself evaluated as part of promise machinery. In an \`.mjs\` file the ordering between top-level \`nextTick\` and promises can differ from CommonJS: promise reactions can come first. Another reason not to write code that depends on that ordering.

---

## 7. \`setTimeout(fn, 0)\` vs \`setImmediate(fn)\`

This is a favourite trick question.

\`\`\`js
// main module
setTimeout(() => console.log("timeout"), 0);
setImmediate(() => console.log("immediate"));
\`\`\`

**The order is non-deterministic.** \`setTimeout(0)\` is really 1 ms. Whether 1 ms has passed by the time the loop first enters the timers phase depends on how fast the process started, and on the libuv version (it changed how timers are checked around Node 20). On older Node you'd mostly see \`timeout\` first. On current Node you'll mostly see \`immediate\` first. Neither is guaranteed.

**Inside an I/O callback, the order is guaranteed:**

\`\`\`js
const fs = require("node:fs");

fs.readFile(__filename, () => {
  setTimeout(() => console.log("timeout"), 0);
  setImmediate(() => console.log("immediate"));
});
// always: immediate, timeout
\`\`\`

The I/O callback runs in the **poll** phase. The next phase is **check**, so \`setImmediate\` runs first. The timer has to wait for the loop to wrap around to **timers**.

Rule of thumb: if you want "run this after the current I/O, as soon as possible", use \`setImmediate\`. If you want "yield, but run before any I/O", use \`queueMicrotask\` (carefully). Use \`setTimeout\` when you actually mean a time delay.

---

## 8. The libuv thread pool: where Node *is* multi-threaded

Not every kind of I/O has a good non-blocking OS API. For those, libuv keeps a **thread pool** and runs the blocking call on a worker thread. The callback comes back through the poll phase when it's done.

Uses the thread pool:

- almost all **\`fs\`** operations (async \`fs.readFile\`, \`fs.stat\`, …)
- **\`dns.lookup\`** (it calls \`getaddrinfo\`, which is blocking). This one surprises people, because plain \`http.get("http://example.com")\` uses it.
- CPU-heavy async **crypto**: \`crypto.pbkdf2\`, \`crypto.scrypt\`, async \`crypto.randomBytes\`/\`randomFill\`, \`generateKeyPair\`
- async **zlib** compression

Does **not** use the thread pool:

- **TCP/UDP sockets, HTTP servers and clients** themselves. They use the kernel's readiness APIs (epoll/kqueue/IOCP) directly on the main loop thread, which is why networking scales so well.
- \`dns.resolve*()\`, which uses c-ares and its own async networking.

The pool has **4 threads by default**. You can change it with the \`UV_THREADPOOL_SIZE\` environment variable (up to 1024). It has to be set before the pool is first used, so in practice set it in the environment, not halfway through your code.

Why this matters: fire 5 parallel \`crypto.pbkdf2\` calls on a default pool and the 5th waits for a free thread. Worse, while those 4 threads are busy hashing, your \`fs.readFile\` and \`dns.lookup\` calls queue behind them too. "Our API slowed down whenever many users logged in at once" can be exactly this: password hashing saturating the pool and blocking unrelated file and DNS work.

---

## 9. async/await is promises with nicer syntax

\`\`\`js
async function handler() {
  console.log("A");            // runs synchronously, as part of the caller
  const user = await getUser();
  console.log("B", user);      // runs later, as a microtask
  return user;
}
\`\`\`

- An \`async\` function runs **synchronously** up to its first \`await\`. Calling it doesn't "go async" by itself.
- \`await x\` roughly means "wrap \`x\` in a resolved promise, attach the rest of the function as a \`.then\` continuation, and return to the caller." The continuation is a **microtask**.
- The function returns a promise immediately. \`return value\` resolves it and \`throw\` rejects it.
- \`await\` on a non-promise (for example \`await 42\`) still yields for one microtask tick. That's occasionally useful and occasionally a surprise.
- Sequential \`await\`s in a loop are serial. Use \`Promise.all\` (or \`Promise.allSettled\`) when the operations are independent:

  \`\`\`js
  // ~3 round-trips, one after another
  for (const id of ids) results.push(await fetchUser(id));

  // ~1 round-trip, concurrently
  const results = await Promise.all(ids.map(fetchUser));
  \`\`\`

- **Unhandled rejections crash the process** in modern Node (default since Node 15). A forgotten \`await\`, or a fire-and-forget promise without a \`.catch\`, is a real production incident, not a warning.

---

## 10. The classic output-ordering puzzle

\`\`\`js
// CommonJS, Node ≥ 11
console.log("1: script start");

setTimeout(() => console.log("2: setTimeout"), 0);
setImmediate(() => console.log("3: setImmediate"));

Promise.resolve().then(() => console.log("4: promise.then"));
process.nextTick(() => console.log("5: nextTick"));
queueMicrotask(() => console.log("6: queueMicrotask"));

(async () => {
  console.log("7: async body");
  await null;
  console.log("8: after await");
})();

console.log("9: script end");
\`\`\`

Output:

\`\`\`text
1: script start
7: async body
9: script end
5: nextTick
4: promise.then
6: queueMicrotask
8: after await
2: setTimeout      ┐ these two can swap: main module,
3: setImmediate    ┘ see section 7
\`\`\`

Step by step:

1. **Synchronous code first.** \`1\`, then the timers/immediates/promises are only *registered*. The async IIFE runs synchronously up to its \`await\`, printing \`7\`, and then \`9\`. The stack is now empty.
2. **nextTick queue** is drained before promises: \`5\`.
3. **Microtask queue** in FIFO order of *queueing*: the \`.then\` (\`4\`) was queued first, \`queueMicrotask\` (\`6\`) second, and the \`await null\` continuation (\`8\`) third.
4. **The loop starts.** Timers phase: if 1 ms has elapsed, \`2\`. Check phase: \`3\`. If the timer wasn't due yet, \`3\` prints first and \`2\` follows on the next iteration.

Variations interviewers like:

- Put a \`.then\` *inside* the \`setTimeout\` callback. It prints **before** \`3\` and before any other timer callback, because microtasks are drained after every callback.
- Move the whole thing inside an \`fs.readFile\` callback. Now \`3: setImmediate\` **always** comes before \`2: setTimeout\`.
- Run it as \`.mjs\`. The \`5\` vs \`4/6/8\` relationship may change (section 6).

---

## 11. Blocking the event loop: the real-world part

Because all your JavaScript shares one thread, **one slow callback delays every other request on that process**. In a Nest/Express API, a 200 ms synchronous computation in one endpoint adds up to 200 ms of latency to *every* request that arrives meanwhile, including health checks. That is how a "slow endpoint" turns into "the orchestrator killed the pod".

Common ways to block the loop:

- CPU-heavy loops: big data transformations, image processing, report generation
- \`*Sync\` APIs on hot paths: \`fs.readFileSync\`, \`crypto.pbkdf2Sync\`, \`zlib.gzipSync\`, \`child_process.execSync\`
- \`JSON.parse\` / \`JSON.stringify\` of very large payloads (tens of MB is enough)
- **Catastrophic regex backtracking (ReDoS)**: a pattern like \`/(a+)+$/\` against attacker-controlled input
- Pure-JS implementations of CPU work, for example a pure-JS bcrypt, compared with native or thread-pool-backed ones

How to fix it:

1. **Use the async variant** where one exists (\`fs.promises\`, async crypto, async zlib). That moves the work to the thread pool.
2. **Chunk the work and yield with \`setImmediate\`**, so I/O gets a turn between chunks:

   \`\`\`js
   function processInChunks(items, fn, chunkSize = 1000) {
     return new Promise((resolve) => {
       let i = 0;
       (function next() {
         const end = Math.min(i + chunkSize, items.length);
         for (; i < end; i++) fn(items[i]);
         if (i < items.length) setImmediate(next); // yields to the poll phase
         else resolve();
       })();
     });
   }
   \`\`\`

   Yielding with \`process.nextTick\` or a promise here would **not** help, because those run before the loop returns to I/O.
3. **Move it off the main thread** with \`worker_threads\` for real CPU-bound work, ideally with a pool such as Piscina rather than a fresh worker per request:

   \`\`\`js
   const { Worker } = require("node:worker_threads");
   const worker = new Worker("./heavy-task.js", { workerData: input });
   worker.once("message", (result) => { /* back on the main loop */ });
   \`\`\`

4. **Move it out of the process**: a job queue (BullMQ/Redis, a message broker), a separate service, or a child process. This is often the right answer for reports and exports anyway.
5. **Scale horizontally**: multiple processes (the cluster module, PM2, or more containers). This adds capacity but doesn't fix a single slow request.

How to *see* it:

\`\`\`js
const { monitorEventLoopDelay, performance } = require("node:perf_hooks");

const h = monitorEventLoopDelay({ resolution: 20 });
h.enable();

setInterval(() => {
  console.log({
    p99DelayMs: h.percentile(99) / 1e6,                  // values are in nanoseconds
    utilization: performance.eventLoopUtilization().utilization, // 0..1
  });
  h.reset();
}, 5000).unref();
\`\`\`

High **event loop delay** means callbacks wait too long to start. High **event loop utilization** (ELU) means the thread is busy running JavaScript. ELU tells you more than CPU % for a single Node process, and it makes a much better autoscaling signal than request count. Tools like \`clinic.js\` and \`--cpu-prof\` flame graphs show you *which* function is blocking.

---

## 12. Common misconceptions

- **"\`setTimeout(fn, 0)\` runs immediately."** It runs no sooner than ~1 ms (4 ms when nested in browsers), after the current script, after all microtasks, and after whatever else is already queued.
- **"Node.js is single-threaded."** Your JavaScript is. Node runs a libuv thread pool, V8 runs its own background threads (GC, JIT compilation), and you can start \`worker_threads\`.
- **"Promises run in the background / on another thread."** A promise is just a notification mechanism. The *work* runs wherever it was going to run anyway: on your thread if it's JS, in the kernel or thread pool if it's I/O. Wrapping a CPU-heavy loop in \`new Promise(...)\` doesn't make it non-blocking; the executor runs synchronously.
- **"\`async\` makes a function non-blocking."** Only the parts after an \`await\` are deferred, and they still run on the same thread.
- **"The event loop is part of JavaScript."** It is part of the host: the HTML spec in browsers, libuv in Node. Deno and Bun bring their own implementations, with broadly compatible semantics.
- **"\`setImmediate\` is faster than \`setTimeout(0)\`."** It's not about speed. They run in different phases, and inside an I/O callback \`setImmediate\` is simply earlier.
- **"Microtasks run between phases."** That was true before Node 11. Today they run after *every* callback.

---

## 13. How I'd answer it live

**30-second version:**

> JavaScript runs on a single thread with one call stack, and every function runs to completion. Anything asynchronous, like timers, network or disk, is handed off to the host: the browser, or libuv in Node. When it's done, a callback is queued. The event loop takes one task at a time off the queue when the stack is empty, and after each task it drains the microtask queue, which is where promise callbacks live. So promises always run before the next timer. Node splits the loop into phases (timers, poll for I/O, check for setImmediate, close) and adds \`process.nextTick\`, which runs even before promises.

**2-minute version:** the 30-second version, plus:

- *where Node is multi-threaded*: the libuv thread pool (4 threads by default) handles fs, \`dns.lookup\`, crypto and zlib, while sockets use epoll/kqueue directly;
- *the setTimeout vs setImmediate gotcha*: non-deterministic in the main module, \`setImmediate\` first inside an I/O callback;
- *why it matters in production*: one blocking callback adds latency to every in-flight request. You fix it with async APIs, chunking with \`setImmediate\`, worker threads, or moving the work to a queue, and you measure it with event loop delay and utilization, not just CPU %.

If the interviewer wants to go deeper, the puzzle in section 10 is the best way to show it: write it out, predict the output, and explain each line by which queue it went into.
`;

export const deepDives: DeepDive[] = [
  {
    slug: "event-loop",
    title: "The JavaScript & Node.js event loop",
    aliases: [
      "event loop",
      "eventloop",
      "js event loop",
      "javascript event loop",
      "node event loop",
      "nodejs event loop",
      "node.js event loop",
      "libuv",
      "microtasks",
    ],
    summary:
      "Call stack, tasks vs microtasks, browser rendering, libuv phases, process.nextTick, " +
      "setTimeout vs setImmediate, the thread pool, an output-ordering puzzle, and how to " +
      "avoid blocking the loop in production.",
    body: EVENT_LOOP,
  },
];

function normalize(s: string): string {
  return s.trim().toLowerCase().replace(/[\s_-]+/g, " ");
}

/** Find a deep dive by slug or alias (case-insensitive; spaces, "-" and "_" are equivalent). */
export function findDeepDive(topic: string): DeepDive | undefined {
  const needle = normalize(topic);
  return deepDives.find(
    (d) => normalize(d.slug) === needle || d.aliases.some((a) => normalize(a) === needle),
  );
}
