// Test-only adapter exercises the actual browser worker's throttled streaming.
import {parentPort} from 'node:worker_threads';
globalThis.self={postMessage:value=>parentPort.postMessage(value),close:()=>parentPort.close()};
await import('./worker.mjs');
parentPort.on('message',data=>self.onmessage({data}));
